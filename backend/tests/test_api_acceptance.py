import unittest
import os
from pathlib import Path

os.environ["APP_ENV"] = "test"
os.environ["EXTRACTOR_PROVIDER"] = "mock"
os.environ["EXTRACTOR_PROVIDER"] = "mock"

from fastapi.testclient import TestClient

from backend.app.main import app, repo


class ApiAcceptanceTests(unittest.TestCase):
    def setUp(self):
        repo.tenders.clear()
        repo.documents.clear()
        repo.jobs.clear()
        repo.corrigendum_analyses.clear()
        repo.decisions.clear()
        repo.audit_events.clear()
        self.client = TestClient(app)

    def test_ca_certificate_vertical_slice(self):
        tender = self.client.post("/api/v1/tenders", json={"title": "Turnover acceptance"})
        self.assertEqual(tender.status_code, 201)
        tender_id = tender.json()["id"]
        upload = self.client.post(
            f"/api/v1/tenders/{tender_id}/documents",
            files={"file": ("CA_Certificate.pdf", b"%PDF-CA_Certificate fixture", "application/pdf")},
        )
        self.assertEqual(upload.status_code, 201)
        self.assertEqual(len(upload.json()["sha256"]), 64)
        content = self.client.get(f"/api/v1/documents/{upload.json()['id']}/content")
        self.assertEqual(content.status_code, 200)
        self.assertEqual(content.headers["content-type"], "application/pdf")
        self.assertEqual(content.content, b"%PDF-CA_Certificate fixture")
        process = self.client.post(f"/api/v1/tenders/{tender_id}/process")
        self.assertEqual(process.status_code, 200)
        job = self.client.get(f"/api/v1/jobs/{process.json()['id']}")
        self.assertEqual(job.json()["status"], "COMPLETED")
        evidence = self.client.get(f"/api/v1/documents/{upload.json()['id']}/evidence")
        body = evidence.json()
        self.assertEqual(body["evaluation"]["status"], "PASS")
        self.assertEqual(body["evidence"]["raw_value"], "Rs. 1,42,00,000/-")
        self.assertEqual(body["evidence"]["normalized_value"]["amount"], "14200000")
        self.assertEqual(body["evidence"]["page"], 1)
        self.assertEqual(body["evidence"]["bbox"], [110, 290, 430, 320])

    def test_corrupted_stored_document_fails_as_storage_error(self):
        tender = self.client.post("/api/v1/tenders", json={"title": "Storage failure"}).json()
        upload = self.client.post(
            f"/api/v1/tenders/{tender['id']}/documents",
            files={"file": ("CA_Certificate.pdf", b"%PDF-CA_Certificate fixture", "application/pdf")},
        )
        document = repo.get_document(upload.json()["id"])
        Path(document.object_path).write_bytes(b"corrupted after upload")
        process = self.client.post(f"/api/v1/tenders/{tender['id']}/process")
        job = self.client.get(f"/api/v1/jobs/{process.json()['id']}").json()
        self.assertEqual(job["status"], "FAILED")
        self.assertTrue(job["error"].startswith("STORAGE_ERROR:"))
        self.assertEqual(self.client.get(f"/api/v1/documents/{document.id}/evidence").status_code, 409)

    def test_entity_forensics_endpoint_returns_evidence_linked_conflict(self):
        tender = self.client.post("/api/v1/tenders", json={"title": "Entity forensics"}).json()
        upload = self.client.post(
            f"/api/v1/tenders/{tender['id']}/documents",
            files={"file": ("identifiers.pdf", b"%PDF identifiers", "application/pdf")},
        )
        document = repo.get_document(upload.json()["id"])
        document.extraction = [
            {"field": "pan", "raw_value": "ABCDE1234F", "page": 2, "bbox": [10, 20, 50, 30], "confidence": 0.99, "extractor_version": "mock", "source_document": "pan.pdf"},
            {"field": "gstin", "raw_value": "07ZZZZZ9999Z1Z5", "page": 4, "bbox": [12, 22, 60, 32], "confidence": 0.98, "extractor_version": "mock", "source_document": "gst.pdf"},
        ]
        result = self.client.get(f"/api/v1/tenders/{tender['id']}/entity-forensics")
        self.assertEqual(result.status_code, 200)
        body = result.json()
        self.assertEqual(body["status"], "CRITICAL_INCONSISTENCY")
        comparison = next(item for item in body["comparisons"] if item["kind"] == "PAN_GSTIN_LINK")
        self.assertEqual({item["source_document"] for item in comparison["evidence"]}, {"pan.pdf", "gst.pdf"})

    def test_corrigendum_api_preserves_analysis_until_officer_approval(self):
        tender = self.client.post("/api/v1/tenders", json={"title": "Corrigendum API"}).json()
        body = {
            "title": "Turnover threshold increase",
            "original_version_id": "tender-v1",
            "original_requirements": [{"clause_id": "4.2", "title": "Turnover", "text": "Average turnover >= 1 Cr", "category": "QUALIFICATION", "rule_id": "R-17", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "1 Cr"}}],
            "revised_requirements": [{"clause_id": "4.2", "title": "Turnover", "text": "Average turnover >= 2 Cr", "category": "QUALIFICATION", "rule_id": "R-17", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "2 Cr"}}],
            "evaluations": [{
                "id": "eval-a", "bidder_id": "Bidder A", "status": "PASS", "rule_ids": ["R-17"],
                "evidence": {"annual_turnover": {"value": "14200000", "confidence": 0.99, "source": "turnover.pdf"}},
                "result": {"status": "PASS", "rules": {"R-17": {"field": "annual_turnover", "operator": ">=", "expected": "1 Cr"}}},
            }],
        }
        created = self.client.post(f"/api/v1/tenders/{tender['id']}/corrigendums/analyze", json=body)
        self.assertEqual(created.status_code, 201)
        analysis = created.json()
        self.assertEqual(analysis["impact"]["status"], "PENDING_OFFICER_REVIEW")
        self.assertEqual(analysis["impact"]["affected_bidders"][0]["old_status"], "PASS")
        self.assertEqual(analysis["impact"]["affected_bidders"][0]["new_status"], "FAIL")
        approved = self.client.post(f"/api/v1/tenders/{tender['id']}/corrigendums/{analysis['id']}/approve", json={"officer": "Officer 7", "note": "Reviewed clause 4.2 impact"})
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.json()["corrigendum"]["status"], "APPROVED")
        self.assertEqual(approved.json()["original_version"]["requirements"][0]["rule"]["expected"], "1 Cr")
        self.assertEqual(self.client.post(f"/api/v1/tenders/{tender['id']}/corrigendums/{analysis['id']}/approve", json={"officer": "Officer 7", "note": "Duplicate"}).status_code, 409)
        events = self.client.get(f"/api/v1/audit/events?tender_id={tender['id']}")
        self.assertEqual(events.status_code, 200)
        self.assertEqual(self.client.get(f"/api/v1/audit/verify?tender_id={tender['id']}").json()["valid"], True)

    def test_officer_decision_creates_audit_and_rejects_unauthorized_override(self):
        tender = self.client.post("/api/v1/tenders", json={"title": "Decision API"}).json()
        empty_audit = self.client.get(f"/api/v1/audit/verify?tender_id={tender['id']}").json()
        self.assertFalse(empty_audit["valid"])
        self.assertEqual(empty_audit["reason"], "No audit events recorded")
        confirmed = self.client.post("/api/v1/decisions", json={"tender_id": tender["id"], "target_type": "FINDING", "target_id": "finding-1", "action": "CONFIRM", "system_status": "REVIEW", "officer_status": "REVIEW", "officer_id": "officer-1", "role": "PROCUREMENT_OFFICER", "reason": "Reviewed source evidence"})
        self.assertEqual(confirmed.status_code, 201)
        self.assertEqual(self.client.get(f"/api/v1/audit/verify?tender_id={tender['id']}").json()["valid"], True)
        forbidden = self.client.post("/api/v1/decisions", json={"tender_id": tender["id"], "target_type": "FINDING", "target_id": "finding-2", "action": "OVERRIDE", "system_status": "FAIL", "officer_status": "PASS", "officer_id": "auditor-1", "role": "AUDITOR", "reason": "Not authorized"})
        self.assertEqual(forbidden.status_code, 403)
        missing_reason = self.client.post("/api/v1/decisions", json={"tender_id": tender["id"], "target_type": "FINDING", "target_id": "finding-3", "action": "OVERRIDE", "system_status": "FAIL", "officer_status": "PASS", "officer_id": "officer-1", "role": "PROCUREMENT_OFFICER", "reason": ""})
        self.assertEqual(missing_reason.status_code, 403)

    def test_z_demo_reset_returns_a_known_shared_tender_without_claiming_processing(self):
        reset = self.client.post("/api/v1/demo/reset")
        self.assertEqual(reset.status_code, 200)
        self.assertEqual(reset.json()["status"], "RESET")
        self.assertEqual(reset.json()["government_tender"]["status"], "UPLOADED")
        self.assertIn("Government tender ID", reset.json()["next_step"])


if __name__ == "__main__":
    unittest.main()
