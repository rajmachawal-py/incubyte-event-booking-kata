from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app.models.booking import Booking, BookingStatus
from app.models.event import Event
from app.models.user import User, UserRole


def _auth_headers(client, *, email: str, role: str = "user", name: str = "Test User") -> tuple[dict[str, str], int]:
    """Register and log in a user, returning (auth_headers, user_id)."""
    client.post(
        "/api/auth/register",
        json={
            "name": name,
            "email": email,
            "password": "Password123!",
            "role": role,
        },
    )
    login_resp = client.post(
        "/api/auth/login",
        json={"email": email, "password": "Password123!"},
    )
    body = login_resp.json()
    return {"Authorization": f"Bearer {body['access_token']}"}, body["user"]["id"]


def _create_event(
    client,
    admin_headers: dict[str, str],
    *,
    event_code: str = "EVT-BOOK-1",
    name: str = "Live Concert",
    ticket_price: float = 50.00,
    seats_available: int = 10,
    days_offset: int = 5,
) -> dict:
    resp = client.post(
        "/api/events",
        json={
            "event_code": event_code,
            "name": name,
            "venue": "City Arena",
            "category": "concert",
            "date_time": (datetime.now(timezone.utc) + timedelta(days=days_offset)).isoformat(),
            "ticket_price": ticket_price,
            "seats_available": seats_available,
        },
        headers=admin_headers,
    )
    assert resp.status_code == 201
    return resp.json()


class TestBookingModel:
    def test_booking_model_persists_with_defaults_and_utc_timestamp(self, db_session):
        user = User(
            name="Booker",
            email="booker_model@example.com",
            password_hash="hashed",
            role=UserRole.USER,
        )
        event = Event(
            event_code="MOD-01",
            name="Model Event",
            venue="Hall A",
            category="conference",
            date_time=datetime.now(timezone.utc) + timedelta(days=3),
            ticket_price=Decimal("40.00"),
            seats_available=20,
        )
        db_session.add_all([user, event])
        db_session.commit()
        db_session.refresh(user)
        db_session.refresh(event)

        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=3,
            total_price=Decimal("120.00"),
        )
        db_session.add(booking)
        db_session.commit()
        db_session.refresh(booking)

        assert booking.id is not None
        assert booking.user_id == user.id
        assert booking.event_id == event.id
        assert booking.tickets == 3
        assert float(booking.total_price) == pytest.approx(120.00)
        assert booking.booked_at.tzinfo is not None
        assert booking.status == BookingStatus.CONFIRMED
        assert booking.status.value == "confirmed"


