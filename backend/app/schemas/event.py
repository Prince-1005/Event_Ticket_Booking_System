"""Pydantic request and response schemas for event management endpoints."""

from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation
from typing import Annotated

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    PlainSerializer,
    field_validator,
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
    return dec.quantize(Decimal("0.01"))


def _reject_bool_and_parse_seats(value: object) -> int:
    """Ensure seatsAvailable is a strict whole integer >= 1."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError("Seats available must be a whole integer of at least 1")
    if value < 1:
        raise ValueError("Seats available must be strictly greater than 0")
    return value


def _normalize_utc(dt: datetime) -> datetime:
    """Normalize naive or offset-aware datetime to timezone-aware UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _strip_required_text(value: str, field_label: str) -> str:
    """Trim whitespace and reject blank required strings."""
    trimmed = value.strip()
    if not trimmed:
        raise ValueError(f"{field_label} must not be empty")
    return trimmed


PositivePrice = Annotated[
    Decimal,
    BeforeValidator(_reject_bool_and_parse_price),
    PlainSerializer(float, return_type=float, when_used="json"),
]
PositiveSeats = Annotated[int, BeforeValidator(_reject_bool_and_parse_seats)]
JsonDecimal = Annotated[
    Decimal,
    PlainSerializer(float, return_type=float, when_used="json"),
]


class EventCreateRequest(BaseModel):
    """Payload for creating a single-date or multi-date event."""

    eventCode: str
    name: str
    venue: str
    category: str
    dateTime: datetime | None = None
    dateTimes: list[datetime] | None = None
    ticketPrice: PositivePrice
    seatsAvailable: PositiveSeats

    @field_validator("eventCode")
    @classmethod
    def validate_event_code(cls, value: str) -> str:
        """Trim and normalize eventCode to uppercase."""
        return _strip_required_text(value, "Event code").upper()

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        """Trim and validate non-empty event name."""
        return _strip_required_text(value, "Event name")

    @field_validator("venue")
    @classmethod
    def validate_venue(cls, value: str) -> str:
        """Trim and validate non-empty venue."""
        return _strip_required_text(value, "Venue")

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str) -> str:
        """Trim and normalize category to lowercase."""
        return _strip_required_text(value, "Category").lower()

    @model_validator(mode="after")
    def validate_dates(self) -> "EventCreateRequest":
        """Validate either dateTime or non-empty dateTimes with unique future dates."""
        if self.dateTime is not None and self.dateTimes is not None:
            raise ValueError("Provide either dateTime or dateTimes, not both")

        if self.dateTime is None and (self.dateTimes is None or len(self.dateTimes) == 0):
            raise ValueError("At least one future date and time must be selected")

        now = datetime.now(UTC)

        if self.dateTime is not None:
            normalized = _normalize_utc(self.dateTime)
            if normalized <= now:
                raise ValueError("Event date and time must be in the future")
            self.dateTime = normalized
            return self

        assert self.dateTimes is not None
        normalized_list = [_normalize_utc(dt) for dt in self.dateTimes]
        if any(dt <= now for dt in normalized_list):
            raise ValueError("All event dates and times must be in the future")
        if len(set(normalized_list)) != len(normalized_list):
            raise ValueError("Duplicate dates and times are not allowed")

        self.dateTimes = normalized_list
        return self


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
    """Response wrapper when creating a single event."""

    event: EventResponse


class MultiEventResponse(BaseModel):
    """Response wrapper when creating multi-date events."""

    events: list[EventResponse]
