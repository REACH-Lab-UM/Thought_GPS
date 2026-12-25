from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

from sqlmodel import Field, SQLModel


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Goal(SQLModel, table=True):
    __tablename__ = "goals"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    user_id: str = Field(index=True)
    status: str = Field(default="active")
    current_version_id: Optional[str] = Field(default=None)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class GoalVersion(SQLModel, table=True):
    __tablename__ = "goal_versions"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    goal_id: str = Field(foreign_key="goals.id", index=True)
    version_number: int
    text: str
    created_at: datetime = Field(default_factory=utc_now)
