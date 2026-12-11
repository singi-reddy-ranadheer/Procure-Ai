from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
from threading import Lock
from typing import Any, Protocol
from uuid import UUID, uuid4

from backend.app.vendor_repository import VendorOrganization


ORGANIZATION_ID = "00000000-0000-0000-0000-000000000001"


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class Tender:
    id: str
    title: str
    created_at: str
    documents: list[str] = field(default_factory=list)


@dataclass
class DocumentRecord:
    id: str
    tender_id: str
    filename: str
    sha256: str
    size: int
    pages: int
    state: str
    object_path: str
    created_at: str
    extraction: list[dict] = field(default_factory=list)
    evaluation: dict = field(default_factory=dict)


class Repository(Protocol):
    def initialize(self) -> None: ...
    def create_tender(self, title: str) -> Tender: ...
    def get_tender(self, tender_id: str) -> Tender | None: ...
    def add_document(self, record: DocumentRecord) -> None: ...
    def get_document(self, document_id: str) -> DocumentRecord | None: ...
    def get_tender_documents(self, tender_id: str) -> list[DocumentRecord]: ...
    def create_job(self, document_id: str) -> dict: ...
    def get_job(self, job_id: str) -> dict | None: ...
    def update_job(self, job_id: str, *, status: str, error: str | None = None) -> None: ...
    def save_processing_result(self, document_id: str, extraction: list[dict], evaluation: dict, state: str) -> None: ...
    def save_corrigendum_analysis(self, tender_id: str, analysis_id: str, payload: dict) -> None: ...
    def list_corrigendum_analyses(self, tender_id: str) -> list[dict]: ...
    def update_corrigendum_analysis(self, tender_id: str, analysis_id: str, payload: dict) -> None: ...
    def save_decision(self, decision: dict) -> None: ...
    def list_decisions(self, tender_id: str, target_type: str | None = None, target_id: str | None = None) -> list[dict]: ...
    def append_audit_event(self, tender_id: str, event: dict) -> None: ...
    def list_audit_events(self, tender_id: str) -> list[dict]: ...
    def get_vendor_organization(self, organization_id: str) -> VendorOrganization | None: ...
    def upsert_vendor_organization(self, organization: VendorOrganization) -> VendorOrganization: ...
    def create_capability(self, organization_id: str, category: str, name: str, attributes: dict) -> dict: ...
    def list_capabilities(self, organization_id: str) -> list[dict]: ...
    def get_capability(self, organization_id: str, capability_id: str) -> dict | None: ...
    def update_capability(self, organization_id: str, capability_id: str, values: dict) -> dict | None: ...
    def create_vendor_evidence(self, organization_id: str, values: dict) -> dict: ...
    def get_vendor_evidence(self, organization_id: str, evidence_id: str) -> dict | None: ...
    def list_vendor_evidence(self, organization_id: str) -> list[dict]: ...
    def create_vendor_evidence_version(self, organization_id: str, evidence_id: str, values: dict) -> dict | None: ...
    def link_capability_evidence(self, organization_id: str, capability_id: str, evidence_id: str) -> bool: ...
    def list_capability_evidence(self, organization_id: str, capability_id: str) -> list[dict]: ...
    def save_vendor_extractions(self, organization_id: str, evidence_id: str, version_id: str, extractions: list[dict], lifecycle: str) -> None: ...
    def update_vendor_processing(self, organization_id: str, evidence_id: str, version_id: str, lifecycle: str, processing_status: str, error: str | None = None) -> None: ...
    def create_vendor_tender(self, organization_id: str, values: dict) -> dict: ...
    def get_vendor_tender(self, organization_id: str, tender_id: str) -> dict | None: ...
    def list_vendor_tenders(self, organization_id: str) -> list[dict]: ...
    def update_vendor_tender_processing(self, organization_id: str, tender_id: str, status: str, error: str | None = None) -> None: ...
    def save_vendor_requirements(self, organization_id: str, tender_id: str, requirements: list[dict]) -> list[dict]: ...
    def save_vendor_evaluations(self, organization_id: str, tender_id: str, evaluations: list[dict]) -> None: ...
    def get_vendor_matrix(self, organization_id: str, tender_id: str) -> dict | None: ...
    def link_vendor_tender_to_government(self, organization_id: str, tender_id: str, government_tender_id: str) -> dict | None: ...
    def list_vendor_tender_links(self, government_tender_id: str) -> list[dict]: ...
    def create_vendor_corrigendum(self, organization_id: str, tender_id: str, values: dict) -> dict: ...
    def get_vendor_corrigendum(self, organization_id: str, corrigendum_id: str) -> dict | None: ...
    def list_vendor_corrigendums(self, organization_id: str, tender_id: str) -> list[dict]: ...
    def update_vendor_corrigendum_processing(self, organization_id: str, corrigendum_id: str, status: str, error: str | None = None) -> None: ...
    def save_vendor_corrigendum_changes(self, organization_id: str, corrigendum_id: str, tender_id: str, changes: list[dict]) -> list[dict]: ...
    def save_vendor_corrigendum_evaluations(self, organization_id: str, corrigendum_id: str, tender_id: str, evaluations: list[dict]) -> None: ...
    def get_vendor_corrigendum_changes(self, organization_id: str, corrigendum_id: str) -> list[dict]: ...
    def get_vendor_corrigendum_evaluations(self, organization_id: str, corrigendum_id: str) -> list[dict]: ...
    def acknowledge_vendor_corrigendum(self, organization_id: str, corrigendum_id: str, subject: str, note: str) -> dict | None: ...


