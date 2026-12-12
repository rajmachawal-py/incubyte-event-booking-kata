from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, StrictInt

from app.models.booking import BookingStatus
from app.schemas.event import EventResponse


class BookingCreateRequest(BaseModel):
    """Payload for booking tickets for an event."""

    tickets: StrictInt = Field(ge=1)
    seat_numbers: list[str] | None = None


class AddSeatsRequest(BaseModel):
    """Payload for adding seats to an event."""

    seats: StrictInt = Field(ge=1)


class BookingResponse(BaseModel):
    """Public representation of a ticket booking with nested event details."""

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: Decimal
    booked_at: datetime
    status: BookingStatus
    booked_seats: list[str] | None = None
    event: EventResponse

    model_config = ConfigDict(from_attributes=True)
