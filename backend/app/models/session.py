from datetime import datetime
from typing import Optional
from uuid import uuid4

from sqlalchemy import UniqueConstraint
from sqlalchemy import Column, JSON
from sqlmodel import Field, SQLModel

from app.models.goal import utc_now


class ConversationSession(SQLModel, table=True):
    __tablename__ = "conversation_sessions"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    user_id: str = Field(index=True)
    goal_id: str = Field(foreign_key="goals.id", index=True)
    app_variant: str = Field(default="goal_progress", index=True)
    current_stage: str = Field(default="thought")
    status: str = Field(default="active")
    collected_data: dict = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class ConversationMessage(SQLModel, table=True):
    __tablename__ = "conversation_messages"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    session_id: str = Field(foreign_key="conversation_sessions.id", index=True)
    role: str
    content: str
    stage: str
    created_at: datetime = Field(default_factory=utc_now)


class ConversationSessionSummary(SQLModel, table=True):
    __tablename__ = "conversation_session_summaries"

    session_id: str = Field(foreign_key="conversation_sessions.id", primary_key=True)
    message_count: int
    latest_message_id: Optional[str] = Field(
        default=None, foreign_key="conversation_messages.id", index=True
    )
    goal_text: str
    overall_summary: str
    accomplishments: list[dict] = Field(default_factory=list, sa_column=Column(JSON))
    status: str
    raw_output: dict = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class SessionStateRating(SQLModel, table=True):
    __tablename__ = "session_state_ratings"
    __table_args__ = (
        UniqueConstraint("session_id", "phase", name="uq_session_state_ratings_session_phase"),
    )

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    session_id: str = Field(foreign_key="conversation_sessions.id", index=True)
    user_id: str = Field(index=True)
    goal_id: str = Field(foreign_key="goals.id", index=True)
    phase: str = Field(index=True)
    mood: int
    anxiety: int
    stress: int
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class SessionLLMRun(SQLModel, table=True):
    __tablename__ = "session_llm_runs"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    session_id: str = Field(foreign_key="conversation_sessions.id", index=True)
    user_message_id: str = Field(foreign_key="conversation_messages.id", index=True)
    assistant_message_id: Optional[str] = Field(
        default=None, foreign_key="conversation_messages.id", index=True
    )
    input_stage: str
    output_stage: str
    raw_output: dict = Field(default_factory=dict, sa_column=Column(JSON))
    parsed_output: dict = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=utc_now)
