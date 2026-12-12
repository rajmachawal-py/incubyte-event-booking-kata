from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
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


@contextmanager
def _isolated_app_db(db_engine, SessionFactory, monkeypatch):
    """Temporarily bind FastAPI's get_db and init_db to the isolated test SQLite file."""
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
        yield
    finally:
        app.dependency_overrides.clear()


def _assert_seat_invariant(
    SessionFactory,
    *,
    event_id: int,
    initial_seats: int,
    expected_seats_remaining: int | None = None,
    expected_confirmed_count: int | None = None,
) -> None:
    """Assert confirmed ticket totals and remaining seats equal initial capacity."""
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
        if expected_seats_remaining is not None:
            assert event.seats_available == expected_seats_remaining
        if expected_confirmed_count is not None:
            assert len(confirmed) == expected_confirmed_count
        assert sum(b.tickets for b in confirmed) + event.seats_available == initial_seats
    finally:
        verify_db.close()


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

    with _isolated_app_db(db_engine, SessionFactory, monkeypatch):
        with ThreadPoolExecutor(max_workers=len(tokens)) as pool:
            return list(pool.map(attempt_booking, tokens))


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
        _assert_seat_invariant(
            SessionFactory,
            event_id=event_id,
            initial_seats=3,
            expected_seats_remaining=0,
            expected_confirmed_count=3,
        )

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
        _assert_seat_invariant(
            SessionFactory,
            event_id=event_id,
            initial_seats=5,
            expected_seats_remaining=1,
            expected_confirmed_count=2,
        )

    def test_concurrent_booking_and_cancellation_keep_total_seats_consistent(
        self, db_engine, monkeypatch
    ):
        event_id, tokens, SessionFactory = _setup_concurrent_scenario(
            db_engine,
            num_users=5,
            initial_seats=3,
        )

        with _isolated_app_db(db_engine, SessionFactory, monkeypatch):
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

        _assert_seat_invariant(
            SessionFactory,
            event_id=event_id,
            initial_seats=3,
        )

    def test_concurrent_same_seat_selection_allows_strictly_one_winner(
        self, db_engine, monkeypatch
    ):
        SessionFactory = sessionmaker(autocommit=False, autoflush=False, bind=db_engine)
        db = SessionFactory()
        try:
            movie = Event(
                event_code="MOV-CONC-01",
                name="Concurrent IMAX Screening",
                venue="Cinema 1",
                category="Movies",
                date_time=datetime.now(timezone.utc) + timedelta(days=5),
                ticket_price=Decimal("20.00"),
                seats_available=20,
                total_seats=20,
            )
            db.add(movie)
            users = []
            for idx in range(6):
                user = User(
                    name=f"Movie User {idx}",
                    email=f"mov_conc_{idx}@example.com",
                    password_hash=hash_password("Password123!"),
                    role=UserRole.USER,
                )
                db.add(user)
                users.append(user)
            db.commit()
            db.refresh(movie)
            tokens = []
            for u in users:
                db.refresh(u)
                tokens.append(create_access_token(u))
            event_id = movie.id
        finally:
            db.close()

        with _isolated_app_db(db_engine, SessionFactory, monkeypatch):
            barrier = threading.Barrier(len(tokens))

            def attempt_seat_booking(token: str) -> int:
                with TestClient(app) as client:
                    barrier.wait(timeout=10)
                    return client.post(
                        f"/api/events/{event_id}/book",
                        json={"tickets": 2, "seat_numbers": ["A1", "A2"]},
                        headers={"Authorization": f"Bearer {token}"},
                    ).status_code

            with ThreadPoolExecutor(max_workers=len(tokens)) as pool:
                statuses = list(pool.map(attempt_seat_booking, tokens))

        assert statuses.count(201) == 1
        assert statuses.count(409) == 5
        _assert_seat_invariant(
            SessionFactory,
            event_id=event_id,
            initial_seats=20,
            expected_seats_remaining=18,
            expected_confirmed_count=1,
        )
