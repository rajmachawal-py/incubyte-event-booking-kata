import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

# Ensure backend/ is on sys.path whether pytest is invoked from repo root or backend/
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import Base, create_db_engine, get_db, init_db  # noqa: E402


@pytest.fixture()
def test_db_url(tmp_path: Path) -> str:
    """Return a file-based SQLite database URL isolated per test (never :memory:)."""
    db_file = tmp_path / "test_event_booking.db"
    return f"sqlite:///{db_file.as_posix()}"


@pytest.fixture()
def db_engine(test_db_url: str):
    """Create a SQLAlchemy engine backed by an isolated SQLite file."""
    engine = create_db_engine(test_db_url)
    init_db(engine)
    try:
        yield engine
    finally:
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def db_session(db_engine):
    """Provide a transactional SQLAlchemy session bound to the isolated test DB file."""
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=db_engine,
    )
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db_engine, monkeypatch):
    """Provide a FastAPI TestClient wired to the isolated test database file."""
    import app.main as main_module

    monkeypatch.setattr(main_module, "init_db", lambda target_engine=db_engine: init_db(db_engine))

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

    main_module.app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(main_module.app) as test_client:
            yield test_client
    finally:
        main_module.app.dependency_overrides.clear()
