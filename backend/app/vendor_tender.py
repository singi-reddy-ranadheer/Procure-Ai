from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from backend.app.core.rules.engine import evaluate_rule
from backend.app.core.rules.types import Rule
from backend.app.domain.statuses import DecisionStatus
from backend.app.pipeline import ExtractionError, GeminiDocumentExtractor, _parse_bbox, _parse_json_response, pdf_page_sizes
from backend.app.vendor_capability import lifecycle_for_dates


ALLOWED_OPERATORS = {">=", "<=", "==", "EXISTS", "CONTAINS"}
ALLOWED_STATUSES = {"PASS", "MISSING", "REVIEW", "EXPIRED", "CONFLICT", "NOT_APPLICABLE"}


@dataclass(frozen=True)
class RequirementExtraction:
    requirement_id: str
    category: str
    clause_ref: str
    text: str
    normalized_value: Any
    mandatory: bool
    expected_evidence_type: str
    rule: dict | None
    confidence: float
    source_document: str
    page: int
    bbox: tuple[float, float, float, float] | None
    extraction_status: str


@dataclass(frozen=True)
class CorrigendumChangeExtraction:
    change_type: str
    clause_ref: str
    original_text: str | None
    revised_text: str | None
    original_value: Any
    revised_value: Any
    mandatory: bool | None
    expected_evidence_type: str | None
    rule: dict | None
    confidence: float
    source_document: str
    page: int
    bbox: tuple[float, float, float, float] | None
    extraction_status: str


def canonical_requirement_field(value: str) -> str:
    """Keep common AI turnover labels aligned with the evidence field vocabulary."""
    normalized = value.strip().lower().replace("-", "_").replace(" ", "_")
    if normalized in {"turnover", "annual_turnover", "average_annual_turnover", "avg_annual_turnover", "annual_average_turnover"}:
        return "annual_turnover"
    return value


class TenderRequirementExtractor:
    """Structured tender clause extraction. It never emits compliance decisions."""

    def __init__(self, provider: Any, settings: Any):
        self.provider = provider
        self.settings = settings

    def extract(self, filename: str, content: bytes) -> list[RequirementExtraction]:
        if not content.startswith(b"%PDF"):
            raise ExtractionError("Document does not have a valid PDF header")
        if isinstance(self.provider, GeminiDocumentExtractor):
            return self._extract_gemini(filename, content)
        return self._extract_fixture(filename, content)

    def _extract_gemini(self, filename: str, content: bytes) -> list[RequirementExtraction]:
        prompt = (
            "Extract tender requirements from this PDF as JSON only. Return an object with a requirements array. "
            "Each item must contain requirement_id, category, clause_ref, text, normalized_value, mandatory, "
            "expected_evidence_type, rule (field/operator/expected or null), confidence, source_document, page, "
            "and bbox [left,top,right,bottom] only when visibly available. Operators may only be >=, <=, ==, EXISTS, "
            "or CONTAINS. Extract facts and rules from the tender wording. Never return PASS, FAIL, ELIGIBLE, "
            "NOT_ELIGIBLE, readiness, or any vendor decision. Mark ambiguous requirements with low confidence. "
            f"The source filename is {filename!r}."
        )
        try:
            response = self.provider._generate(self.provider._client(), content, prompt)
            payload = _parse_json_response(response)
            return self._parse(payload, filename, pdf_page_sizes(content))
        except ExtractionError:
            raise
        except Exception as exc:
            raise ExtractionError(f"Gemini tender extraction failed: {exc}") from exc

    def _extract_fixture(self, filename: str, content: bytes) -> list[RequirementExtraction]:
        """Deterministic test/development fixture; production extraction requires Gemini."""
        text = ""
        try:
            from io import BytesIO
            from pypdf import PdfReader

            text = "\n".join(page.extract_text() or "" for page in PdfReader(BytesIO(content)).pages)
        except Exception:
            # Raw fixture bytes remain supported when pypdf cannot parse them.
            pass
        if "REQUIREMENT:" not in text:
            text = content.decode("utf-8", errors="ignore")
        result: list[RequirementExtraction] = []
        for index, line in enumerate(text.splitlines(), 1):
            if not line.startswith("REQUIREMENT:"):
                continue
            parts = [part.strip() for part in line.removeprefix("REQUIREMENT:").split("|", 6)]
            if len(parts) < 4:
                continue
            clause, category, mandatory, requirement_text = parts[:4]
            expected = parts[4] if len(parts) > 4 else "OTHER"
            field = canonical_requirement_field(parts[5]) if len(parts) > 5 else ""
            expected_value = parts[6] if len(parts) > 6 else None
            rule = {"field": field, "operator": ">=", "expected": expected_value} if field and expected_value else None
            result.append(RequirementExtraction(
                requirement_id=f"REQ-{index:03d}", category=category or "OTHER", clause_ref=clause or f"{index}",
                text=requirement_text, normalized_value=expected_value, mandatory=mandatory.lower() in {"true", "yes", "mandatory"},
                expected_evidence_type=expected, rule=rule, confidence=0.99, source_document=filename,
                page=1, bbox=None, extraction_status="HIGH",
            ))
        return result

    def _parse(self, payload: Any, filename: str, page_sizes: list[tuple[float, float]]) -> list[RequirementExtraction]:
        fields = payload.get("requirements", []) if isinstance(payload, dict) else []
        if not isinstance(fields, list):
            raise ExtractionError("Tender extractor did not return a requirements array")
        result: list[RequirementExtraction] = []
        for index, item in enumerate(fields, 1):
            if not isinstance(item, dict) or not isinstance(item.get("text"), str):
                continue
            confidence = item.get("confidence", 0.0)
            confidence = max(0.0, min(1.0, float(confidence))) if isinstance(confidence, (int, float)) else 0.0
            page = item.get("page", 1) if isinstance(item.get("page"), int) else 1
            page = max(1, page)
            bbox = _parse_bbox(item.get("bbox"))
            if bbox and not any(bbox):
                bbox = None
            rule = item.get("rule") if isinstance(item.get("rule"), dict) else None
            if rule and isinstance(rule.get("field"), str):
                rule = {**rule, "field": canonical_requirement_field(rule["field"])}
            if rule and (rule.get("operator") not in ALLOWED_OPERATORS or not isinstance(rule.get("field"), str)):
                rule = None
                confidence = min(confidence, 0.5)
            result.append(RequirementExtraction(
                requirement_id=str(item.get("requirement_id") or f"REQ-{index:03d}"),
                category=str(item.get("category") or "OTHER"), clause_ref=str(item.get("clause_ref") or ""),
                text=item["text"], normalized_value=item.get("normalized_value"),
                mandatory=bool(item.get("mandatory", True)), expected_evidence_type=str(item.get("expected_evidence_type") or "OTHER"),
                rule=rule, confidence=confidence, source_document=str(item.get("source_document") or filename),
                page=page, bbox=bbox, extraction_status="HIGH" if confidence >= 0.8 else "REVIEW",
            ))
        return result


