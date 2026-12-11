from __future__ import annotations

from dataclasses import asdict, dataclass, field
import json
from typing import Any
from uuid import uuid4

from backend.app.core.rules.engine import evaluate_rules
from backend.app.core.rules.types import Rule
from backend.app.domain.statuses import DecisionStatus


@dataclass(frozen=True)
class RequirementVersion:
    clause_id: str
    title: str
    text: str
    category: str
    rule_id: str | None = None
    rule: dict[str, Any] | None = None


@dataclass(frozen=True)
class TenderVersion:
    id: str
    tender_id: str
    version_number: int
    requirements: tuple[RequirementVersion, ...]
    created_at: str


@dataclass(frozen=True)
class Corrigendum:
    id: str
    tender_id: str
    original_version_id: str
    revised_version_id: str
    title: str
    issued_at: str
    status: str = "DRAFT"


@dataclass(frozen=True)
class EvaluationSnapshot:
    id: str
    tender_version_id: str
    bidder_id: str
    status: str
    rule_ids: tuple[str, ...]
    evidence: dict[str, Any]
    result: dict[str, Any]
    created_at: str


@dataclass(frozen=True)
class RuleChange:
    clause_id: str
    change_type: str
    summary: str
    original: RequirementVersion | None
    revised: RequirementVersion | None
    affected_rule_ids: tuple[str, ...] = field(default_factory=tuple)


@dataclass(frozen=True)
class BidderImpact:
    bidder_id: str
    old_status: str
    new_status: str | None
    affected_rule_ids: tuple[str, ...]
    reason: str
    before: dict[str, Any]
    after: dict[str, Any] | None


@dataclass(frozen=True)
class ImpactAnalysis:
    id: str
    corrigendum_id: str
    status: str
    changes: tuple[RuleChange, ...]
    affected_rule_ids: tuple[str, ...]
    affected_bidders: tuple[BidderImpact, ...]
    requires_officer_review: bool = True


def analyze_impact(corrigendum: Corrigendum, original: TenderVersion, revised: TenderVersion,
                   snapshots: list[EvaluationSnapshot]) -> ImpactAnalysis:
    changes = compare_requirements(original.requirements, revised.requirements)
    affected_rules = tuple(dict.fromkeys(rule_id for change in changes for rule_id in change.affected_rule_ids))
    impacts: list[BidderImpact] = []
    revised_by_rule = {requirement.rule_id: requirement for requirement in revised.requirements if requirement.rule_id and requirement.rule}
    for snapshot in snapshots:
        relevant = tuple(rule_id for rule_id in snapshot.rule_ids if rule_id in affected_rules)
        if not relevant and not any(change.change_type == "RULE_ADDED" for change in changes):
            continue
        after = recalculate_snapshot(snapshot, revised_by_rule, set(relevant) | {change.revised.rule_id for change in changes if change.change_type == "RULE_ADDED" and change.revised and change.revised.rule_id})
        impacts.append(BidderImpact(snapshot.bidder_id, snapshot.status, after.get("status"), relevant,
                                    _impact_reason(changes, snapshot, after), snapshot.result, after))
    status = "NO_IMPACT" if not affected_rules else "PENDING_OFFICER_REVIEW"
    return ImpactAnalysis(str(uuid4()), corrigendum.id, status, tuple(changes), affected_rules, tuple(impacts), True)


def compare_requirements(original: tuple[RequirementVersion, ...], revised: tuple[RequirementVersion, ...]) -> list[RuleChange]:
    old = {item.clause_id: item for item in original}
    new = {item.clause_id: item for item in revised}
    changes: list[RuleChange] = []
    for clause_id in dict.fromkeys([*old, *new]):
        before, after = old.get(clause_id), new.get(clause_id)
        if before is None:
            changes.append(RuleChange(clause_id, "RULE_ADDED" if after and after.rule else "REQUIREMENT_ADDED", "New requirement added", before, after, (after.rule_id,) if after and after.rule_id and after.rule else ()))
        elif after is None:
            changes.append(RuleChange(clause_id, "RULE_REMOVED" if before.rule else "REQUIREMENT_REMOVED", "Requirement removed", before, after, (before.rule_id,) if before.rule_id and before.rule else ()))
        elif _rule_signature(before) != _rule_signature(after):
            changes.append(RuleChange(clause_id, "RULE_MODIFIED", "Deterministic rule changed", before, after, tuple(filter(None, [before.rule_id, after.rule_id]))))
        elif before.text != after.text:
            change_type = "DEADLINE_CHANGED" if after.category.upper() == "DEADLINE" else "TECHNICAL_SPEC_CHANGED" if after.category.upper() == "TECHNICAL" else "WORDING_ONLY"
            changes.append(RuleChange(clause_id, change_type, "Requirement wording changed without changing its rule", before, after, ()))
    return changes


def recalculate_snapshot(snapshot: EvaluationSnapshot, revised_by_rule: dict[str | None, RequirementVersion], affected: set[str]) -> dict[str, Any]:
    rules: list[Rule] = []
    for rule_id in dict.fromkeys([*snapshot.rule_ids, *affected]):
        requirement = revised_by_rule.get(rule_id)
        if rule_id in affected and requirement and requirement.rule:
            rules.append(Rule(requirement.rule["field"], requirement.rule["operator"], requirement.rule.get("expected")))
        elif rule_id not in affected:
            original = snapshot.result.get("rules", {}).get(rule_id)
            if original:
                rules.append(Rule(original["field"], original["operator"], original.get("expected")))
    if not rules:
        return {"status": DecisionStatus.REVIEW.value, "reason": "No applicable revised rules", "rules": {}}
    evaluation = evaluate_rules(rules, snapshot.evidence)
    return {"status": evaluation.status.value, "reason": "; ".join(result.reason for result in evaluation.results),
            "rules": {result.field: {"status": result.status.value, "actual": result.actual, "expected": result.expected} for result in evaluation.results}}


def _rule_signature(requirement: RequirementVersion) -> str:
    return json.dumps(requirement.rule, sort_keys=True, separators=(",", ":")) if requirement.rule else ""


def _impact_reason(changes: list[RuleChange], snapshot: EvaluationSnapshot, after: dict[str, Any]) -> str:
    change = next((item for item in changes if set(item.affected_rule_ids) & set(snapshot.rule_ids)), None)
    if not change:
        return "New or revised requirement requires evaluation against bidder evidence"
    return f"{change.clause_id}: {change.summary}. {after.get('reason', '')}"


def to_dict(value: Any) -> Any:
    if hasattr(value, "__dataclass_fields__"):
        return {key: to_dict(item) for key, item in asdict(value).items()}
    if isinstance(value, tuple):
        return [to_dict(item) for item in value]
    if isinstance(value, list):
        return [to_dict(item) for item in value]
    return value
