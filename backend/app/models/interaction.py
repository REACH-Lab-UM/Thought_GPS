from datetime import datetime
from typing import Optional
from uuid import uuid4

from sqlalchemy import Column, JSON
from sqlmodel import Field, SQLModel

from app.models.goal import utc_now


class InteractionEvent(SQLModel, table=True):
    __tablename__ = "interaction_events"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    user_id: str = Field(foreign_key="users.id", index=True)
    session_id: Optional[str] = Field(
        default=None,
        foreign_key="conversation_sessions.id",
        index=True,
    )
    goal_id: Optional[str] = Field(default=None, foreign_key="goals.id", index=True)
    app_variant: str = Field(index=True)
    event_type: str = Field(index=True)
    event_payload: dict = Field(default_factory=dict, sa_column=Column(JSON))
    created_at: datetime = Field(default_factory=utc_now)
