from __future__ import annotations

from datetime import date, datetime, timedelta, timezone


CAPABILITY_CATEGORIES = {
    "IDENTITY",
    "FINANCIAL",
    "EXPERIENCE",
    "CERTIFICATIONS",
    "TECHNICAL",
    "AUTHORIZATION",
}

DOCUMENT_LIFECYCLES = {"VALID", "EXPIRING_SOON", "EXPIRED", "INVALID", "PROCESSING"}


def lifecycle_for_dates(issue_date: str | None, expiry_date: str | None, today: date | None = None) -> str:
    """Return document lifecycle only; this function never evaluates tender compliance."""
    current = today or datetime.now(timezone.utc).date()
    try:
        issued = date.fromisoformat(issue_date) if issue_date else None
        expires = date.fromisoformat(expiry_date) if expiry_date else None
    except ValueError:
        return "INVALID"
    if issued and expires and expires < issued:
        return "INVALID"
    if expires is None:
        return "VALID"
    if expires < current:
        return "EXPIRED"
    if expires <= current + timedelta(days=30):
        return "EXPIRING_SOON"
    return "VALID"


def serialize_extraction(item) -> dict:
    bbox = list(item.bbox) if item.bbox and any(item.bbox) else None
    return {
        "field": item.field,
        "raw_value": item.raw_value,
        "normalized_value": item.normalized_value,
        "page": item.page,
        "bbox": bbox,
        "bbox_space": item.bbox_space if bbox else None,
        "page_width": item.page_width,
        "page_height": item.page_height,
        "confidence": item.confidence,
        "extraction_status": item.extraction_status,
        "extractor_version": item.extractor_version,
        "source_document": item.source_document,
        "provenance": "AI_EXTRACTED",
    }
