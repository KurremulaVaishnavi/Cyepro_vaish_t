import logging
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.core.config import BASE_DIR, settings

logger = logging.getLogger(__name__)


def _build_engine():
    """
    Create the SQLAlchemy engine using PostgreSQL (DATABASE_URL).
    In development mode, if PostgreSQL is unreachable or unconfigured,
    fall back cleanly to a local SQLite database so signup/login never fail with HTTP 500.
    """
    db_url = settings.normalized_database_url
    if db_url.startswith("sqlite"):
        return create_engine(db_url, connect_args={"check_same_thread": False})

    pg_engine = create_engine(
        db_url,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 3},
    )
    try:
        with pg_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return pg_engine
    except Exception as exc:
        if settings.APP_ENV.lower() == "development":
            fallback_path = (BASE_DIR / "hyundai_local.db").resolve()
            fallback_url = f"sqlite:///{fallback_path}"
            logger.warning(
                "PostgreSQL unavailable (%s). Falling back to local SQLite at %s. "
                "Update DATABASE_URL in .env to use PostgreSQL.",
                exc,
                fallback_path,
            )
            return create_engine(
                fallback_url,
                connect_args={"check_same_thread": False},
            )
        raise


engine = _build_engine()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_active_database_label() -> str:
    dialect = engine.dialect.name
    if dialect == "postgresql":
        return "PostgreSQL"
    return "SQLite (Local Dev)"


def get_db() -> Generator[Session, None, None]:
    """Yield a SQLAlchemy database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
