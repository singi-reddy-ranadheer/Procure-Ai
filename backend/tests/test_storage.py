from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from backend.app.storage import LocalObjectStorage, MissingObjectError, StorageError, StorageIntegrityError


class LocalStorageTests(unittest.TestCase):
    def test_upload_and_retrieve_after_new_storage_instance(self):
        content = b"%PDF-1.7\nrealistic stored certificate\n%%EOF"
        with TemporaryDirectory() as directory:
            root = Path(directory)
            first_storage = LocalObjectStorage(root)
            object_path = first_storage.put("document-1", "CA Certificate.pdf", content)
            digest = first_storage.sha256(content)

            restarted_storage = LocalObjectStorage(root)
            self.assertEqual(restarted_storage.read(object_path, digest), content)
            self.assertTrue(Path(object_path).is_file())
            self.assertIn("CA_Certificate.pdf", object_path)

    def test_missing_object_has_clear_storage_error(self):
        with TemporaryDirectory() as directory:
            storage = LocalObjectStorage(Path(directory))
            with self.assertRaisesRegex(MissingObjectError, "missing"):
                storage.read(str(Path(directory) / "not-there.pdf"), "a" * 64)

    def test_hash_mismatch_is_detected_on_read(self):
        with TemporaryDirectory() as directory:
            storage = LocalObjectStorage(Path(directory))
            object_path = storage.put("document-2", "certificate.pdf", b"original")
            Path(object_path).write_bytes(b"corrupted")
            with self.assertRaisesRegex(StorageIntegrityError, "hash mismatch"):
                storage.read(object_path, storage.sha256(b"original"))

    def test_paths_cannot_escape_storage_root(self):
        with TemporaryDirectory() as directory:
            storage = LocalObjectStorage(Path(directory))
            with self.assertRaisesRegex(StorageError, "escapes"):
                storage.read(str(Path(directory).parent / "outside.pdf"), "a" * 64)


if __name__ == "__main__":
    unittest.main()
