import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class AttemptEvent(Base):
    """A scene interaction reported during an attempt (e.g. a visited station). Only ids allowed for the
    attempt's mission are stored; anything else is rejected by the API."""

    __tablename__ = "attempt_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    attempt_id: Mapped[str] = mapped_column(String(36), index=True)
    kind: Mapped[str] = mapped_column(String(16))
    target: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class MissionAttempt(Base):
    """Anonymous prototype progress. No names, schools, emails or locations."""

    __tablename__ = "mission_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    anonymous_client_id: Mapped[str] = mapped_column(String(64), index=True)
    mission_id: Mapped[str] = mapped_column(String(64), index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    experiment_success: Mapped[bool] = mapped_column(Boolean, default=False)
    explanation_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    understanding_level: Mapped[str | None] = mapped_column(String(16), nullable=True)
    identified_concept: Mapped[str | None] = mapped_column(String(64), nullable=True)
