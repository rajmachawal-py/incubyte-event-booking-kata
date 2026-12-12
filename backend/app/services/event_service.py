from datetime import datetime, timezone
from decimal import Decimal

from app.exceptions import DuplicateEventCodeError, EventNotFoundError, SeatSelectionError
from app.models.event import Event
from app.repositories.event_repo import EventRepository
from app.schemas.event import EventCreateRequest, EventUpdateRequest


def ensure_utc(dt: datetime) -> datetime:
    """Normalize a naive or timezone-aware datetime to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class EventService:
    """Business logic for managing and querying events."""

    def __init__(self, event_repo: EventRepository) -> None:
        self.event_repo = event_repo

    def _ensure_unique_event_code(
        self,
        event_code: str,
        *,
        exclude_event_id: int | None = None,
    ) -> str:
        """Normalize event_code and raise DuplicateEventCodeError on collision."""
        cleaned_code = event_code.strip()
        existing = self.event_repo.get_by_event_code(cleaned_code)
        if existing is not None and existing.id != exclude_event_id:
            raise DuplicateEventCodeError(cleaned_code)
        return cleaned_code

    def _get_existing_event(self, event_id: int) -> Event:
        """Fetch an event or raise EventNotFoundError."""
        event = self.event_repo.get_by_id(event_id)
        if event is None:
            raise EventNotFoundError(event_id)
        return event

    def create_event(self, payload: EventCreateRequest) -> Event:
        """Create a new event while enforcing unique event_code."""
        event_code = self._ensure_unique_event_code(payload.event_code)
        return self.event_repo.create(
            event_code=event_code,
            name=payload.name.strip(),
            venue=payload.venue.strip(),
            category=payload.category.strip(),
            date_time=ensure_utc(payload.date_time),
            ticket_price=payload.ticket_price,
            seats_available=payload.seats_available,
            total_seats=(
                payload.total_seats
                if payload.total_seats is not None
                else payload.seats_available
            ),
        )

    def list_upcoming_events(self) -> list[Event]:
        """Return all upcoming events ordered chronologically."""
        return self.event_repo.list_upcoming(datetime.now(timezone.utc))

    def search_events(
        self,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[Event]:
        """Filter events by optional name, venue, category, date range, and price range."""
        return self.event_repo.search(
            name=name,
            venue=venue,
            category=category,
            start_date=ensure_utc(start_date) if start_date is not None else None,
            end_date=ensure_utc(end_date) if end_date is not None else None,
            min_price=min_price,
            max_price=max_price,
        )

    def update_event(self, event_id: int, payload: EventUpdateRequest) -> Event:
        """Update an existing event while preserving unique event_code."""
        event = self._get_existing_event(event_id)
        updates = payload.model_dump(exclude_unset=True)

        if (raw_code := updates.get("event_code")) is not None:
            event.event_code = self._ensure_unique_event_code(
                raw_code,
                exclude_event_id=event_id,
            )
        for text_field in ("name", "venue", "category"):
            if (value := updates.get(text_field)) is not None:
                setattr(event, text_field, value.strip())
        if (dt := updates.get("date_time")) is not None:
            event.date_time = ensure_utc(dt)
        for direct_field in ("ticket_price", "seats_available", "total_seats"):
            if (value := updates.get(direct_field)) is not None:
                setattr(event, direct_field, value)

        if updates.get("total_seats") is None:
            event.total_seats = max(event.total_seats, event.seats_available)
        elif event.seats_available > event.total_seats:
            raise SeatSelectionError("seats_available cannot exceed total_seats.")

        return self.event_repo.save(event)

    def delete_event(self, event_id: int) -> None:
        """Delete an existing event by ID."""
        event = self._get_existing_event(event_id)
        self.event_repo.delete(event)
