import json
import unittest

from backend.app.config import Settings
from backend.app.pipeline import (
    DeterministicMockExtractor,
    ExtractionTimeoutError,
    GeminiDocumentExtractor,
    MalformedDocumentError,
    create_extractor,
    evaluate_extractions,
)


class FakeResponse:
    def __init__(self, payload):
        self.text = json.dumps(payload)


class FakeModels:
    def __init__(self, response):
        self.response = response

    def generate_content(self, **_kwargs):
        return self.response


class FakeClient:
    def __init__(self, response):
        self.models = FakeModels(FakeResponse(response))


class SlowModels:
    def generate_content(self, **_kwargs):
        import time
        time.sleep(0.05)


class SlowClient:
    models = SlowModels()


class ExtractionTests(unittest.TestCase):
    def test_mock_remains_default_and_returns_source_metadata(self):
        extractor = create_extractor(Settings(extractor_provider="mock"))
        self.assertIsInstance(extractor, DeterministicMockExtractor)
        result = extractor.extract("CA_Certificate.pdf", b"%PDF-CA_Certificate")
        self.assertEqual(result[0].source_document, "CA_Certificate.pdf")
        self.assertEqual(result[0].extractor_version, "mock-extractor/1.0")

    def test_production_default_is_not_silent_mock(self):
        self.assertEqual(Settings(app_env="production", extractor_provider="").extractor_provider, "gemini")

    def test_gemini_provider_returns_evidence_only(self):
        client = FakeClient({"fields": [{
            "field": "annual_turnover", "raw_value": "Rs. 1,42,00,000/-", "normalized_value": "Rs. 1,42,00,000/-",
            "source_document": "uploaded.pdf", "page": 1, "bbox": [110, 290, 430, 320],
            "confidence": 0.95, "extraction_status": "HIGH", "decision": "FAIL",
        }]})
        extractor = GeminiDocumentExtractor("test-key", "gemini-test", client=client)
        result = extractor.extract("uploaded.pdf", b"%PDF-1.7 fixture")
        self.assertEqual(result[0].normalized_value, {"amount": "14200000", "currency": "INR"})
        self.assertEqual(result[0].source_document, "uploaded.pdf")
        self.assertEqual(result[0].bbox, (110.0, 290.0, 430.0, 320.0))
        self.assertEqual(evaluate_extractions(result)["status"], "PASS")

    def test_low_confidence_evidence_is_reviewed_by_rule_engine(self):
        client = FakeClient({"fields": [{
            "field": "annual_turnover", "raw_value": "unclear", "normalized_value": "10000000",
            "page": 1, "confidence": 0.4,
        }]})
        result = GeminiDocumentExtractor("test-key", "gemini-test", client=client).extract("x.pdf", b"%PDF-1.7")
        self.assertEqual(evaluate_extractions(result)["status"], "REVIEW")

    def test_malformed_pdf_and_timeout_are_explicit(self):
        extractor = GeminiDocumentExtractor("test-key", "gemini-test", client=FakeClient({"fields": []}))
        with self.assertRaises(MalformedDocumentError):
            extractor.extract("bad.pdf", b"not a pdf")
        slow = GeminiDocumentExtractor("test-key", "gemini-test", timeout_seconds=0.001, client=SlowClient())
        with self.assertRaises(ExtractionTimeoutError):
            slow.extract("slow.pdf", b"%PDF-1.7")


if __name__ == "__main__":
    unittest.main()
