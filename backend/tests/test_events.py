from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy.exc import IntegrityError

from app.models.event import Event


def _auth_headers(client, *, email: str, role: str = "user") -> dict[str, str]:
    """Register and log in a user, returning Bearer authorization headers."""
    client.post(
        "/api/auth/register",
        json={
            "name": f"{role.title()} User",
            "email": email,
            "password": "Password123!",
            "role": role,
        },
    )
    login_resp = client.post(
        "/api/auth/login",
        json={"email": email, "password": "Password123!"},
    )
    token = login_resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _future_iso(days: int = 5) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _past_iso(days: int = 2) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


class TestEventModel:
    def test_create_event_persists_all_fields_with_utc_datetime(self, db_session):
        event_dt = datetime.now(timezone.utc) + timedelta(days=10)
        event = Event(
            event_code="CONF-2027",
            name="PyCon Global",
            venue="Main Convention Hall",
            category="conference",
            date_time=event_dt,
            ticket_price=Decimal("99.50"),
            seats_available=250,
        )
        db_session.add(event)
        db_session.commit()
        db_session.refresh(event)

        assert event.id is not None
        assert event.event_code == "CONF-2027"
        assert event.name == "PyCon Global"
        assert event.venue == "Main Convention Hall"
        assert event.category == "conference"
        assert event.date_time.tzinfo is not None
        assert event.date_time == event_dt
        assert float(event.ticket_price) == pytest.approx(99.50)
        assert event.seats_available == 250

    def test_duplicate_event_code_raises_integrity_error(self, db_session):
        event_dt = datetime.now(timezone.utc) + timedelta(days=3)
        event1 = Event(
            event_code="EVT-001",
            name="Concert One",
            venue="Arena A",
            category="concert",
            date_time=event_dt,
            ticket_price=Decimal("50.00"),
            seats_available=100,
        )
        event2 = Event(
            event_code="EVT-001",
            name="Concert Two",
            venue="Arena B",
            category="concert",
            date_time=event_dt,
            ticket_price=Decimal("60.00"),
            seats_available=80,
        )
        db_session.add(event1)
        db_session.commit()

        db_session.add(event2)
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()


class TestEventCreateAndListEndpoints:
    def test_create_event_as_admin_returns_201(self, client):
        admin_headers = _auth_headers(client, email="admin@events.com", role="admin")
        payload = {
            "event_code": "ROCK-2027",
            "name": "Midnight Rock Fest",
            "venue": "National Stadium",
            "category": "concert",
            "date_time": _future_iso(days=14),
            "ticket_price": 75.00,
            "seats_available": 500,
        }
        response = client.post("/api/events", json=payload, headers=admin_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["id"] is not None
        assert data["event_code"] == "ROCK-2027"
        assert data["name"] == "Midnight Rock Fest"
        assert data["venue"] == "National Stadium"
        assert data["category"] == "concert"
        assert float(data["ticket_price"]) == pytest.approx(75.00)
        assert data["seats_available"] == 500

    def test_create_event_as_regular_user_returns_403(self, client):
        user_headers = _auth_headers(client, email="user@events.com", role="user")
        payload = {
            "event_code": "USER-EVT",
            "name": "Unauthorized Event",
            "venue": "Hall B",
            "category": "sports",
            "date_time": _future_iso(days=5),
            "ticket_price": 20.00,
            "seats_available": 100,
        }
        response = client.post("/api/events", json=payload, headers=user_headers)
        assert response.status_code == 403

    def test_create_event_unauthenticated_returns_401(self, client):
        payload = {
            "event_code": "ANON-EVT",
            "name": "Anonymous Event",
            "venue": "Hall C",
            "category": "theatre",
            "date_time": _future_iso(days=5),
            "ticket_price": 30.00,
            "seats_available": 50,
        }
        response = client.post("/api/events", json=payload)
        assert response.status_code == 401

    def test_create_event_rejects_duplicate_event_code_with_409(self, client):
        admin_headers = _auth_headers(client, email="admin_dup@events.com", role="admin")
        payload = {
            "event_code": "DUP-100",
            "name": "First Event",
            "venue": "Venue 1",
            "category": "conference",
            "date_time": _future_iso(days=7),
            "ticket_price": 45.00,
            "seats_available": 120,
        }
        first = client.post("/api/events", json=payload, headers=admin_headers)
        assert first.status_code == 201

        second = client.post(
            "/api/events",
            json={**payload, "event_code": "dup-100", "name": "Second Event"},
            headers=admin_headers,
        )
        assert second.status_code == 409
        assert "detail" in second.json()

    def test_create_event_rejects_negative_price_or_seats(self, client):
        admin_headers = _auth_headers(client, email="admin_val@events.com", role="admin")
        bad_price = {
            "event_code": "NEG-PRICE",
            "name": "Negative Price",
            "venue": "Hall",
            "category": "concert",
            "date_time": _future_iso(days=3),
            "ticket_price": -10.00,
            "seats_available": 10,
        }
        assert client.post("/api/events", json=bad_price, headers=admin_headers).status_code == 422

        bad_seats = {
            "event_code": "NEG-SEATS",
            "name": "Negative Seats",
            "venue": "Hall",
            "category": "concert",
            "date_time": _future_iso(days=3),
            "ticket_price": 10.00,
            "seats_available": -1,
        }
        assert client.post("/api/events", json=bad_seats, headers=admin_headers).status_code == 422

    def test_list_events_returns_only_upcoming_events_chronologically(self, client, db_session):
        admin_headers = _auth_headers(client, email="admin_list@events.com", role="admin")
        user_headers = _auth_headers(client, email="user_list@events.com", role="user")

        # Insert a past event directly into DB and two upcoming events via API
        past_event = Event(
            event_code="PAST-01",
            name="Past Show",
            venue="Old Theatre",
            category="theatre",
            date_time=datetime.now(timezone.utc) - timedelta(days=2),
            ticket_price=Decimal("25.00"),
            seats_available=40,
        )
        db_session.add(past_event)
        db_session.commit()

        later_resp = client.post(
            "/api/events",
            json={
                "event_code": "UP-LATER",
                "name": "Later Event",
                "venue": "Arena",
                "category": "sports",
                "date_time": _future_iso(days=10),
                "ticket_price": 60.00,
                "seats_available": 200,
            },
            headers=admin_headers,
        )
        assert later_resp.status_code == 201

        sooner_resp = client.post(
            "/api/events",
            json={
                "event_code": "UP-SOONER",
                "name": "Sooner Event",
                "venue": "Club",
                "category": "concert",
                "date_time": _future_iso(days=2),
                "ticket_price": 35.00,
                "seats_available": 150,
            },
            headers=admin_headers,
        )
        assert sooner_resp.status_code == 201

        list_resp = client.get("/api/events", headers=user_headers)
        assert list_resp.status_code == 200
        events = list_resp.json()
        assert [e["event_code"] for e in events] == ["UP-SOONER", "UP-LATER"]

    def test_list_events_requires_authentication(self, client):
        response = client.get("/api/events")
        assert response.status_code == 401