class InMemoryRepository:
    """Small isolated test double; production uses PostgresRepository."""

    def __init__(self):
        self._lock = Lock()
        self.tenders: dict[str, Tender] = {}
        self.documents: dict[str, DocumentRecord] = {}
        self.jobs: dict[str, dict] = {}
        self.corrigendum_analyses: dict[str, list[dict]] = {}
        self.decisions: dict[str, list[dict]] = {}
        self.audit_events: dict[str, list[dict]] = {}
        self.vendor_organizations: dict[str, VendorOrganization] = {}
        self.capabilities: dict[str, dict] = {}
        self.vendor_evidence: dict[str, dict] = {}
        self.vendor_evidence_versions: dict[str, list[dict]] = {}
        self.vendor_evidence_extractions: dict[str, list[dict]] = {}
        self.capability_evidence: set[tuple[str, str, str]] = set()
        self.vendor_tenders: dict[str, dict] = {}
        self.vendor_tender_requirements: dict[str, list[dict]] = {}
        self.vendor_tender_evaluations: dict[str, list[dict]] = {}
        self.vendor_corrigendums: dict[str, dict] = {}
        self.vendor_corrigendum_changes: dict[str, list[dict]] = {}
        self.vendor_corrigendum_evaluations: dict[str, list[dict]] = {}

    def initialize(self) -> None:
        return None

    def create_tender(self, title: str) -> Tender:
        tender = Tender(str(uuid4()), title, now())
        with self._lock:
            self.tenders[tender.id] = tender
        return tender

    def get_tender(self, tender_id: str) -> Tender | None:
        return self.tenders.get(tender_id)

    def add_document(self, record: DocumentRecord) -> None:
        with self._lock:
            self.documents[record.id] = record
            tender = self.tenders.get(record.tender_id)
            if tender and record.id not in tender.documents:
                tender.documents.append(record.id)

    def get_document(self, document_id: str) -> DocumentRecord | None:
        return self.documents.get(document_id)

    def get_tender_documents(self, tender_id: str) -> list[DocumentRecord]:
        return [document for document in self.documents.values() if document.tender_id == tender_id]

    def create_job(self, document_id: str) -> dict:
        job = {"id": str(uuid4()), "document_id": document_id, "status": "QUEUED", "created_at": now(), "error": None}
        with self._lock:
            self.jobs[job["id"]] = job
        return job

    def get_job(self, job_id: str) -> dict | None:
        return self.jobs.get(job_id)

    def update_job(self, job_id: str, *, status: str, error: str | None = None) -> None:
        self.jobs[job_id].update(status=status, error=error)

    def save_processing_result(self, document_id: str, extraction: list[dict], evaluation: dict, state: str) -> None:
        record = self.documents[document_id]
        record.extraction = extraction
        record.evaluation = evaluation
        record.state = state

    def save_corrigendum_analysis(self, tender_id: str, analysis_id: str, payload: dict) -> None:
        self.corrigendum_analyses.setdefault(tender_id, []).append({"id": analysis_id, **payload})

    def list_corrigendum_analyses(self, tender_id: str) -> list[dict]:
        return list(self.corrigendum_analyses.get(tender_id, []))

    def update_corrigendum_analysis(self, tender_id: str, analysis_id: str, payload: dict) -> None:
        records = self.corrigendum_analyses.get(tender_id, [])
        for index, record in enumerate(records):
            if record["id"] == analysis_id:
                records[index] = {"id": analysis_id, **payload}
                return

    def save_decision(self, decision: dict) -> None:
        self.decisions.setdefault(decision["tender_id"], []).append(dict(decision))

    def list_decisions(self, tender_id: str, target_type: str | None = None, target_id: str | None = None) -> list[dict]:
        return [item for item in self.decisions.get(tender_id, []) if (target_type is None or item["target_type"] == target_type) and (target_id is None or item["target_id"] == target_id)]

    def append_audit_event(self, tender_id: str, event: dict) -> None:
        self.audit_events.setdefault(tender_id, []).append(dict(event))

    def list_audit_events(self, tender_id: str) -> list[dict]:
        return list(self.audit_events.get(tender_id, []))

    def get_vendor_organization(self, organization_id: str) -> VendorOrganization | None:
        return self.vendor_organizations.get(organization_id)

    def upsert_vendor_organization(self, organization: VendorOrganization) -> VendorOrganization:
        with self._lock:
            self.vendor_organizations[organization.id] = organization
        return organization

    def create_capability(self, organization_id: str, category: str, name: str, attributes: dict) -> dict:
        capability = {"id": str(uuid4()), "organization_id": organization_id, "category": category,
                      "name": name, "attributes": dict(attributes), "created_at": now(), "updated_at": now()}
        with self._lock:
            self.capabilities[capability["id"]] = capability
        return dict(capability)

    def list_capabilities(self, organization_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute(
                "SELECT id, organization_id, category, name, attributes, created_at, updated_at "
                "FROM vendor_capabilities WHERE organization_id = %s ORDER BY category, name", (organization_id,),
            ).fetchall()
        return [self._capability_dict(row) for row in rows]

    def get_capability(self, organization_id: str, capability_id: str) -> dict | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT id, organization_id, category, name, attributes, created_at, updated_at "
                "FROM vendor_capabilities WHERE organization_id = %s AND id = %s", (organization_id, capability_id),
            ).fetchone()
        return self._capability_dict(row) if row else None

    def update_capability(self, organization_id: str, capability_id: str, values: dict) -> dict | None:
        current = self.get_capability(organization_id, capability_id)
        if not current:
            return None
        category = values.get("category", current["category"])
        name = values.get("name", current["name"])
        attributes = values.get("attributes", current["attributes"])
        updated_at = now()
        with self._connect() as connection:
            connection.execute(
                "UPDATE vendor_capabilities SET category = %s, name = %s, attributes = %s::jsonb, updated_at = %s "
                "WHERE organization_id = %s AND id = %s",
                (category, name, json.dumps(attributes), updated_at, organization_id, capability_id),
            )
            connection.commit()
        return self.get_capability(organization_id, capability_id)

    def create_vendor_evidence(self, organization_id: str, values: dict) -> dict:
        evidence_id, version_id = str(uuid4()), str(uuid4())
        uploaded_at = values["uploaded_at"]
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO vendor_evidence (id, organization_id, current_version_id, document_type, filename, mime_type, size_bytes, sha256, issue_date, expiry_date, lifecycle_status, processing_status, processing_error, uploaded_at) "
                "VALUES (%s, %s, NULL, %s, %s, %s, %s, %s, %s, %s, 'PROCESSING', 'PROCESSING', NULL, %s)",
                (evidence_id, organization_id, values["document_type"], values["filename"], values["mime_type"], values["size"], values["sha256"], values.get("issue_date"), values.get("expiry_date"), uploaded_at),
            )
            connection.execute(
                "INSERT INTO vendor_evidence_versions (id, evidence_id, version_number, filename, mime_type, size_bytes, sha256, object_path, issue_date, expiry_date, created_at, is_current) "
                "VALUES (%s, %s, 1, %s, %s, %s, %s, %s, %s, %s, %s, TRUE)",
                (version_id, evidence_id, values["filename"], values["mime_type"], values["size"], values["sha256"], values["object_path"], values.get("issue_date"), values.get("expiry_date"), uploaded_at),
            )
            connection.execute("UPDATE vendor_evidence SET current_version_id = %s WHERE id = %s", (version_id, evidence_id))
            connection.commit()
        return self.get_vendor_evidence(organization_id, evidence_id)

    def get_vendor_evidence(self, organization_id: str, evidence_id: str) -> dict | None:
        with self._connect() as connection:
            row = connection.execute("SELECT * FROM vendor_evidence WHERE organization_id = %s AND id = %s", (organization_id, evidence_id)).fetchone()
            if not row:
                return None
            versions = connection.execute("SELECT * FROM vendor_evidence_versions WHERE evidence_id = %s ORDER BY version_number", (evidence_id,)).fetchall()
            extraction_rows = connection.execute(
                "SELECT * FROM vendor_evidence_extractions WHERE evidence_version_id IN "
                "(SELECT id FROM vendor_evidence_versions WHERE evidence_id = %s) ORDER BY created_at", (evidence_id,),
            ).fetchall()
            links = connection.execute("SELECT capability_id FROM vendor_capability_evidence WHERE organization_id = %s AND evidence_id = %s", (organization_id, evidence_id)).fetchall()
        return self._vendor_evidence_dict(row, versions, extraction_rows, [str(link["capability_id"]) for link in links])

    def list_vendor_evidence(self, organization_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT id FROM vendor_evidence WHERE organization_id = %s ORDER BY uploaded_at DESC", (organization_id,)).fetchall()
        return [item for row in rows if (item := self.get_vendor_evidence(organization_id, str(row["id"]))) is not None]

    def create_vendor_evidence_version(self, organization_id: str, evidence_id: str, values: dict) -> dict | None:
        current = self.get_vendor_evidence(organization_id, evidence_id)
        if not current:
            return None
        issue_date = values.get("issue_date") if values.get("issue_date") is not None else current.get("issue_date")
        expiry_date = values.get("expiry_date") if values.get("expiry_date") is not None else current.get("expiry_date")
        version_id = str(uuid4())
        version_number = len(current["versions"]) + 1
        uploaded_at = values["uploaded_at"]
        with self._connect() as connection:
            connection.execute("UPDATE vendor_evidence_versions SET is_current = FALSE WHERE evidence_id = %s", (evidence_id,))
            connection.execute(
                "INSERT INTO vendor_evidence_versions (id, evidence_id, version_number, filename, mime_type, size_bytes, sha256, object_path, issue_date, expiry_date, created_at, is_current) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, TRUE)",
                (version_id, evidence_id, version_number, values["filename"], values["mime_type"], values["size"], values["sha256"], values["object_path"], issue_date, expiry_date, uploaded_at),
            )
            connection.execute(
                "UPDATE vendor_evidence SET current_version_id = %s, filename = %s, mime_type = %s, size_bytes = %s, sha256 = %s, issue_date = %s, expiry_date = %s, lifecycle_status = 'PROCESSING', processing_status = 'PROCESSING', processing_error = NULL, uploaded_at = %s WHERE organization_id = %s AND id = %s",
                (version_id, values["filename"], values["mime_type"], values["size"], values["sha256"], issue_date, expiry_date, uploaded_at, organization_id, evidence_id),
            )
            connection.commit()
        return self.get_vendor_evidence(organization_id, evidence_id)

    def link_capability_evidence(self, organization_id: str, capability_id: str, evidence_id: str) -> bool:
        if not self.get_capability(organization_id, capability_id) or not self.get_vendor_evidence(organization_id, evidence_id):
            return False
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO vendor_capability_evidence (organization_id, capability_id, evidence_id, created_at) VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING",
                (organization_id, capability_id, evidence_id, now()),
            )
            connection.commit()
        return True

    def list_capability_evidence(self, organization_id: str, capability_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT evidence_id FROM vendor_capability_evidence WHERE organization_id = %s AND capability_id = %s", (organization_id, capability_id)).fetchall()
        return [item for row in rows if (item := self.get_vendor_evidence(organization_id, str(row["evidence_id"]))) is not None]

    def save_vendor_extractions(self, organization_id: str, evidence_id: str, version_id: str, extractions: list[dict], lifecycle: str) -> None:
        if not self.get_vendor_evidence(organization_id, evidence_id):
            return
        with self._connect() as connection:
            for item in extractions:
                connection.execute(
                    "INSERT INTO vendor_evidence_extractions (id, evidence_version_id, field, raw_value, normalized_value, page, bbox, bbox_space, page_width, page_height, confidence, extraction_status, extractor_version, source_document, provenance, created_at) VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s::jsonb, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                    (str(uuid4()), version_id, item["field"], item["raw_value"], json.dumps(item.get("normalized_value")), item["page"], json.dumps(item.get("bbox")), item.get("bbox_space"), item.get("page_width"), item.get("page_height"), item["confidence"], item["extraction_status"], item["extractor_version"], item.get("source_document", ""), item.get("provenance", "AI_EXTRACTED"), now()),
                )
            connection.execute("UPDATE vendor_evidence SET lifecycle_status = %s, processing_status = 'COMPLETED', processing_error = NULL WHERE organization_id = %s AND id = %s AND current_version_id = %s", (lifecycle, organization_id, evidence_id, version_id))
            connection.commit()

    def update_vendor_processing(self, organization_id: str, evidence_id: str, version_id: str, lifecycle: str, processing_status: str, error: str | None = None) -> None:
        with self._connect() as connection:
            connection.execute("UPDATE vendor_evidence SET lifecycle_status = %s, processing_status = %s, processing_error = %s WHERE organization_id = %s AND id = %s AND current_version_id = %s", (lifecycle, processing_status, error, organization_id, evidence_id, version_id))
            connection.commit()

    @staticmethod
    def _capability_dict(row: dict) -> dict:
        return {"id": str(row["id"]), "organization_id": str(row["organization_id"]), "category": row["category"], "name": row["name"], "attributes": row["attributes"], "created_at": _iso(row["created_at"]), "updated_at": _iso(row["updated_at"])}

    @staticmethod
    def _vendor_evidence_dict(row: dict, versions: list[dict], extraction_rows: list[dict], capability_ids: list[str]) -> dict:
        version_payload = []
        for version in versions:
            version_id = str(version["id"])
            version_payload.append({"id": version_id, "evidence_id": str(version["evidence_id"]), "version_number": version["version_number"], "filename": version["filename"], "mime_type": version["mime_type"], "size": version["size_bytes"], "sha256": version["sha256"].strip(), "issue_date": str(version["issue_date"]) if version["issue_date"] else None, "expiry_date": str(version["expiry_date"]) if version["expiry_date"] else None, "created_at": _iso(version["created_at"]), "is_current": version["is_current"], "extractions": [{"id": str(item["id"]), "field": item["field"], "raw_value": item["raw_value"], "normalized_value": item["normalized_value"], "page": item["page"], "bbox": item["bbox"], "bbox_space": item["bbox_space"], "page_width": float(item["page_width"]) if item["page_width"] is not None else None, "page_height": float(item["page_height"]) if item["page_height"] is not None else None, "confidence": float(item["confidence"]), "extraction_status": item["extraction_status"], "extractor_version": item["extractor_version"], "source_document": item["source_document"], "provenance": item["provenance"]} for item in extraction_rows if str(item["evidence_version_id"]) == version_id]})
        return {"id": str(row["id"]), "organization_id": str(row["organization_id"]), "current_version_id": str(row["current_version_id"]), "document_type": row["document_type"], "filename": row["filename"], "mime_type": row["mime_type"], "size": row["size_bytes"], "sha256": row["sha256"].strip(), "issue_date": str(row["issue_date"]) if row["issue_date"] else None, "expiry_date": str(row["expiry_date"]) if row["expiry_date"] else None, "lifecycle_status": row["lifecycle_status"], "processing_status": row["processing_status"], "processing_error": row["processing_error"], "uploaded_at": _iso(row["uploaded_at"]), "versions": version_payload, "current_version": next(version for version in version_payload if version["is_current"]), "capability_ids": capability_ids}

    def create_capability(self, organization_id: str, category: str, name: str, attributes: dict) -> dict:
        capability = {"id": str(uuid4()), "organization_id": organization_id, "category": category,
                      "name": name, "attributes": dict(attributes), "created_at": now(), "updated_at": now()}
        with self._lock:
            self.capabilities[capability["id"]] = capability
        return dict(capability)

    def list_capabilities(self, organization_id: str) -> list[dict]:
        return [dict(item) for item in self.capabilities.values() if item["organization_id"] == organization_id]

    def get_capability(self, organization_id: str, capability_id: str) -> dict | None:
        item = self.capabilities.get(capability_id)
        return dict(item) if item and item["organization_id"] == organization_id else None

    def update_capability(self, organization_id: str, capability_id: str, values: dict) -> dict | None:
        item = self.capabilities.get(capability_id)
        if not item or item["organization_id"] != organization_id:
            return None
        item.update(values, updated_at=now())
        return dict(item)

    def create_vendor_evidence(self, organization_id: str, values: dict) -> dict:
        evidence_id = str(uuid4())
        version_id = str(uuid4())
        evidence = {"id": evidence_id, "organization_id": organization_id, "current_version_id": version_id,
                    "document_type": values["document_type"], "filename": values["filename"],
                    "mime_type": values["mime_type"], "size": values["size"], "sha256": values["sha256"],
                    "issue_date": values.get("issue_date"), "expiry_date": values.get("expiry_date"),
                    "lifecycle_status": "PROCESSING", "processing_status": "PROCESSING",
                    "processing_error": None, "uploaded_at": values["uploaded_at"]}
        version = {"id": version_id, "evidence_id": evidence_id, "version_number": 1,
                   "filename": values["filename"], "mime_type": values["mime_type"], "size": values["size"],
                   "sha256": values["sha256"], "object_path": values["object_path"],
                   "issue_date": values.get("issue_date"), "expiry_date": values.get("expiry_date"),
                   "created_at": values["uploaded_at"], "is_current": True}
        with self._lock:
            self.vendor_evidence[evidence_id] = evidence
            self.vendor_evidence_versions[evidence_id] = [version]
            self.vendor_evidence_extractions[version_id] = []
        return self._vendor_evidence_response(organization_id, evidence_id)

    def get_vendor_evidence(self, organization_id: str, evidence_id: str) -> dict | None:
        item = self.vendor_evidence.get(evidence_id)
        if not item or item["organization_id"] != organization_id:
            return None
        return self._vendor_evidence_response(organization_id, evidence_id)

    def list_vendor_evidence(self, organization_id: str) -> list[dict]:
        return [self._vendor_evidence_response(organization_id, item["id"]) for item in self.vendor_evidence.values()
                if item["organization_id"] == organization_id]

    def create_vendor_evidence_version(self, organization_id: str, evidence_id: str, values: dict) -> dict | None:
        item = self.vendor_evidence.get(evidence_id)
        if not item or item["organization_id"] != organization_id:
            return None
        issue_date = values.get("issue_date") if values.get("issue_date") is not None else item.get("issue_date")
        expiry_date = values.get("expiry_date") if values.get("expiry_date") is not None else item.get("expiry_date")
        versions = self.vendor_evidence_versions[evidence_id]
        for version in versions:
            version["is_current"] = False
        version = {"id": str(uuid4()), "evidence_id": evidence_id, "version_number": len(versions) + 1,
                   "filename": values["filename"], "mime_type": values["mime_type"], "size": values["size"],
                   "sha256": values["sha256"], "object_path": values["object_path"],
                   "issue_date": issue_date, "expiry_date": expiry_date,
                   "created_at": values["uploaded_at"], "is_current": True}
        item.update(current_version_id=version["id"], filename=version["filename"], mime_type=version["mime_type"],
                    size=version["size"], sha256=version["sha256"], issue_date=version["issue_date"],
                    expiry_date=version["expiry_date"], lifecycle_status="PROCESSING", processing_status="PROCESSING",
                    processing_error=None, uploaded_at=version["created_at"])
        versions.append(version)
        self.vendor_evidence_extractions[version["id"]] = []
        return self._vendor_evidence_response(organization_id, evidence_id)

    def link_capability_evidence(self, organization_id: str, capability_id: str, evidence_id: str) -> bool:
        if not self.get_capability(organization_id, capability_id) or not self.get_vendor_evidence(organization_id, evidence_id):
            return False
        self.capability_evidence.add((organization_id, capability_id, evidence_id))
        return True

    def list_capability_evidence(self, organization_id: str, capability_id: str) -> list[dict]:
        return [self.get_vendor_evidence(organization_id, evidence_id) for org, cap, evidence_id in self.capability_evidence
                if org == organization_id and cap == capability_id and self.get_vendor_evidence(organization_id, evidence_id)]

    def save_vendor_extractions(self, organization_id: str, evidence_id: str, version_id: str, extractions: list[dict], lifecycle: str) -> None:
        item = self.vendor_evidence.get(evidence_id)
        if not item or item["organization_id"] != organization_id or item["current_version_id"] != version_id:
            return
        self.vendor_evidence_extractions[version_id] = [dict(extraction) for extraction in extractions]
        item.update(lifecycle_status=lifecycle, processing_status="COMPLETED", processing_error=None)

    def update_vendor_processing(self, organization_id: str, evidence_id: str, version_id: str, lifecycle: str, processing_status: str, error: str | None = None) -> None:
        item = self.vendor_evidence.get(evidence_id)
        if item and item["organization_id"] == organization_id and item["current_version_id"] == version_id:
            item.update(lifecycle_status=lifecycle, processing_status=processing_status, processing_error=error)

    def _vendor_evidence_response(self, organization_id: str, evidence_id: str) -> dict:
        item = dict(self.vendor_evidence[evidence_id])
        item["versions"] = []
        for version in self.vendor_evidence_versions[evidence_id]:
            current = dict(version)
            current["extractions"] = [dict(row) for row in self.vendor_evidence_extractions.get(version["id"], [])]
            item["versions"].append(current)
        item["capability_ids"] = [cap for org, cap, linked_id in self.capability_evidence
                                   if org == organization_id and linked_id == evidence_id]
        item["current_version"] = next(version for version in item["versions"] if version["is_current"])
        return item

    def create_vendor_tender(self, organization_id: str, values: dict) -> dict:
        tender = {"id": str(uuid4()), "organization_id": organization_id, "government_tender_id": values.get("government_tender_id"), **values}
        with self._lock:
            self.vendor_tenders[tender["id"]] = tender
            self.vendor_tender_requirements[tender["id"]] = []
            self.vendor_tender_evaluations[tender["id"]] = []
        return dict(tender)

    def get_vendor_tender(self, organization_id: str, tender_id: str) -> dict | None:
        item = self.vendor_tenders.get(tender_id)
        return dict(item) if item and item["organization_id"] == organization_id else None

    def list_vendor_tenders(self, organization_id: str) -> list[dict]:
        return [dict(item) for item in self.vendor_tenders.values() if item["organization_id"] == organization_id]

    def update_vendor_tender_processing(self, organization_id: str, tender_id: str, status: str, error: str | None = None) -> None:
        item = self.vendor_tenders.get(tender_id)
        if item and item["organization_id"] == organization_id:
            item.update(processing_status=status, processing_error=error, processed_at=now() if status in {"COMPLETED", "FAILED"} else None)

    def save_vendor_requirements(self, organization_id: str, tender_id: str, requirements: list[dict]) -> list[dict]:
        stored = []
        existing = list(self.vendor_tender_requirements.get(tender_id, []))
        for requirement in requirements:
            item = {"id": str(uuid4()), "tender_id": tender_id, "organization_id": organization_id, **requirement, "created_at": now()}
            stored.append(item)
            existing = [prior for prior in existing if prior.get("requirement_key") != item.get("requirement_key")]
            existing.append(item)
        self.vendor_tender_requirements[tender_id] = existing
        return [dict(item) for item in stored]

    def save_vendor_evaluations(self, organization_id: str, tender_id: str, evaluations: list[dict]) -> None:
        self.vendor_tender_evaluations[tender_id] = [{"id": str(uuid4()), "tender_id": tender_id, "organization_id": organization_id, **item, "created_at": now()} for item in evaluations]

    def get_vendor_matrix(self, organization_id: str, tender_id: str) -> dict | None:
        tender = self.get_vendor_tender(organization_id, tender_id)
        if not tender:
            return None
        requirements = [dict(item) for item in self.vendor_tender_requirements.get(tender_id, [])]
        evaluations = [dict(item) for item in self.vendor_tender_evaluations.get(tender_id, [])]
        latest_changes = {}
        for corrigendum in self.list_vendor_corrigendums(organization_id, tender_id):
            for change in self.vendor_corrigendum_changes.get(corrigendum["id"], []):
                if change.get("affected_requirement_id") and change.get("after_evaluation"):
                    latest_changes[change["affected_requirement_id"]] = change
        for evaluation in evaluations:
            change = latest_changes.get(evaluation["requirement_id"])
            if change:
                evaluation.update(change["after_evaluation"])
                if change.get("revised_requirement"):
                    requirement = next((item for item in requirements if item["id"] == evaluation["requirement_id"]), None)
                    if requirement:
                        requirement.update(change["revised_requirement"])
        for corrigendum in self.list_vendor_corrigendums(organization_id, tender_id):
            for snapshot in self.vendor_corrigendum_evaluations.get(corrigendum["id"], []):
                if not any(item["requirement_id"] == snapshot["requirement_id"] for item in evaluations):
                    evaluations.append({"requirement_id": snapshot["requirement_id"], **snapshot["after_evaluation"]})
        return {"tender": tender, "requirements": requirements, "evaluations": evaluations}

    def link_vendor_tender_to_government(self, organization_id: str, tender_id: str, government_tender_id: str) -> dict | None:
        tender = self.vendor_tenders.get(tender_id)
        if not tender or tender["organization_id"] != organization_id or government_tender_id not in self.tenders:
            return None
        tender["government_tender_id"] = government_tender_id
        return dict(tender)

    def list_vendor_tender_links(self, government_tender_id: str) -> list[dict]:
        return [dict(item) for item in self.vendor_tenders.values() if item.get("government_tender_id") == government_tender_id]

    def create_vendor_corrigendum(self, organization_id: str, tender_id: str, values: dict) -> dict:
        record = {"id": str(uuid4()), "organization_id": organization_id, "tender_id": tender_id, **values}
        self.vendor_corrigendums[record["id"]] = record
        self.vendor_corrigendum_changes[record["id"]] = []
        self.vendor_corrigendum_evaluations[record["id"]] = []
        return dict(record)

    def get_vendor_corrigendum(self, organization_id: str, corrigendum_id: str) -> dict | None:
        record = self.vendor_corrigendums.get(corrigendum_id)
        return dict(record) if record and record["organization_id"] == organization_id else None

    def list_vendor_corrigendums(self, organization_id: str, tender_id: str) -> list[dict]:
        return [dict(record) for record in self.vendor_corrigendums.values() if record["organization_id"] == organization_id and record["tender_id"] == tender_id]

    def update_vendor_corrigendum_processing(self, organization_id: str, corrigendum_id: str, status: str, error: str | None = None) -> None:
        record = self.vendor_corrigendums.get(corrigendum_id)
        if record and record["organization_id"] == organization_id:
            record.update(processing_status=status, processing_error=error, processed_at=now() if status in {"COMPLETED", "FAILED"} else None)

    def save_vendor_corrigendum_changes(self, organization_id: str, corrigendum_id: str, tender_id: str, changes: list[dict]) -> list[dict]:
        stored = [{"id": str(uuid4()), "corrigendum_id": corrigendum_id, "organization_id": organization_id, "tender_id": tender_id, **change, "created_at": now()} for change in changes]
        self.vendor_corrigendum_changes[corrigendum_id] = stored
        return [dict(item) for item in stored]

    def save_vendor_corrigendum_evaluations(self, organization_id: str, corrigendum_id: str, tender_id: str, evaluations: list[dict]) -> None:
        self.vendor_corrigendum_evaluations[corrigendum_id] = [{"id": str(uuid4()), "corrigendum_id": corrigendum_id, "organization_id": organization_id, "tender_id": tender_id, **evaluation, "created_at": now()} for evaluation in evaluations]

    def get_vendor_corrigendum_changes(self, organization_id: str, corrigendum_id: str) -> list[dict]:
        return [dict(item) for item in self.vendor_corrigendum_changes.get(corrigendum_id, []) if item["organization_id"] == organization_id]

    def get_vendor_corrigendum_evaluations(self, organization_id: str, corrigendum_id: str) -> list[dict]:
        return [dict(item) for item in self.vendor_corrigendum_evaluations.get(corrigendum_id, []) if item["organization_id"] == organization_id]

    def acknowledge_vendor_corrigendum(self, organization_id: str, corrigendum_id: str, subject: str, note: str) -> dict | None:
        record = self.vendor_corrigendums.get(corrigendum_id)
        if not record or record["organization_id"] != organization_id:
            return None
        record.update(acknowledged_at=now(), acknowledged_by=subject, acknowledgement_note=note)
        return dict(record)


class PostgresRepository:
    """PostgreSQL data-access layer using one short-lived connection per operation."""

    def __init__(self, database_url: str, schema_path: str):
        self.database_url = database_url
        self.schema_path = schema_path

    def _connect(self):
        try:
            import psycopg
            from psycopg.rows import dict_row
        except ImportError as exc:
            raise RuntimeError("psycopg is required for PostgreSQL runtime persistence") from exc
        connection_url = self.database_url.replace("postgresql+psycopg://", "postgresql://", 1)
        return psycopg.connect(connection_url, row_factory=dict_row)

    def initialize(self) -> None:
        schema = open(self.schema_path, encoding="utf-8").read()
        with self._connect() as connection:
            with connection.cursor() as cursor:
                for statement in schema.split(";"):
                    if statement.strip():
                        cursor.execute(statement)
            connection.commit()

    def create_tender(self, title: str) -> Tender:
        tender_id = str(uuid4())
        created_at = now()
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO tenders (id, organization_id, title, created_at) VALUES (%s, %s, %s, %s)",
                (tender_id, ORGANIZATION_ID, title, created_at),
            )
            connection.commit()
        return Tender(tender_id, title, created_at)

    def get_tender(self, tender_id: str) -> Tender | None:
        with self._connect() as connection:
            tender = connection.execute("SELECT id, title, created_at FROM tenders WHERE id = %s", (tender_id,)).fetchone()
            if not tender:
                return None
            documents = connection.execute("SELECT id FROM documents WHERE tender_id = %s ORDER BY created_at", (tender_id,)).fetchall()
        return Tender(str(tender["id"]), tender["title"], _iso(tender["created_at"]), [str(row["id"]) for row in documents])

    def add_document(self, record: DocumentRecord) -> None:
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO documents (id, tender_id, filename, sha256, size_bytes, page_count, state, object_path, created_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
                (record.id, record.tender_id, record.filename, record.sha256, record.size, record.pages, record.state, record.object_path, record.created_at),
            )
            connection.commit()

    def get_document(self, document_id: str) -> DocumentRecord | None:
        with self._connect() as connection:
            row = connection.execute("SELECT * FROM documents WHERE id = %s", (document_id,)).fetchone()
            if not row:
                return None
            evidence_rows = connection.execute(
                "SELECT field, raw_value, normalized_value, source_document, page, bbox, bbox_space, page_width, page_height, confidence, extractor_version "
                "FROM evidence WHERE document_id = %s ORDER BY created_at", (document_id,),
            ).fetchall()
            evaluation = connection.execute(
                "SELECT evaluation_json FROM evaluations WHERE document_id = %s ORDER BY created_at DESC LIMIT 1", (document_id,),
            ).fetchone()
        extraction = [_evidence_dict(item) for item in evidence_rows]
        return DocumentRecord(str(row["id"]), str(row["tender_id"]), row["filename"], row["sha256"].strip(),
                              row["size_bytes"], row["page_count"], row["state"], row["object_path"], _iso(row["created_at"]),
                              extraction, (evaluation["evaluation_json"] if evaluation else {}))

    def get_tender_documents(self, tender_id: str) -> list[DocumentRecord]:
        with self._connect() as connection:
            ids = connection.execute("SELECT id FROM documents WHERE tender_id = %s ORDER BY created_at", (tender_id,)).fetchall()
        return [document for row in ids if (document := self.get_document(str(row["id"]))) is not None]

    def create_job(self, document_id: str) -> dict:
        job_id = str(uuid4())
        created_at = now()
        with self._connect() as connection:
            connection.execute("INSERT INTO jobs (id, document_id, status, created_at) VALUES (%s, %s, %s, %s)",
                               (job_id, document_id, "QUEUED", created_at))
            connection.commit()
        return {"id": job_id, "document_id": document_id, "status": "QUEUED", "created_at": created_at, "error": None}

    def get_job(self, job_id: str) -> dict | None:
        with self._connect() as connection:
            row = connection.execute("SELECT id, document_id, status, created_at, error FROM jobs WHERE id = %s", (job_id,)).fetchone()
        if not row:
            return None
        return {"id": str(row["id"]), "document_id": str(row["document_id"]), "status": row["status"],
                "created_at": _iso(row["created_at"]), "error": row["error"]}

    def update_job(self, job_id: str, *, status: str, error: str | None = None) -> None:
        with self._connect() as connection:
            connection.execute("UPDATE jobs SET status = %s, error = %s, updated_at = %s WHERE id = %s",
                               (status, error, now(), job_id))
            connection.commit()

    def save_processing_result(self, document_id: str, extraction: list[dict], evaluation: dict, state: str) -> None:
        with self._connect() as connection:
            connection.execute("UPDATE documents SET state = %s WHERE id = %s", (state, document_id))
            for item in extraction:
                connection.execute(
                    "INSERT INTO evidence (id, document_id, field, raw_value, normalized_value, source_document, page, bbox, bbox_space, page_width, page_height, confidence, extractor_version, created_at) "
                    "VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s::jsonb, %s, %s, %s, %s, %s, %s)",
                    (str(uuid4()), document_id, item["field"], item["raw_value"], json.dumps(item["normalized_value"]),
                     item.get("source_document", ""), item["page"], json.dumps(item["bbox"]), item.get("bbox_space", "pdf_points_top_left"),
                     item.get("page_width", 612), item.get("page_height", 792), item["confidence"], item["extractor_version"], now()),
                )
            document = connection.execute("SELECT tender_id FROM documents WHERE id = %s", (document_id,)).fetchone()
            connection.execute(
                "INSERT INTO evaluations (id, tender_id, document_id, status, reason, rule, evidence_ids, evaluation_json, created_at) "
                "VALUES (%s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s)",
                (str(uuid4()), document["tender_id"], document_id, evaluation["status"], evaluation["reason"],
                 json.dumps(evaluation["rule"]), json.dumps(evaluation.get("evidence", [])), json.dumps(evaluation), now()),
            )
            connection.commit()

    def save_corrigendum_analysis(self, tender_id: str, analysis_id: str, payload: dict) -> None:
        with self._connect() as connection:
            connection.execute("INSERT INTO corrigendum_analyses (id, tender_id, payload, created_at) VALUES (%s, %s, %s::jsonb, %s)",
                               (analysis_id, tender_id, json.dumps(payload), now()))
            connection.commit()

    def list_corrigendum_analyses(self, tender_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT id, payload FROM corrigendum_analyses WHERE tender_id = %s ORDER BY created_at", (tender_id,)).fetchall()
        return [{"id": str(row["id"]), **row["payload"]} for row in rows]

    def update_corrigendum_analysis(self, tender_id: str, analysis_id: str, payload: dict) -> None:
        with self._connect() as connection:
            connection.execute("UPDATE corrigendum_analyses SET payload = %s::jsonb WHERE id = %s AND tender_id = %s",
                               (json.dumps(payload), analysis_id, tender_id))
            connection.commit()

    def save_decision(self, decision: dict) -> None:
        with self._connect() as connection:
            connection.execute("INSERT INTO officer_decisions (id, tender_id, target_type, target_id, action, system_status, officer_status, officer_id, role, reason, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                               (decision["id"], decision["tender_id"], decision["target_type"], decision["target_id"], decision["action"], decision["system_status"], decision["officer_status"], decision["officer_id"], decision["role"], decision["reason"], decision["created_at"]))
            connection.commit()

    def list_decisions(self, tender_id: str, target_type: str | None = None, target_id: str | None = None) -> list[dict]:
        query = "SELECT * FROM officer_decisions WHERE tender_id = %s"
        params: list[Any] = [tender_id]
        if target_type:
            query += " AND target_type = %s"; params.append(target_type)
        if target_id:
            query += " AND target_id = %s"; params.append(target_id)
        query += " ORDER BY created_at"
        with self._connect() as connection:
            rows = connection.execute(query, params).fetchall()
        return [dict(row) for row in rows]

    def append_audit_event(self, tender_id: str, event: dict) -> None:
        with self._connect() as connection:
            connection.execute("INSERT INTO audit_events (id, tender_id, sequence, event_type, actor_id, role, target_type, target_id, payload, previous_hash, event_hash, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s)",
                               (event["id"], tender_id, event["sequence"], event["event_type"], event["actor_id"], event["role"], event["target_type"], event["target_id"], json.dumps(event["payload"]), event["previous_hash"], event["event_hash"], event["created_at"]))
            connection.commit()

    def list_audit_events(self, tender_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT id, sequence, event_type, actor_id, role, target_type, target_id, payload, previous_hash, event_hash, created_at FROM audit_events WHERE tender_id = %s ORDER BY sequence", (tender_id,)).fetchall()
        return [dict(row) for row in rows]

    def create_vendor_tender(self, organization_id: str, values: dict) -> dict:
        tender_id = str(uuid4())
        with self._connect() as connection:
            connection.execute("INSERT INTO vendor_tenders (id, organization_id, government_tender_id, reference, title, authority, filename, mime_type, size_bytes, sha256, object_path, processing_status, processing_error, created_at, processed_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)", (tender_id, organization_id, values.get("government_tender_id"), values["reference"], values["title"], values["authority"], values["filename"], values["mime_type"], values["size"], values["sha256"], values["object_path"], values["processing_status"], values["processing_error"], values["created_at"], values["processed_at"]))
            connection.commit()
        return {"id": tender_id, "organization_id": organization_id, **values}

    def get_vendor_tender(self, organization_id: str, tender_id: str) -> dict | None:
        with self._connect() as connection:
            row = connection.execute("SELECT * FROM vendor_tenders WHERE organization_id = %s AND id = %s", (organization_id, tender_id)).fetchone()
        return self._vendor_tender_dict(row) if row else None

    def list_vendor_tenders(self, organization_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT * FROM vendor_tenders WHERE organization_id = %s ORDER BY created_at DESC", (organization_id,)).fetchall()
        return [self._vendor_tender_dict(row) for row in rows]

    def update_vendor_tender_processing(self, organization_id: str, tender_id: str, status: str, error: str | None = None) -> None:
        with self._connect() as connection:
            connection.execute("UPDATE vendor_tenders SET processing_status = %s, processing_error = %s, processed_at = CASE WHEN %s IN ('COMPLETED', 'FAILED') THEN %s ELSE NULL END WHERE organization_id = %s AND id = %s", (status, error, status, now(), organization_id, tender_id))
            connection.commit()

    def save_vendor_requirements(self, organization_id: str, tender_id: str, requirements: list[dict]) -> list[dict]:
        stored = []
        with self._connect() as connection:
            for requirement in requirements:
                item = {"id": str(uuid4()), "tender_id": tender_id, "organization_id": organization_id, **requirement, "created_at": now()}
                connection.execute("INSERT INTO vendor_tender_requirements (id, tender_id, organization_id, requirement_key, category, clause_ref, text, normalized_value, mandatory, expected_evidence_type, rule, confidence, extraction_status, source_document, page, bbox, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s::jsonb, %s, %s, %s, %s, %s::jsonb, %s)", (item["id"], tender_id, organization_id, item["requirement_key"], item["category"], item["clause_ref"], item["text"], json.dumps(item["normalized_value"]), item["mandatory"], item["expected_evidence_type"], json.dumps(item["rule"]), item["confidence"], item["extraction_status"], item["source_document"], item["page"], json.dumps(item["bbox"]), item["created_at"]))
                stored.append(item)
            connection.commit()
        return stored

    def save_vendor_evaluations(self, organization_id: str, tender_id: str, evaluations: list[dict]) -> None:
        with self._connect() as connection:
            for evaluation in evaluations:
                connection.execute("INSERT INTO vendor_tender_evaluations (id, tender_id, requirement_id, organization_id, status, required_value, vendor_value, rule, evidence, explanation, provenance, created_at) VALUES (%s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s::jsonb, %s, %s::jsonb, %s)", (str(uuid4()), tender_id, evaluation["requirement_id"], organization_id, evaluation["status"], json.dumps(evaluation["required_value"]), json.dumps(evaluation["vendor_value"]), json.dumps(evaluation["rule"]), json.dumps(evaluation["evidence"]), evaluation["explanation"], json.dumps(evaluation["provenance"]), now()))
            connection.commit()

    def get_vendor_matrix(self, organization_id: str, tender_id: str) -> dict | None:
        tender = self.get_vendor_tender(organization_id, tender_id)
        if not tender:
            return None
        with self._connect() as connection:
            requirements = connection.execute("SELECT * FROM vendor_tender_requirements WHERE organization_id = %s AND tender_id = %s ORDER BY clause_ref, created_at", (organization_id, tender_id)).fetchall()
            evaluations = connection.execute("SELECT * FROM vendor_tender_evaluations WHERE organization_id = %s AND tender_id = %s ORDER BY created_at", (organization_id, tender_id)).fetchall()
        result = {"tender": tender, "requirements": [self._vendor_requirement_dict(row) for row in requirements], "evaluations": [self._vendor_evaluation_dict(row) for row in evaluations]}
        with self._connect() as connection:
            changes = connection.execute("SELECT affected_requirement_id, after_evaluation FROM vendor_corrigendum_changes WHERE organization_id = %s AND tender_id = %s AND affected_requirement_id IS NOT NULL AND after_evaluation IS NOT NULL ORDER BY created_at", (organization_id, tender_id)).fetchall()
        latest = {str(row["affected_requirement_id"]): row["after_evaluation"] for row in changes}
        for evaluation in result["evaluations"]:
            if evaluation["requirement_id"] in latest:
                evaluation.update(latest[evaluation["requirement_id"]])
        with self._connect() as connection:
            added_evaluations = connection.execute("SELECT requirement_id, after_evaluation FROM vendor_corrigendum_evaluations WHERE organization_id = %s AND tender_id = %s ORDER BY created_at", (organization_id, tender_id)).fetchall()
        existing_ids = {item["requirement_id"] for item in result["evaluations"]}
        for row in added_evaluations:
            requirement_id = str(row["requirement_id"])
            if requirement_id not in existing_ids:
                result["evaluations"].append({"requirement_id": requirement_id, **row["after_evaluation"]})
        with self._connect() as connection:
            revised_rows = connection.execute("SELECT affected_requirement_id, revised_requirement FROM vendor_corrigendum_changes WHERE organization_id = %s AND tender_id = %s AND affected_requirement_id IS NOT NULL AND revised_requirement IS NOT NULL ORDER BY created_at", (organization_id, tender_id)).fetchall()
        revised = {str(row["affected_requirement_id"]): row["revised_requirement"] for row in revised_rows}
        for requirement in result["requirements"]:
            if requirement["id"] in revised:
                requirement.update(revised[requirement["id"]])
        return result

    def link_vendor_tender_to_government(self, organization_id: str, tender_id: str, government_tender_id: str) -> dict | None:
        with self._connect() as connection:
            exists = connection.execute("SELECT id FROM tenders WHERE id = %s", (government_tender_id,)).fetchone()
            if not exists:
                return None
            connection.execute("UPDATE vendor_tenders SET government_tender_id = %s WHERE organization_id = %s AND id = %s", (government_tender_id, organization_id, tender_id))
            connection.commit()
        return self.get_vendor_tender(organization_id, tender_id)

    def list_vendor_tender_links(self, government_tender_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT * FROM vendor_tenders WHERE government_tender_id = %s ORDER BY created_at DESC", (government_tender_id,)).fetchall()
        return [self._vendor_tender_dict(row) for row in rows]

    def create_vendor_corrigendum(self, organization_id: str, tender_id: str, values: dict) -> dict:
        corrigendum_id = str(uuid4())
        with self._connect() as connection:
            connection.execute("INSERT INTO vendor_corrigendums (id, organization_id, tender_id, filename, mime_type, size_bytes, sha256, object_path, processing_status, processing_error, created_at, processed_at, acknowledged_at, acknowledged_by, acknowledgement_note) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NULL, NULL, NULL)", (corrigendum_id, organization_id, tender_id, values["filename"], values["mime_type"], values["size"], values["sha256"], values["object_path"], values["processing_status"], values["processing_error"], values["created_at"], values.get("processed_at")))
            connection.commit()
        return {"id": corrigendum_id, "organization_id": organization_id, "tender_id": tender_id, **values}

    def get_vendor_corrigendum(self, organization_id: str, corrigendum_id: str) -> dict | None:
        with self._connect() as connection:
            row = connection.execute("SELECT * FROM vendor_corrigendums WHERE organization_id = %s AND id = %s", (organization_id, corrigendum_id)).fetchone()
        return self._vendor_corrigendum_dict(row) if row else None

    def list_vendor_corrigendums(self, organization_id: str, tender_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT * FROM vendor_corrigendums WHERE organization_id = %s AND tender_id = %s ORDER BY created_at DESC", (organization_id, tender_id)).fetchall()
        return [self._vendor_corrigendum_dict(row) for row in rows]

    def update_vendor_corrigendum_processing(self, organization_id: str, corrigendum_id: str, status: str, error: str | None = None) -> None:
        with self._connect() as connection:
            connection.execute("UPDATE vendor_corrigendums SET processing_status = %s, processing_error = %s, processed_at = CASE WHEN %s IN ('COMPLETED', 'FAILED') THEN %s ELSE NULL END WHERE organization_id = %s AND id = %s", (status, error, status, now(), organization_id, corrigendum_id))
            connection.commit()

    def save_vendor_corrigendum_changes(self, organization_id: str, corrigendum_id: str, tender_id: str, changes: list[dict]) -> list[dict]:
        stored = []
        with self._connect() as connection:
            for change in changes:
                item = {"id": str(uuid4()), "corrigendum_id": corrigendum_id, "organization_id": organization_id, "tender_id": tender_id, **change, "created_at": now()}
                connection.execute("INSERT INTO vendor_corrigendum_changes (id, corrigendum_id, organization_id, tender_id, affected_requirement_id, change_type, clause_ref, original_text, revised_text, original_value, revised_value, revised_requirement, confidence, extraction_status, source_document, page, bbox, requires_recalculation, impact_status, affected_evidence, before_evaluation, after_evaluation, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s, %s, %s, %s, %s::jsonb, %s, %s, %s::jsonb, %s::jsonb, %s::jsonb, %s)", (item["id"], corrigendum_id, organization_id, tender_id, item.get("affected_requirement_id"), item["change_type"], item["clause_ref"], item.get("original_text"), item.get("revised_text"), json.dumps(item.get("original_value")), json.dumps(item.get("revised_value")), json.dumps(item.get("revised_requirement")), item["confidence"], item["extraction_status"], item["source_document"], item["page"], json.dumps(item.get("bbox")), item["requires_recalculation"], item["impact_status"], json.dumps(item.get("affected_evidence", [])), json.dumps(item.get("before_evaluation")), json.dumps(item.get("after_evaluation")), item["created_at"]))
                stored.append(item)
            connection.commit()
        return stored

    def save_vendor_corrigendum_evaluations(self, organization_id: str, corrigendum_id: str, tender_id: str, evaluations: list[dict]) -> None:
        with self._connect() as connection:
            for evaluation in evaluations:
                connection.execute("INSERT INTO vendor_corrigendum_evaluations (id, corrigendum_id, organization_id, tender_id, requirement_id, before_evaluation, after_evaluation, created_at) VALUES (%s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s)", (str(uuid4()), corrigendum_id, organization_id, tender_id, evaluation["requirement_id"], json.dumps(evaluation["before_evaluation"]), json.dumps(evaluation["after_evaluation"]), now()))
            connection.commit()

    def get_vendor_corrigendum_changes(self, organization_id: str, corrigendum_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT * FROM vendor_corrigendum_changes WHERE organization_id = %s AND corrigendum_id = %s ORDER BY created_at", (organization_id, corrigendum_id)).fetchall()
        return [self._vendor_corrigendum_change_dict(row) for row in rows]

    def get_vendor_corrigendum_evaluations(self, organization_id: str, corrigendum_id: str) -> list[dict]:
        with self._connect() as connection:
            rows = connection.execute("SELECT * FROM vendor_corrigendum_evaluations WHERE organization_id = %s AND corrigendum_id = %s ORDER BY created_at", (organization_id, corrigendum_id)).fetchall()
        return [{"id": str(row["id"]), "corrigendum_id": str(row["corrigendum_id"]), "organization_id": str(row["organization_id"]), "tender_id": str(row["tender_id"]), "requirement_id": str(row["requirement_id"]), "before_evaluation": row["before_evaluation"], "after_evaluation": row["after_evaluation"], "created_at": _iso(row["created_at"])} for row in rows]

    @staticmethod
    def _vendor_corrigendum_change_dict(row: dict) -> dict:
        return {"id": str(row["id"]), "corrigendum_id": str(row["corrigendum_id"]), "organization_id": str(row["organization_id"]), "tender_id": str(row["tender_id"]), "affected_requirement_id": str(row["affected_requirement_id"]) if row["affected_requirement_id"] else None, "change_type": row["change_type"], "clause_ref": row["clause_ref"], "original_text": row["original_text"], "revised_text": row["revised_text"], "original_value": row["original_value"], "revised_value": row["revised_value"], "revised_requirement": row["revised_requirement"], "confidence": float(row["confidence"]), "extraction_status": row["extraction_status"], "source_document": row["source_document"], "page": row["page"], "bbox": row["bbox"], "requires_recalculation": row["requires_recalculation"], "impact_status": row["impact_status"], "affected_evidence": row["affected_evidence"], "before_evaluation": row["before_evaluation"], "after_evaluation": row["after_evaluation"], "created_at": _iso(row["created_at"])}

    def acknowledge_vendor_corrigendum(self, organization_id: str, corrigendum_id: str, subject: str, note: str) -> dict | None:
        with self._connect() as connection:
            connection.execute("UPDATE vendor_corrigendums SET acknowledged_at = %s, acknowledged_by = %s, acknowledgement_note = %s WHERE organization_id = %s AND id = %s", (now(), subject, note, organization_id, corrigendum_id))
            connection.commit()
        return self.get_vendor_corrigendum(organization_id, corrigendum_id)

    @staticmethod
    def _vendor_corrigendum_dict(row: dict) -> dict:
        return {"id": str(row["id"]), "organization_id": str(row["organization_id"]), "tender_id": str(row["tender_id"]), "filename": row["filename"], "mime_type": row["mime_type"], "size": row["size_bytes"], "sha256": row["sha256"].strip(), "object_path": row["object_path"], "processing_status": row["processing_status"], "processing_error": row["processing_error"], "created_at": _iso(row["created_at"]), "processed_at": _iso(row["processed_at"]) if row["processed_at"] else None, "acknowledged_at": _iso(row["acknowledged_at"]) if row["acknowledged_at"] else None, "acknowledged_by": row["acknowledged_by"], "acknowledgement_note": row["acknowledgement_note"]}

    @staticmethod
    def _vendor_tender_dict(row: dict) -> dict:
        return {"id": str(row["id"]), "organization_id": str(row["organization_id"]), "government_tender_id": str(row["government_tender_id"]) if row["government_tender_id"] else None, "reference": row["reference"], "title": row["title"], "authority": row["authority"], "filename": row["filename"], "mime_type": row["mime_type"], "size": row["size_bytes"], "sha256": row["sha256"].strip(), "object_path": row["object_path"], "processing_status": row["processing_status"], "processing_error": row["processing_error"], "created_at": _iso(row["created_at"]), "processed_at": _iso(row["processed_at"]) if row["processed_at"] else None}

    @staticmethod
    def _vendor_requirement_dict(row: dict) -> dict:
        return {"id": str(row["id"]), "tender_id": str(row["tender_id"]), "organization_id": str(row["organization_id"]), "requirement_key": row["requirement_key"], "category": row["category"], "clause_ref": row["clause_ref"], "text": row["text"], "normalized_value": row["normalized_value"], "mandatory": row["mandatory"], "expected_evidence_type": row["expected_evidence_type"], "rule": row["rule"], "confidence": float(row["confidence"]), "extraction_status": row["extraction_status"], "source_document": row["source_document"], "page": row["page"], "bbox": row["bbox"], "created_at": _iso(row["created_at"])}

    @staticmethod
    def _vendor_evaluation_dict(row: dict) -> dict:
        return {"id": str(row["id"]), "tender_id": str(row["tender_id"]), "requirement_id": str(row["requirement_id"]), "organization_id": str(row["organization_id"]), "status": row["status"], "required_value": row["required_value"], "vendor_value": row["vendor_value"], "rule": row["rule"], "evidence": row["evidence"], "explanation": row["explanation"], "provenance": row["provenance"], "created_at": _iso(row["created_at"])}

    def get_vendor_organization(self, organization_id: str) -> VendorOrganization | None:
        with self._connect() as connection:
            row = connection.execute(
                "SELECT id, legal_name, trade_name, pan, gstin, udyam, enterprise_type, location, updated_at "
                "FROM vendor_organizations WHERE id = %s",
                (organization_id,),
            ).fetchone()
        if not row:
            return None
        return VendorOrganization(
            str(row["id"]), row["legal_name"], row["trade_name"], row["pan"], row["gstin"],
            row["udyam"], row["enterprise_type"], row["location"], _iso(row["updated_at"]),
        )

    def upsert_vendor_organization(self, organization: VendorOrganization) -> VendorOrganization:
        with self._connect() as connection:
            connection.execute(
                "INSERT INTO vendor_organizations "
                "(id, legal_name, trade_name, pan, gstin, udyam, enterprise_type, location, updated_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s) "
                "ON CONFLICT (id) DO UPDATE SET legal_name = EXCLUDED.legal_name, "
                "trade_name = EXCLUDED.trade_name, pan = EXCLUDED.pan, gstin = EXCLUDED.gstin, "
                "udyam = EXCLUDED.udyam, enterprise_type = EXCLUDED.enterprise_type, "
                "location = EXCLUDED.location, updated_at = EXCLUDED.updated_at",
                (organization.id, organization.legal_name, organization.trade_name, organization.pan,
                 organization.gstin, organization.udyam, organization.enterprise_type, organization.location,
                 organization.updated_at),
            )
            connection.commit()
        return organization


def _iso(value: Any) -> str:
    return value.isoformat() if hasattr(value, "isoformat") else str(value)


def _evidence_dict(row: dict) -> dict:
    normalized = row["normalized_value"]
    bbox = row["bbox"]
    if isinstance(normalized, str):
        normalized = json.loads(normalized)
    if isinstance(bbox, str):
        bbox = json.loads(bbox)
    return {"field": row["field"], "raw_value": row["raw_value"], "normalized_value": normalized,
            "source_document": row.get("source_document", ""),
            "page": row["page"], "bbox": bbox, "confidence": float(row["confidence"]),
            "bbox_space": row.get("bbox_space", "pdf_points_top_left"),
            "page_width": float(row.get("page_width", 612)), "page_height": float(row.get("page_height", 792)),
            "extraction_status": "HIGH" if float(row["confidence"]) >= 0.8 else "LOW",
            "extractor_version": row["extractor_version"]}
