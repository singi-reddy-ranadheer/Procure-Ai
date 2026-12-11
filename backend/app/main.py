from pathlib import Path
from uuid import uuid4
from contextlib import asynccontextmanager
from datetime import date

from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.app.config import get_settings
from backend.app.corrigendum import Corrigendum, EvaluationSnapshot, RequirementVersion, TenderVersion, analyze_impact, to_dict
from backend.app.audit import DecisionAction, OfficerRole, build_audit_event, create_decision, verify_chain
from backend.app.entity_resolution import IdentifierEvidence, IdentifierKind, resolve_entities
from backend.app.pipeline import DeterministicMockExtractor, ExtractionError, MalformedDocumentError, create_extractor, demo_fallback_enabled, evaluate_extractions, pdf_page_sizes
from backend.app.repository import DocumentRecord, InMemoryRepository, PostgresRepository, Repository, now
from backend.app.storage import LocalObjectStorage, ObjectStorage, StorageError
from backend.app.vendor_auth import VendorPrincipal, get_vendor_principal
from backend.app.vendor_repository import VendorOrganization
from backend.app.vendor_capability import CAPABILITY_CATEGORIES, lifecycle_for_dates, serialize_extraction
from backend.app.vendor_tender import CorrigendumChangeExtractor, TenderRequirementExtractor, conflicting_requirement_ids, evaluate_vendor_requirement, evidence_matches
from backend.app.vendor_intelligence import build_vendor_intelligence


class TenderCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)


