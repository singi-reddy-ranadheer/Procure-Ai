import os
import unittest
from pathlib import Path

from backend.app.repository import PostgresRepository
from backend.app.vendor_repository import VendorOrganization


@unittest.skipUnless(os.getenv("RUN_POSTGRES_TESTS") == "1", "Set RUN_POSTGRES_TESTS=1 with a live PostgreSQL instance")
class VendorPostgresIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.org_a = "00000000-0000-0000-0000-0000000000a1"
        cls.org_b = "00000000-0000-0000-0000-0000000000b1"
        cls.repo = PostgresRepository(os.getenv("DATABASE_URL", "postgresql://procureai:procureai@localhost:5432/procureai"), str(Path(__file__).parents[1] / "app" / "db_schema.sql"))
        try:
            cls.repo.initialize()
        except Exception as exc:
            raise unittest.SkipTest(f"PostgreSQL unavailable: {exc}") from exc

    def setUp(self):
        with self.repo._connect() as connection:
            connection.execute("DELETE FROM vendor_tender_evaluations WHERE organization_id IN (%s, %s)", (self.org_a, self.org_b))
            connection.execute("DELETE FROM vendor_tender_requirements WHERE organization_id IN (%s, %s)", (self.org_a, self.org_b))
            connection.execute("DELETE FROM vendor_tenders WHERE organization_id IN (%s, %s)", (self.org_a, self.org_b))
            connection.execute("DELETE FROM vendor_capability_evidence WHERE organization_id IN (%s, %s)", (self.org_a, self.org_b))
            connection.execute("DELETE FROM vendor_evidence_extractions WHERE evidence_version_id IN (SELECT id FROM vendor_evidence_versions WHERE evidence_id IN (SELECT id FROM vendor_evidence WHERE organization_id IN (%s, %s)))", (self.org_a, self.org_b))
            connection.execute("DELETE FROM vendor_evidence_versions WHERE evidence_id IN (SELECT id FROM vendor_evidence WHERE organization_id IN (%s, %s))", (self.org_a, self.org_b))
            connection.execute("DELETE FROM vendor_evidence WHERE organization_id IN (%s, %s)", (self.org_a, self.org_b))
            connection.execute("DELETE FROM vendor_capabilities WHERE organization_id IN (%s, %s)", (self.org_a, self.org_b))
            connection.execute("DELETE FROM vendor_organizations WHERE id IN (%s, %s)", (self.org_a, self.org_b))
            connection.commit()
        for organization_id in (self.org_a, self.org_b):
            self.repo.upsert_vendor_organization(VendorOrganization(organization_id, f"Org {organization_id[-2:]}", "", "", "", "", "", "", "2026-01-01T00:00:00+00:00"))

    def test_tender_requirements_evaluations_and_evidence_relationships_are_persisted_and_scoped(self):
        capability = self.repo.create_capability(self.org_a, "FINANCIAL", "Annual turnover", {})
        evidence = self.repo.create_vendor_evidence(self.org_a, {"document_type": "AUDITED_FINANCIAL", "filename": "turnover.pdf", "mime_type": "application/pdf", "size": 10, "sha256": "a" * 64, "object_path": "vendor/a/turnover.pdf", "uploaded_at": "2026-01-01T00:00:00+00:00"})
        self.assertTrue(self.repo.link_capability_evidence(self.org_a, capability["id"], evidence["id"]))
        self.assertEqual(len(self.repo.list_capability_evidence(self.org_a, capability["id"])), 1)
        self.assertEqual(self.repo.list_capability_evidence(self.org_b, capability["id"]), [])

        tender = self.repo.create_vendor_tender(self.org_a, {"reference": "PG/001", "title": "Persistent tender", "authority": "Authority", "filename": "tender.pdf", "mime_type": "application/pdf", "size": 10, "sha256": "b" * 64, "object_path": "vendor/a/tender.pdf", "processing_status": "COMPLETED", "processing_error": None, "created_at": "2026-01-01T00:00:00+00:00", "processed_at": "2026-01-01T00:00:00+00:00"})
        requirements = self.repo.save_vendor_requirements(self.org_a, tender["id"], [{"requirement_key": "FIN-01", "category": "FINANCIAL", "clause_ref": "4.1", "text": "Turnover", "normalized_value": "10000000", "mandatory": True, "expected_evidence_type": "AUDITED_FINANCIAL", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "1 Cr"}, "confidence": 0.99, "extraction_status": "HIGH", "source_document": "tender.pdf", "page": 4, "bbox": None}])
        self.repo.save_vendor_evaluations(self.org_a, tender["id"], [{"requirement_id": requirements[0]["id"], "status": "PASS", "required_value": "1 Cr", "vendor_value": {"raw_value": "₹1.42 Cr"}, "rule": requirements[0]["rule"], "evidence": [{"evidence_id": evidence["id"]}], "explanation": "Rule passed", "provenance": ["AI_EXTRACTED", "DETERMINISTIC_EVALUATED"]}])
        matrix = self.repo.get_vendor_matrix(self.org_a, tender["id"])
        self.assertEqual(matrix["requirements"][0]["clause_ref"], "4.1")
        self.assertEqual(matrix["evaluations"][0]["status"], "PASS")
        self.assertIsNone(self.repo.get_vendor_tender(self.org_b, tender["id"]))
        self.assertIsNone(self.repo.get_vendor_matrix(self.org_b, tender["id"]))


if __name__ == "__main__":
    unittest.main()
