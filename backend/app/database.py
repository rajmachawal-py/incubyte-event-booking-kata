from collections.abc import Generator
from contextlib import contextmanager

from sqlalchemy import Engine, create_engine, event, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    """Declarative base for all SQLAlchemy ORM models."""


def _configure_sqlite_connection(dbapi_connection, _connection_record) -> None:
    """Configure SQLite foreign keys, busy timeout, and WAL mode on each connection."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA busy_timeout=30000")
    cursor.execute("PRAGMA journal_mode=WAL")
    cursor.close()


def create_db_engine(database_url: str) -> Engine:
    """Create a SQLAlchemy engine, configuring SQLite concurrency and FK settings."""
    is_sqlite = database_url.startswith("sqlite")
    connect_args = (
        {"check_same_thread": False, "timeout": 30} if is_sqlite else {}
    )
    db_engine = create_engine(database_url, connect_args=connect_args)
    if is_sqlite:
        event.listen(db_engine, "connect", _configure_sqlite_connection)
    return db_engine


engine = create_db_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def _ensure_legacy_columns(target_engine: Engine) -> None:
    """Safely add new schema columns when upgrading an existing persistent database."""
    inspector = inspect(target_engine)
    table_names = set(inspector.get_table_names())

    with target_engine.begin() as conn:
        if "events" in table_names:
            event_cols = {col["name"] for col in inspector.get_columns("events")}
            if "total_seats" not in event_cols:
                conn.execute(
                    text("ALTER TABLE events ADD COLUMN total_seats INTEGER NOT NULL DEFAULT 0")
                )
                conn.execute(
                    text("UPDATE events SET total_seats = seats_available WHERE total_seats = 0")
                )

        if "bookings" in table_names:
            booking_cols = {col["name"] for col in inspector.get_columns("bookings")}
            if "booked_seats" not in booking_cols:
                conn.execute(text("ALTER TABLE bookings ADD COLUMN booked_seats JSON"))


def init_db(target_engine: Engine = engine) -> None:
    """Create all registered ORM tables and ensure schema columns on the given engine."""
    import app.models  # noqa: F401 - ensures all models are registered on Base.metadata

    Base.metadata.create_all(bind=target_engine)
    _ensure_legacy_columns(target_engine)


def get_db() -> Generator[Session, None, None]:
    """Provide a database session per request and ensure it closes cleanly."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@contextmanager
def atomic_write_transaction(db: Session) -> Generator[None, None, None]:
    """Run a write transaction with immediate locking on SQLite and atomic commit/rollback."""
    if db.in_transaction():
        db.commit()
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "sqlite":
        db.execute(text("BEGIN IMMEDIATE"))
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise
