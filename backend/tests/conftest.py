import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Configure isolated test environment before importing app modules
TEST_TMP_DIR = Path(tempfile.mkdtemp(prefix="hyundai_ai_test_"))
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_TMP_DIR / 'test.db'}"
os.environ["UPLOAD_DIR"] = str(TEST_TMP_DIR / "uploads")
os.environ["VECTOR_STORE_DIR"] = str(TEST_TMP_DIR / "vector_store")
os.environ["APP_ENV"] = "development"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only"

from app.core.config import settings  # noqa: E402
from app.database.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.rag.vector_store import vector_store_manager  # noqa: E402


@pytest.fixture(scope="session")
def test_engine():
    engine = create_engine(
        settings.DATABASE_URL,
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    engine.dispose()


@pytest.fixture(scope="function")
def db_session(test_engine):
    TestingSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=test_engine
    )
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    # Ensure vector store uses test directory
    vector_store_manager._store = None
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
