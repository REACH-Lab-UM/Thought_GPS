from datetime import datetime
from uuid import uuid4

from sqlmodel import Field, SQLModel

from app.models.goal import utc_now


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    username: str = Field(index=True, sa_column_kwargs={"unique": True})
    password_hash: str
    role: str = Field(default="participant", index=True)
    study_condition: str = Field(default="goal_progress", index=True)
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)


class AuthSession(SQLModel, table=True):
    __tablename__ = "auth_sessions"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    user_id: str = Field(foreign_key="users.id", index=True)
    session_token_hash: str = Field(index=True, sa_column_kwargs={"unique": True})
    expires_at: datetime = Field(index=True)
    created_at: datetime = Field(default_factory=utc_now)
