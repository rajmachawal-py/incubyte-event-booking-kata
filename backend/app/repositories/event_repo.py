from datetime import datetime
from decimal import Decimal

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.exceptions import DuplicateEventCodeError
from app.models.event import Event


class EventRepository:
    """Data-access repository for Event persistence and queries."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_event_code(self, event_code: str) -> Event | None:
        """Fetch an event matching event_code case-insensitively."""
        normalized = event_code.strip().lower()
        return (
            self.db.query(Event)
            .filter(func.lower(Event.event_code) == normalized)
            .first()
        )

    def create(
        self,
        *,
        event_code: str,
        name: str,
        venue: str,
        category: str,
        date_time: datetime,
        ticket_price: Decimal,
        seats_available: int,
    ) -> Event:
        """Persist and return a new Event record."""
        event = Event(
            event_code=event_code,
            name=name,
            venue=venue,
            category=category,
            date_time=date_time,
            ticket_price=ticket_price,
            seats_available=seats_available,
        )
        self.db.add(event)
        try:
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise DuplicateEventCodeError(event_code) from exc
        self.db.refresh(event)
        return event

    def list_upcoming(self, now_utc: datetime) -> list[Event]:
        """Return upcoming events strictly after now_utc ordered chronologically."""
        return (
            self.db.query(Event)
            .filter(Event.date_time > now_utc)
            .order_by(Event.date_time.asc())
            .all()
        )
