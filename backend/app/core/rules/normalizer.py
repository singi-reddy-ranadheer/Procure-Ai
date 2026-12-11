import re
from decimal import Decimal, InvalidOperation
from typing import Any
from backend.app.domain.types import Money

_MONEY_RE = re.compile(r'^(?P<sign>[+-])?\s*(?P<currency>rs\.?|₹|inr)?\s*(?P<number>[0-9][0-9,]*(?:\.[0-9]+)?)\s*(?P<suffix>cr|crore|crores|l|lac|lakh|lakhs)?\s*/?-?\s*$', re.I)

def _valid_grouping(number: str) -> bool:
    groups = number.split('.', 1)[0].split(',')
    return len(groups[0]) <= 3 and all(len(g) == 2 for g in groups[1:-1]) and len(groups[-1]) == 3

def normalize_money(value: Any, *, default_currency: str = 'INR') -> Money | None:
    """Parse exact money; return None for missing, malformed, or ambiguous input."""
    if value is None or isinstance(value, (bool, float)): return None
    if isinstance(value, Money): return value
    if isinstance(value, (Decimal, int)): return Money(Decimal(value), default_currency)
    if not isinstance(value, str) or not value.strip(): return None
    match = _MONEY_RE.fullmatch(value.strip())
    if not match: return None
    number = match.group('number')
    if ',' in number and not _valid_grouping(number): return None
    try: amount = Decimal(number.replace(',', ''))
    except InvalidOperation: return None
    if match.group('sign') == '-': amount = -amount
    if match.group('suffix'):
        amount *= Decimal('10000000') if match.group('suffix').lower() in ('cr', 'crore', 'crores') else Decimal('100000')
    return Money(amount, 'INR' if match.group('currency') else default_currency)

def normalize_value(value: Any) -> Any:
    if isinstance(value, (Money, Decimal, int)) and not isinstance(value, bool): return normalize_money(value)
    if isinstance(value, str): return normalize_money(value) or value
    return value
