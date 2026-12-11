import pytest
from sqlalchemy.exc import IntegrityError

from app.config import Settings
from app.database import Base, create_db_engine, get_db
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
