from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

from app.database import atomic_write_transaction
from app.exceptions import (
    BookingAlreadyCancelledError,
    BookingNotFoundError,
    CancellationWindowClosedError,
    EventNotFoundError,
    InsufficientSeatsError,
    InvalidTicketCountError,
    PastEventBookingError,
    SeatAlreadyBookedError,
    UnauthorizedBookingActionError,
)
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.repositories.booking_repo import BookingRepository
from app.repositories.event_repo import EventRepository
from app.services.seat_layout import normalize_and_validate_seat_selection


class BookingService:
    """Business logic for ticket booking, seat additions, and cancellations."""

    def __init__(
        self,
        db: Session,
        booking_repo: BookingRepository,
        event_repo: EventRepository,
    ) -> None:
        self.db = db
        self.booking_repo = booking_repo
        self.event_repo = event_repo

    @staticmethod
    def _validate_positive_whole_number(value: int, field_name: str) -> None:
        if isinstance(value, bool) or not isinstance(value, int) or value < 1:
            raise InvalidTicketCountError(
                f"{field_name} must be a whole number >= 1."
            )

    @staticmethod
    def _has_event_started(event: Event) -> bool:
        return event.date_time <= datetime.now(timezone.utc)

    def _lock_event_or_raise(self, event_id: int) -> Event:
        event = self.event_repo.get_by_id_for_update(event_id)
        if event is None:
            raise EventNotFoundError(event_id)
        return event

    def _refresh_booking_with_event(self, booking: Booking) -> Booking:
        self.db.refresh(booking)
        _ = booking.event
        return booking

    def _resolve_seat_selection(
        self,
        *,
        event: Event,
        tickets: int,
        seat_numbers: list[str] | None,
    ) -> list[str] | None:
        """Validate requested seat labels and verify none are already reserved."""
        if seat_numbers is None:
            return None

        normalized = normalize_and_validate_seat_selection(
            seat_numbers,
            tickets=tickets,
            total_seats=event.total_seats,
        )
        confirmed_booked = set(self.booking_repo.list_confirmed_booked_seats(event.id))
        conflicts = [seat for seat in normalized if seat in confirmed_booked]
        if conflicts:
            raise SeatAlreadyBookedError(conflicts)
        return normalized

    def book_tickets(
        self,
        *,
        user_id: int,
        event_id: int,
        tickets: int,
        seat_numbers: list[str] | None = None,
    ) -> Booking:
        """Atomically reserve tickets (and optional seat labels) with price snapshot."""
        self._validate_positive_whole_number(tickets, "tickets")

        with atomic_write_transaction(self.db):
            event = self._lock_event_or_raise(event_id)
            if self._has_event_started(event):
                raise PastEventBookingError()
            if tickets > event.seats_available:
                raise InsufficientSeatsError(event.seats_available)

            normalized_seats = self._resolve_seat_selection(
                event=event,
                tickets=tickets,
                seat_numbers=seat_numbers,
            )

            event.seats_available -= tickets
            total_price = (event.ticket_price * tickets).quantize(Decimal("0.01"))
            booking = self.booking_repo.create(
                user_id=user_id,
                event_id=event_id,
                tickets=tickets,
                total_price=total_price,
                booked_seats=normalized_seats,
            )

        return self._refresh_booking_with_event(booking)

    def get_event_seats(self, event_id: int) -> dict:
        """Return capacity metadata and confirmed booked seat labels for an event."""
        event = self.event_repo.get_by_id(event_id)
        if event is None:
            raise EventNotFoundError(event_id)
        return {
            "event_id": event.id,
            "category": event.category,
            "total_seats": event.total_seats,
            "seats_available": event.seats_available,
            "booked_seats": self.booking_repo.list_confirmed_booked_seats(event_id),
        }

    def add_seats(self, *, event_id: int, seats: int) -> Event:
        """Atomically increase available and total capacity seats for an event."""
        self._validate_positive_whole_number(seats, "seats")

        with atomic_write_transaction(self.db):
            event = self._lock_event_or_raise(event_id)
            event.seats_available += seats
            event.total_seats += seats

        self.db.refresh(event)
        return event

    def list_user_bookings(self, user_id: int) -> list[Booking]:
        """List all bookings owned by the given user, newest first."""
        return self.booking_repo.list_by_user(user_id)

    def cancel_booking(self, *, user_id: int, booking_id: int) -> Booking:
        """Atomically cancel an owner's booking before event start and restore seats."""
        with atomic_write_transaction(self.db):
            booking = self.booking_repo.get_by_id_for_update(booking_id)
            if booking is None:
                raise BookingNotFoundError(booking_id)
            if booking.user_id != user_id:
                raise UnauthorizedBookingActionError()
            if booking.status == BookingStatus.CANCELLED:
                raise BookingAlreadyCancelledError()

            event = self._lock_event_or_raise(booking.event_id)
            if self._has_event_started(event):
                raise CancellationWindowClosedError()

            booking.status = BookingStatus.CANCELLED
            event.seats_available += booking.tickets

        return self._refresh_booking_with_event(booking)
