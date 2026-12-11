from typing import Any, Mapping
from backend.app.core.rules.operators import apply_operator
from backend.app.core.rules.types import Evaluation, Rule, RuleInput, RuleResult
from backend.app.domain.statuses import DecisionStatus
from backend.app.domain.types import EvidencePointer, MissingValue

def get_value(document: Mapping[str, Any], path: str) -> Any:
    current: Any = document
    for part in path.split('.'):
        if not isinstance(current, Mapping) or part not in current: return MissingValue(path)
        current = current[part]
    return current

def _unwrap_evidence(value: Any) -> tuple[Any, float | None, str | None]:
    if not isinstance(value, Mapping) or 'value' not in value:
        return value, None, None
    confidence = value.get('confidence')
    if confidence is not None and not isinstance(confidence, (int, float)):
        confidence = 0.0
    source = value.get('source')
    return value['value'], confidence, source if isinstance(source, str) else None

def evaluate_rule(rule: RuleInput, document: Mapping[str, Any]) -> RuleResult:
    policy = rule if isinstance(rule, Rule) else Rule(**rule)
    actual = get_value(document, policy.field)
    evidence = (EvidencePointer(policy.field, policy.evidence_source),)
    if isinstance(actual, MissingValue): return RuleResult(DecisionStatus.REVIEW, f'Missing value at {policy.field}', evidence, policy.field, None, policy.expected)
    actual, confidence, source = _unwrap_evidence(actual)
    if source:
        evidence = (EvidencePointer(policy.field, source),)
    if actual is None or (confidence is not None and confidence < 0.8):
        reason = 'Missing value' if actual is None else 'Low-confidence evidence'
        return RuleResult(DecisionStatus.REVIEW, f'{reason} at {policy.field}', evidence, policy.field, actual, policy.expected)
    outcome = apply_operator(policy.operator, actual, policy.expected)
    if outcome is None: return RuleResult(DecisionStatus.REVIEW, f'Ambiguous or incompatible value at {policy.field}', evidence, policy.field, actual, policy.expected)
    status = DecisionStatus.PASS if outcome else DecisionStatus.FAIL
    return RuleResult(status, f'{policy.field} {policy.operator} {policy.expected!r} evaluated to {outcome}', evidence, policy.field, actual, policy.expected)

def evaluate_rules(rules: list[RuleInput] | tuple[RuleInput, ...], document: Mapping[str, Any]) -> Evaluation:
    results = tuple(evaluate_rule(rule, document) for rule in rules)
    statuses = {r.status for r in results}
    status = DecisionStatus.REVIEW if DecisionStatus.REVIEW in statuses else DecisionStatus.FAIL if DecisionStatus.FAIL in statuses else DecisionStatus.PASS
    return Evaluation(status, results)

