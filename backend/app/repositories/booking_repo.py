from decimal import Decimal

from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking, BookingStatus


class BookingRepository:
    """Data-access repository for Booking persistence and queries."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id_for_update(self, booking_id: int) -> Booking | None:
        """Fetch a booking by ID with row-level locking and eager-loaded event."""
        return (
            self.db.query(Booking)
            .options(joinedload(Booking.event))
            .filter(Booking.id == booking_id)
            .with_for_update()
            .first()
        )

    def create(
        self,
        *,
        user_id: int,
        event_id: int,
        tickets: int,
        total_price: Decimal,
        booked_seats: list[str] | None = None,
    ) -> Booking:
        """Stage a new Booking record in the current transaction."""
        booking = Booking(
            user_id=user_id,
            event_id=event_id,
            tickets=tickets,
            total_price=total_price,
            booked_seats=booked_seats,
            status=BookingStatus.CONFIRMED,
        )
        self.db.add(booking)
        self.db.flush()
        return booking

    def list_confirmed_booked_seats(self, event_id: int) -> list[str]:
        """Return all seat labels currently reserved by confirmed bookings for an event."""
        rows = (
            self.db.query(Booking.booked_seats)
            .filter(
                Booking.event_id == event_id,
                Booking.status == BookingStatus.CONFIRMED,
                Booking.booked_seats.is_not(None),
            )
            .all()
        )
        seats: list[str] = []
        seen: set[str] = set()
        for (seat_list,) in rows:
            if not seat_list:
                continue
            for seat in seat_list:
                if seat not in seen:
                    seen.add(seat)
                    seats.append(seat)
        return seats

    def list_by_user(self, user_id: int) -> list[Booking]:
        """Return all bookings for a user ordered newest first."""
        return (
            self.db.query(Booking)
            .options(joinedload(Booking.event))
            .filter(Booking.user_id == user_id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
            .all()
        )
