from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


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

    model_config = ConfigDict(from_attributes=True)