class TestBookingEndpoints:
    def test_book_tickets_decrements_seats_and_snapshots_price(self, client):
        admin_headers, _ = _auth_headers(client, email="admin_b1@example.com", role="admin")
        user_headers, user_id = _auth_headers(client, email="user_b1@example.com", role="user")
        event = _create_event(
            client,
            admin_headers,
            event_code="SNAP-01",
            ticket_price=75.00,
            seats_available=10,
        )

        book_resp = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 3},
            headers=user_headers,
        )
        assert book_resp.status_code == 201
        booking = book_resp.json()
        assert booking["user_id"] == user_id
        assert booking["event_id"] == event["id"]
        assert booking["tickets"] == 3
        assert float(booking["total_price"]) == pytest.approx(225.00)
        assert booking["status"] == "confirmed"
        assert booking["event"]["seats_available"] == 7

        # Future price update must NOT alter existing booking's total_price snapshot
        update_resp = client.put(
            f"/api/events/{event['id']}",
            json={"ticket_price": 150.00},
            headers=admin_headers,
        )
        assert update_resp.status_code == 200

        my_bookings = client.get("/api/bookings/me", headers=user_headers).json()
        assert len(my_bookings) == 1
        assert float(my_bookings[0]["total_price"]) == pytest.approx(225.00)

    @pytest.mark.parametrize("bad_tickets", [0, -2, 1.5, "two", True, None])
    def test_book_tickets_rejects_invalid_ticket_counts_without_altering_seats(
        self, client, bad_tickets
    ):
        admin_headers, _ = _auth_headers(client, email="admin_inv@example.com", role="admin")
        user_headers, _ = _auth_headers(client, email="user_inv@example.com", role="user")
        event = _create_event(
            client,
            admin_headers,
            event_code="INV-01",
            seats_available=5,
        )

        resp = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": bad_tickets},
            headers=user_headers,
        )
        assert resp.status_code in (400, 422)

        events = client.get("/api/events", headers=user_headers).json()
        assert events[0]["seats_available"] == 5

    def test_book_tickets_rejects_exceeding_seats_available_without_altering_seats(self, client):
        admin_headers, _ = _auth_headers(client, email="admin_over@example.com", role="admin")
        user_headers, _ = _auth_headers(client, email="user_over@example.com", role="user")
        event = _create_event(
            client,
            admin_headers,
            event_code="OVER-01",
            seats_available=4,
        )

        resp = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 5},
            headers=user_headers,
        )
        assert resp.status_code == 400
        assert "detail" in resp.json()

        events = client.get("/api/events", headers=user_headers).json()
        assert events[0]["seats_available"] == 4

    def test_book_tickets_rejects_past_event_without_altering_seats(self, client, db_session):
        user_headers, _ = _auth_headers(client, email="user_past@example.com", role="user")
        past_event = Event(
            event_code="PAST-BOOK",
            name="Old Concert",
            venue="Old Hall",
            category="concert",
            date_time=datetime.now(timezone.utc) - timedelta(hours=1),
            ticket_price=Decimal("30.00"),
            seats_available=10,
        )
        db_session.add(past_event)
        db_session.commit()
        db_session.refresh(past_event)

        resp = client.post(
            f"/api/events/{past_event.id}/book",
            json={"tickets": 2},
            headers=user_headers,
        )
        assert resp.status_code == 400
        assert "detail" in resp.json()

        db_session.refresh(past_event)
        assert past_event.seats_available == 10

    def test_book_tickets_returns_404_for_missing_event_and_401_unauthenticated(self, client):
        user_headers, _ = _auth_headers(client, email="user_404@example.com", role="user")
        assert (
            client.post(
                "/api/events/99999/book",
                json={"tickets": 1},
                headers=user_headers,
            ).status_code
            == 404
        )
        assert client.post("/api/events/1/book", json={"tickets": 1}).status_code == 401

    def test_add_seats_admin_only_and_validation(self, client):
        admin_headers, _ = _auth_headers(client, email="admin_seats@example.com", role="admin")
        user_headers, _ = _auth_headers(client, email="user_seats@example.com", role="user")
        event = _create_event(
            client,
            admin_headers,
            event_code="SEAT-01",
            seats_available=5,
        )

        # Regular user forbidden
        assert (
            client.post(
                f"/api/events/{event['id']}/add-seats",
                json={"seats": 20},
                headers=user_headers,
            ).status_code
            == 403
        )
        # Unauthenticated rejected
        assert (
            client.post(
                f"/api/events/{event['id']}/add-seats",
                json={"seats": 20},
            ).status_code
            == 401
        )
        # Invalid seat count rejected
        assert (
            client.post(
                f"/api/events/{event['id']}/add-seats",
                json={"seats": 0},
                headers=admin_headers,
            ).status_code
            in (400, 422)
        )
        # Non-existent event returns 404
        assert (
            client.post(
                "/api/events/99999/add-seats",
                json={"seats": 10},
                headers=admin_headers,
            ).status_code
            == 404
        )

        ok_resp = client.post(
            f"/api/events/{event['id']}/add-seats",
            json={"seats": 25},
            headers=admin_headers,
        )
        assert ok_resp.status_code == 200
        assert ok_resp.json()["seats_available"] == 30

    def test_get_my_bookings_returns_only_own_bookings_newest_first(self, client):
        admin_headers, _ = _auth_headers(client, email="admin_me@example.com", role="admin")
        user1_headers, _ = _auth_headers(client, email="user1_me@example.com", role="user")
        user2_headers, _ = _auth_headers(client, email="user2_me@example.com", role="user")

        event1 = _create_event(client, admin_headers, event_code="ME-01", name="First Show", seats_available=20)
        event2 = _create_event(client, admin_headers, event_code="ME-02", name="Second Show", seats_available=20)

        b1 = client.post(f"/api/events/{event1['id']}/book", json={"tickets": 1}, headers=user1_headers).json()
        b2 = client.post(f"/api/events/{event2['id']}/book", json={"tickets": 2}, headers=user1_headers).json()
        client.post(f"/api/events/{event1['id']}/book", json={"tickets": 3}, headers=user2_headers)

        assert client.get("/api/bookings/me").status_code == 401

        my_resp = client.get("/api/bookings/me", headers=user1_headers)
        assert my_resp.status_code == 200
        items = my_resp.json()
        assert [item["id"] for item in items] == [b2["id"], b1["id"]]
        assert items[0]["event"]["event_code"] == "ME-02"
        assert items[1]["event"]["event_code"] == "ME-01"

    def test_cancel_booking_restores_seats_and_enforces_rules(self, client, db_session):
        admin_headers, _ = _auth_headers(client, email="admin_can@example.com", role="admin")
        owner_headers, _ = _auth_headers(client, email="owner_can@example.com", role="user")
        other_headers, _ = _auth_headers(client, email="other_can@example.com", role="user")

        event = _create_event(
            client,
            admin_headers,
            event_code="CAN-01",
            seats_available=10,
        )
        booking = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 4},
            headers=owner_headers,
        ).json()
        assert booking["event"]["seats_available"] == 6

        # Unauthenticated -> 401
        assert client.post(f"/api/bookings/{booking['id']}/cancel").status_code == 401

        # Different user -> 403, seats remain 6
        assert (
            client.post(
                f"/api/bookings/{booking['id']}/cancel",
                headers=other_headers,
            ).status_code
            == 403
        )
        assert client.get("/api/events", headers=owner_headers).json()[0]["seats_available"] == 6

        # Missing booking -> 404
        assert (
            client.post("/api/bookings/99999/cancel", headers=owner_headers).status_code
            == 404
        )

        # Owner cancels -> 200, status == cancelled, seats restored to 10
        cancel_resp = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=owner_headers,
        )
        assert cancel_resp.status_code == 200
        cancelled = cancel_resp.json()
        assert cancelled["status"] == "cancelled"
        assert cancelled["event"]["seats_available"] == 10

        # Cannot cancel twice -> 400, seats stay 10
        second_cancel = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=owner_headers,
        )
        assert second_cancel.status_code == 400
        assert client.get("/api/events", headers=owner_headers).json()[0]["seats_available"] == 10

    def test_cancel_booking_after_event_started_returns_400(self, client, db_session):
        admin_headers, _ = _auth_headers(client, email="admin_exp@example.com", role="admin")
        owner_headers, _ = _auth_headers(client, email="owner_exp@example.com", role="user")

        event = _create_event(
            client,
            admin_headers,
            event_code="EXP-CAN",
            seats_available=10,
            days_offset=2,
        )
        booking = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 2},
            headers=owner_headers,
        ).json()

        # Move event into the past directly in DB to simulate event start
        db_event = db_session.query(Event).filter(Event.id == event["id"]).one()
        db_event.date_time = datetime.now(timezone.utc) - timedelta(minutes=5)
        db_session.commit()

        resp = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=owner_headers,
        )
        assert resp.status_code == 400
        db_session.refresh(db_event)
        assert db_event.seats_available == 8



