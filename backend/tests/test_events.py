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


class TestEventSearchUpdateDeleteEndpoints:
    @pytest.fixture()
    def seeded_events(self, client):
        admin_headers = _auth_headers(client, email="admin_c2@events.com", role="admin")
        user_headers = _auth_headers(client, email="user_c2@events.com", role="user")

        events_payloads = [
            {
                "event_code": "JAZZ-01",
                "name": "Blue Note Jazz Night",
                "venue": "Downtown Jazz Club",
                "category": "concert",
                "date_time": _future_iso(days=3),
                "ticket_price": 45.00,
                "seats_available": 100,
            },
            {
                "event_code": "TECH-02",
                "name": "AI Engineering Summit",
                "venue": "Metro Convention Center",
                "category": "conference",
                "date_time": _future_iso(days=10),
                "ticket_price": 199.00,
                "seats_available": 300,
            },
            {
                "event_code": "FIN-03",
                "name": "Championship Finals",
                "venue": "City National Stadium",
                "category": "sports",
                "date_time": _future_iso(days=20),
                "ticket_price": 120.00,
                "seats_available": 500,
            },
        ]

        created = []
        for payload in events_payloads:
            resp = client.post("/api/events", json=payload, headers=admin_headers)
            assert resp.status_code == 201
            created.append(resp.json())

        return {
            "admin_headers": admin_headers,
            "user_headers": user_headers,
            "events": created,
        }

    def test_search_events_by_name_venue_and_category(self, client, seeded_events):
        headers = seeded_events["user_headers"]

        by_name = client.get("/api/events/search?name=jazz", headers=headers)
        assert by_name.status_code == 200
        assert [e["event_code"] for e in by_name.json()] == ["JAZZ-01"]

        by_venue = client.get("/api/events/search?venue=convention", headers=headers)
        assert by_venue.status_code == 200
        assert [e["event_code"] for e in by_venue.json()] == ["TECH-02"]

        by_category = client.get("/api/events/search?category=SPORTS", headers=headers)
        assert by_category.status_code == 200
        assert [e["event_code"] for e in by_category.json()] == ["FIN-03"]

    def test_search_events_by_price_and_date_range(self, client, seeded_events):
        headers = seeded_events["user_headers"]

        by_price = client.get(
            "/api/events/search",
            params={"min_price": 50, "max_price": 150},
            headers=headers,
        )
        assert by_price.status_code == 200
        assert [e["event_code"] for e in by_price.json()] == ["FIN-03"]

        start_dt = (datetime.now(timezone.utc) + timedelta(days=5)).isoformat()
        end_dt = (datetime.now(timezone.utc) + timedelta(days=15)).isoformat()
        by_date = client.get(
            "/api/events/search",
            params={"start_date": start_dt, "end_date": end_dt},
            headers=headers,
        )
        assert by_date.status_code == 200
        assert [e["event_code"] for e in by_date.json()] == ["TECH-02"]

    def test_search_events_multi_parameter_and_empty_results(self, client, seeded_events):
        headers = seeded_events["user_headers"]

        combined = client.get(
            "/api/events/search",
            params={
                "name": "Summit",
                "category": "conference",
                "min_price": 100,
                "max_price": 250,
            },
            headers=headers,
        )
        assert combined.status_code == 200
        assert [e["event_code"] for e in combined.json()] == ["TECH-02"]

        no_match = client.get(
            "/api/events/search",
            params={"category": "theatre"},
            headers=headers,
        )
        assert no_match.status_code == 200
        assert no_match.json() == []

    def test_search_events_requires_authentication(self, client):
        response = client.get("/api/events/search?name=jazz")
        assert response.status_code == 401

    def test_update_event_as_admin_succeeds_including_same_event_code(self, client, seeded_events):
        admin_headers = seeded_events["admin_headers"]
        target = seeded_events["events"][0]

        response = client.put(
            f"/api/events/{target['id']}",
            json={
                "event_code": "jazz-01",
                "name": "Updated Jazz Night",
                "venue": "Grand Jazz Hall",
                "ticket_price": 55.00,
                "seats_available": 150,
            },
            headers=admin_headers,
        )
        assert response.status_code == 200
        updated = response.json()
        assert updated["id"] == target["id"]
        assert updated["event_code"] == "jazz-01"
        assert updated["name"] == "Updated Jazz Night"
        assert updated["venue"] == "Grand Jazz Hall"
        assert float(updated["ticket_price"]) == pytest.approx(55.00)
        assert updated["seats_available"] == 150

    def test_update_event_rejects_colliding_event_code_with_409(self, client, seeded_events):
        admin_headers = seeded_events["admin_headers"]
        target = seeded_events["events"][0]

        response = client.put(
            f"/api/events/{target['id']}",
            json={"event_code": "TECH-02"},
            headers=admin_headers,
        )
        assert response.status_code == 409
        assert "detail" in response.json()

    def test_update_event_not_found_returns_404(self, client, seeded_events):
        admin_headers = seeded_events["admin_headers"]
        response = client.put(
            "/api/events/99999",
            json={"name": "Missing"},
            headers=admin_headers,
        )
        assert response.status_code == 404

    def test_update_event_rbac_and_validation(self, client, seeded_events):
        target = seeded_events["events"][0]
        user_headers = seeded_events["user_headers"]
        admin_headers = seeded_events["admin_headers"]

        assert (
            client.put(
                f"/api/events/{target['id']}",
                json={"name": "Nope"},
                headers=user_headers,
            ).status_code
            == 403
        )
        assert (
            client.put(
                f"/api/events/{target['id']}",
                json={"name": "Anon"},
            ).status_code
            == 401
        )
        assert (
            client.put(
                f"/api/events/{target['id']}",
                json={"ticket_price": -5},
                headers=admin_headers,
            ).status_code
            == 422
        )

    def test_delete_event_as_admin_succeeds_and_removes_from_listing(self, client, seeded_events):
        admin_headers = seeded_events["admin_headers"]
        user_headers = seeded_events["user_headers"]
        target = seeded_events["events"][1]

        delete_resp = client.delete(
            f"/api/events/{target['id']}",
            headers=admin_headers,
        )
        assert delete_resp.status_code == 204

        list_resp = client.get("/api/events", headers=user_headers)
        assert list_resp.status_code == 200
        remaining_ids = [e["id"] for e in list_resp.json()]
        assert target["id"] not in remaining_ids

    def test_delete_event_not_found_and_rbac(self, client, seeded_events):
        admin_headers = seeded_events["admin_headers"]
        user_headers = seeded_events["user_headers"]
        target = seeded_events["events"][0]

        assert (
            client.delete("/api/events/99999", headers=admin_headers).status_code == 404
        )
        assert (
            client.delete(f"/api/events/{target['id']}", headers=user_headers).status_code
            == 403
        )
        assert client.delete(f"/api/events/{target['id']}").status_code == 401


