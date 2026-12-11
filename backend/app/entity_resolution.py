from __future__ import annotations

from dataclasses import dataclass
from difflib import SequenceMatcher
from enum import StrEnum
import re
from typing import Protocol


class EntityStatus(StrEnum):
    MATCH = "MATCH"
    REVIEW = "REVIEW"
    CRITICAL_INCONSISTENCY = "CRITICAL_INCONSISTENCY"


class IdentifierKind(StrEnum):
    PAN = "PAN"
    GSTIN = "GSTIN"
    UDYAM = "UDYAM"
    BIDDER_NAME = "BIDDER_NAME"


@dataclass(frozen=True)
class IdentifierEvidence:
    kind: IdentifierKind | str
    raw_value: str
    normalized_value: str
    source_document: str
    page: int
    bbox: tuple[float, float, float, float] | None = None
    confidence: float = 1.0
    extractor_version: str = "deterministic-entity/1.0"
    document_id: str | None = None
    document_sha256: str | None = None
    page_width: float = 612.0
    page_height: float = 792.0


@dataclass(frozen=True)
class EntityComparison:
    kind: str
    status: EntityStatus
    reason: str
    compared_values: tuple[str, ...]
    evidence: tuple[IdentifierEvidence, ...]


@dataclass(frozen=True)
class EntityResolution:
    status: EntityStatus
    comparisons: tuple[EntityComparison, ...]


class VerificationAdapter(Protocol):
    def verify(self, identifier: IdentifierEvidence) -> "VerificationResult": ...


class VerificationStatus(StrEnum):
    VERIFIED = "VERIFIED"
    NOT_FOUND = "NOT_FOUND"
    TIMEOUT = "TIMEOUT"
    ERROR = "ERROR"


@dataclass(frozen=True)
class VerificationResult:
    identifier: str
    source: str
    status: VerificationStatus
    verified_fields: dict[str, str]
    request_id: str
    raw_payload_hash: str


class DeterministicVerificationAdapter:
    """Labeled local mock; no government network access is attempted."""

    def __init__(self, scenario: VerificationStatus = VerificationStatus.VERIFIED):
        self.scenario = scenario

    def verify(self, identifier: IdentifierEvidence) -> VerificationResult:
        return VerificationResult(identifier.normalized_value, "SIMULATED_GOVERNMENT_PORTAL", self.scenario, {}, "mock-request", "mock-payload")


_PAN = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]$")
_GSTIN = re.compile(r"^[0-9]{2}[A-Z0-9]{13}$")
_LEGAL_TERMS = {"PRIVATE", "PVT", "LIMITED", "LTD", "LLP", "INC", "INCORPORATED", "CO", "COMPANY"}


def normalize_identifier(kind: IdentifierKind | str, value: str) -> str:
    kind = IdentifierKind(str(kind).upper())
    cleaned = re.sub(r"[^A-Z0-9]", "", value.upper())
    if kind is IdentifierKind.GSTIN:
        return cleaned
    if kind is IdentifierKind.UDYAM:
        return re.sub(r"[^A-Z0-9]", "", value.upper())
    if kind is IdentifierKind.PAN:
        return cleaned
    return normalize_name(value)


def normalize_name(value: str) -> str:
    tokens = re.findall(r"[A-Z0-9]+", value.upper())
    substantive = [token for token in tokens if token not in _LEGAL_TERMS]
    return " ".join(substantive or tokens)


def _valid_identifier(kind: IdentifierKind, value: str) -> bool:
    if kind is IdentifierKind.PAN:
        return bool(_PAN.fullmatch(value))
    if kind is IdentifierKind.GSTIN:
        return bool(_GSTIN.fullmatch(value))
    if kind is IdentifierKind.UDYAM:
        return value.startswith("UDYAM") and len(value) >= 10
    return bool(value)


def resolve_entities(evidence: list[IdentifierEvidence]) -> EntityResolution:
    comparisons: list[EntityComparison] = []
    by_kind: dict[IdentifierKind, list[IdentifierEvidence]] = {kind: [] for kind in IdentifierKind}
    for item in evidence:
        try:
            kind = IdentifierKind(str(item.kind).upper())
        except ValueError:
            continue
        normalized = normalize_identifier(kind, item.raw_value)
        by_kind[kind].append(IdentifierEvidence(kind, item.raw_value, normalized, item.source_document, item.page, item.bbox, item.confidence, item.extractor_version, item.document_id, item.document_sha256, item.page_width, item.page_height))

    for kind in (IdentifierKind.PAN, IdentifierKind.GSTIN, IdentifierKind.UDYAM, IdentifierKind.BIDDER_NAME):
        items = by_kind[kind]
        if not items:
            comparisons.append(EntityComparison(kind.value, EntityStatus.REVIEW, f"Missing {kind.value} evidence", tuple(), tuple()))
            continue
        values = tuple(dict.fromkeys(item.normalized_value for item in items))
        if kind is IdentifierKind.BIDDER_NAME:
            status, reason = _compare_names(values)
        elif any(not _valid_identifier(kind, value) for value in values):
            status, reason = EntityStatus.REVIEW, f"Malformed {kind.value} identifier requires officer review"
        elif len(values) > 1:
            status, reason = EntityStatus.CRITICAL_INCONSISTENCY, f"Conflicting {kind.value} values across documents"
        else:
            status, reason = EntityStatus.MATCH, f"Exact normalized {kind.value} match across documents"
        comparisons.append(EntityComparison(kind.value, status, reason, values, tuple(items)))

    pans = {item.normalized_value for item in by_kind[IdentifierKind.PAN]}
    gst_pans = {item.normalized_value[2:12] for item in by_kind[IdentifierKind.GSTIN] if len(item.normalized_value) >= 12}
    if pans and gst_pans and pans != gst_pans:
        comparisons.append(EntityComparison("PAN_GSTIN_LINK", EntityStatus.CRITICAL_INCONSISTENCY,
                                            "GSTIN embedded PAN does not match PAN evidence", tuple(sorted(pans | gst_pans)),
                                            tuple(by_kind[IdentifierKind.PAN] + by_kind[IdentifierKind.GSTIN])))

    statuses = {comparison.status for comparison in comparisons}
    overall = EntityStatus.CRITICAL_INCONSISTENCY if EntityStatus.CRITICAL_INCONSISTENCY in statuses else EntityStatus.REVIEW if EntityStatus.REVIEW in statuses else EntityStatus.MATCH
    return EntityResolution(overall, tuple(comparisons))


def _compare_names(values: tuple[str, ...]) -> tuple[EntityStatus, str]:
    if len(values) == 1:
        return EntityStatus.MATCH, "Exact normalized bidder-name match"
    similarities = [SequenceMatcher(None, left, right).ratio() for index, left in enumerate(values) for right in values[index + 1:]]
    best = max(similarities, default=0.0)
    if best >= 0.9:
        return EntityStatus.MATCH, f"Legal-form/name formatting variation accepted (similarity {best:.2f})"
    if best >= 0.72:
        return EntityStatus.REVIEW, f"Name similarity is uncertain (similarity {best:.2f}); officer verification required"
    return EntityStatus.CRITICAL_INCONSISTENCY, f"Bidder names materially differ (similarity {best:.2f})"
