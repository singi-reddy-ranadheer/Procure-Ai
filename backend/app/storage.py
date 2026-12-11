from __future__ import annotations

from hashlib import sha256
import hmac
from pathlib import Path
import re
from typing import Protocol


class StorageError(RuntimeError):
    """Base error for object-storage failures, distinct from extraction errors."""


class MissingObjectError(StorageError):
    pass


class StorageIntegrityError(StorageError):
    pass


class ObjectStorage(Protocol):
    def put(self, object_id: str, filename: str, content: bytes) -> str: ...
    def read(self, object_path: str, expected_sha256: str) -> bytes: ...


class LocalObjectStorage:
    """Filesystem implementation with path containment and read-time hash checks."""

    def __init__(self, root: Path):
        self.root = root.resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def put(self, object_id: str, filename: str, content: bytes) -> str:
        safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", Path(filename).name)
        path = self._contained_path(self.root / object_id / safe_name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        return str(path)

    def read(self, object_path: str, expected_sha256: str) -> bytes:
        path = self._contained_path(Path(object_path))
        if not path.is_file():
            raise MissingObjectError(f"Stored document is missing: {path}")
        content = path.read_bytes()
        actual_sha256 = self.sha256(content)
        if not hmac.compare_digest(actual_sha256.lower(), expected_sha256.strip().lower()):
            raise StorageIntegrityError(
                f"Stored document hash mismatch: expected {expected_sha256}, got {actual_sha256}"
            )
        return content

    def _contained_path(self, path: Path) -> Path:
        resolved = path.resolve()
        try:
            resolved.relative_to(self.root)
        except ValueError as exc:
            raise StorageError("Object path escapes the configured storage root") from exc
        return resolved

    @staticmethod
    def sha256(content: bytes) -> str:
        return sha256(content).hexdigest()
