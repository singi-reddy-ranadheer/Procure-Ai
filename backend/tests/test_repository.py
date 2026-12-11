import os
from pathlib import Path
import unittest

from backend.app.repository import DocumentRecord, InMemoryRepository, PostgresRepository


class RepositoryContractTests(unittest.TestCase):
    def test_in_memory_double_round_trip_preserves_processing_fields(self):
        repository = InMemoryRepository()
        repository.initialize()
        tender = repository.create_tender("Repository contract")
        document = DocumentRecord("doc-1", tender.id, "CA_Certificate.pdf", "a" * 64, 12, 1, "HASHED", "storage/doc-1/file.pdf", "2026-01-01T00:00:00+00:00")
        repository.add_document(document)
        job = repository.create_job(document.id)
        extraction = [{"field": "annual_turnover", "raw_value": "Rs. 1,42,00,000/-", "normalized_value": {"amount": "14200000", "currency": "INR"}, "page": 1, "bbox": [110, 290, 430, 320], "confidence": 0.99, "extractor_version": "mock-extractor/1.0"}]
        evaluation = {"status": "PASS", "reason": "threshold met", "rule": {"field": "annual_turnover"}, "evidence": []}
        repository.save_processing_result(document.id, extraction, evaluation, "READY")
        repository.update_job(job["id"], status="COMPLETED")
        self.assertEqual(repository.get_document(document.id).extraction[0]["bbox"], [110, 290, 430, 320])
        self.assertEqual(repository.get_document(document.id).evaluation["status"], "PASS")
        self.assertEqual(repository.get_job(job["id"])["status"], "COMPLETED")


@unittest.skipUnless(os.getenv("TEST_DATABASE_URL"), "Set TEST_DATABASE_URL to run PostgreSQL persistence tests")
class PostgreSQLPersistenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        schema = str(Path(__file__).parents[1] / "app" / "db_schema.sql")
        cls.repository = PostgresRepository(os.environ["TEST_DATABASE_URL"], schema)
        try:
            cls.repository.initialize()
        except Exception as exc:
            raise unittest.SkipTest(f"PostgreSQL test database unavailable: {exc}") from exc

    def test_data_survives_new_repository_instance(self):
        tender = self.repository.create_tender("PostgreSQL restart persistence")
        document = DocumentRecord("00000000-0000-0000-0000-000000000099", tender.id, "CA_Certificate.pdf", "b" * 64, 12, 1, "HASHED", "storage/restart/file.pdf", "2026-01-01T00:00:00+00:00")
        self.repository.add_document(document)
        job = self.repository.create_job(document.id)
        extraction = [{"field": "annual_turnover", "raw_value": "Rs. 1,42,00,000/-", "normalized_value": {"amount": "14200000", "currency": "INR"}, "page": 1, "bbox": [110, 290, 430, 320], "confidence": 0.99, "extractor_version": "mock-extractor/1.0"}]
        evaluation = {"status": "PASS", "reason": "threshold met", "rule": {"field": "annual_turnover"}, "evidence": []}
        self.repository.save_processing_result(document.id, extraction, evaluation, "READY")
        self.repository.update_job(job["id"], status="COMPLETED")

        restarted_repository = PostgresRepository(os.environ["TEST_DATABASE_URL"], self.repository.schema_path)
        loaded_tender = restarted_repository.get_tender(tender.id)
        loaded_document = restarted_repository.get_document(document.id)
        loaded_job = restarted_repository.get_job(job["id"])
        self.assertEqual(loaded_tender.id, tender.id)
        self.assertEqual(loaded_document.evaluation["status"], "PASS")
        self.assertEqual(loaded_document.extraction[0]["normalized_value"]["amount"], "14200000")
        self.assertEqual(loaded_job["status"], "COMPLETED")


if __name__ == "__main__":
    unittest.main()
