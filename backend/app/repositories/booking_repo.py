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
    ) -> Booking:
        """Stage a new Booking record in the current transaction."""
        booking = Booking(
            user_id=user_id,
            event_id=event_id,
            tickets=tickets,
            total_price=total_price,
            status=BookingStatus.CONFIRMED,
        )
        self.db.add(booking)
        self.db.flush()
        return booking

    def list_by_user(self, user_id: int) -> list[Booking]:
        """Return all bookings for a user ordered newest first."""
        return (
            self.db.query(Booking)
            .options(joinedload(Booking.event))
            .filter(Booking.user_id == user_id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
            .all()
        )
