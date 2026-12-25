from datetime import datetime
from uuid import uuid4

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, SQLModel

from app.models.goal import utc_now


class ConversationProgressSignal(SQLModel, table=True):
    __tablename__ = "conversation_progress_signals"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    session_id: str = Field(foreign_key="conversation_sessions.id", index=True)
    message_id: str = Field(foreign_key="conversation_messages.id", index=True)
    indicator: str = Field(index=True)
    evidence_quote: str
    confidence: float
    rationale: str
    created_at: datetime = Field(default_factory=utc_now)


class ProgressSignalFeedback(SQLModel, table=True):
    __tablename__ = "progress_signal_feedback"
    __table_args__ = (
        UniqueConstraint(
            "progress_signal_id",
            "user_id",
            name="uq_progress_signal_feedback_signal_user",
        ),
    )

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    progress_signal_id: str = Field(
        foreign_key="conversation_progress_signals.id",
        index=True,
    )
    user_id: str = Field(foreign_key="users.id", index=True)
    status: str
    note: str = ""
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
