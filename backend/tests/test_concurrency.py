from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import threading

from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.database import get_db, init_db
from app.main import app
from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.user import User, UserRole
from app.services.auth_service import create_access_token, hash_password


def _setup_concurrent_scenario(
    db_engine,
    *,
    num_users: int,
    initial_seats: int,
):
    """Seed users and a target event in the isolated file-based SQLite DB."""
    SessionFactory = sessionmaker(autocommit=False, autoflush=False, bind=db_engine)
    db = SessionFactory()
    try:
        event = Event(
            event_code="CONC-001",
            name="Limited VIP Show",
            venue="Grand Hall",
            category="concert",
            date_time=datetime.now(timezone.utc) + timedelta(days=7),
            ticket_price=Decimal("100.00"),
            seats_available=initial_seats,
        )
        db.add(event)

        users: list[User] = []
        for idx in range(num_users):
            user = User(
                name=f"Concurrent User {idx}",
                email=f"conc_{idx}@example.com",
                password_hash=hash_password("Password123!"),
                role=UserRole.USER,
            )
            db.add(user)
            users.append(user)

        db.commit()
        db.refresh(event)
        tokens = []
        for user in users:
            db.refresh(user)
            tokens.append(create_access_token(user))
        return event.id, tokens, SessionFactory
    finally:
        db.close()


def _run_parallel_http_bookings(
    db_engine,
    SessionFactory,
    monkeypatch,
    *,
    event_id: int,
    tokens: list[str],
    tickets_per_request: int,
) -> list[int]:
    """Fire simultaneous HTTP booking requests synchronized on a threading.Barrier."""
    import app.main as main_module

    monkeypatch.setattr(main_module, "init_db", lambda target_engine=db_engine: init_db(db_engine))

    def override_get_db():
        db = SessionFactory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    barrier = threading.Barrier(len(tokens))

    def attempt_booking(token: str) -> int:
        with TestClient(app) as thread_client:
            barrier.wait(timeout=10)
            response = thread_client.post(
                f"/api/events/{event_id}/book",
                json={"tickets": tickets_per_request},
                headers={"Authorization": f"Bearer {token}"},
            )
            return response.status_code

    try:
        with ThreadPoolExecutor(max_workers=len(tokens)) as pool:
            return list(pool.map(attempt_booking, tokens))
    finally:
        app.dependency_overrides.clear()


class TestBookingConcurrency:
    def test_concurrent_single_ticket_bookings_never_oversell(self, db_engine, monkeypatch):
        event_id, tokens, SessionFactory = _setup_concurrent_scenario(
            db_engine,
            num_users=10,
            initial_seats=3,
        )

        statuses = _run_parallel_http_bookings(
            db_engine,
            SessionFactory,
            monkeypatch,
            event_id=event_id,
            tokens=tokens,
            tickets_per_request=1,
        )

        assert statuses.count(201) == 3
        assert statuses.count(400) == 7

        verify_db = SessionFactory()
        try:
            event = verify_db.query(Event).filter(Event.id == event_id).one()
            confirmed = (
                verify_db.query(Booking)
                .filter(
                    Booking.event_id == event_id,
                    Booking.status == BookingStatus.CONFIRMED,
                )
                .all()
            )
            assert event.seats_available == 0
            assert len(confirmed) == 3
            assert sum(b.tickets for b in confirmed) == 3
        finally:
            verify_db.close()

    def test_concurrent_multi_ticket_bookings_preserve_seat_invariant(
        self, db_engine, monkeypatch
    ):
        event_id, tokens, SessionFactory = _setup_concurrent_scenario(
            db_engine,
            num_users=6,
            initial_seats=5,
        )

        statuses = _run_parallel_http_bookings(
            db_engine,
            SessionFactory,
            monkeypatch,
            event_id=event_id,
            tokens=tokens,
            tickets_per_request=2,
        )

        assert statuses.count(201) == 2
        assert statuses.count(400) == 4

        verify_db = SessionFactory()
        try:
            event = verify_db.query(Event).filter(Event.id == event_id).one()
            confirmed = (
                verify_db.query(Booking)
                .filter(
                    Booking.event_id == event_id,
                    Booking.status == BookingStatus.CONFIRMED,
                )
                .all()
            )
            total_booked = sum(b.tickets for b in confirmed)
            assert total_booked == 4
            assert event.seats_available == 1
            assert total_booked + event.seats_available == 5
        finally:
            verify_db.close()

    def test_concurrent_booking_and_cancellation_keep_total_seats_consistent(
        self, db_engine, monkeypatch
    ):
        event_id, tokens, SessionFactory = _setup_concurrent_scenario(
            db_engine,
            num_users=5,
            initial_seats=3,
        )
        # First user books 2 seats before concurrent wave; 1 seat remains
        import app.main as main_module

        monkeypatch.setattr(main_module, "init_db", lambda target_engine=db_engine: init_db(db_engine))

        def override_get_db():
            db = SessionFactory()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        try:
            with TestClient(app) as setup_client:
                pre_book = setup_client.post(
                    f"/api/events/{event_id}/book",
                    json={"tickets": 2},
                    headers={"Authorization": f"Bearer {tokens[0]}"},
                )
                assert pre_book.status_code == 201
                booking_id = pre_book.json()["id"]

            barrier = threading.Barrier(5)

            def cancel_task() -> int:
                with TestClient(app) as c:
                    barrier.wait(timeout=10)
                    return c.post(
                        f"/api/bookings/{booking_id}/cancel",
                        headers={"Authorization": f"Bearer {tokens[0]}"},
                    ).status_code

            def book_task(token: str) -> int:
                with TestClient(app) as c:
                    barrier.wait(timeout=10)
                    return c.post(
                        f"/api/events/{event_id}/book",
                        json={"tickets": 1},
                        headers={"Authorization": f"Bearer {token}"},
                    ).status_code

            with ThreadPoolExecutor(max_workers=5) as pool:
                cancel_future = pool.submit(cancel_task)
                book_futures = [pool.submit(book_task, tok) for tok in tokens[1:]]
                cancel_status = cancel_future.result()
                book_statuses = [f.result() for f in book_futures]

            assert cancel_status == 200
            assert all(code in (201, 400) for code in book_statuses)
        finally:
            app.dependency_overrides.clear()

        verify_db = SessionFactory()
        try:
            event = verify_db.query(Event).filter(Event.id == event_id).one()
            confirmed = (
                verify_db.query(Booking)
                .filter(
                    Booking.event_id == event_id,
                    Booking.status == BookingStatus.CONFIRMED,
                )
                .all()
            )
            assert event.seats_available >= 0
            assert sum(b.tickets for b in confirmed) + event.seats_available == 3
        finally:
            verify_db.close()
