import os
import unittest

os.environ["APP_ENV"] = "test"
os.environ["EXTRACTOR_PROVIDER"] = "mock"

from backend.app.config import get_settings
get_settings.cache_clear()
from fastapi.testclient import TestClient

import backend.app.main as main
from backend.app.repository import InMemoryRepository
from backend.app.config import Settings
from backend.app.pipeline import create_extractor

if not isinstance(main.repo, InMemoryRepository):
    main.repo = InMemoryRepository()
if main.settings.app_env != "test":
    main.settings = Settings(app_env="test", extractor_provider="mock")
    main.extractor = create_extractor(main.settings)
app, repo = main.app, main.repo


class VendorTenderPhaseCTests(unittest.TestCase):
    def setUp(self):
        repo.vendor_organizations.clear()
        repo.capabilities.clear()
        repo.vendor_evidence.clear()
        repo.vendor_evidence_versions.clear()
        repo.vendor_evidence_extractions.clear()
        repo.capability_evidence.clear()
        repo.vendor_tenders.clear()
        repo.vendor_tender_requirements.clear()
        repo.vendor_tender_evaluations.clear()
        self.client = TestClient(app)

    def _add_turnover_evidence(self):
        capability = self.client.post("/api/v1/vendor/capabilities", json={
            "category": "FINANCIAL", "name": "Annual turnover FY2025",
        }).json()
        evidence = self.client.post(
            "/api/v1/vendor/evidence",
            data={"document_type": "AUDITED_FINANCIAL", "capability_id": capability["id"]},
            files={"file": ("CA_Certificate.pdf", b"%PDF-CA_Certificate fixture", "application/pdf")},
        ).json()
        return capability, self.client.get(f"/api/v1/vendor/evidence/{evidence['id']}").json()

    def test_real_tender_fixture_flows_to_requirement_matrix_and_deterministic_status(self):
        self._add_turnover_evidence()
        tender = self.client.post(
            "/api/v1/vendor/tenders",
            data={"reference": "GEM/PHASE-C/001", "title": "Turnover tender", "authority": "Test Authority"},
            files={"file": ("tender.pdf", b"%PDF\nREQUIREMENT: FIN-01|FINANCIAL|mandatory|Average turnover must be at least 1 Cr|AUDITED_FINANCIAL|annual_turnover|1 Cr\nREQUIREMENT: CERT-01|CERTIFICATIONS|mandatory|ISO certificate required|ISO_CERTIFICATE", "application/pdf")},
        )
        self.assertEqual(tender.status_code, 201)
        tender_id = tender.json()["id"]
        matrix = self.client.get(f"/api/v1/vendor/tenders/{tender_id}/compliance-matrix")
        self.assertEqual(matrix.status_code, 200)
        body = matrix.json()
        self.assertEqual(body["tender"]["processing_status"], "COMPLETED")
        self.assertEqual(len(body["requirements"]), 2)
        statuses = {item["status"] for item in body["evaluations"]}
        self.assertIn("PASS", statuses)
        self.assertIn("MISSING", statuses)
        self.assertTrue(all(item["status"] in {"PASS", "MISSING", "REVIEW", "EXPIRED", "CONFLICT", "NOT_APPLICABLE"} for item in body["evaluations"]))
        passed = next(item for item in body["evaluations"] if item["status"] == "PASS")
        self.assertIn("DETERMINISTIC_EVALUATED", passed["provenance"])
        self.assertTrue(passed["evidence"])
        requirement_id = passed["requirement_id"]
        investigation = self.client.get(f"/api/v1/vendor/tenders/{tender_id}/requirements/{requirement_id}/investigation")
        self.assertEqual(investigation.status_code, 200)
        self.assertEqual(investigation.json()["evidence"][0]["current_version"]["extractions"][0]["bbox"], [110, 290, 430, 320])

    def test_tender_upload_is_pdf_only_and_malformed_processing_is_explicit(self):
        invalid = self.client.post("/api/v1/vendor/tenders", files={"file": ("tender.docx", b"not pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")})
        self.assertEqual(invalid.status_code, 415)
        uploaded = self.client.post("/api/v1/vendor/tenders", files={"file": ("broken.pdf", b"not pdf", "application/pdf")}).json()
        stored = self.client.get(f"/api/v1/vendor/tenders/{uploaded['id']}").json()
        self.assertEqual(stored["processing_status"], "FAILED")
        self.assertIn("valid PDF header", stored["processing_error"])
        retry = self.client.post(f"/api/v1/vendor/tenders/{uploaded['id']}/retry")
        self.assertEqual(retry.status_code, 200)
        retried = self.client.get(f"/api/v1/vendor/tenders/{uploaded['id']}").json()
        self.assertEqual(retried["processing_status"], "FAILED")

    def test_valid_pdf_without_requirements_is_not_reported_as_success(self):
        uploaded = self.client.post("/api/v1/vendor/tenders", files={"file": ("empty.pdf", b"%PDF-1.7 no requirement text", "application/pdf")}).json()
        stored = self.client.get(f"/api/v1/vendor/tenders/{uploaded['id']}").json()
        self.assertEqual(stored["processing_status"], "FAILED")
        self.assertIn("No tender requirements", stored["processing_error"])

    def test_tender_isolation(self):
        foreign = repo.create_vendor_tender("00000000-0000-0000-0000-000000000099", {
            "reference": "FOREIGN", "title": "Foreign", "authority": "", "filename": "x.pdf", "mime_type": "application/pdf",
            "size": 1, "sha256": "0" * 64, "object_path": "foreign", "processing_status": "COMPLETED", "processing_error": None,
            "created_at": "2026-01-01T00:00:00+00:00", "processed_at": "2026-01-01T00:00:00+00:00",
        })
        self.assertEqual(self.client.get(f"/api/v1/vendor/tenders/{foreign['id']}").status_code, 404)
        self.assertEqual(self.client.get(f"/api/v1/vendor/tenders/{foreign['id']}/compliance-matrix").status_code, 404)

    def test_vendor_tender_can_link_to_one_government_tender_without_duplicate_record(self):
        government = self.client.post("/api/v1/tenders", json={"title": "Shared industrial tender"}).json()
        vendor = self.client.post("/api/v1/vendor/tenders", data={"government_tender_id": government["id"], "reference": "SHARED/001"}, files={"file": ("tender.pdf", b"%PDF\nREQUIREMENT: R1|FINANCIAL|mandatory|Turnover|AUDITED_FINANCIAL|annual_turnover|1 Cr", "application/pdf")})
        self.assertEqual(vendor.status_code, 201)
        self.assertEqual(vendor.json()["government_tender_id"], government["id"])
        self.assertEqual(self.client.get(f"/api/v1/vendor/tenders/{vendor.json()['id']}").json()["lifecycle"], "EVALUATED")
        self.assertEqual(self.client.get(f"/api/v1/tenders/{government['id']}").json()["status"], "EVALUATED")
        links = self.client.get(f"/api/v1/tenders/{government['id']}/vendor-links")
        self.assertEqual(links.status_code, 200)
        self.assertEqual(len(links.json()["vendor_links"]), 1)
        self.assertEqual(links.json()["vendor_links"][0]["vendor_tender_id"], vendor.json()["id"])
        other_government = self.client.post("/api/v1/tenders", json={"title": "Other tender"}).json()
        self.assertEqual(self.client.post(f"/api/v1/vendor/tenders/{vendor.json()['id']}/link-government/{other_government['id']}").status_code, 409)
        self.client.post(f"/api/v1/vendor/tenders/{vendor.json()['id']}/corrigendums", files={"file": ("corrigendum.pdf", b"%PDF\nCORRIGENDUM: R1|THRESHOLD_CHANGED|Turnover|Turnover at least 2 Cr|annual_turnover|>=|2 Cr", "application/pdf")})
        self.assertEqual(self.client.get(f"/api/v1/vendor/tenders/{vendor.json()['id']}").json()["lifecycle"], "CORRIGENDUM_UPDATED")
        vendor_after = self.client.get(f"/api/v1/vendor/tenders/{vendor.json()['id']}").json()
        government_after = self.client.get(f"/api/v1/tenders/{government['id']}").json()
        self.assertEqual(vendor_after["version"], "2.0")
        self.assertEqual(government_after["status"], "CORRIGENDUM_UPDATED")
        self.assertEqual(government_after["version"], vendor_after["version"])


if __name__ == "__main__":
    unittest.main()
