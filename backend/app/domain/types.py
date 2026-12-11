from dataclasses import dataclass
from decimal import Decimal
from typing import Any, Mapping

@dataclass(frozen=True)
class Money:
    """Exact monetary amount."""
    amount: Decimal
    currency: str = 'INR'
    def __post_init__(self):
        if len(self.currency) != 3: raise ValueError('currency must be a three-letter code')
        object.__setattr__(self, 'currency', self.currency.upper())

@dataclass(frozen=True)
class EvidencePointer:
    path: str
    source: str | None = None

@dataclass(frozen=True)
class MissingValue:
    path: str

Document = Mapping[str, Any]