class TestEventAuditAndCategories:
    def test_health_root_endpoint_returns_200(self, client):
        response = client.get("/")
        assert response.status_code == 200
        assert response.json()["status"] == "ok"

    def test_create_event_rejects_whitespace_only_fields(self, client):
        admin_headers = _auth_headers(client, email="admin_ws@events.com", role="admin")
        response = client.post(
            "/api/events",
            json={
                "event_code": "   ",
                "name": "   ",
                "venue": "Main Hall",
                "category": "Movies",
                "date_time": _future_iso(days=5),
                "ticket_price": 20.00,
                "seats_available": 50,
            },
            headers=admin_headers,
        )
        assert response.status_code == 422

    @pytest.mark.parametrize(
        ("stored_category", "query_category"),
        [
            ("Movies", "movies"),
            ("Concert", "CONCERT"),
            ("Sports", "sports"),
            ("Conference", "CoNfErEnCe"),
            ("Theatre", "theatre"),
            ("Comedy", "COMEDY"),
        ],
    )
    def test_search_category_is_case_insensitive_for_all_standard_categories(
        self, client, stored_category, query_category
    ):
        admin_headers = _auth_headers(
            client, email=f"admin_{stored_category.lower()}@events.com", role="admin"
        )
        user_headers = _auth_headers(
            client, email=f"user_{stored_category.lower()}@events.com", role="user"
        )
        create_resp = client.post(
            "/api/events",
            json={
                "event_code": f"CAT-{stored_category.upper()}",
                "name": f"{stored_category} Showcase",
                "venue": "Metro Venue",
                "category": stored_category,
                "date_time": _future_iso(days=4),
                "ticket_price": 30.00,
                "seats_available": 25,
            },
            headers=admin_headers,
        )
        assert create_resp.status_code == 201

        search_resp = client.get(
            "/api/events/search",
            params={"category": query_category},
            headers=user_headers,
        )
        assert search_resp.status_code == 200
        results = search_resp.json()
        assert len(results) == 1
        assert results[0]["category"] == stored_category

    def test_total_seats_defaults_explicit_capacity_and_seats_endpoint(self, client):
        admin_headers = _auth_headers(client, email="admin_cap@events.com", role="admin")
        user_headers = _auth_headers(client, email="user_cap@events.com", role="user")

        # Omitting total_seats defaults total_seats to seats_available
        default_resp = client.post(
            "/api/events",
            json={
                "event_code": "CAP-DEFAULT",
                "name": "Concert Default Capacity",
                "venue": "Main Hall",
                "category": "Concert",
                "date_time": _future_iso(days=5),
                "ticket_price": 45.00,
                "seats_available": 60,
            },
            headers=admin_headers,
        )
        assert default_resp.status_code == 201
        default_event = default_resp.json()
        assert default_event["seats_available"] == 60
        assert default_event["total_seats"] == 60

        # Explicit total_seats > seats_available is preserved
        movie_resp = client.post(
            "/api/events",
            json={
                "event_code": "CAP-MOVIE",
                "name": "Sci-Fi Feature",
                "venue": "IMAX Dome",
                "category": "Movies",
                "date_time": _future_iso(days=6),
                "ticket_price": 18.00,
                "seats_available": 18,
                "total_seats": 20,
            },
            headers=admin_headers,
        )
        assert movie_resp.status_code == 201
        movie_event = movie_resp.json()
        assert movie_event["seats_available"] == 18
        assert movie_event["total_seats"] == 20

        # Reject seats_available > total_seats
        invalid_resp = client.post(
            "/api/events",
            json={
                "event_code": "CAP-INVALID",
                "name": "Bad Capacity",
                "venue": "Hall B",
                "category": "Movies",
                "date_time": _future_iso(days=6),
                "ticket_price": 18.00,
                "seats_available": 30,
                "total_seats": 20,
            },
            headers=admin_headers,
        )
        assert invalid_resp.status_code in (400, 422)

        # Adding seats increments both seats_available and total_seats
        add_resp = client.post(
            f"/api/events/{movie_event['id']}/add-seats",
            json={"seats": 5},
            headers=admin_headers,
        )
        assert add_resp.status_code == 200
        assert add_resp.json()["seats_available"] == 23
        assert add_resp.json()["total_seats"] == 25

        # Seat map endpoint requires auth, 404s on missing, and returns capacity metadata
        assert client.get(f"/api/events/{movie_event['id']}/seats").status_code == 401
        assert client.get("/api/events/99999/seats", headers=user_headers).status_code == 404

        seats_resp = client.get(
            f"/api/events/{movie_event['id']}/seats",
            headers=user_headers,
        )
        assert seats_resp.status_code == 200
        assert seats_resp.json() == {
            "event_id": movie_event["id"],
            "category": "Movies",
            "total_seats": 25,
            "seats_available": 23,
            "booked_seats": [],
        }
