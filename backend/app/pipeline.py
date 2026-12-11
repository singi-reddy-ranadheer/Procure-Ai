from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
import json
import re
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeoutError
from typing import Any, Protocol

from backend.app.config import Settings
from backend.app.core.rules.engine import evaluate_rules
from backend.app.core.rules.types import Rule
from backend.app.core.rules.normalizer import normalize_money
from backend.app.domain.statuses import DecisionStatus


class ExtractionError(RuntimeError):
    """Base error for provider/document extraction failures."""


class MalformedDocumentError(ExtractionError):
    pass


class ExtractionTimeoutError(ExtractionError):
    pass


class ExtractionProviderError(ExtractionError):
    pass


@dataclass(frozen=True)
class Extraction:
    field: str
    raw_value: str
    normalized_value: Any
    page: int
    bbox: tuple[float, float, float, float] | None
    confidence: float
    extraction_status: str = "HIGH"
    extractor_version: str = "mock-extractor/1.0"
    source_document: str = ""
    bbox_space: str = "pdf_points_top_left"
    page_width: float = 612.0
    page_height: float = 792.0


class DocumentExtractor(Protocol):
    def extract(self, filename: str, content: bytes) -> list[Extraction]: ...


# Compatibility name for existing integrations that imported Extractor.
Extractor = DocumentExtractor


class DeterministicMockExtractor:
    """Stable fixture extractor used for local development and acceptance tests."""

    def extract(self, filename: str, content: bytes) -> list[Extraction]:
        if filename.lower() in {"ca_certificate.pdf", "ca_certificate_demo.pdf", "sih_industrial_digital_tender.pdf"} or b"CA_Certificate" in content:
            money = normalize_money("Rs. 1,42,00,000/-")
            return [Extraction(
                "annual_turnover", "Rs. 1,42,00,000/-", {
                    "amount": str(money.amount), "currency": money.currency
                }, 1, (110, 290, 430, 320), 0.99, "HIGH", "mock-extractor/1.0", filename,
            )]
        return []


def demo_fallback_enabled(settings: Settings) -> bool:
    """Allow fallback only when the caller explicitly enables demo behavior."""
    return settings.demo_fallback_enabled and settings.extractor_provider.lower() == "gemini"


class GeminiDocumentExtractor:
    """Gemini structured-evidence provider; it never evaluates procurement rules."""

    def __init__(self, api_key: str | None, model: str, timeout_seconds: float = 30.0, client: Any = None):
        self.api_key = api_key
        self.model = model
        self.timeout_seconds = timeout_seconds
        self._provided_client = client

    def _client(self):
        if self._provided_client is not None:
            return self._provided_client
        if not self.api_key:
            raise ExtractionProviderError("Gemini provider is selected but GEMINI_API_KEY is not configured")
        try:
            from google import genai
        except ImportError as exc:
            raise ExtractionProviderError("Install google-genai to use the Gemini extractor") from exc
        return genai.Client(api_key=self.api_key)

    def extract(self, filename: str, content: bytes) -> list[Extraction]:
        if not content.startswith(b"%PDF"):
            raise MalformedDocumentError("Document does not have a valid PDF header")
        client = self._client()
        prompt = (
            "Extract factual procurement evidence from this PDF. Return JSON only with an object containing "
            "a fields array. Each item must include field, raw_value, normalized_value, source_document, page, "
            "bbox as [left, top, right, bottom] when available, confidence from 0 to 1, and extraction_status. "
            "Prioritize procurement and entity fields including annual_turnover, pan, gstin, udyam, and bidder_name. "
            "Do not return PASS, FAIL, REVIEW, eligibility, qualification, or any decision. "
            "If a value is absent or uncertain, include it with low confidence or return no fields. "
            f"The source filename is {filename!r}."
        )
        try:
            response = self._generate(client, content, prompt)
            payload = _parse_json_response(response)
            return self._parse_fields(payload, filename, pdf_page_sizes(content))
        except ExtractionError:
            raise
        except Exception as exc:
            raise ExtractionProviderError(f"Gemini extraction failed: {exc}") from exc

    def _generate(self, client: Any, content: bytes, prompt: str) -> Any:
        def call() -> Any:
            try:
                from google.genai import types
                pdf_part = types.Part.from_bytes(data=content, mime_type="application/pdf")
                config = types.GenerateContentConfig(response_mime_type="application/json")
            except ImportError:
                pdf_part = {"data": content, "mime_type": "application/pdf"}
                config = {"response_mime_type": "application/json"}
            return client.models.generate_content(model=self.model, contents=[pdf_part, prompt], config=config)

        executor = ThreadPoolExecutor(max_workers=1)
        future = executor.submit(call)
        try:
            return future.result(timeout=self.timeout_seconds)
        except FutureTimeoutError as exc:
            future.cancel()
            raise ExtractionTimeoutError(f"Gemini extraction exceeded {self.timeout_seconds:g}s timeout") from exc
        finally:
            executor.shutdown(wait=False, cancel_futures=True)

    def _parse_fields(self, payload: Any, filename: str, page_sizes: list[tuple[float, float]]) -> list[Extraction]:
        fields = payload.get("fields", []) if isinstance(payload, dict) else payload
        if not isinstance(fields, list):
            raise ExtractionProviderError("Gemini response did not contain a fields array")
        result: list[Extraction] = []
        for item in fields:
            if not isinstance(item, dict) or not isinstance(item.get("field"), str) or not isinstance(item.get("raw_value"), str):
                continue
            page = item.get("page", 1)
            confidence = item.get("confidence", 0.0)
            if not isinstance(page, int) or page < 1:
                page = 1
            page_width, page_height = page_sizes[min(page - 1, len(page_sizes) - 1)]
            if not isinstance(confidence, (int, float)):
                confidence = 0.0
            confidence = max(0.0, min(1.0, float(confidence)))
            # Keep the existing API shape safe for the current viewer. A zero-size
            # box is an explicit unavailable-coordinate sentinel, not evidence.
            bbox = _parse_bbox(item.get("bbox")) or (0.0, 0.0, 0.0, 0.0)
            normalized = item.get("normalized_value")
            if item["field"] == "annual_turnover" and isinstance(normalized, str):
                money = normalize_money(normalized)
                if money:
                    normalized = {"amount": str(money.amount), "currency": money.currency}
            status = item.get("extraction_status")
            if not isinstance(status, str):
                status = "HIGH" if confidence >= 0.8 else "LOW"
            result.append(Extraction(item["field"], item["raw_value"], normalized, page, bbox, confidence,
                                     status.upper(), f"gemini/{self.model}", item.get("source_document") or filename,
                                     "pdf_points_top_left", page_width, page_height))
        return result


