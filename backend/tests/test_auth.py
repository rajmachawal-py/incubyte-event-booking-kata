from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.api.auth import router as auth_router
from app.api.deps import get_current_user, require_admin
from app.config import Settings, settings
from app.database import Base, create_db_engine, get_db
from app.exceptions import DomainError
from app.main import domain_error_handler
from app.models.user import User, UserRole


class TestConfigAndDatabase:
    def test_settings_default_database_url_is_persistent_sqlite(self, monkeypatch):
        monkeypatch.delenv("DATABASE_URL", raising=False)
        settings = Settings()
        assert settings.DATABASE_URL == "sqlite:///./event_booking.db"
        assert ":memory:" not in settings.DATABASE_URL

    def test_settings_database_url_overridable_via_env(self, monkeypatch, tmp_path):
        custom_db = f"sqlite:///{(tmp_path / 'custom.db').as_posix()}"
        monkeypatch.setenv("DATABASE_URL", custom_db)
        settings = Settings()
        assert settings.DATABASE_URL == custom_db

    def test_create_db_engine_uses_file_sqlite_and_get_db_yields_session(self, test_db_url):
        engine = create_db_engine(test_db_url)
        try:
            assert engine.url.drivername == "sqlite"
            assert engine.url.database != ":memory:"
            Base.metadata.create_all(bind=engine)
        finally:
            engine.dispose()

        gen = get_db()
        session = next(gen)
        assert session is not None
        with pytest.raises(StopIteration):
            next(gen)


class TestUserModel:
    def test_create_user_defaults_to_user_role(self, db_session):
        user = User(
            name="Alice",
            email="alice@example.com",
            password_hash="hashed_secret",
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)

        assert user.id is not None
        assert user.name == "Alice"
        assert user.email == "alice@example.com"
        assert user.password_hash == "hashed_secret"
        assert user.role == UserRole.USER
        assert user.role.value == "user"

    def test_create_admin_user_with_admin_role(self, db_session):
        admin = User(
            name="Admin",
            email="admin@example.com",
            password_hash="hashed_admin_secret",
            role=UserRole.ADMIN,
        )
        db_session.add(admin)
        db_session.commit()
        db_session.refresh(admin)

        assert admin.role == UserRole.ADMIN
        assert admin.role.value == "admin"

    def test_duplicate_email_raises_integrity_error(self, db_session):
        user1 = User(
            name="First",
            email="dup@example.com",
            password_hash="hash1",
        )
        user2 = User(
            name="Second",
            email="dup@example.com",
            password_hash="hash2",
        )
        db_session.add(user1)
        db_session.commit()

        db_session.add(user2)
        with pytest.raises(IntegrityError):
            db_session.commit()
        db_session.rollback()


class TestAuthEndpoints:
    def test_register_creates_user_with_default_user_role(self, client, db_session):
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Alice Smith",
                "email": "alice@example.com",
                "password": "StrongPassword123!",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["id"] is not None
        assert data["name"] == "Alice Smith"
        assert data["email"] == "alice@example.com"
        assert data["role"] == "user"
        assert "password" not in data
        assert "password_hash" not in data

        persisted = db_session.query(User).filter(User.email == "alice@example.com").one()
        assert persisted.password_hash != "StrongPassword123!"
        assert persisted.password_hash.startswith("$2")

    def test_register_supports_explicit_admin_role(self, client):
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Admin User",
                "email": "admin@example.com",
                "password": "AdminPassword123!",
                "role": "admin",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["role"] == "admin"

    def test_register_rejects_invalid_role(self, client):
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Bad Role",
                "email": "badrole@example.com",
                "password": "Password123!",
                "role": "superadmin",
            },
        )
        assert response.status_code == 422

    def test_register_rejects_duplicate_email_with_conflict(self, client):
        payload = {
            "name": "Bob",
            "email": "bob@example.com",
            "password": "Password123!",
        }
        first = client.post("/api/auth/register", json=payload)
        assert first.status_code == 201

        second = client.post(
            "/api/auth/register",
            json={
                "name": "Bob Duplicate",
                "email": "BOB@example.com",
                "password": "AnotherPassword123!",
            },
        )
        assert second.status_code in (400, 409)
        assert "detail" in second.json()

    def test_login_returns_jwt_token_and_user_details(self, client):
        register_resp = client.post(
            "/api/auth/register",
            json={
                "name": "Charlie",
                "email": "charlie@example.com",
                "password": "CharliePass123!",
                "role": "admin",
            },
        )
        assert register_resp.status_code == 201
        created_user = register_resp.json()

        login_resp = client.post(
            "/api/auth/login",
            json={
                "email": "charlie@example.com",
                "password": "CharliePass123!",
            },
        )
        assert login_resp.status_code == 200
        body = login_resp.json()
        assert body["token_type"] == "bearer"
        assert body["access_token"]
        assert body["user"] == {
            "id": created_user["id"],
            "name": "Charlie",
            "email": "charlie@example.com",
            "role": "admin",
        }

        decoded = jwt.decode(
            body["access_token"],
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )
        assert decoded["sub"] == str(created_user["id"])
        assert decoded["role"] == "admin"
        assert "exp" in decoded

    def test_login_rejects_wrong_password(self, client):
        client.post(
            "/api/auth/register",
            json={
                "name": "Dana",
                "email": "dana@example.com",
                "password": "CorrectPassword123!",
            },
        )
        response = client.post(
            "/api/auth/login",
            json={
                "email": "dana@example.com",
                "password": "WrongPassword!",
            },
        )
        assert response.status_code == 401

    def test_login_rejects_unknown_email(self, client):
        response = client.post(
            "/api/auth/login",
            json={
                "email": "nobody@example.com",
                "password": "SomePassword123!",
            },
        )
        assert response.status_code == 401


