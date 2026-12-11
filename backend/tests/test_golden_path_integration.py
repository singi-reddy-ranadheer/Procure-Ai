import os
import unittest

os.environ["APP_ENV"] = "test"
os.environ["EXTRACTOR_PROVIDER"] = "mock"

from backend.app.config import Settings, get_settings
get_settings.cache_clear()
import backend.app.main as main
from backend.app.pipeline import create_extractor
from backend.app.repository import InMemoryRepository

if not isinstance(main.repo, InMemoryRepository):
    main.repo = InMemoryRepository()
main.settings = Settings(app_env="test", extractor_provider="mock")
main.extractor = create_extractor(main.settings)
from fastapi.testclient import TestClient


class GoldenPathIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(main.app)
        self.client.post("/api/v1/demo/reset")

    def request(self, method: str, path: str, expected: int = 200, **kwargs):
        response = self.client.request(method, path, **kwargs)
        self.assertEqual(response.status_code, expected, response.text)
        return response.json()

    def test_vendor_and_government_share_one_tender_through_corrigendum_and_audit(self):
        government = self.request("POST", "/api/v1/tenders", 201, json={"title": "Shared industrial tender"})
        capability = self.request("POST", "/api/v1/vendor/capabilities", 201, json={"category": "FINANCIAL", "name": "Annual turnover"})
        evidence = self.request("POST", "/api/v1/vendor/evidence", 201, data={"document_type": "AUDITED_FINANCIAL", "capability_id": capability["id"]}, files={"file": ("CA_Certificate.pdf", b"%PDF-CA_Certificate", "application/pdf")})
        self.request("GET", f"/api/v1/vendor/evidence/{evidence['id']}")
        vendor = self.request("POST", "/api/v1/vendor/tenders", 201, data={"government_tender_id": government["id"], "reference": "SHARED/001", "title": "Shared industrial tender"}, files={"file": ("tender.pdf", b"%PDF\nREQUIREMENT: FIN-01|FINANCIAL|mandatory|Turnover at least 1 Cr|AUDITED_FINANCIAL|annual_turnover|1 Cr", "application/pdf")})
        vendor_id = vendor["id"]
        matrix_before = self.request("GET", f"/api/v1/vendor/tenders/{vendor_id}/compliance-matrix")
        self.assertEqual(matrix_before["tender"]["government_tender_id"], government["id"])
        self.assertEqual(matrix_before["evaluations"][0]["status"], "PASS")
        self.assertEqual(self.request("GET", f"/api/v1/tenders/{government['id']}")["status"], "EVALUATED")

        corrigendum = self.request("POST", f"/api/v1/vendor/tenders/{vendor_id}/corrigendums", 201, files={"file": ("corrigendum.pdf", b"%PDF\nCORRIGENDUM: FIN-01|THRESHOLD_CHANGED|Turnover at least 1 Cr|Turnover at least 2 Cr|annual_turnover|>=|2 Cr", "application/pdf")})
        detail = self.request("GET", f"/api/v1/vendor/tenders/{vendor_id}/corrigendums/{corrigendum['id']}")
        self.assertEqual(detail["changes"][0]["before_evaluation"]["status"], "PASS")
        self.assertEqual(detail["changes"][0]["after_evaluation"]["status"], "MISSING")
        self.request("POST", f"/api/v1/vendor/tenders/{vendor_id}/corrigendums/{corrigendum['id']}/acknowledge", json={"note": "Reviewed"})
        vendor_after = self.request("GET", f"/api/v1/vendor/tenders/{vendor_id}")
        government_after = self.request("GET", f"/api/v1/tenders/{government['id']}")
        self.assertEqual(vendor_after["lifecycle"], "CORRIGENDUM_UPDATED")
        self.assertEqual(vendor_after["version"], government_after["version"])
        self.assertEqual(government_after["status"], "CORRIGENDUM_UPDATED")

        government_document = self.request("POST", f"/api/v1/tenders/{government['id']}/documents", 201, files={"file": ("CA_Certificate.pdf", b"%PDF-CA_Certificate", "application/pdf")})
        job = self.request("POST", f"/api/v1/tenders/{government['id']}/process")
        if job["status"] != "COMPLETED":
            job = self.request("GET", f"/api/v1/jobs/{job['id']}")
        self.assertEqual(job["status"], "COMPLETED")
        self.assertIsNotNone(self.request("GET", f"/api/v1/documents/{government_document['id']}/evidence")["evidence"])
        self.assertIn("status", self.request("GET", f"/api/v1/tenders/{government['id']}/entity-forensics"))

        requirement = {"clause_id": "4.1", "title": "Turnover", "category": "FINANCIAL", "text": "Turnover", "rule_id": "R1", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "1 Cr"}}
        revised = {**requirement, "text": "Turnover at least 2 Cr", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "2 Cr"}}
        analysis = self.request("POST", f"/api/v1/tenders/{government['id']}/corrigendums/analyze", 201, json={"title": "Government corrigendum", "original_version_id": government["id"] + "-v1", "original_requirements": [requirement], "revised_requirements": [revised], "evaluations": [{"id": "e1", "bidder_id": "b1", "status": "PASS", "rule_ids": ["R1"], "evidence": {"annual_turnover": {"value": "14200000", "confidence": 0.99, "source": "CA_Certificate.pdf"}}, "result": {"status": "PASS"}}]})
        self.request("POST", f"/api/v1/tenders/{government['id']}/corrigendums/{analysis['id']}/approve", json={"officer": "Demo Officer", "note": "Reviewed"})
        self.assertEqual(self.client.post(f"/api/v1/tenders/{government['id']}/corrigendums/{analysis['id']}/approve", json={"officer": "Demo Officer", "note": "Duplicate"}).status_code, 409)
        events = self.request("GET", f"/api/v1/audit/events?tender_id={government['id']}")
        self.assertTrue(events)
        self.assertTrue(self.request("GET", f"/api/v1/audit/verify?tender_id={government['id']}")["valid"])
        self.assertEqual(self.client.post("/api/v1/decisions", json={"tender_id": government["id"], "target_type": "FINDING", "target_id": "x", "action": "OVERRIDE", "system_status": "FAIL", "officer_status": "PASS", "officer_id": "auditor", "role": "AUDITOR", "reason": "x"}).status_code, 403)


if __name__ == "__main__":
    unittest.main()
