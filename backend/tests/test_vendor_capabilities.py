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
from backend.app.vendor_capability import lifecycle_for_dates


class VendorCapabilityApiTests(unittest.TestCase):
    def setUp(self):
        repo.vendor_organizations.clear()
        repo.capabilities.clear()
        repo.vendor_evidence.clear()
        repo.vendor_evidence_versions.clear()
        repo.vendor_evidence_extractions.clear()
        repo.capability_evidence.clear()
        self.client = TestClient(app)

    def test_capability_crud_and_evidence_relationship(self):
        capability = self.client.post("/api/v1/vendor/capabilities", json={
            "category": "FINANCIAL", "name": "Annual turnover FY2025", "attributes": {"financial_year": "2025"},
        })
        self.assertEqual(capability.status_code, 201)
        capability_id = capability.json()["id"]

        updated = self.client.patch(f"/api/v1/vendor/capabilities/{capability_id}", json={"name": "Annual turnover FY2025 audited"})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["name"], "Annual turnover FY2025 audited")

        evidence = self.client.post(
            "/api/v1/vendor/evidence",
            data={"document_type": "AUDITED_FINANCIAL", "capability_id": capability_id, "expiry_date": "2026-09-15"},
            files={"file": ("CA_Certificate.pdf", b"%PDF-CA_Certificate fixture", "application/pdf")},
        )
        self.assertEqual(evidence.status_code, 201)
        body = evidence.json()
        self.assertEqual(body["processing_status"], "PROCESSING")
        body = self.client.get(f"/api/v1/vendor/evidence/{body['id']}").json()
        self.assertEqual(body["processing_status"], "COMPLETED")
        self.assertEqual(body["lifecycle_status"], "EXPIRING_SOON")
        self.assertEqual(len(body["sha256"]), 64)
        self.assertEqual(body["current_version"]["extractions"][0]["field"], "annual_turnover")
        self.assertEqual(body["current_version"]["extractions"][0]["bbox"], [110, 290, 430, 320])
        self.assertEqual(body["capability_ids"], [capability_id])

        listed = self.client.get("/api/v1/vendor/capabilities").json()
        self.assertEqual(len(listed), 1)
        self.assertEqual(len(listed[0]["evidence"]), 1)

    def test_replacement_preserves_previous_version_and_changes_current_hash(self):
        uploaded = self.client.post(
            "/api/v1/vendor/evidence",
            data={"document_type": "CERTIFICATE"},
            files={"file": ("old.pdf", b"%PDF-old", "application/pdf")},
        ).json()
        old_hash = uploaded["sha256"]
        replaced = self.client.post(
            f"/api/v1/vendor/evidence/{uploaded['id']}/replace",
            data={"expiry_date": "2030-01-01"},
            files={"file": ("new.pdf", b"%PDF-new", "application/pdf")},
        )
        self.assertEqual(replaced.status_code, 201)
        body = self.client.get(f"/api/v1/vendor/evidence/{uploaded['id']}").json()
        self.assertNotEqual(body["sha256"], old_hash)
        self.assertEqual(len(body["versions"]), 2)
        self.assertEqual(sum(1 for version in body["versions"] if version["is_current"]), 1)
        self.assertEqual(body["lifecycle_status"], "VALID")

    def test_pdf_only_and_organization_scope(self):
        invalid = self.client.post(
            "/api/v1/vendor/evidence",
            files={"file": ("certificate.docx", b"not a pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        )
        self.assertEqual(invalid.status_code, 415)

        other_org_capability = repo.create_capability("00000000-0000-0000-0000-000000000099", "IDENTITY", "Other organization", {})
        self.assertEqual(self.client.patch(f"/api/v1/vendor/capabilities/{other_org_capability['id']}", json={"name": "No access"}).status_code, 404)

    def test_malformed_pdf_is_a_processing_failure_not_fake_success(self):
        uploaded = self.client.post(
            "/api/v1/vendor/evidence",
            files={"file": ("broken.pdf", b"not actually a PDF", "application/pdf")},
        ).json()
        result = self.client.get(f"/api/v1/vendor/evidence/{uploaded['id']}").json()
        self.assertEqual(result["processing_status"], "FAILED")
        self.assertEqual(result["lifecycle_status"], "INVALID")
        self.assertIn("valid PDF header", result["processing_error"])

    def test_lifecycle_calculation_is_deterministic_and_separate_from_compliance(self):
        self.assertEqual(lifecycle_for_dates(None, "2026-08-29"), "EXPIRED")
        self.assertEqual(lifecycle_for_dates(None, "2026-09-15"), "EXPIRING_SOON")
        self.assertEqual(lifecycle_for_dates(None, "2030-01-01"), "VALID")
        self.assertEqual(lifecycle_for_dates("2026-09-01", "2026-08-01"), "INVALID")


if __name__ == "__main__":
    unittest.main()
