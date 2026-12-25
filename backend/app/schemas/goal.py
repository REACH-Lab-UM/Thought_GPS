from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class GoalCreateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class GoalUpdateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class GoalRead(BaseModel):
    id: str
    text: str
    version_number: int
    is_current: bool
    created_at: datetime
    last_updated_at: datetime


class GoalVersionRead(BaseModel):
    id: str
    goal_id: str
    text: str
    version_number: int
    is_current: bool
    created_at: datetime


class CurrentGoalResponse(BaseModel):
    goal: Optional[GoalRead]


class GoalHistoryResponse(BaseModel):
    versions: list[GoalVersionRead]
