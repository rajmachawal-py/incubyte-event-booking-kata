from datetime import datetime, timezone

from app.exceptions import DuplicateEventCodeError
from app.models.event import Event
from app.repositories.event_repo import EventRepository
from app.schemas.event import EventCreateRequest


def ensure_utc(dt: datetime) -> datetime:
    """Normalize a naive or timezone-aware datetime to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class EventService:
    """Business logic for managing and querying events."""

    def __init__(self, event_repo: EventRepository) -> None:
        self.event_repo = event_repo

    def create_event(self, payload: EventCreateRequest) -> Event:
        """Create a new event while enforcing unique event_code."""
        event_code = payload.event_code.strip()
        if self.event_repo.get_by_event_code(event_code) is not None:
            raise DuplicateEventCodeError(event_code)

        return self.event_repo.create(
            event_code=event_code,
            name=payload.name.strip(),
            venue=payload.venue.strip(),
            category=payload.category.strip(),
            date_time=ensure_utc(payload.date_time),
            ticket_price=payload.ticket_price,
            seats_available=payload.seats_available,
        )

    def list_upcoming_events(self) -> list[Event]:
        """Return all upcoming events ordered chronologically."""
        return self.event_repo.list_upcoming(datetime.now(timezone.utc))
