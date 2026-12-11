from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum
import hashlib
import json
from typing import Any
from uuid import uuid4


class OfficerRole(StrEnum):
    PROCUREMENT_OFFICER = "PROCUREMENT_OFFICER"
    ADMIN = "ADMIN"
    AUDITOR = "AUDITOR"
    VIEWER = "VIEWER"


class DecisionAction(StrEnum):
    CONFIRM = "CONFIRM"
    OVERRIDE = "OVERRIDE"


class AuthorizationError(PermissionError):
    pass


@dataclass(frozen=True)
class OfficerDecision:
    id: str
    tender_id: str
    target_type: str
    target_id: str
    action: DecisionAction
    system_status: str
    officer_status: str
    officer_id: str
    role: OfficerRole
    reason: str
    created_at: str


def authorize(role: OfficerRole | str, action: DecisionAction | str, reason: str) -> tuple[OfficerRole, DecisionAction]:
    role = OfficerRole(str(role).upper())
    action = DecisionAction(str(action).upper())
    if action is DecisionAction.OVERRIDE and not reason.strip():
        raise AuthorizationError("An override requires a reason")
    allowed = {
        OfficerRole.ADMIN: {DecisionAction.CONFIRM, DecisionAction.OVERRIDE},
        OfficerRole.PROCUREMENT_OFFICER: {DecisionAction.CONFIRM, DecisionAction.OVERRIDE},
        OfficerRole.AUDITOR: {DecisionAction.CONFIRM},
        OfficerRole.VIEWER: set(),
    }
    if action not in allowed[role]:
        raise AuthorizationError(f"Role {role.value} cannot perform {action.value}")
    return role, action


def create_decision(tender_id: str, target_type: str, target_id: str, action: DecisionAction | str,
                    system_status: str, officer_status: str, officer_id: str, role: OfficerRole | str,
                    reason: str, created_at: str) -> OfficerDecision:
    role, action = authorize(role, action, reason)
    return OfficerDecision(str(uuid4()), tender_id, target_type, target_id, action, system_status, officer_status,
                           officer_id, role, reason.strip(), created_at)


def build_audit_event(sequence: int, previous_hash: str, decision: OfficerDecision, created_at: str) -> dict[str, Any]:
    payload = {
        "decision_id": decision.id, "action": decision.action.value, "system_status": decision.system_status,
        "officer_status": decision.officer_status, "reason": decision.reason,
    }
    event = {"id": str(uuid4()), "sequence": sequence, "event_type": "OFFICER_DECISION", "actor_id": decision.officer_id,
             "role": decision.role.value, "target_type": decision.target_type, "target_id": decision.target_id,
             "payload": payload, "previous_hash": previous_hash, "created_at": created_at}
    event["event_hash"] = hash_event(event)
    return event


def hash_event(event: dict[str, Any]) -> str:
    canonical = {key: event[key] for key in ("sequence", "event_type", "actor_id", "role", "target_type", "target_id", "payload", "previous_hash", "created_at")}
    return hashlib.sha256(json.dumps(canonical, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def verify_chain(events: list[dict[str, Any]]) -> dict[str, Any]:
    if not events:
        return {"valid": False, "reason": "No audit events recorded", "event_count": 0, "head_hash": "GENESIS"}
    expected_previous = "GENESIS"
    for index, event in enumerate(events, start=1):
        if event.get("sequence") != index:
            return {"valid": False, "reason": f"Sequence break at event {event.get('id')}"}
        if event.get("previous_hash") != expected_previous:
            return {"valid": False, "reason": f"Previous hash mismatch at event {event.get('id')}"}
        if event.get("event_hash") != hash_event(event):
            return {"valid": False, "reason": f"Event hash mismatch at event {event.get('id')}"}
        expected_previous = event["event_hash"]
    return {"valid": True, "reason": "Audit chain verified", "event_count": len(events), "head_hash": expected_previous}
