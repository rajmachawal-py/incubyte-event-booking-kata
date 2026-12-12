from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class EventCreateRequest(BaseModel):
    """Payload for creating a new event."""

    model_config = ConfigDict(str_strip_whitespace=True)

    event_code: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    venue: str = Field(min_length=1, max_length=255)
    category: str = Field(min_length=1, max_length=100)
    date_time: datetime
    ticket_price: Decimal = Field(ge=0)
    seats_available: int = Field(ge=0)
    total_seats: int | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def validate_seat_capacity(self) -> "EventCreateRequest":
        if self.total_seats is not None and self.seats_available > self.total_seats:
            raise ValueError("seats_available cannot exceed total_seats.")
        return self


class EventUpdateRequest(BaseModel):
    """Payload for updating an existing event."""

    model_config = ConfigDict(str_strip_whitespace=True)

    event_code: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=255)
    venue: str | None = Field(default=None, min_length=1, max_length=255)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    date_time: datetime | None = None
    ticket_price: Decimal | None = Field(default=None, ge=0)
    seats_available: int | None = Field(default=None, ge=0)
    total_seats: int | None = Field(default=None, ge=0)


class EventResponse(BaseModel):
    """Public representation of an event returned by API endpoints."""

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    date_time: datetime
    ticket_price: Decimal
    seats_available: int
    total_seats: int

    model_config = ConfigDict(from_attributes=True)


class EventSeatsResponse(BaseModel):
    """Availability and reserved seat labels for an event."""

    event_id: int
    category: str
    total_seats: int
    seats_available: int
    booked_seats: list[str]
