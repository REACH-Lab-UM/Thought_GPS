from datetime import datetime

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=200)


class UserCreateRequest(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=200)
    role: str = "participant"
    study_condition: str = "goal_progress"


class PasswordResetRequest(BaseModel):
    password: str = Field(min_length=1, max_length=200)


class UserRead(BaseModel):
    id: str
    username: str
    role: str
    study_condition: str = "goal_progress"
    is_active: bool
    created_at: datetime


class AuthUserResponse(BaseModel):
    user: UserRead