class CorrigendumChangeExtractor:
    """Extract amendment facts only; it never emits vendor compliance decisions."""

    def __init__(self, provider: Any):
        self.provider = provider

    def extract(self, filename: str, content: bytes) -> list[CorrigendumChangeExtraction]:
        if not content.startswith(b"%PDF"):
            raise ExtractionError("Document does not have a valid PDF header")
        if isinstance(self.provider, GeminiDocumentExtractor):
            prompt = (
                "Extract amendments from this corrigendum PDF as JSON only with a changes array. "
                "Each change must contain change_type (REQUIREMENT_ADDED, REQUIREMENT_REMOVED, "
                "REQUIREMENT_MODIFIED, THRESHOLD_CHANGED, DEADLINE_CHANGED, TECHNICAL_SPEC_CHANGED, "
                "WORDING_ONLY, or ADMINISTRATIVE_NO_IMPACT), clause_ref, original_text, revised_text, "
                "original_value, revised_value, mandatory, expected_evidence_type, rule (field/operator/expected or null), "
                "confidence, source_document, page, and bbox only when visibly available. "
                "Do not return PASS, FAIL, ELIGIBLE, readiness, or any vendor decision. "
                "Mark ambiguous amendments with low confidence."
            )
            try:
                response = self.provider._generate(self.provider._client(), content, prompt)
                payload = _parse_json_response(response)
                return self._parse(payload, filename)
            except ExtractionError:
                raise
            except Exception as exc:
                raise ExtractionError(f"Gemini corrigendum extraction failed: {exc}") from exc
        return self._extract_fixture(filename, content)

    def _extract_fixture(self, filename: str, content: bytes) -> list[CorrigendumChangeExtraction]:
        result = []
        text = ""
        try:
            from io import BytesIO
            from pypdf import PdfReader

            text = "\n".join(page.extract_text() or "" for page in PdfReader(BytesIO(content)).pages)
        except Exception:
            pass
        if "CORRIGENDUM:" not in text:
            text = content.decode("utf-8", errors="ignore")
        for index, line in enumerate(text.splitlines(), 1):
            if not line.startswith("CORRIGENDUM:"):
                continue
            parts = [part.strip() for part in line.removeprefix("CORRIGENDUM:").split("|", 6)]
            if len(parts) < 4:
                continue
            clause, change_type, original_text, revised_text = parts[:4]
            field = parts[4] if len(parts) > 4 else ""
            operator = parts[5] if len(parts) > 5 else ""
            expected = parts[6] if len(parts) > 6 else None
            rule = {"field": field, "operator": operator, "expected": expected} if field and operator in ALLOWED_OPERATORS else None
            result.append(CorrigendumChangeExtraction(change_type or "REQUIREMENT_MODIFIED", clause, original_text, revised_text, None, expected, None, None, rule, 0.99, filename, index, None, "HIGH"))
        return result

    def _parse(self, payload: Any, filename: str) -> list[CorrigendumChangeExtraction]:
        changes = payload.get("changes", []) if isinstance(payload, dict) else []
        if not isinstance(changes, list):
            raise ExtractionError("Corrigendum extractor did not return a changes array")
        result = []
        for item in changes:
            if not isinstance(item, dict):
                continue
            confidence = item.get("confidence", 0.0)
            confidence = max(0.0, min(1.0, float(confidence))) if isinstance(confidence, (int, float)) else 0.0
            rule = item.get("rule") if isinstance(item.get("rule"), dict) else None
            if rule and isinstance(rule.get("field"), str):
                rule = {**rule, "field": canonical_requirement_field(rule["field"])}
            if rule and (rule.get("operator") not in ALLOWED_OPERATORS or not isinstance(rule.get("field"), str)):
                rule = None
                confidence = min(confidence, 0.5)
            bbox = _parse_bbox(item.get("bbox"))
            if bbox and not any(bbox):
                bbox = None
            result.append(CorrigendumChangeExtraction(
                str(item.get("change_type") or "REQUIREMENT_MODIFIED"), str(item.get("clause_ref") or ""),
                item.get("original_text"), item.get("revised_text"), item.get("original_value"), item.get("revised_value"),
                item.get("mandatory"), item.get("expected_evidence_type"), rule, confidence,
                str(item.get("source_document") or filename), max(1, int(item.get("page", 1) or 1)), bbox,
                "HIGH" if confidence >= 0.8 else "REVIEW",
            ))
        return result