class TestDemoSeedAndCors:
    def test_seed_demo_data_is_idempotent_and_covers_required_scenarios(self, db_session):
        from app.seed import seed_demo_data
        from app.services.auth_service import verify_password

        seed_demo_data(db_session)
        seed_demo_data(db_session)

        users = db_session.query(User).all()
        assert len(users) == 2

        admin = db_session.query(User).filter(User.email == "admin@incubyte.co").one()
        assert admin.role == UserRole.ADMIN
        assert verify_password("Admin@123", admin.password_hash)

        demo_user = db_session.query(User).filter(User.email == "user@incubyte.co").one()
        assert demo_user.role == UserRole.USER
        assert verify_password("User@123", demo_user.password_hash)

        events = db_session.query(Event).all()
        assert len(events) == 6
        categories = {e.category for e in events}
        assert categories == {
            "Movies",
            "Concert",
            "Sports",
            "Conference",
            "Theatre",
            "Comedy",
        }

        now = datetime.now(timezone.utc)
        assert any(e.date_time <= now for e in events)
        upcoming = [e for e in events if e.date_time > now]
        assert any(e.seats_available == 2 and e.total_seats == 120 for e in upcoming)
        assert any(e.seats_available == 0 and e.total_seats == 80 for e in upcoming)
        assert any(
            e.category == "Movies" and e.seats_available == 95 and e.total_seats == 120
            for e in upcoming
        )
        assert all(e.total_seats >= e.seats_available for e in events)

    def test_cors_allows_react_frontend_origin(self, client):
        response = client.options(
            "/api/events",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )
        assert response.status_code == 200
        assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


