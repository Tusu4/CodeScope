from datetime import datetime, timezone

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.session import UTCDateTime

# step_number stored for whole-run explanations (error diagnosis or algorithm summary).
SUMMARY_STEP_NUMBER = -1


def explanation_key(step_number: int | None) -> int:
    """Map an API step_number (None = whole run) to the value stored in the database."""
    return SUMMARY_STEP_NUMBER if step_number is None else step_number


def step_from_key(key: int) -> int | None:
    """Inverse of explanation_key()."""
    return None if key == SUMMARY_STEP_NUMBER else key


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ExecutionExplanation(Base):
    __tablename__ = "execution_explanations"
    __table_args__ = (
        UniqueConstraint("session_id", "step_number", name="uq_explanation_session_step"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("execution_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    step_number: Mapped[int] = mapped_column(Integer, nullable=False)
    mode: Mapped[str] = mapped_column(String(16), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    model: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, nullable=False, default=_utcnow)
    