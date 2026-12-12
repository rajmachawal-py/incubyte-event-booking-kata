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

    def get_by_id(self, event_id: int) -> Event | None:
        """Fetch an event by primary key ID."""
        return self.db.query(Event).filter(Event.id == event_id).first()

    def get_by_id_for_update(self, event_id: int) -> Event | None:
        """Fetch an event by ID with row-level locking."""
        return (
            self.db.query(Event)
            .filter(Event.id == event_id)
            .with_for_update()
            .first()
        )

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
        total_seats: int | None = None,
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
            total_seats=total_seats if total_seats is not None else seats_available,
        )
        self.db.add(event)
        return self.save(event, event_code=event_code)

    def save(self, event: Event, *, event_code: str | None = None) -> Event:
        """Commit changes to an Event instance and refresh it."""
        try:
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise DuplicateEventCodeError(event_code or event.event_code) from exc
        self.db.refresh(event)
        return event

    def delete(self, event: Event) -> None:
        """Delete an Event record and commit the transaction."""
        self.db.delete(event)
        self.db.commit()

    def list_upcoming(self, now_utc: datetime) -> list[Event]:
        """Return upcoming events strictly after now_utc ordered chronologically."""
        return (
            self.db.query(Event)
            .filter(Event.date_time > now_utc)
            .order_by(Event.date_time.asc())
            .all()
        )

    def search(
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
        """Search events matching all supplied optional filter criteria."""
        predicates = []
        if name:
            predicates.append(Event.name.ilike(f"%{name.strip()}%"))
        if venue:
            predicates.append(Event.venue.ilike(f"%{venue.strip()}%"))
        if category:
            predicates.append(func.lower(Event.category) == category.strip().lower())
        if start_date is not None:
            predicates.append(Event.date_time >= start_date)
        if end_date is not None:
            predicates.append(Event.date_time <= end_date)
        if min_price is not None:
            predicates.append(Event.ticket_price >= min_price)
        if max_price is not None:
            predicates.append(Event.ticket_price <= max_price)

        return (
            self.db.query(Event)
            .filter(*predicates)
            .order_by(Event.date_time.asc())
            .all()
        )
