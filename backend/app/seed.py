from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

from app.database import SessionLocal, init_db
from app.models.user import UserRole
from app.repositories.event_repo import EventRepository
from app.repositories.user_repo import UserRepository
from app.services.auth_service import hash_password

DEMO_USERS: tuple[dict, ...] = (
    {
        "name": "Demo Admin",
        "email": "admin@incubyte.co",
        "password": "Admin@123",
        "role": UserRole.ADMIN,
    },
    {
        "name": "Demo User",
        "email": "user@incubyte.co",
        "password": "User@123",
        "role": UserRole.USER,
    },
)


def _build_demo_events(now: datetime) -> tuple[dict, ...]:
    return (
        {
            "event_code": "MOVI-2026-01",
            "name": "Interstellar IMAX 70mm Special",
            "venue": "IMAX Grand Cinema",
            "category": "Movies",
            "date_time": now + timedelta(days=6),
            "ticket_price": Decimal("18.50"),
            "seats_available": 95,
            "total_seats": 120,
        },
        {
            "event_code": "CONC-2026-02",
            "name": "Indie Synthwave Night",
            "venue": "Skyline Amphitheatre",
            "category": "Concert",
            "date_time": now + timedelta(days=10),
            "ticket_price": Decimal("49.99"),
            "seats_available": 120,
            "total_seats": 150,
        },
        {
            "event_code": "SPRT-2026-03",
            "name": "Championship Derby Finals",
            "venue": "National Arena",
            "category": "Sports",
            "date_time": now + timedelta(days=5),
            "ticket_price": Decimal("85.00"),
            "seats_available": 2,
            "total_seats": 120,
        },
        {
            "event_code": "CONF-2026-04",
            "name": "Craftsmanship & TDD Summit",
            "venue": "TechHub Convention Center",
            "category": "Conference",
            "date_time": now + timedelta(days=21),
            "ticket_price": Decimal("149.00"),
            "seats_available": 250,
            "total_seats": 300,
        },
        {
            "event_code": "THTR-2026-05",
            "name": "The Midnight Playwright",
            "venue": "Royal Grand Theatre",
            "category": "Theatre",
            "date_time": now + timedelta(days=14),
            "ticket_price": Decimal("65.00"),
            "seats_available": 0,
            "total_seats": 80,
        },
        {
            "event_code": "COMD-2026-00",
            "name": "Late Night Stand-Up Showcase",
            "venue": "Laugh Factory Downtown",
            "category": "Comedy",
            "date_time": now - timedelta(days=4),
            "ticket_price": Decimal("30.00"),
            "seats_available": 40,
            "total_seats": 100,
        },
    )


def _seed_users(user_repo: UserRepository) -> None:
    for spec in DEMO_USERS:
        if user_repo.get_by_email(spec["email"]) is None:
            user_repo.create(
                name=spec["name"],
                email=spec["email"],
                password_hash=hash_password(spec["password"]),
                role=spec["role"],
            )


def _seed_events(event_repo: EventRepository, now: datetime) -> None:
    for spec in _build_demo_events(now):
        existing = event_repo.get_by_event_code(spec["event_code"])
        if existing is None:
            event_repo.create(**spec)
        elif existing.total_seats <= existing.seats_available and spec["total_seats"] > existing.total_seats:
            existing.total_seats = spec["total_seats"]
            event_repo.save(existing)


def seed_demo_data(db: Session) -> None:
    """Idempotently populate demo users and realistic sample events."""
    _seed_users(UserRepository(db))
    _seed_events(EventRepository(db), datetime.now(timezone.utc))


def main() -> None:
    """CLI entrypoint to initialize tables and seed demo data."""
    init_db()
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()


if __name__ == "__main__":
    main()
