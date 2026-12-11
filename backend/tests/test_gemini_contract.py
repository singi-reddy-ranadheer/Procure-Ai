import io
import json
import os
import unittest

from backend.app.pipeline import ExtractionError, GeminiDocumentExtractor
from backend.app.vendor_tender import TenderRequirementExtractor


class CapturingModels:
    def __init__(self, payload):
        self.payload = payload
        self.prompt = ""

    def generate_content(self, **kwargs):
        self.prompt = str(kwargs.get("contents", ""))
        return type("Response", (), {"text": json.dumps(self.payload)})()


class CapturingClient:
    def __init__(self, payload):
        self.models = CapturingModels(payload)


class GeminiContractTests(unittest.TestCase):
    def test_tender_turnover_alias_is_canonicalized_to_evidence_field(self):
        client = CapturingClient({"requirements": [{
            "requirement_id": "FIN-01", "category": "FINANCIAL", "clause_ref": "4.1",
            "text": "Average annual turnover must be at least INR 1 Cr.", "normalized_value": "10000000",
            "mandatory": True, "expected_evidence_type": "AUDITED_FINANCIAL",
            "rule": {"field": "average_annual_turnover", "operator": ">=", "expected": "1 Cr"},
            "confidence": 0.95, "source_document": "tender.pdf", "page": 1,
        }]})
        provider = GeminiDocumentExtractor("test-key-is-never-logged", "gemini-test", client=client)
        requirements = TenderRequirementExtractor(provider, object()).extract("tender.pdf", b"%PDF-1.7 fixture")
        self.assertEqual(requirements[0].rule["field"], "annual_turnover")

    def test_tender_provider_errors_are_wrapped_for_demo_fallback(self):
        class BrokenModels:
            def generate_content(self, **kwargs):
                raise RuntimeError("503 UNAVAILABLE")

        class BrokenClient:
            models = BrokenModels()

        provider = GeminiDocumentExtractor("test-key-is-never-logged", "gemini-test", client=BrokenClient())
        with self.assertRaises(ExtractionError):
            TenderRequirementExtractor(provider, object()).extract("tender.pdf", b"%PDF-1.7 fixture")

    def test_tender_provider_contract_preserves_extraction_only_boundary(self):
        client = CapturingClient({"requirements": [{
            "requirement_id": "FIN-01", "category": "FINANCIAL", "clause_ref": "4.1",
            "text": "Average annual turnover must be at least ₹1 Cr.", "normalized_value": "10000000",
            "mandatory": True, "expected_evidence_type": "AUDITED_FINANCIAL",
            "rule": {"field": "annual_turnover", "operator": ">=", "expected": "1 Cr"},
            "confidence": 0.95, "source_document": "tender.pdf", "page": 4, "bbox": [10, 20, 30, 40],
            "decision": "PASS", "eligibility": True,
        }]})
        provider = GeminiDocumentExtractor("test-key-is-never-logged", "gemini-test", client=client)
        requirements = TenderRequirementExtractor(provider, object()).extract("tender.pdf", b"%PDF-1.7 fixture")
        self.assertEqual(len(requirements), 1)
        self.assertEqual(requirements[0].requirement_id, "FIN-01")
        self.assertEqual(requirements[0].extraction_status, "HIGH")
        self.assertNotIn("decision", requirements[0].__dict__)
        self.assertIn("Never return PASS, FAIL, ELIGIBLE", client.models.prompt)

    @unittest.skipUnless(os.getenv("RUN_GEMINI_INTEGRATION") == "1" and os.getenv("GEMINI_API_KEY"), "Set RUN_GEMINI_INTEGRATION=1 and GEMINI_API_KEY for live Gemini contract test")
    def test_live_gemini_provider_returns_structured_requirements_without_decision_fields(self):
        from pypdf import PdfWriter
        output = io.BytesIO()
        writer = PdfWriter()
        writer.add_blank_page(width=612, height=792)
        writer.write(output)
        provider = GeminiDocumentExtractor(os.environ["GEMINI_API_KEY"], os.getenv("GEMINI_MODEL", "gemini-3.6-flash"))
        requirements = TenderRequirementExtractor(provider, object()).extract("live-contract.pdf", output.getvalue())
        for requirement in requirements:
            self.assertIn(requirement.extraction_status, {"HIGH", "REVIEW"})
            self.assertNotIn(requirement.text.upper(), {"PASS", "FAIL", "ELIGIBLE", "NOT ELIGIBLE"})


if __name__ == "__main__":
    unittest.main()
