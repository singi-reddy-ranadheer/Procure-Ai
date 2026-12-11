import os
import unittest

os.environ["APP_ENV"] = "test"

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


class VendorApiTests(unittest.TestCase):
    def setUp(self):
        repo.vendor_organizations.clear()
        self.client = TestClient(app)

    def test_vendor_profile_is_scoped_to_fixed_development_principal(self):
        response = self.client.get("/api/v1/vendor/me")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["subject"], "dev-vendor-user")
        self.assertEqual(body["role"], "OWNER")
        self.assertEqual(body["organization"]["id"], "00000000-0000-0000-0000-000000000002")

    def test_owner_can_update_vendor_profile_without_touching_government_tenders(self):
        response = self.client.patch(
            "/api/v1/vendor/organization",
            json={"trade_name": "Apex Industrial Systems"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["trade_name"], "Apex Industrial Systems")

        tender = self.client.post("/api/v1/tenders", json={"title": "Government tender"})
        self.assertEqual(tender.status_code, 201)
        self.assertEqual(self.client.get(f"/api/v1/tenders/{tender.json()['id']}").status_code, 200)

    def test_vendor_profile_does_not_expose_officer_decision_or_audit_mutation(self):
        routes = {route.path for route in app.routes}
        self.assertNotIn("/api/v1/vendor/decisions", routes)
        self.assertNotIn("/api/v1/vendor/audit/events", routes)


if __name__ == "__main__":
    unittest.main()
