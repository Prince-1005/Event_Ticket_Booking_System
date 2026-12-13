"""Pydantic request and response schemas for event management endpoints."""

from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    PlainSerializer,
    model_validator,
)


def _reject_bool_and_parse_price(value: object) -> Decimal:
    """Ensure ticketPrice is a finite non-boolean number strictly greater than 0."""
    if isinstance(value, bool) or value is None:
        raise ValueError("Ticket price must be a positive number greater than 0")
    try:
        dec = Decimal(str(value))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError("Ticket price must be a valid number") from exc
    if not dec.is_finite() or dec <= 0:
        raise ValueError("Ticket price must be strictly greater than 0")
    return dec.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _parse_strict_int(value: object, *, minimum: int, label: str) -> int:
    """Validate that value is a non-boolean integer meeting the minimum bound."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{label} must be a whole integer of at least {minimum}")
    if value < minimum:
        raise ValueError(f"{label} must be at least {minimum}")
    return value


def _reject_bool_and_parse_seats(value: object) -> int:
    """Ensure seatsAvailable on creation / add-seats is a strict whole integer >= 1."""
    return _parse_strict_int(value, minimum=1, label="Seats")


def _reject_bool_and_parse_non_negative_seats(value: object) -> int:
    """Ensure seatsAvailable on update is a strict whole integer >= 0."""
    return _parse_strict_int(value, minimum=0, label="Seats available")


def _normalize_utc(dt: datetime) -> datetime:
    """Normalize naive or offset-aware datetime to timezone-aware UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _strip_non_empty(value: str) -> str:
    """Trim whitespace and reject blank strings."""
    trimmed = value.strip()
    if not trimmed:
        raise ValueError("Field must not be empty")
    return trimmed


def _validate_future_dates(dates: list[datetime]) -> list[datetime]:
    """Normalize dates to UTC and verify all are strictly future and unique."""
    now = datetime.now(UTC)
    normalized = [_normalize_utc(dt) for dt in dates]
    if any(dt <= now for dt in normalized):
        raise ValueError("All event dates and times must be in the future")
    if len(set(normalized)) != len(normalized):
        raise ValueError("Duplicate dates and times are not allowed")
    return normalized


RequiredText = Annotated[str, AfterValidator(_strip_non_empty)]
NormalizedEventCode = Annotated[str, AfterValidator(lambda v: _strip_non_empty(v).upper())]
NormalizedCategory = Annotated[str, AfterValidator(lambda v: _strip_non_empty(v).lower())]
PositivePrice = Annotated[
    Decimal,
    BeforeValidator(_reject_bool_and_parse_price),
    PlainSerializer(float, return_type=float, when_used="json"),
]
PositiveSeats = Annotated[int, BeforeValidator(_reject_bool_and_parse_seats)]
NonNegativeSeats = Annotated[int, BeforeValidator(_reject_bool_and_parse_non_negative_seats)]
JsonDecimal = Annotated[
    Decimal,
    PlainSerializer(float, return_type=float, when_used="json"),
]


class EventCreateRequest(BaseModel):
    """Payload for creating a single-date or multi-date event."""

    eventCode: NormalizedEventCode
    name: RequiredText
    venue: RequiredText
    category: NormalizedCategory
    dateTime: datetime | None = None
    dateTimes: list[datetime] | None = None
    ticketPrice: PositivePrice
    seatsAvailable: PositiveSeats

    @model_validator(mode="after")
    def validate_dates(self) -> "EventCreateRequest":
        """Validate either dateTime or non-empty dateTimes with unique future dates."""
        if self.dateTime is not None and self.dateTimes is not None:
            raise ValueError("Provide either dateTime or dateTimes, not both")

        if self.dateTime is not None:
            self.dateTime = _validate_future_dates([self.dateTime])[0]
            return self

        if not self.dateTimes:
            raise ValueError("At least one future date and time must be selected")

        self.dateTimes = _validate_future_dates(self.dateTimes)
        return self


class EventUpdateRequest(BaseModel):
    """Payload for partially or fully updating an existing event."""

    eventCode: NormalizedEventCode | None = None
    name: RequiredText | None = None
    venue: RequiredText | None = None
    category: NormalizedCategory | None = None
    dateTime: datetime | None = None
    ticketPrice: PositivePrice | None = None
    seatsAvailable: NonNegativeSeats | None = None

    @model_validator(mode="after")
    def validate_non_empty_and_non_null_updates(self) -> "EventUpdateRequest":
        """Ensure at least one field is provided and explicitly passed fields are non-null."""
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided to update")

        for field_name in self.model_fields_set:
            if getattr(self, field_name) is None:
                raise ValueError(f"{field_name} must not be null")

        if self.dateTime is not None:
            self.dateTime = _validate_future_dates([self.dateTime])[0]

        return self


class AddSeatsRequest(BaseModel):
    """Payload for adding seats to an existing event."""

    seats: PositiveSeats


class EventResponse(BaseModel):
    """Public event representation."""

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: str
    eventCode: str = Field(validation_alias="event_code")
    name: str
    venue: str
    category: str
    dateTime: datetime = Field(validation_alias="date_time")
    ticketPrice: JsonDecimal = Field(validation_alias="ticket_price")
    seatsAvailable: int = Field(validation_alias="seats_available")
    createdAt: datetime = Field(validation_alias="created_at")
    updatedAt: datetime = Field(validation_alias="updated_at")


class SingleEventResponse(BaseModel):
    """Response wrapper when creating or updating a single event."""

    event: EventResponse


class MultiEventResponse(BaseModel):
    """Response wrapper when creating multi-date events."""

    events: list[EventResponse]
