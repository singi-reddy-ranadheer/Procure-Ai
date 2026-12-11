from typing import Any
from backend.app.core.rules.normalizer import normalize_money, normalize_value
from backend.app.core.rules.types import Operator
from backend.app.domain.types import Money

def apply_operator(operator: Operator | str, actual: Any, expected: Any = None) -> bool | None:
    """Evaluate an operator; None means the comparison is unsafe."""
    op = Operator(str(operator).upper())
    if op is Operator.EXISTS: return actual is not None
    if actual is None: return None
    if op is Operator.CONTAINS:
        try: return expected in actual
        except (TypeError, ValueError): return None
    left, right = normalize_value(actual), normalize_value(expected)
    money_like = lambda value: isinstance(value, str) and any(c.isdigit() for c in value) and (',' in value or '₹' in value or 'rs' in value.lower() or 'inr' in value.lower() or 'cr' in value.lower())
    if (money_like(actual) and normalize_money(actual) is None) or (money_like(expected) and normalize_money(expected) is None): return None
    if isinstance(left, Money) or isinstance(right, Money):
        left, right = normalize_money(left), normalize_money(right)
        if left is None or right is None or left.currency != right.currency: return None
        left, right = left.amount, right.amount
    try:
        if op is Operator.GREATER_THAN_OR_EQUAL: return left >= right
        if op is Operator.LESS_THAN_OR_EQUAL: return left <= right
        return left == right
    except TypeError: return None