class CorrigendumAnalyzeRequest(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    original_version_id: str
    original_version_number: int = 1
    revised_version_number: int = 2
    original_requirements: list[dict]
    revised_requirements: list[dict]
    evaluations: list[dict] = []


class CorrigendumApproval(BaseModel):
    officer: str = Field(min_length=1, max_length=160)
    note: str = Field(min_length=1, max_length=1000)
    role: str = OfficerRole.PROCUREMENT_OFFICER.value


class OfficerDecisionRequest(BaseModel):
    tender_id: str
    target_type: str = Field(min_length=1, max_length=80)
    target_id: str = Field(min_length=1, max_length=160)
    action: str
    system_status: str = Field(min_length=1, max_length=80)
    officer_status: str = Field(min_length=1, max_length=80)
    officer_id: str = Field(min_length=1, max_length=160)
    role: str
    reason: str = ""


class VendorOrganizationPatch(BaseModel):
    legal_name: str | None = Field(default=None, min_length=1, max_length=240)
    trade_name: str | None = Field(default=None, max_length=240)
    pan: str | None = Field(default=None, max_length=32)
    gstin: str | None = Field(default=None, max_length=32)
    udyam: str | None = Field(default=None, max_length=64)
    enterprise_type: str | None = Field(default=None, max_length=120)
    location: str | None = Field(default=None, max_length=240)


class CapabilityCreate(BaseModel):
    category: str
    name: str = Field(min_length=1, max_length=240)
    attributes: dict = Field(default_factory=dict)


class CapabilityPatch(BaseModel):
    category: str | None = None
    name: str | None = Field(default=None, min_length=1, max_length=240)
    attributes: dict | None = None


class VendorTenderMetadata(BaseModel):
    reference: str = Field(default="", max_length=160)
    title: str = Field(default="Imported tender", max_length=240)
    authority: str = Field(default="", max_length=240)


class VendorCorrigendumAcknowledgement(BaseModel):
    note: str = Field(default="", max_length=1000)


settings = get_settings()
schema_path = str(Path(__file__).with_name("db_schema.sql"))
repo: Repository = InMemoryRepository() if settings.app_env == "test" else PostgresRepository(settings.database_url, schema_path)
storage: ObjectStorage = LocalObjectStorage(Path(settings.storage_root))
extractor = create_extractor(settings)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    repo.initialize()
    yield


app = FastAPI(title="ProcureAI API", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "procureai-api"}


@app.post("/api/v1/demo/reset")
def reset_demo_state() -> dict:
    """Reset only the in-memory prototype fixture; never available in production."""
    if settings.app_env not in {"test", "development"} or not isinstance(repo, InMemoryRepository):
        raise HTTPException(403, "Demo reset is available only for the in-memory prototype environment")
    for collection_name in ("tenders", "documents", "jobs", "corrigendum_analyses", "decisions", "audit_events", "vendor_organizations", "capabilities", "vendor_evidence", "vendor_evidence_versions", "vendor_evidence_extractions", "capability_evidence", "vendor_tenders", "vendor_tender_requirements", "vendor_tender_evaluations", "vendor_corrigendums", "vendor_corrigendum_changes", "vendor_corrigendum_evaluations"):
        getattr(repo, collection_name).clear()
    tender = repo.create_tender("Shared SIH Industrial Procurement Tender")
    return {"status": "RESET", "government_tender": government_tender_response(tender), "next_step": "Upload the tender PDF in the Vendor Portal and provide this Government tender ID to link both portals."}


def vendor_organization_response(organization: VendorOrganization) -> dict:
    return {
        "id": organization.id,
        "legal_name": organization.legal_name,
        "trade_name": organization.trade_name,
        "pan": organization.pan,
        "gstin": organization.gstin,
        "udyam": organization.udyam,
        "enterprise_type": organization.enterprise_type,
        "location": organization.location,
        "updated_at": organization.updated_at,
    }


def get_or_create_vendor_organization(principal: VendorPrincipal) -> VendorOrganization:
    organization = repo.get_vendor_organization(principal.organization_id)
    if organization:
        return organization
    if settings.app_env not in {"test", "development"}:
        raise HTTPException(404, "Vendor organization not found")
    organization = VendorOrganization(
        id=principal.organization_id,
        legal_name="Apex Heavy Industries Ltd.",
        trade_name="Apex Heavy Industries",
        pan="ABCDE1234F",
        gstin="27AADCA9094B1Z5",
        udyam="UDYAM-MH-18-0012345",
        enterprise_type="Small Enterprise (Manufacturing & Supply)",
        location="Pune, Maharashtra, India",
        updated_at=now(),
    )
    return repo.upsert_vendor_organization(organization)


@app.get("/api/v1/vendor/me")
def get_vendor_me(principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    organization = get_or_create_vendor_organization(principal)
    return {"subject": principal.subject, "role": principal.role, "organization": vendor_organization_response(organization)}


@app.get("/api/v1/vendor/organization")
def get_vendor_organization(principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    return vendor_organization_response(get_or_create_vendor_organization(principal))


@app.patch("/api/v1/vendor/organization")
def update_vendor_organization(payload: VendorOrganizationPatch, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    if principal.role not in {"OWNER", "ADMIN"}:
        raise HTTPException(403, "Vendor role cannot update organization profile")
    current = get_or_create_vendor_organization(principal)
    values = payload.model_dump(exclude_unset=True)
    updated = VendorOrganization(**{
        "id": current.id,
        "legal_name": values.get("legal_name", current.legal_name),
        "trade_name": values.get("trade_name", current.trade_name),
        "pan": values.get("pan", current.pan),
        "gstin": values.get("gstin", current.gstin),
        "udyam": values.get("udyam", current.udyam),
        "enterprise_type": values.get("enterprise_type", current.enterprise_type),
        "location": values.get("location", current.location),
        "updated_at": now(),
    })
    return vendor_organization_response(repo.upsert_vendor_organization(updated))


def validate_capability_category(category: str) -> str:
    normalized = category.strip().upper()
    if normalized not in CAPABILITY_CATEGORIES:
        raise HTTPException(422, f"Unsupported capability category: {category}")
    return normalized


@app.get("/api/v1/vendor/capabilities")
def list_vendor_capabilities(principal: VendorPrincipal = Depends(get_vendor_principal)) -> list[dict]:
    capabilities = repo.list_capabilities(principal.organization_id)
    for capability in capabilities:
        capability["evidence"] = repo.list_capability_evidence(principal.organization_id, capability["id"])
    return capabilities


@app.post("/api/v1/vendor/capabilities", status_code=201)
def create_vendor_capability(payload: CapabilityCreate, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    if principal.role not in {"OWNER", "ADMIN", "BID_MANAGER", "COMPLIANCE_REVIEWER", "CONTRIBUTOR"}:
        raise HTTPException(403, "Vendor role cannot create capabilities")
    capability = repo.create_capability(principal.organization_id, validate_capability_category(payload.category), payload.name.strip(), payload.attributes)
    capability["evidence"] = []
    return capability


@app.patch("/api/v1/vendor/capabilities/{capability_id}")
def update_vendor_capability(capability_id: str, payload: CapabilityPatch, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    if principal.role not in {"OWNER", "ADMIN", "BID_MANAGER", "COMPLIANCE_REVIEWER", "CONTRIBUTOR"}:
        raise HTTPException(403, "Vendor role cannot update capabilities")
    values = payload.model_dump(exclude_unset=True)
    if "category" in values:
        values["category"] = validate_capability_category(values["category"])
    capability = repo.update_capability(principal.organization_id, capability_id, values)
    if not capability:
        raise HTTPException(404, "Capability not found")
    capability["evidence"] = repo.list_capability_evidence(principal.organization_id, capability_id)
    return capability


def parse_optional_date(value: str | None, label: str) -> str | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError as exc:
        raise HTTPException(422, f"{label} must be an ISO date (YYYY-MM-DD)") from exc


def vendor_evidence_response(evidence: dict) -> dict:
    current = evidence.get("current_version", {})
    return {
        "id": evidence["id"],
        "organization_id": evidence["organization_id"],
        "document_type": evidence["document_type"],
        "filename": evidence["filename"],
        "mime_type": evidence["mime_type"],
        "size": evidence["size"],
        "sha256": evidence["sha256"],
        "issue_date": evidence["issue_date"],
        "expiry_date": evidence["expiry_date"],
        "lifecycle_status": evidence["lifecycle_status"],
        "processing_status": evidence["processing_status"],
        "processing_error": evidence.get("processing_error"),
        "uploaded_at": evidence["uploaded_at"],
        "current_version_id": evidence["current_version_id"],
        "capability_ids": evidence.get("capability_ids", []),
        "current_version": current,
        "versions": evidence.get("versions", []),
    }


@app.get("/api/v1/vendor/evidence")
def list_vendor_evidence(principal: VendorPrincipal = Depends(get_vendor_principal)) -> list[dict]:
    return [vendor_evidence_response(item) for item in repo.list_vendor_evidence(principal.organization_id)]


@app.get("/api/v1/vendor/evidence/{evidence_id}/content")
def get_vendor_evidence_content_route(evidence_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> Response:
    evidence = repo.get_vendor_evidence(principal.organization_id, evidence_id)
    if not evidence:
        raise HTTPException(404, "Evidence document not found")
    current = evidence["current_version"]
    try:
        content = storage.read(current["object_path"], current["sha256"])
    except StorageError as exc:
        raise HTTPException(404, f"Evidence content unavailable: {exc}") from exc
    return Response(content=content, media_type="application/pdf", headers={
        "Content-Disposition": f'inline; filename="{current["filename"].replace(chr(34), "")}"',
        "Cache-Control": "no-store",
    })


@app.get("/api/v1/vendor/evidence/{evidence_id}")
def get_vendor_evidence(evidence_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    evidence = repo.get_vendor_evidence(principal.organization_id, evidence_id)
    if not evidence:
        raise HTTPException(404, "Evidence document not found")
    return vendor_evidence_response(evidence)


@app.post("/api/v1/vendor/evidence", status_code=201)
async def upload_vendor_evidence(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    document_type: str = Form("OTHER"),
    issue_date: str | None = Form(None),
    expiry_date: str | None = Form(None),
    capability_id: str | None = Form(None),
    principal: VendorPrincipal = Depends(get_vendor_principal),
) -> dict:
    if principal.role not in {"OWNER", "ADMIN", "BID_MANAGER", "COMPLIANCE_REVIEWER", "CONTRIBUTOR"}:
        raise HTTPException(403, "Vendor role cannot upload evidence")
    filename = file.filename or "evidence.pdf"
    if file.content_type != "application/pdf" and not filename.lower().endswith(".pdf"):
        raise HTTPException(415, "Only PDF evidence documents are supported in Phase B")
    issue = parse_optional_date(issue_date, "issue_date")
    expiry = parse_optional_date(expiry_date, "expiry_date")
    if issue and expiry and expiry < issue:
        raise HTTPException(422, "expiry_date cannot be earlier than issue_date")
    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(413, "Evidence document exceeds the configured upload limit")
    evidence_id = str(uuid4())
    try:
        object_path = storage.put(evidence_id, filename, content)
    except StorageError as exc:
        raise HTTPException(503, f"Evidence storage failed: {exc}") from exc
    evidence = repo.create_vendor_evidence(principal.organization_id, {
        "filename": filename, "document_type": document_type.strip() or "OTHER", "mime_type": "application/pdf",
        "size": len(content), "sha256": storage.sha256(content), "object_path": object_path,
        "issue_date": issue, "expiry_date": expiry, "uploaded_at": now(),
    })
    if capability_id and not repo.link_capability_evidence(principal.organization_id, capability_id, evidence["id"]):
        raise HTTPException(404, "Capability not found")
    version_id = evidence["current_version_id"]
    background_tasks.add_task(process_vendor_evidence, principal.organization_id, evidence["id"], version_id, object_path, evidence["sha256"], filename, issue, expiry)
    return vendor_evidence_response(repo.get_vendor_evidence(principal.organization_id, evidence["id"]))


@app.post("/api/v1/vendor/evidence/{evidence_id}/replace", status_code=201)
async def replace_vendor_evidence(
    evidence_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    issue_date: str | None = Form(None),
    expiry_date: str | None = Form(None),
    principal: VendorPrincipal = Depends(get_vendor_principal),
) -> dict:
    if principal.role not in {"OWNER", "ADMIN", "BID_MANAGER", "COMPLIANCE_REVIEWER", "CONTRIBUTOR"}:
        raise HTTPException(403, "Vendor role cannot replace evidence")
    existing = repo.get_vendor_evidence(principal.organization_id, evidence_id)
    if not existing:
        raise HTTPException(404, "Evidence document not found")
    filename = file.filename or existing["filename"]
    if file.content_type != "application/pdf" and not filename.lower().endswith(".pdf"):
        raise HTTPException(415, "Only PDF evidence documents are supported in Phase B")
    issue = parse_optional_date(issue_date, "issue_date")
    expiry = parse_optional_date(expiry_date, "expiry_date")
    if issue and expiry and expiry < issue:
        raise HTTPException(422, "expiry_date cannot be earlier than issue_date")
    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(413, "Evidence document exceeds the configured upload limit")
    version_id = str(uuid4())
    try:
        object_path = storage.put(version_id, filename, content)
    except StorageError as exc:
        raise HTTPException(503, f"Evidence storage failed: {exc}") from exc
    updated = repo.create_vendor_evidence_version(principal.organization_id, evidence_id, {
        "filename": filename, "mime_type": "application/pdf", "size": len(content),
        "sha256": storage.sha256(content), "object_path": object_path, "issue_date": issue, "expiry_date": expiry,
        "uploaded_at": now(),
    })
    version_id = updated["current_version_id"]
    background_tasks.add_task(process_vendor_evidence, principal.organization_id, evidence_id, version_id, object_path, updated["sha256"], filename, issue, expiry)
    return vendor_evidence_response(repo.get_vendor_evidence(principal.organization_id, evidence_id))


@app.post("/api/v1/vendor/evidence/{evidence_id}/capabilities")
def link_vendor_evidence(evidence_id: str, capability_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    if not repo.link_capability_evidence(principal.organization_id, capability_id, evidence_id):
        raise HTTPException(404, "Capability or evidence document not found")
    return vendor_evidence_response(repo.get_vendor_evidence(principal.organization_id, evidence_id))


def vendor_tender_response(tender: dict) -> dict:
    lifecycle = "UPLOADED"
    completed_corrigendums = repo.list_vendor_corrigendums(tender["organization_id"], tender["id"])
    if tender.get("processing_status") == "PROCESSING":
        lifecycle = "PROCESSING"
    elif tender.get("processing_status") == "FAILED":
        lifecycle = "FAILED"
    elif tender.get("processing_status") == "COMPLETED":
        lifecycle = "EVALUATED" if repo.get_vendor_matrix(tender["organization_id"], tender["id"]) and repo.get_vendor_matrix(tender["organization_id"], tender["id"])["evaluations"] else "READY"
        if any(item.get("processing_status") == "COMPLETED" for item in completed_corrigendums):
            lifecycle = "CORRIGENDUM_UPDATED"
    version = f"{1 + sum(1 for item in completed_corrigendums if item.get('processing_status') == 'COMPLETED')}.0"
    return {**{key: value for key, value in tender.items() if key != "object_path"}, "lifecycle": lifecycle, "version": version}


def government_tender_response(tender) -> dict:
    documents = repo.get_tender_documents(tender.id)
    status = "UPLOADED" if not documents else "EVALUATED" if any(document.state == "READY" for document in documents) else "PROCESSING"
    version = "1.0"
    analyses = repo.list_corrigendum_analyses(tender.id)
    approved = [item for item in analyses if item.get("corrigendum", {}).get("status") == "APPROVED"]
    if approved:
        status = "CORRIGENDUM_UPDATED"
        version = f"{approved[-1].get('revised_version', {}).get('version_number', 2)}.0"
    linked_vendor_tenders = [vendor_tender_response(item) for item in repo.list_vendor_tender_links(tender.id)]
    if linked_vendor_tenders and status == "UPLOADED":
        if any(item.get("lifecycle") == "CORRIGENDUM_UPDATED" for item in linked_vendor_tenders):
            status = "CORRIGENDUM_UPDATED"
            version = next(item["version"] for item in linked_vendor_tenders if item.get("lifecycle") == "CORRIGENDUM_UPDATED")
        elif any(item.get("lifecycle") == "EVALUATED" for item in linked_vendor_tenders):
            status = "EVALUATED"
        elif any(item.get("lifecycle") == "PROCESSING" for item in linked_vendor_tenders):
            status = "PROCESSING"
    return {**tender.__dict__, "status": status, "version": version}


@app.get("/api/v1/vendor/tenders")
def list_vendor_tenders(principal: VendorPrincipal = Depends(get_vendor_principal)) -> list[dict]:
    return [vendor_tender_response(item) for item in repo.list_vendor_tenders(principal.organization_id)]


@app.get("/api/v1/vendor/tenders/{tender_id}")
def get_vendor_tender(tender_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    tender = repo.get_vendor_tender(principal.organization_id, tender_id)
    if not tender:
        raise HTTPException(404, "Vendor tender not found")
    return vendor_tender_response(tender)


@app.post("/api/v1/vendor/tenders/{tender_id}/link-government/{government_tender_id}")
def link_vendor_tender_to_government(tender_id: str, government_tender_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    current = repo.get_vendor_tender(principal.organization_id, tender_id)
    if not current:
        raise HTTPException(404, "Vendor tender not found")
    if current.get("government_tender_id") and current["government_tender_id"] != government_tender_id:
        raise HTTPException(409, "Vendor tender is already linked to a different Government tender")
    linked = repo.link_vendor_tender_to_government(principal.organization_id, tender_id, government_tender_id)
    if not linked:
        raise HTTPException(404, "Vendor or Government tender not found")
    return vendor_tender_response(linked)


@app.post("/api/v1/vendor/tenders/{tender_id}/retry")
def retry_vendor_tender_processing(tender_id: str, background_tasks: BackgroundTasks, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    if principal.role not in {"OWNER", "ADMIN", "BID_MANAGER", "COMPLIANCE_REVIEWER", "CONTRIBUTOR"}:
        raise HTTPException(403, "Vendor role cannot retry tender processing")
    tender = repo.get_vendor_tender(principal.organization_id, tender_id)
    if not tender:
        raise HTTPException(404, "Vendor tender not found")
    if tender["processing_status"] != "FAILED":
        raise HTTPException(409, "Only failed tenders can be retried")
    repo.update_vendor_tender_processing(principal.organization_id, tender_id, "PROCESSING")
    background_tasks.add_task(process_vendor_tender, principal.organization_id, tender_id, tender["object_path"], tender["sha256"], tender["filename"])
    return vendor_tender_response(repo.get_vendor_tender(principal.organization_id, tender_id))


def vendor_corrigendum_response(record: dict) -> dict:
    return {key: value for key, value in record.items() if key != "object_path"}


@app.get("/api/v1/vendor/tenders/{tender_id}/corrigendums")
def list_vendor_corrigendums(tender_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> list[dict]:
    if not repo.get_vendor_tender(principal.organization_id, tender_id):
        raise HTTPException(404, "Vendor tender not found")
    return [vendor_corrigendum_response(item) for item in repo.list_vendor_corrigendums(principal.organization_id, tender_id)]


@app.get("/api/v1/vendor/tenders/{tender_id}/corrigendums/{corrigendum_id}")
def get_vendor_corrigendum(tender_id: str, corrigendum_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    record = repo.get_vendor_corrigendum(principal.organization_id, corrigendum_id)
    if not record or record["tender_id"] != tender_id:
        raise HTTPException(404, "Vendor corrigendum not found")
    return {"corrigendum": vendor_corrigendum_response(record), "changes": repo.get_vendor_corrigendum_changes(principal.organization_id, corrigendum_id), "evaluations": repo.get_vendor_corrigendum_evaluations(principal.organization_id, corrigendum_id)}


@app.post("/api/v1/vendor/tenders/{tender_id}/corrigendums", status_code=201)
async def upload_vendor_corrigendum(
    tender_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    principal: VendorPrincipal = Depends(get_vendor_principal),
) -> dict:
    if principal.role not in {"OWNER", "ADMIN", "BID_MANAGER", "COMPLIANCE_REVIEWER", "CONTRIBUTOR"}:
        raise HTTPException(403, "Vendor role cannot upload corrigenda")
    tender = repo.get_vendor_tender(principal.organization_id, tender_id)
    if not tender:
        raise HTTPException(404, "Vendor tender not found")
    filename = file.filename or "corrigendum.pdf"
    if file.content_type != "application/pdf" and not filename.lower().endswith(".pdf"):
        raise HTTPException(415, "Only PDF corrigenda are supported")
    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(413, "Corrigendum exceeds the configured upload limit")
    storage_id = str(uuid4())
    try:
        object_path = storage.put(storage_id, filename, content)
    except StorageError as exc:
        raise HTTPException(503, f"Corrigendum storage failed: {exc}") from exc
    record = repo.create_vendor_corrigendum(principal.organization_id, tender_id, {
        "filename": filename, "mime_type": "application/pdf", "size": len(content), "sha256": storage.sha256(content),
        "object_path": object_path, "processing_status": "PROCESSING", "processing_error": None,
        "created_at": now(), "processed_at": None, "acknowledged_at": None, "acknowledged_by": None, "acknowledgement_note": None,
    })
    background_tasks.add_task(process_vendor_corrigendum, principal.organization_id, record["id"], tender_id, object_path, record["sha256"], filename)
    return vendor_corrigendum_response(record)


@app.post("/api/v1/vendor/tenders/{tender_id}/corrigendums/{corrigendum_id}/retry")
def retry_vendor_corrigendum(tender_id: str, corrigendum_id: str, background_tasks: BackgroundTasks, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    record = repo.get_vendor_corrigendum(principal.organization_id, corrigendum_id)
    if not record or record["tender_id"] != tender_id:
        raise HTTPException(404, "Vendor corrigendum not found")
    if record["processing_status"] != "FAILED":
        raise HTTPException(409, "Only failed corrigenda can be retried")
    repo.update_vendor_corrigendum_processing(principal.organization_id, corrigendum_id, "PROCESSING")
    background_tasks.add_task(process_vendor_corrigendum, principal.organization_id, corrigendum_id, tender_id, record["object_path"], record["sha256"], record["filename"])
    return vendor_corrigendum_response(repo.get_vendor_corrigendum(principal.organization_id, corrigendum_id))


@app.post("/api/v1/vendor/tenders/{tender_id}/corrigendums/{corrigendum_id}/acknowledge")
def acknowledge_vendor_corrigendum(tender_id: str, corrigendum_id: str, payload: VendorCorrigendumAcknowledgement, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    record = repo.get_vendor_corrigendum(principal.organization_id, corrigendum_id)
    if not record or record["tender_id"] != tender_id:
        raise HTTPException(404, "Vendor corrigendum not found")
    if record["processing_status"] != "COMPLETED":
        raise HTTPException(409, "Corrigendum must finish processing before acknowledgement")
    acknowledged = repo.acknowledge_vendor_corrigendum(principal.organization_id, corrigendum_id, principal.subject, payload.note)
    return vendor_corrigendum_response(acknowledged)


@app.get("/api/v1/vendor/tenders/{tender_id}/compliance-matrix")
def get_vendor_compliance_matrix(tender_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    matrix = repo.get_vendor_matrix(principal.organization_id, tender_id)
    if not matrix:
        raise HTTPException(404, "Vendor tender not found")
    matrix["tender"] = vendor_tender_response(matrix["tender"])
    return matrix


@app.get("/api/v1/vendor/tenders/{tender_id}/intelligence")
def get_vendor_tender_intelligence(tender_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    matrix = repo.get_vendor_matrix(principal.organization_id, tender_id)
    if not matrix:
        raise HTTPException(404, "Vendor tender not found")
    return build_vendor_intelligence(matrix, repo.list_vendor_evidence(principal.organization_id))


@app.get("/api/v1/vendor/tenders/{tender_id}/requirements/{requirement_id}/investigation")
def get_vendor_requirement_investigation(tender_id: str, requirement_id: str, principal: VendorPrincipal = Depends(get_vendor_principal)) -> dict:
    matrix = repo.get_vendor_matrix(principal.organization_id, tender_id)
    if not matrix:
        raise HTTPException(404, "Vendor tender not found")
    requirement = next((item for item in matrix["requirements"] if item["id"] == requirement_id), None)
    evaluation = next((item for item in matrix["evaluations"] if item["requirement_id"] == requirement_id), None)
    if not requirement or not evaluation:
        raise HTTPException(404, "Requirement investigation not found")
    evidence = [repo.get_vendor_evidence(principal.organization_id, item["evidence_id"]) for item in evaluation["evidence"]]
    return {"requirement": requirement, "evaluation": evaluation, "evidence": [item for item in evidence if item]}


@app.post("/api/v1/vendor/tenders", status_code=201)
async def upload_vendor_tender(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    reference: str = Form(""),
    title: str = Form("Imported tender"),
    authority: str = Form(""),
    government_tender_id: str | None = Form(None),
    principal: VendorPrincipal = Depends(get_vendor_principal),
) -> dict:
    if principal.role not in {"OWNER", "ADMIN", "BID_MANAGER", "COMPLIANCE_REVIEWER", "CONTRIBUTOR"}:
        raise HTTPException(403, "Vendor role cannot upload tenders")
    filename = file.filename or "tender.pdf"
    if file.content_type != "application/pdf" and not filename.lower().endswith(".pdf"):
        raise HTTPException(415, "Only PDF tender documents are supported")
    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(413, "Tender document exceeds the configured upload limit")
    if government_tender_id and not repo.get_tender(government_tender_id):
        raise HTTPException(404, "Government tender not found for this link")
    storage_id = str(uuid4())
    try:
        object_path = storage.put(storage_id, filename, content)
    except StorageError as exc:
        raise HTTPException(503, f"Tender storage failed: {exc}") from exc
    tender = repo.create_vendor_tender(principal.organization_id, {
        "government_tender_id": government_tender_id, "reference": reference.strip(), "title": title.strip() or "Imported tender", "authority": authority.strip(),
        "filename": filename, "mime_type": "application/pdf", "size": len(content), "sha256": storage.sha256(content),
        "object_path": object_path, "processing_status": "PROCESSING", "processing_error": None,
        "created_at": now(), "processed_at": None,
    })
    background_tasks.add_task(process_vendor_tender, principal.organization_id, tender["id"], object_path, tender["sha256"], filename)
    return vendor_tender_response(tender)


@app.post("/api/v1/tenders", status_code=201)
def create_tender(payload: TenderCreate) -> dict:
    return government_tender_response(repo.create_tender(payload.title))


@app.get("/api/v1/tenders/{tender_id}")
def get_tender(tender_id: str) -> dict:
    tender = repo.get_tender(tender_id)
    if not tender:
        raise HTTPException(404, "Tender not found")
    return government_tender_response(tender)


@app.get("/api/v1/tenders/{tender_id}/vendor-links")
def get_tender_vendor_links(tender_id: str) -> dict:
    tender = repo.get_tender(tender_id)
    if not tender:
        raise HTTPException(404, "Tender not found")
    links = []
    for vendor_tender in repo.list_vendor_tender_links(tender_id):
        matrix = repo.get_vendor_matrix(vendor_tender["organization_id"], vendor_tender["id"])
        evaluations = matrix["evaluations"] if matrix else []
        vendor_projection = vendor_tender_response(vendor_tender)
        links.append({"vendor_tender_id": vendor_tender["id"], "organization_id": vendor_tender["organization_id"], "title": vendor_tender["title"], "reference": vendor_tender["reference"], "processing_status": vendor_tender["processing_status"], "lifecycle": vendor_projection["lifecycle"], "version": vendor_projection["version"], "requirement_count": len(matrix["requirements"]) if matrix else 0, "evaluation_counts": {status: sum(1 for item in evaluations if item.get("status") == status) for status in ("PASS", "MISSING", "REVIEW", "EXPIRED", "CONFLICT", "NOT_APPLICABLE")}})
    return {"government_tender": government_tender_response(tender), "vendor_links": links}


@app.post("/api/v1/tenders/{tender_id}/documents", status_code=201)
async def upload_document(tender_id: str, file: UploadFile = File(...)) -> dict:
    if not repo.get_tender(tender_id):
        raise HTTPException(404, "Tender not found")
    if file.content_type != "application/pdf" and not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(415, "Only PDF documents are accepted")
    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(413, "Document exceeds the configured size limit")
    if not content.startswith(b"%PDF"):
        raise HTTPException(415, "The uploaded document is not a valid PDF")
    document_id = str(uuid4())
    try:
        path = storage.put(document_id, file.filename or "document.pdf", content)
    except StorageError as exc:
        raise HTTPException(503, f"Document storage failed: {exc}") from exc
    record = DocumentRecord(document_id, tender_id, file.filename or "document.pdf", storage.sha256(content),
                            len(content), len(pdf_page_sizes(content)), "HASHED", path, now())
    repo.add_document(record)
    return document_response(record)


@app.post("/api/v1/tenders/{tender_id}/process")
def process_tender(tender_id: str, background_tasks: BackgroundTasks) -> dict:
    tender = repo.get_tender(tender_id)
    if not tender or not tender.documents:
        raise HTTPException(404, "Tender or uploaded document not found")
    job = repo.create_job(tender.documents[-1])
    background_tasks.add_task(run_job, job["id"])
    return job


@app.get("/api/v1/jobs/{job_id}")
def get_job(job_id: str) -> dict:
    job = repo.get_job(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    return job


@app.get("/api/v1/documents/{document_id}/evidence")
def get_evidence(document_id: str) -> dict:
    record = repo.get_document(document_id)
    if not record:
        raise HTTPException(404, "Document not found")
    if not record.evaluation:
        raise HTTPException(409, "Document has not finished processing")
    evaluated_field = record.evaluation.get("rule", {}).get("field")
    extraction = next((item for item in record.extraction if item.get("field") == evaluated_field), None)
    extraction = extraction or (record.extraction[0] if record.extraction else None)
    return {"document": {"id": record.id, "filename": record.filename, "sha256": record.sha256, "pages": record.pages},
            "evidence": extraction, "evaluation": record.evaluation}


@app.get("/api/v1/documents/{document_id}/content")
def get_document_content(document_id: str) -> Response:
    record = repo.get_document(document_id)
    if not record:
        raise HTTPException(404, "Document not found")
    try:
        content = storage.read(record.object_path, record.sha256)
    except StorageError as exc:
        raise HTTPException(404, f"Document content unavailable: {exc}") from exc
    return Response(content=content, media_type="application/pdf", headers={
        "Content-Disposition": f'inline; filename="{record.filename.replace(chr(34), "")}"',
        "Cache-Control": "no-store",
    })


def process_vendor_evidence(organization_id: str, evidence_id: str, version_id: str, object_path: str,
                            expected_sha256: str, filename: str, issue_date: str | None,
                            expiry_date: str | None) -> None:
    try:
        content = storage.read(object_path, expected_sha256)
        if not content.startswith(b"%PDF"):
            raise MalformedDocumentError("Document does not have a valid PDF header")
        items = extractor.extract(filename, content)
        if not items and demo_fallback_enabled(settings):
            items = DeterministicMockExtractor().extract(filename, content)
        extracted = [serialize_extraction(item) for item in items]
        lifecycle = lifecycle_for_dates(issue_date, expiry_date)
        repo.save_vendor_extractions(organization_id, evidence_id, version_id, extracted, lifecycle)
    except StorageError as exc:
        repo.update_vendor_processing(organization_id, evidence_id, version_id, "INVALID", "FAILED", f"STORAGE_ERROR: {exc}")
    except ExtractionError as exc:
        if demo_fallback_enabled(settings):
            try:
                content = storage.read(object_path, expected_sha256)
                items = DeterministicMockExtractor().extract(filename, content)
                if items:
                    repo.save_vendor_extractions(organization_id, evidence_id, version_id, [serialize_extraction(item) for item in items], lifecycle_for_dates(issue_date, expiry_date))
                    return
            except Exception:
                pass
        repo.update_vendor_processing(organization_id, evidence_id, version_id, "INVALID", "FAILED", f"EXTRACTION_ERROR: {exc}")
    except Exception as exc:
        repo.update_vendor_processing(organization_id, evidence_id, version_id, "INVALID", "FAILED", f"PROCESSING_ERROR: {exc}")


def process_vendor_tender(organization_id: str, tender_id: str, object_path: str, expected_sha256: str, filename: str) -> None:
    try:
        content = storage.read(object_path, expected_sha256)
        fallback_used = False
        try:
            extracted = TenderRequirementExtractor(extractor, settings).extract(filename, content)
        except ExtractionError:
            if not demo_fallback_enabled(settings):
                raise
            extracted = TenderRequirementExtractor(DeterministicMockExtractor(), settings).extract(filename, content)
            fallback_used = True
        if not extracted:
            if demo_fallback_enabled(settings):
                extracted = TenderRequirementExtractor(DeterministicMockExtractor(), settings).extract(filename, content)
                fallback_used = True
            if not extracted:
                raise ExtractionError("No tender requirements were extracted; document requires review or retry")
        requirements = [{
            "requirement_key": item.requirement_id, "category": item.category, "clause_ref": item.clause_ref,
            "text": item.text, "normalized_value": item.normalized_value, "mandatory": item.mandatory,
            "expected_evidence_type": item.expected_evidence_type, "rule": item.rule,
            "confidence": item.confidence, "extraction_status": item.extraction_status,
            "source_document": item.source_document, "page": item.page, "bbox": list(item.bbox) if item.bbox else None,
        } for item in extracted]
        stored_requirements = repo.save_vendor_requirements(organization_id, tender_id, requirements)
        clause_conflicts = conflicting_requirement_ids(stored_requirements)
        capabilities = repo.list_capabilities(organization_id)
        all_evidence = repo.list_vendor_evidence(organization_id)
        candidates_by_requirement: dict[str, list[tuple[dict, dict]]] = {}
        for requirement in stored_requirements:
            candidates: list[tuple[dict, dict]] = []
            for capability in capabilities:
                for evidence in repo.list_capability_evidence(organization_id, capability["id"]):
                    if evidence_matches(requirement, capability, evidence):
                        candidates.append((capability, evidence))
            # Unlinked evidence remains eligible only when its extracted field matches the rule.
            for evidence in all_evidence:
                if any(existing[1]["id"] == evidence["id"] for existing in candidates):
                    continue
                if evidence_matches(requirement, {"category": "", "name": ""}, evidence):
                    candidates.append(({"category": "", "name": ""}, evidence))
            candidates_by_requirement[requirement["id"]] = candidates
        evaluations = []
        for requirement in stored_requirements:
            evaluation_input = {**requirement, "id": requirement["id"]}
            if requirement["id"] in clause_conflicts:
                evaluations.append({
                    "requirement_id": requirement["id"], "status": "CONFLICT", "required_value": requirement.get("normalized_value"),
                    "vendor_value": None, "rule": requirement.get("rule"), "evidence": [],
                    "explanation": clause_conflicts[requirement["id"]], "provenance": ["DEMO_FALLBACK" if fallback_used else "AI_EXTRACTED", "DETERMINISTIC_EVALUATED"],
                })
            else:
                evaluation = evaluate_vendor_requirement(evaluation_input, candidates_by_requirement[requirement["id"]])
                if fallback_used:
                    evaluation["provenance"] = ["DEMO_FALLBACK", "DETERMINISTIC_EVALUATED"]
                evaluations.append(evaluation)
        repo.save_vendor_evaluations(organization_id, tender_id, evaluations)
        repo.update_vendor_tender_processing(organization_id, tender_id, "COMPLETED")
    except StorageError as exc:
        repo.update_vendor_tender_processing(organization_id, tender_id, "FAILED", f"STORAGE_ERROR: {exc}")
    except ExtractionError as exc:
        repo.update_vendor_tender_processing(organization_id, tender_id, "FAILED", f"EXTRACTION_ERROR: {exc}")
    except Exception as exc:
        repo.update_vendor_tender_processing(organization_id, tender_id, "FAILED", f"PROCESSING_ERROR: {exc}")


def process_vendor_corrigendum(organization_id: str, corrigendum_id: str, tender_id: str, object_path: str, expected_sha256: str, filename: str) -> None:
    try:
        content = storage.read(object_path, expected_sha256)
        try:
            changes = CorrigendumChangeExtractor(extractor).extract(filename, content)
        except ExtractionError:
            if not demo_fallback_enabled(settings):
                raise
            changes = CorrigendumChangeExtractor(DeterministicMockExtractor()).extract(filename, content)
        if not changes and demo_fallback_enabled(settings):
            changes = CorrigendumChangeExtractor(DeterministicMockExtractor()).extract(filename, content)
        matrix = repo.get_vendor_matrix(organization_id, tender_id)
        if not matrix:
            raise ExtractionError("Tender matrix is unavailable for corrigendum impact analysis")
        requirements = matrix["requirements"]
        evaluations = {item["requirement_id"]: item for item in matrix["evaluations"]}
        capabilities = repo.list_capabilities(organization_id)
        all_evidence = repo.list_vendor_evidence(organization_id)
        stored_changes = []
        revised_evaluations = []
        for change in changes:
            original = next((item for item in requirements if item.get("clause_ref") == change.clause_ref or item.get("requirement_key") == change.clause_ref or item.get("id") == change.clause_ref), None)
            is_added = original is None and change.change_type in {"REQUIREMENT_ADDED", "RULE_ADDED"}
            if is_added:
                original = repo.save_vendor_requirements(organization_id, tender_id, [{
                    "requirement_key": change.clause_ref, "category": "OTHER", "clause_ref": change.clause_ref,
                    "text": change.revised_text or "Added requirement", "normalized_value": change.revised_value,
                    "mandatory": change.mandatory if change.mandatory is not None else True,
                    "expected_evidence_type": change.expected_evidence_type or "OTHER", "rule": change.rule,
                    "confidence": change.confidence, "extraction_status": change.extraction_status,
                    "source_document": change.source_document, "page": change.page, "bbox": list(change.bbox) if change.bbox else None,
                }])[0]
            requirement_id = original["id"] if original else None
            before = evaluations.get(requirement_id, {"requirement_id": requirement_id, "status": "NOT_APPLICABLE", "required_value": None, "vendor_value": None, "rule": None, "evidence": [], "explanation": "No previous evaluation", "provenance": []})
            revised_requirement = None
            if original:
                revised_requirement = {"text": change.revised_text or original.get("text"), "normalized_value": change.revised_value if change.revised_value is not None else original.get("normalized_value"), "rule": change.rule if change.rule is not None else original.get("rule"), "expected_evidence_type": change.expected_evidence_type or original.get("expected_evidence_type"), "mandatory": change.mandatory if change.mandatory is not None else original.get("mandatory")}
            requires_recalculation = bool(requirement_id and change.confidence >= 0.8 and change.extraction_status != "REVIEW" and change.change_type not in {"WORDING_ONLY", "ADMINISTRATIVE_NO_IMPACT", "REQUIREMENT_REMOVED"})
            if not requirement_id or change.confidence < 0.8 or change.extraction_status == "REVIEW":
                after = {**before, "status": "REVIEW", "explanation": "Corrigendum change is ambiguous or could not be deterministically mapped to a requirement", "provenance": ["AI_EXTRACTED", "DETERMINISTIC_EVALUATED"]}
                impact_status = "REVIEW"
            elif change.change_type == "REQUIREMENT_REMOVED":
                after = {**before, "status": "NOT_APPLICABLE", "explanation": "Requirement removed by corrigendum", "provenance": ["AI_EXTRACTED", "DETERMINISTIC_EVALUATED"]}
                impact_status = "RECALCULATED"
            elif not requires_recalculation:
                after = {**before, "explanation": "Wording or administrative change does not affect the deterministic evaluation", "provenance": ["AI_EXTRACTED", "DETERMINISTIC_EVALUATED"]}
                impact_status = "NO_IMPACT"
            else:
                candidates = []
                for capability in capabilities:
                    for evidence in repo.list_capability_evidence(organization_id, capability["id"]):
                        if evidence_matches({**original, **revised_requirement}, capability, evidence):
                            candidates.append((capability, evidence))
                for evidence in all_evidence:
                    if not any(existing[1]["id"] == evidence["id"] for existing in candidates) and evidence_matches({**original, **revised_requirement}, {"category": "", "name": ""}, evidence):
                        candidates.append(({"category": "", "name": ""}, evidence))
                after = evaluate_vendor_requirement({**original, **revised_requirement, "id": requirement_id, "confidence": change.confidence, "extraction_status": change.extraction_status}, candidates)
                impact_status = "RECALCULATED"
            affected_evidence = after.get("evidence", [])
            stored_changes.append({"affected_requirement_id": requirement_id, "change_type": change.change_type, "clause_ref": change.clause_ref, "original_text": change.original_text or (None if is_added else (original or {}).get("text")), "revised_text": change.revised_text, "original_value": None if is_added else (original or {}).get("normalized_value"), "revised_value": change.revised_value, "revised_requirement": revised_requirement, "confidence": change.confidence, "extraction_status": change.extraction_status, "source_document": change.source_document, "page": change.page, "bbox": list(change.bbox) if change.bbox else None, "requires_recalculation": requires_recalculation, "impact_status": impact_status, "affected_evidence": affected_evidence, "before_evaluation": before, "after_evaluation": after})
            if requirement_id:
                revised_evaluations.append({"requirement_id": requirement_id, "before_evaluation": before, "after_evaluation": after})
        repo.save_vendor_corrigendum_changes(organization_id, corrigendum_id, tender_id, stored_changes)
        repo.save_vendor_corrigendum_evaluations(organization_id, corrigendum_id, tender_id, revised_evaluations)
        repo.update_vendor_corrigendum_processing(organization_id, corrigendum_id, "COMPLETED")
    except StorageError as exc:
        repo.update_vendor_corrigendum_processing(organization_id, corrigendum_id, "FAILED", f"STORAGE_ERROR: {exc}")
    except ExtractionError as exc:
        repo.update_vendor_corrigendum_processing(organization_id, corrigendum_id, "FAILED", f"EXTRACTION_ERROR: {exc}")
    except Exception as exc:
        repo.update_vendor_corrigendum_processing(organization_id, corrigendum_id, "FAILED", f"PROCESSING_ERROR: {exc}")


@app.get("/api/v1/tenders/{tender_id}/entity-forensics")
def get_entity_forensics(tender_id: str) -> dict:
    if not repo.get_tender(tender_id):
        raise HTTPException(404, "Tender not found")
    field_kinds = {"pan": IdentifierKind.PAN, "gst": IdentifierKind.GSTIN, "gstin": IdentifierKind.GSTIN,
                   "udyam": IdentifierKind.UDYAM, "udyam_number": IdentifierKind.UDYAM,
                   "bidder_name": IdentifierKind.BIDDER_NAME, "company_name": IdentifierKind.BIDDER_NAME}
    identifiers: list[IdentifierEvidence] = []
    for document in repo.get_tender_documents(tender_id):
        for item in document.extraction:
            kind = field_kinds.get(str(item.get("field", "")).lower())
            if not kind or not isinstance(item.get("raw_value"), str):
                continue
            bbox = tuple(item["bbox"]) if isinstance(item.get("bbox"), list) and len(item["bbox"]) == 4 else None
            identifiers.append(IdentifierEvidence(kind, item["raw_value"], "", item.get("source_document") or document.filename,
                                                  int(item.get("page", 1)), bbox, float(item.get("confidence", 0)), item.get("extractor_version", "unknown"),
                                                  document.id, document.sha256, float(item.get("page_width", 612)), float(item.get("page_height", 792))))
    resolution = resolve_entities(identifiers)
    return {"status": resolution.status.value, "comparisons": [
        {"kind": comparison.kind, "status": comparison.status.value, "reason": comparison.reason,
         "compared_values": list(comparison.compared_values), "evidence": [
              {"kind": str(item.kind), "raw_value": item.raw_value, "normalized_value": item.normalized_value,
              "source_document": item.source_document, "page": item.page, "bbox": list(item.bbox) if item.bbox else None,
              "confidence": item.confidence, "extractor_version": item.extractor_version,
              "document_id": item.document_id, "sha256": item.document_sha256,
              "page_width": item.page_width, "page_height": item.page_height}
             for item in comparison.evidence
         ]}
        for comparison in resolution.comparisons
    ]}


@app.post("/api/v1/tenders/{tender_id}/corrigendums/analyze", status_code=201)
def analyze_corrigendum(tender_id: str, payload: CorrigendumAnalyzeRequest) -> dict:
    if not repo.get_tender(tender_id):
        raise HTTPException(404, "Tender not found")
    original = TenderVersion(payload.original_version_id, tender_id, payload.original_version_number,
                             tuple(RequirementVersion(**item) for item in payload.original_requirements), now())
    revised = TenderVersion(f"{tender_id}-v{payload.revised_version_number}", tender_id, payload.revised_version_number,
                            tuple(RequirementVersion(**item) for item in payload.revised_requirements), now())
    snapshots = [EvaluationSnapshot(item["id"], original.id, item["bidder_id"], item["status"], tuple(item.get("rule_ids", [])), item.get("evidence", {}), item.get("result", {}), item.get("created_at", now())) for item in payload.evaluations]
    corrigendum = Corrigendum(str(uuid4()), tender_id, original.id, revised.id, payload.title, now())
    impact = analyze_impact(corrigendum, original, revised, snapshots)
    record = {"corrigendum": to_dict(corrigendum), "original_version": to_dict(original), "revised_version": to_dict(revised), "impact": to_dict(impact), "approved_by": None}
    repo.save_corrigendum_analysis(tender_id, impact.id, record)
    return {"id": impact.id, **record}


@app.get("/api/v1/tenders/{tender_id}/corrigendums")
def list_corrigendums(tender_id: str) -> list[dict]:
    if not repo.get_tender(tender_id):
        raise HTTPException(404, "Tender not found")
    return repo.list_corrigendum_analyses(tender_id)


@app.post("/api/v1/tenders/{tender_id}/corrigendums/{analysis_id}/approve")
def approve_corrigendum(tender_id: str, analysis_id: str, payload: CorrigendumApproval) -> dict:
    records = repo.list_corrigendum_analyses(tender_id)
    record = next((item for item in records if item["id"] == analysis_id), None)
    if not record:
        raise HTTPException(404, "Corrigendum analysis not found")
    if record.get("corrigendum", {}).get("status") == "APPROVED":
        raise HTTPException(409, "Corrigendum has already been approved")
    try:
        decision, _event = record_officer_decision(tender_id, "CORRIGENDUM", analysis_id, DecisionAction.CONFIRM,
                                                   record["impact"].get("status", "PENDING_OFFICER_REVIEW"), "APPROVED",
                                                   payload.officer, payload.role, payload.note)
    except (ValueError, PermissionError) as exc:
        raise HTTPException(403, str(exc)) from exc
    record["approved_by"] = {"officer": payload.officer, "role": payload.role, "note": payload.note, "decision_id": decision["id"], "approved_at": now()}
    record["corrigendum"]["status"] = "APPROVED"
    record["impact"]["status"] = "APPROVED"
    # Preserve the immutable before/after snapshots; approval only changes activation metadata.
    repo.update_corrigendum_analysis(tender_id, analysis_id, {key: value for key, value in record.items() if key != "id"})
    return record


@app.post("/api/v1/decisions", status_code=201)
def create_officer_decision(payload: OfficerDecisionRequest) -> dict:
    if not repo.get_tender(payload.tender_id):
        raise HTTPException(404, "Tender not found")
    try:
        decision, _event = record_officer_decision(payload.tender_id, payload.target_type, payload.target_id,
                                                   payload.action, payload.system_status, payload.officer_status,
                                                   payload.officer_id, payload.role, payload.reason)
    except (ValueError, PermissionError) as exc:
        raise HTTPException(403, str(exc)) from exc
    return decision


@app.get("/api/v1/decisions/{target_type}/{target_id}")
def list_officer_decisions(target_type: str, target_id: str, tender_id: str) -> list[dict]:
    return repo.list_decisions(tender_id, target_type, target_id)


@app.get("/api/v1/audit/events")
def get_audit_events(tender_id: str) -> list[dict]:
    return repo.list_audit_events(tender_id)


@app.get("/api/v1/audit/verify")
def verify_audit_events(tender_id: str) -> dict:
    return verify_chain(repo.list_audit_events(tender_id))


def record_officer_decision(tender_id: str, target_type: str, target_id: str, action: str,
                            system_status: str, officer_status: str, officer_id: str, role: str, reason: str) -> tuple[dict, dict]:
    created_at = now()
    decision = create_decision(tender_id, target_type, target_id, action, system_status, officer_status, officer_id, role, reason, created_at)
    decision_dict = {"id": decision.id, "tender_id": decision.tender_id, "target_type": decision.target_type, "target_id": decision.target_id,
                     "action": decision.action.value, "system_status": decision.system_status, "officer_status": decision.officer_status,
                     "officer_id": decision.officer_id, "role": decision.role.value, "reason": decision.reason, "created_at": decision.created_at}
    events = repo.list_audit_events(tender_id)
    event = build_audit_event(len(events) + 1, events[-1]["event_hash"] if events else "GENESIS", decision, created_at)
    repo.save_decision(decision_dict)
    repo.append_audit_event(tender_id, event)
    return decision_dict, event


def document_response(record: DocumentRecord) -> dict:
    return {"id": record.id, "tender_id": record.tender_id, "filename": record.filename,
            "sha256": record.sha256, "size": record.size, "pages": record.pages, "state": record.state,
            "created_at": record.created_at}


def run_job(job_id: str) -> None:
    job = repo.get_job(job_id)
    if not job:
        return
    record = repo.get_document(job["document_id"])
    if not record:
        repo.update_job(job_id, status="FAILED", error="Document not found")
        return
    repo.update_job(job_id, status="PROCESSING")
    try:
        content = storage.read(record.object_path, record.sha256)
        try:
            items = extractor.extract(record.filename, content)
        except ExtractionError:
            if not demo_fallback_enabled(settings):
                raise
            items = DeterministicMockExtractor().extract(record.filename, content)
        extraction = [{"field": item.field, "raw_value": item.raw_value, "normalized_value": item.normalized_value,
                       "page": item.page, "bbox": list(item.bbox) if item.bbox is not None else None, "confidence": item.confidence,
                       "extraction_status": item.extraction_status, "extractor_version": item.extractor_version,
                       "source_document": item.source_document or record.filename,
                       "bbox_space": item.bbox_space, "page_width": item.page_width, "page_height": item.page_height}
                      for item in items]
        evaluation = evaluate_extractions(items)
        repo.save_processing_result(record.id, extraction, evaluation, "READY")
        repo.update_job(job_id, status="COMPLETED")
    except StorageError as exc:
        repo.update_job(job_id, status="FAILED", error=f"STORAGE_ERROR: {exc}")
    except ExtractionError as exc:
        repo.update_job(job_id, status="FAILED", error=f"EXTRACTION_ERROR: {exc}")
    except Exception as exc:
        repo.update_job(job_id, status="FAILED", error=str(exc))
