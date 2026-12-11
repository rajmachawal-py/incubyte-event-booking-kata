from datetime import datetime, timezone

from app.exceptions import DuplicateEventCodeError
from app.models.event import Event
from app.repositories.event_repo import EventRepository
from app.schemas.event import EventCreateRequest


class EventService:
    """Business logic for managing and querying events."""

    def __init__(self, event_repo: EventRepository) -> None:
        self.event_repo = event_repo

    def create_event(self, payload: EventCreateRequest) -> Event:
        """Create a new event while enforcing unique event_code."""
        event_code = payload.event_code.strip()
        if self.event_repo.get_by_event_code(event_code) is not None:
            raise DuplicateEventCodeError(event_code)

        event_dt = payload.date_time
        if event_dt.tzinfo is None:
            event_dt = event_dt.replace(tzinfo=timezone.utc)
        else:
            event_dt = event_dt.astimezone(timezone.utc)

        return self.event_repo.create(
            event_code=event_code,
            name=payload.name.strip(),
            venue=payload.venue.strip(),
            category=payload.category.strip(),
            date_time=event_dt,
            ticket_price=payload.ticket_price,
            seats_available=payload.seats_available,
        )

    def list_upcoming_events(self) -> list[Event]:
        """Return all upcoming events ordered chronologically."""
        return self.event_repo.list_upcoming(datetime.now(timezone.utc))
