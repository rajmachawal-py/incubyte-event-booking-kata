from collections.abc import Generator
from contextlib import contextmanager

from sqlalchemy import Engine, create_engine, event, text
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


def init_db(target_engine: Engine = engine) -> None:
    """Create all registered ORM tables on the given engine."""
    import app.models  # noqa: F401 - ensures all models are registered on Base.metadata

    Base.metadata.create_all(bind=target_engine)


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
