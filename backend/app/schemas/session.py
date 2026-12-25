from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class SessionCreateRequest(BaseModel):
    goal_id: Optional[str] = None
    app_variant: str = "goal_progress"


class DevSessionCreateRequest(BaseModel):
    stage: str = "thinking_trap"
    goal_id: Optional[str] = None


class SessionRead(BaseModel):
    id: str
    goal_id: str
    app_variant: str = "goal_progress"
    current_stage: str
    status: str
    collected_data: dict
    created_at: datetime
    updated_at: datetime


class MessageCreateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class MessageRead(BaseModel):
    id: str
    role: str
    content: str
    stage: str
    created_at: datetime


class CreateSessionResponse(BaseModel):
    session: SessionRead
    assistant_message: MessageRead
    llm_enabled: bool
    llm_warning: Optional[str] = None


class SessionWithMessagesResponse(BaseModel):
    session: SessionRead
    messages: list[MessageRead]


class SendMessageResponse(BaseModel):
    user_message: MessageRead
    assistant_message: MessageRead
    session: SessionRead
    stage_progress: dict
    llm_enabled: bool
    llm_warning: Optional[str] = None


class SessionStateRatingRequest(BaseModel):
    mood: int = Field(ge=1, le=5)
    anxiety: int = Field(ge=1, le=5)
    stress: int = Field(ge=1, le=5)


class SessionStateRatingRead(BaseModel):
    id: str
    session_id: str
    user_id: str
    goal_id: str
    phase: str
    mood: int
    anxiety: int
    stress: int
    created_at: datetime
    updated_at: datetime


class SessionStateRatingsResponse(BaseModel):
    pre: Optional[SessionStateRatingRead] = None
    post: Optional[SessionStateRatingRead] = None


class SessionSummaryItem(BaseModel):
    indicator: str
    title: str
    therapy_term: Optional[str] = None
    stage: str
    description: str


class SessionSummaryResponse(BaseModel):
    goal: str
    overall_summary: str
    accomplishments: list[SessionSummaryItem]
    status: str
    llm_enabled: bool
    llm_warning: Optional[str] = None
