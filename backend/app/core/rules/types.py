from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any, Mapping
from backend.app.domain.statuses import DecisionStatus
from backend.app.domain.types import EvidencePointer

class Operator(StrEnum):
    GREATER_THAN_OR_EQUAL = '>='
    LESS_THAN_OR_EQUAL = '<='
    EQUAL = '=='
    EXISTS = 'EXISTS'
    CONTAINS = 'CONTAINS'

@dataclass(frozen=True)
class Rule:
    field: str
    operator: Operator | str
    expected: Any = None
    evidence_source: str | None = None
    def __post_init__(self): object.__setattr__(self, 'operator', Operator(str(self.operator).upper()))

@dataclass(frozen=True)
class RuleResult:
    status: DecisionStatus
    reason: str
    evidence: tuple[EvidencePointer, ...] = field(default_factory=tuple)
    field: str | None = None
    actual: Any = None
    expected: Any = None

@dataclass(frozen=True)
class Evaluation:
    status: DecisionStatus
    results: tuple[RuleResult, ...]

RuleInput = Rule | Mapping[str, Any]
