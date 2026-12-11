import os
import unittest

os.environ["APP_ENV"] = "test"
os.environ["EXTRACTOR_PROVIDER"] = "mock"

from backend.app.config import Settings, get_settings
get_settings.cache_clear()
from backend.app.pipeline import create_extractor
import backend.app.main as main
from backend.app.repository import InMemoryRepository

if not isinstance(main.repo, InMemoryRepository):
    main.repo = InMemoryRepository()
if main.settings.app_env != "test":
    main.settings = Settings(app_env="test", extractor_provider="mock")
    main.extractor = create_extractor(main.settings)
app, repo = main.app, main.repo
from fastapi.testclient import TestClient


class VendorCorrigendumTests(unittest.TestCase):
    def setUp(self):
        for collection in (repo.vendor_organizations, repo.capabilities, repo.vendor_evidence, repo.vendor_evidence_versions, repo.vendor_evidence_extractions, repo.capability_evidence, repo.vendor_tenders, repo.vendor_tender_requirements, repo.vendor_tender_evaluations, repo.vendor_corrigendums, repo.vendor_corrigendum_changes, repo.vendor_corrigendum_evaluations):
            collection.clear()
        self.client = TestClient(app)

    def _create_tender(self):
        capability = self.client.post("/api/v1/vendor/capabilities", json={"category": "FINANCIAL", "name": "Annual turnover"}).json()
        evidence = self.client.post("/api/v1/vendor/evidence", data={"document_type": "AUDITED_FINANCIAL", "capability_id": capability["id"]}, files={"file": ("CA_Certificate.pdf", b"%PDF-CA_Certificate", "application/pdf")}).json()
        self.client.get(f"/api/v1/vendor/evidence/{evidence['id']}")
        tender = self.client.post("/api/v1/vendor/tenders", files={"file": ("tender.pdf", b"%PDF\nREQUIREMENT: FIN-01|FINANCIAL|mandatory|Turnover at least 1 Cr|AUDITED_FINANCIAL|annual_turnover|1 Cr", "application/pdf")}).json()
        self.client.get(f"/api/v1/vendor/tenders/{tender['id']}/compliance-matrix")
        return tender

    def test_corrigendum_selectively_re_evaluates_and_preserves_before_snapshot(self):
        tender = self._create_tender()
        before_matrix = self.client.get(f"/api/v1/vendor/tenders/{tender['id']}/compliance-matrix").json()
        requirement_id = before_matrix["requirements"][0]["id"]
        self.assertEqual(before_matrix["evaluations"][0]["status"], "PASS")
        corrigendum = self.client.post(f"/api/v1/vendor/tenders/{tender['id']}/corrigendums", files={"file": ("corrigendum.pdf", b"%PDF\nCORRIGENDUM: FIN-01|THRESHOLD_CHANGED|Turnover at least 1 Cr|Turnover at least 2 Cr|annual_turnover|>=|2 Cr", "application/pdf")}).json()
        detail = self.client.get(f"/api/v1/vendor/tenders/{tender['id']}/corrigendums/{corrigendum['id']}").json()
        change = detail["changes"][0]
        self.assertEqual(detail["corrigendum"]["processing_status"], "COMPLETED")
        self.assertEqual(change["affected_requirement_id"], requirement_id)
        self.assertEqual(change["before_evaluation"]["status"], "PASS")
        self.assertEqual(change["after_evaluation"]["status"], "MISSING")
        self.assertTrue(change["requires_recalculation"])
        self.assertTrue(change["affected_evidence"])
        current = self.client.get(f"/api/v1/vendor/tenders/{tender['id']}/compliance-matrix").json()
        self.assertEqual(current["evaluations"][0]["status"], "MISSING")
        intelligence = self.client.get(f"/api/v1/vendor/tenders/{tender['id']}/intelligence")
        self.assertEqual(intelligence.status_code, 200)
        self.assertEqual(intelligence.json()["readiness"]["status"], "ACTION_REQUIRED")
        self.assertEqual(repo.vendor_tender_evaluations[tender["id"]][0]["status"], "PASS")

        acknowledged = self.client.post(f"/api/v1/vendor/tenders/{tender['id']}/corrigendums/{corrigendum['id']}/acknowledge", json={"note": "Reviewed impact"})
        self.assertEqual(acknowledged.status_code, 200)
        self.assertEqual(acknowledged.json()["acknowledged_by"], "dev-vendor-user")

    def test_corrigendum_upload_and_detail_are_tenant_scoped(self):
        tender = self._create_tender()
        foreign_tender = repo.create_vendor_tender("00000000-0000-0000-0000-000000000099", {"reference": "F", "title": "F", "authority": "", "filename": "tender.pdf", "mime_type": "application/pdf", "size": 1, "sha256": "a" * 64, "object_path": "foreign", "processing_status": "COMPLETED", "processing_error": None, "created_at": "2026-01-01T00:00:00+00:00", "processed_at": "2026-01-01T00:00:00+00:00"})
        self.assertEqual(self.client.get(f"/api/v1/vendor/tenders/{foreign_tender['id']}/corrigendums").status_code, 404)
        self.assertEqual(self.client.post(f"/api/v1/vendor/tenders/{foreign_tender['id']}/corrigendums", files={"file": ("x.pdf", b"%PDF", "application/pdf")}).status_code, 404)

    def test_added_requirement_enters_current_matrix_without_rewriting_original_evaluations(self):
        tender = self._create_tender()
        corrigendum = self.client.post(f"/api/v1/vendor/tenders/{tender['id']}/corrigendums", files={"file": ("add.pdf", b"%PDF\nCORRIGENDUM: TECH-02|REQUIREMENT_ADDED||ISO certificate required|ISO_CERTIFICATE|certificate_number|EXISTS", "application/pdf")}).json()
        detail = self.client.get(f"/api/v1/vendor/tenders/{tender['id']}/corrigendums/{corrigendum['id']}").json()
        self.assertIsNotNone(detail["changes"][0]["affected_requirement_id"])
        self.assertEqual(detail["changes"][0]["before_evaluation"]["status"], "NOT_APPLICABLE")
        matrix = self.client.get(f"/api/v1/vendor/tenders/{tender['id']}/compliance-matrix").json()
        self.assertEqual(len(matrix["requirements"]), 2)
        self.assertIn("MISSING", {item["status"] for item in matrix["evaluations"]})


if __name__ == "__main__":
    unittest.main()