class TestAuthDependencies:
    @pytest.fixture()
    def protected_client(self, db_engine):
        test_app = FastAPI()
        test_app.add_exception_handler(DomainError, domain_error_handler)
        test_app.include_router(auth_router)

        @test_app.get("/probe/me")
        def probe_me(current_user: User = Depends(get_current_user)):
            return {
                "id": current_user.id,
                "email": current_user.email,
                "role": current_user.role.value,
            }

        @test_app.get("/probe/admin")
        def probe_admin(admin_user: User = Depends(require_admin)):
            return {
                "id": admin_user.id,
                "email": admin_user.email,
                "role": admin_user.role.value,
            }

        TestingSessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=db_engine,
        )

        def override_get_db():
            db = TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        test_app.dependency_overrides[get_db] = override_get_db
        with TestClient(test_app) as test_client:
            yield test_client

    def _register_and_login(
        self,
        protected_client: TestClient,
        *,
        email: str,
        role: str = "user",
    ) -> tuple[str, dict]:
        protected_client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": email,
                "password": "Password123!",
                "role": role,
            },
        )
        login_resp = protected_client.post(
            "/api/auth/login",
            json={"email": email, "password": "Password123!"},
        )
        body = login_resp.json()
        return body["access_token"], body["user"]

    def test_get_current_user_returns_authenticated_user(self, protected_client):
        token, user = self._register_and_login(
            protected_client,
            email="valid@example.com",
        )
        response = protected_client.get(
            "/probe/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 200
        assert response.json() == {
            "id": user["id"],
            "email": "valid@example.com",
            "role": "user",
        }

    def test_get_current_user_rejects_missing_token(self, protected_client):
        response = protected_client.get("/probe/me")
        assert response.status_code == 401

    def test_get_current_user_rejects_malformed_token(self, protected_client):
        response = protected_client.get(
            "/probe/me",
            headers={"Authorization": "Bearer not-a-valid-jwt"},
        )
        assert response.status_code == 401

    def test_get_current_user_rejects_expired_token(self, protected_client):
        expired_token = jwt.encode(
            {
                "sub": "1",
                "role": "user",
                "exp": datetime.now(timezone.utc) - timedelta(minutes=5),
            },
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
        response = protected_client.get(
            "/probe/me",
            headers={"Authorization": f"Bearer {expired_token}"},
        )
        assert response.status_code == 401

    def test_get_current_user_rejects_token_for_nonexistent_user(self, protected_client):
        ghost_token = jwt.encode(
            {
                "sub": "99999",
                "role": "user",
                "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
            },
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
        response = protected_client.get(
            "/probe/me",
            headers={"Authorization": f"Bearer {ghost_token}"},
        )
        assert response.status_code == 401

    def test_get_current_user_rejects_token_with_non_numeric_sub(self, protected_client):
        bad_sub_token = jwt.encode(
            {
                "sub": "not-an-int",
                "role": "user",
                "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
            },
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
        response = protected_client.get(
            "/probe/me",
            headers={"Authorization": f"Bearer {bad_sub_token}"},
        )
        assert response.status_code == 401

    def test_require_admin_allows_admin_user(self, protected_client):
        token, admin = self._register_and_login(
            protected_client,
            email="admin_dep@example.com",
            role="admin",
        )
        response = protected_client.get(
            "/probe/admin",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 200
        assert response.json()["id"] == admin["id"]
        assert response.json()["role"] == "admin"

    def test_require_admin_rejects_standard_user_with_403(self, protected_client):
        token, _ = self._register_and_login(
            protected_client,
            email="regular_dep@example.com",
            role="user",
        )
        response = protected_client.get(
            "/probe/admin",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 403

    def test_require_admin_rejects_unauthenticated_request_with_401(self, protected_client):
        response = protected_client.get("/probe/admin")
        assert response.status_code == 401