def evidence_matches(requirement: dict, capability: dict, evidence: dict) -> bool:
    requirement_text = " ".join([requirement.get("category", ""), requirement.get("expected_evidence_type", ""), requirement.get("text", "")]).lower()
    extracted = evidence.get("current_version", {}).get("extractions", [])
    descriptor_text = " ".join([capability.get("category", ""), capability.get("name", ""), evidence.get("document_type", "")]).lower()
    evidence_text = " ".join([descriptor_text, *[str(item.get("field", "")) for item in extracted]]).lower()
    rule_field = str((requirement.get("rule") or {}).get("field", "")).lower()
    extracted_fields = {str(item.get("field", "")).lower() for item in extracted}
    if rule_field and rule_field in extracted_fields:
        field_terms = {
            "annual_turnover": {"turnover", "financial", "audited"},
            "net_worth": {"net", "worth", "financial", "audited"},
            "pan": {"pan", "identity"}, "gstin": {"gst", "identity"}, "gst": {"gst", "identity"},
            "udyam": {"udyam", "msme", "identity"},
        }
        expected = requirement.get("expected_evidence_type", "OTHER").lower()
        if rule_field not in field_terms or any(term in descriptor_text for term in field_terms[rule_field]) or (expected != "other" and expected in evidence.get("document_type", "").lower()):
            return True
    keywords = {
        "turnover": {"turnover", "financial", "audited"}, "net_worth": {"net worth", "financial"},
        "iso": {"iso", "certification", "certificate"}, "experience": {"experience", "work order", "project", "purchase order"},
        "pan": {"pan", "identity"}, "gst": {"gst", "identity"}, "udyam": {"udyam", "msme", "identity"},
        "oem": {"oem", "authorization", "authorisation"},
    }
    for name, terms in keywords.items():
        if name in requirement_text and any(term in descriptor_text for term in terms):
            return True
    expected = requirement.get("expected_evidence_type", "OTHER").lower()
    return expected != "other" and expected in evidence.get("document_type", "").lower()


