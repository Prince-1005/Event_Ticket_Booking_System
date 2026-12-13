"""Shared validation and normalization helpers across schemas and services."""

from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation


def ensure_utc(dt: datetime) -> datetime:
    """Normalize naive or offset-aware datetime to timezone-aware UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def parse_strict_int(value: object, *, minimum: int, label: str) -> int:
    """Validate that value is a non-boolean integer meeting the minimum bound."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{label} must be a whole integer of at least {minimum}")
    if value < minimum:
        raise ValueError(f"{label} must be at least {minimum}")
    return value


def parse_decimal_amount(
    value: object,
    *,
    allow_zero: bool,
    label: str,
) -> Decimal:
    """Parse a finite non-boolean numeric amount quantized to 2 decimal places."""
    if isinstance(value, bool) or value is None:
        bound_desc = "non-negative number" if allow_zero else "positive number greater than 0"
        raise ValueError(f"{label} must be a {bound_desc}")

    try:
        dec = Decimal(str(value))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError(f"{label} must be a valid number") from exc

    if not dec.is_finite():
        raise ValueError(f"{label} must be a finite number")

    if allow_zero and dec < 0:
        raise ValueError(f"{label} must be at least 0")
    if not allow_zero and dec <= 0:
        raise ValueError(f"{label} must be strictly greater than 0")

    return dec.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
