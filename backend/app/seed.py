from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

from app.database import SessionLocal, init_db
from app.models.user import UserRole
from app.repositories.event_repo import EventRepository
from app.repositories.user_repo import UserRepository
from app.services.auth_service import hash_password


def _build_demo_users() -> list[dict]:
    return [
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
    ]


def _build_demo_events(now: datetime) -> list[dict]:
    return [
        {
            "event_code": "CONC-2026-01",
            "name": "Indie Synthwave Night",
            "venue": "Skyline Amphitheatre",
            "category": "concert",
            "date_time": now + timedelta(days=10),
            "ticket_price": Decimal("49.99"),
            "seats_available": 120,
        },
        {
            "event_code": "CONF-2026-02",
            "name": "Craftsmanship & TDD Summit",
            "venue": "TechHub Convention Center",
            "category": "conference",
            "date_time": now + timedelta(days=21),
            "ticket_price": Decimal("149.00"),
            "seats_available": 250,
        },
        {
            "event_code": "SPRT-2026-03",
            "name": "Championship Derby Finals",
            "venue": "National Arena",
            "category": "sports",
            "date_time": now + timedelta(days=5),
            "ticket_price": Decimal("85.00"),
            "seats_available": 2,
        },
        {
            "event_code": "THTR-2026-04",
            "name": "The Midnight Playwright",
            "venue": "Royal Grand Theatre",
            "category": "theatre",
            "date_time": now + timedelta(days=14),
            "ticket_price": Decimal("65.00"),
            "seats_available": 0,
        },
        {
            "event_code": "CONC-2026-05",
            "name": "Acoustic Sunset Sessions",
            "venue": "Harbor Pavilion",
            "category": "concert",
            "date_time": now + timedelta(days=30),
            "ticket_price": Decimal("35.00"),
            "seats_available": 80,
        },
        {
            "event_code": "THTR-2026-00",
            "name": "Winter Classical Gala",
            "venue": "Heritage Opera House",
            "category": "theatre",
            "date_time": now - timedelta(days=7),
            "ticket_price": Decimal("55.00"),
            "seats_available": 40,
        },
    ]


def seed_demo_data(db: Session) -> None:
    """Idempotently populate demo users and realistic sample events."""
    user_repo = UserRepository(db)
    for spec in _build_demo_users():
        if user_repo.get_by_email(spec["email"]) is None:
            user_repo.create(
                name=spec["name"],
                email=spec["email"],
                password_hash=hash_password(spec["password"]),
                role=spec["role"],
            )

    event_repo = EventRepository(db)
    now = datetime.now(timezone.utc)
    for spec in _build_demo_events(now):
        if event_repo.get_by_event_code(spec["event_code"]) is None:
            event_repo.create(**spec)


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