def evaluate_vendor_requirement(requirement: dict, candidates: list[tuple[dict, dict]]) -> dict:
    if requirement["confidence"] < 0.8 or requirement["extraction_status"] == "REVIEW":
        return _result(requirement, "REVIEW", None, candidates, "Tender requirement extraction is ambiguous or low confidence")
    if not candidates:
        status = "MISSING" if requirement["mandatory"] else "NOT_APPLICABLE"
        return _result(requirement, status, None, [], "No reusable vendor evidence matched the expected evidence type")
    active = [(cap, evidence) for cap, evidence in candidates if evidence["lifecycle_status"] not in {"EXPIRED", "INVALID"}]
    if not active:
        return _result(requirement, "EXPIRED", None, candidates, "All matching vendor evidence is expired or invalid")
    field = str((requirement.get("rule") or {}).get("field", ""))
    values = []
    for _capability, evidence in active:
        values.extend(item for item in evidence["current_version"].get("extractions", []) if not field or item["field"] == field)
    if not values:
        return _result(requirement, "REVIEW", None, active, "Matching evidence exists but does not contain the required extracted field")
    normalized_values = {str(item.get("normalized_value") if item.get("normalized_value") is not None else item.get("raw_value")) for item in values}
    if len(normalized_values) > 1:
        return _result(requirement, "CONFLICT", values, active, "Matching evidence contains conflicting extracted values")
    if not requirement.get("rule"):
        return _result(requirement, "REVIEW", values[0], active, "No deterministic rule was safely extracted from the tender clause")
    evidence_value = values[0].get("normalized_value")
    if isinstance(evidence_value, dict) and "amount" in evidence_value:
        evidence_value = evidence_value["amount"]
    rule_doc = {field: {"value": evidence_value, "confidence": values[0].get("confidence", 0), "source": values[0].get("source_document")}}
    rule_result = evaluate_rule(Rule(**requirement["rule"]), rule_doc)
    if rule_result.status == DecisionStatus.REVIEW:
        status = "REVIEW"
    elif rule_result.status == DecisionStatus.PASS:
        status = "PASS"
    else:
        status = "MISSING"
    return _result(requirement, status, values[0], active, rule_result.reason)


def conflicting_requirement_ids(requirements: list[dict]) -> dict[str, str]:
    """Detect only provably incompatible rules; different compatible thresholds remain separate rules."""
    conflicts: dict[str, str] = {}
    for index, left in enumerate(requirements):
        left_rule = left.get("rule") or {}
        for right in requirements[index + 1:]:
            right_rule = right.get("rule") or {}
            if left_rule.get("field") != right_rule.get("field"):
                continue
            left_value, right_value = _number(left_rule.get("expected")), _number(right_rule.get("expected"))
            incompatible = left_rule.get("operator") == "==" and right_rule.get("operator") == "==" and left_value is not None and right_value is not None and left_value != right_value
            incompatible = incompatible or left_rule.get("operator") == ">=" and right_rule.get("operator") == "<=" and left_value is not None and right_value is not None and left_value > right_value
            incompatible = incompatible or left_rule.get("operator") == "<=" and right_rule.get("operator") == ">=" and left_value is not None and right_value is not None and right_value > left_value
            if incompatible:
                explanation = f"Conflicting tender clauses {left.get('clause_ref') or left.get('requirement_key')} and {right.get('clause_ref') or right.get('requirement_key')} define incompatible rules for {left_rule.get('field')}"
                conflicts[left["id"]] = explanation
                conflicts[right["id"]] = explanation
    return conflicts


def _number(value: Any) -> float | None:
    if isinstance(value, (int, float)):
        return float(value)
    if not isinstance(value, str):
        return None
    cleaned = value.lower().replace(",", "").replace("₹", "").strip()
    multiplier = 1
    if cleaned.endswith("cr") or "crore" in cleaned:
        multiplier = 10_000_000
        cleaned = cleaned.replace("crore", "").replace("cr", "").strip()
    elif cleaned.endswith("lakh") or cleaned.endswith("lac"):
        multiplier = 100_000
        cleaned = cleaned.replace("lakh", "").replace("lac", "").strip()
    try:
        return float(cleaned) * multiplier
    except ValueError:
        return None


def _result(requirement: dict, status: str, vendor_value: Any, candidates: list, explanation: str) -> dict:
    evidence = []
    for item in candidates:
        evidence_item = item[1] if isinstance(item, tuple) else item
        evidence.append({"evidence_id": evidence_item.get("id"), "filename": evidence_item.get("filename"), "sha256": evidence_item.get("sha256"), "version_id": evidence_item.get("current_version_id")})
    if isinstance(vendor_value, dict) and "raw_value" in vendor_value:
        vendor_payload = vendor_value
    elif isinstance(vendor_value, list):
        vendor_payload = vendor_value[0] if vendor_value else None
    else:
        vendor_payload = vendor_value
    return {"requirement_id": requirement["id"], "status": status if status in ALLOWED_STATUSES else "REVIEW", "required_value": requirement.get("normalized_value"), "vendor_value": vendor_payload, "rule": requirement.get("rule"), "evidence": evidence, "explanation": explanation, "provenance": ["AI_EXTRACTED", "DETERMINISTIC_EVALUATED"]}
