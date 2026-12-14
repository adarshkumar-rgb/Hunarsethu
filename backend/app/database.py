"""SQLAlchemy database configuration for HunarSetu."""

import os
from typing import Generator

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


class Base(DeclarativeBase):
    pass


def _normalise_database_url(value: str) -> str:
    value = value.strip().strip('"').strip("'")
    if value.startswith("postgres://"):
        return value.replace("postgres://", "postgresql+psycopg://", 1)
    if value.startswith("postgresql://"):
        return value.replace("postgresql://", "postgresql+psycopg://", 1)
    if value.startswith("postgresql+psycopg://"):
        return value
    raise ValueError(
        "DATABASE_URL must be a PostgreSQL URI from Supabase (postgresql://...)."
    )


_raw_database_url = os.getenv("DATABASE_URL", "")
DATABASE_URL = _normalise_database_url(_raw_database_url) if _raw_database_url else ""

engine = (
    create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_recycle=1800,
        connect_args={"connect_timeout": 15},
    )
    if DATABASE_URL
    else None
)

SessionLocal = (
    sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    if engine is not None
    else None
)


def get_db() -> Generator[Session, None, None]:
    if SessionLocal is None:
        raise HTTPException(
            status_code=503,
            detail="Database is not configured. Check DATABASE_URL in the backend environment file.",
        )

    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
