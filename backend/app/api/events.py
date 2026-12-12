from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.deps import (
    get_booking_service,
    get_current_user,
    get_event_repository,
    require_admin,
)
from app.models.user import User
from app.repositories.event_repo import EventRepository
from app.schemas.booking import AddSeatsRequest
from app.schemas.event import (
    EventCreateRequest,
    EventResponse,
    EventSeatsResponse,
    EventUpdateRequest,
)
from app.services.booking_service import BookingService
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events", tags=["events"])


def get_event_service(
    event_repo: EventRepository = Depends(get_event_repository),
) -> EventService:
    """Build an EventService wired with a request-scoped EventRepository."""
    return EventService(event_repo)


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_event(
    payload: EventCreateRequest,
    _admin: User = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
) -> EventResponse:
    """Create a new event (Admin only)."""
    event = event_service.create_event(payload)
    return EventResponse.model_validate(event)


@router.get("", response_model=list[EventResponse])
def list_events(
    _current_user: User = Depends(get_current_user),
    event_service: EventService = Depends(get_event_service),
) -> list[EventResponse]:
    """List all upcoming events ordered chronologically."""
    events = event_service.list_upcoming_events()
    return [EventResponse.model_validate(event) for event in events]


@router.get("/search", response_model=list[EventResponse])
def search_events(
    name: str | None = Query(default=None),
    venue: str | None = Query(default=None),
    category: str | None = Query(default=None),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    _current_user: User = Depends(get_current_user),
    event_service: EventService = Depends(get_event_service),
) -> list[EventResponse]:
    """Search events by optional name, venue, category, date range, and price range."""
    events = event_service.search_events(
        name=name,
        venue=venue,
        category=category,
        start_date=start_date,
        end_date=end_date,
        min_price=min_price,
        max_price=max_price,
    )
    return [EventResponse.model_validate(event) for event in events]


@router.get("/{event_id}/seats", response_model=EventSeatsResponse)
def get_event_seats(
    event_id: int,
    _current_user: User = Depends(get_current_user),
    booking_service: BookingService = Depends(get_booking_service),
) -> EventSeatsResponse:
    """Return seat capacity and reserved seat labels for an event."""
    return EventSeatsResponse(**booking_service.get_event_seats(event_id))


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    payload: EventUpdateRequest,
    _admin: User = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
) -> EventResponse:
    """Update an existing event's details (Admin only)."""
    event = event_service.update_event(event_id, payload)
    return EventResponse.model_validate(event)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    _admin: User = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
) -> Response:
    """Delete an existing event (Admin only)."""
    event_service.delete_event(event_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{event_id}/add-seats", response_model=EventResponse)
def add_event_seats(
    event_id: int,
    payload: AddSeatsRequest,
    _admin: User = Depends(require_admin),
    booking_service: BookingService = Depends(get_booking_service),
) -> EventResponse:
    """Add seats to an existing event (Admin only)."""
    event = booking_service.add_seats(event_id=event_id, seats=payload.seats)
    return EventResponse.model_validate(event)