def create_extractor(settings: Settings) -> DocumentExtractor:
    provider = settings.extractor_provider.lower()
    if provider == "mock":
        return DeterministicMockExtractor()
    if provider == "gemini":
        return GeminiDocumentExtractor(settings.gemini_api_key, settings.gemini_model, settings.gemini_timeout_seconds)
    raise ValueError(f"Unsupported document extractor provider: {settings.extractor_provider}")


def _parse_json_response(response: Any) -> Any:
    text = getattr(response, "text", response)
    if not isinstance(text, str):
        raise ExtractionProviderError("Gemini returned an empty response")
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.IGNORECASE)
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise ExtractionProviderError("Gemini returned malformed JSON") from exc


def _parse_bbox(value: Any) -> tuple[float, float, float, float] | None:
    if not isinstance(value, list) or len(value) != 4:
        return None
    try:
        return tuple(float(part) for part in value)  # type: ignore[return-value]
    except (TypeError, ValueError):
        return None


def pdf_page_sizes(content: bytes) -> list[tuple[float, float]]:
    """Return PDF point dimensions, with a safe letter-page fallback for fixtures."""
    if b"%%EOF" not in content:
        return [(612.0, 792.0)]
    try:
        from pypdf import PdfReader
        pages = PdfReader(BytesIO(content)).pages
        sizes = [(float(page.mediabox.width), float(page.mediabox.height)) for page in pages]
        return sizes or [(612.0, 792.0)]
    except Exception:
        return [(612.0, 792.0)]


def evaluate_extractions(extractions: list[Extraction], threshold: str = "1 Cr") -> dict[str, Any]:
    if not extractions:
        return {
            "status": DecisionStatus.REVIEW.value,
            "reason": "No evidence was extracted from the document",
            "rule": {"field": "annual_turnover", "operator": ">=", "expected": threshold},
            "actual": None,
            "evidence": [],
        }
    document = {
        item.field: {"value": item.normalized_value["amount"] if isinstance(item.normalized_value, dict) else item.normalized_value,
                     "confidence": item.confidence,
                     "source": f"page-{item.page}"}
        for item in extractions
    }
    evaluation = evaluate_rules([Rule("annual_turnover", ">=", threshold)], document)
    result = evaluation.results[0] if evaluation.results else None
    return {
        "status": evaluation.status.value,
        "reason": result.reason if result else "No rules configured",
        "rule": {"field": "annual_turnover", "operator": ">=", "expected": threshold},
        "actual": result.actual if result else None,
        "evidence": [pointer.__dict__ for pointer in result.evidence] if result else [],
    }