class TestMovieSeatSelection:
    def _create_movie_event(self, client, admin_headers, *, total_seats: int = 20):
        resp = client.post(
            "/api/events",
            json={
                "event_code": f"MOV-{total_seats}",
                "name": "Dune IMAX",
                "venue": "Grand Screen 1",
                "category": "Movies",
                "date_time": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
                "ticket_price": 20.00,
                "seats_available": total_seats,
                "total_seats": total_seats,
            },
            headers=admin_headers,
        )
        assert resp.status_code == 201
        return resp.json()

    def test_movie_seat_booking_conflict_and_cancellation_release(self, client):
        admin_headers, _ = _auth_headers(client, email="admin_mov@example.com", role="admin")
        user1_headers, _ = _auth_headers(client, email="u1_mov@example.com", role="user")
        user2_headers, _ = _auth_headers(client, email="u2_mov@example.com", role="user")

        movie = self._create_movie_event(client, admin_headers, total_seats=20)

        # Book specific seats A1, A2
        book_resp = client.post(
            f"/api/events/{movie['id']}/book",
            json={"tickets": 2, "seat_numbers": ["a1", "A2"]},
            headers=user1_headers,
        )
        assert book_resp.status_code == 201
        booking = book_resp.json()
        assert booking["booked_seats"] == ["A1", "A2"]
        assert booking["event"]["seats_available"] == 18
        assert booking["event"]["total_seats"] == 20

        # GET /seats lists A1, A2 as booked
        seats_resp = client.get(f"/api/events/{movie['id']}/seats", headers=user2_headers)
        assert seats_resp.status_code == 200
        assert seats_resp.json()["booked_seats"] == ["A1", "A2"]

        # Overlapping seat request is rejected with 409 and seats remain 18
        conflict_resp = client.post(
            f"/api/events/{movie['id']}/book",
            json={"tickets": 2, "seat_numbers": ["A2", "A3"]},
            headers=user2_headers,
        )
        assert conflict_resp.status_code == 409
        assert client.get(f"/api/events/{movie['id']}/seats", headers=user2_headers).json()["seats_available"] == 18

        # Cancel booking -> releases A1, A2 and restores seats_available to 20
        cancel_resp = client.post(
            f"/api/bookings/{booking['id']}/cancel",
            headers=user1_headers,
        )
        assert cancel_resp.status_code == 200
        assert cancel_resp.json()["event"]["seats_available"] == 20

        seats_after_cancel = client.get(f"/api/events/{movie['id']}/seats", headers=user2_headers).json()
        assert seats_after_cancel["booked_seats"] == []
        assert seats_after_cancel["seats_available"] == 20

        # Another user can now book A1 and A2
        rebook_resp = client.post(
            f"/api/events/{movie['id']}/book",
            json={"tickets": 2, "seat_numbers": ["A1", "A2"]},
            headers=user2_headers,
        )
        assert rebook_resp.status_code == 201
        assert rebook_resp.json()["booked_seats"] == ["A1", "A2"]

        # GET /bookings/me includes booked_seats
        me_resp = client.get("/api/bookings/me", headers=user2_headers)
        assert me_resp.status_code == 200
        assert me_resp.json()[0]["booked_seats"] == ["A1", "A2"]

    @pytest.mark.parametrize(
        "payload",
        [
            {"tickets": 2, "seat_numbers": ["A1"]},
            {"tickets": 2, "seat_numbers": ["A1", "A1"]},
            {"tickets": 1, "seat_numbers": ["Z99"]},
            {"tickets": 1, "seat_numbers": []},
        ],
    )
    def test_movie_seat_booking_rejects_invalid_seat_selections(self, client, payload):
        admin_headers, _ = _auth_headers(client, email="admin_invs@example.com", role="admin")
        user_headers, _ = _auth_headers(client, email="user_invs@example.com", role="user")
        movie = self._create_movie_event(client, admin_headers, total_seats=20)

        resp = client.post(
            f"/api/events/{movie['id']}/book",
            json=payload,
            headers=user_headers,
        )
        assert resp.status_code == 400
        assert client.get(f"/api/events/{movie['id']}/seats", headers=user_headers).json()["seats_available"] == 20
