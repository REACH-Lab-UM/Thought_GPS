from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class InteractionEventCreateRequest(BaseModel):
    session_id: Optional[str] = None
    event_type: str = Field(min_length=1, max_length=80)
    event_payload: dict = Field(default_factory=dict)


class InteractionEventRead(BaseModel):
    id: str
    session_id: Optional[str] = None
    goal_id: Optional[str] = None
    app_variant: str
    event_type: str
    event_payload: dict
    created_at: datetime


class StudyMetricRead(BaseModel):
    session_id: str
    user_id: str
    username: str
    app_variant: str
    status: str
    goal_id: str
    goal_length_words: int
    pre_mood: Optional[int] = None
    pre_anxiety: Optional[int] = None
    pre_stress: Optional[int] = None
    post_mood: Optional[int] = None
    post_anxiety: Optional[int] = None
    post_stress: Optional[int] = None
    mood_change: Optional[int] = None
    anxiety_change: Optional[int] = None
    stress_change: Optional[int] = None
    has_pre_rating: bool
    has_post_rating: bool
    created_at: datetime
    last_activity_at: datetime
    conversation_duration_seconds: int
    completed: bool
    user_message_count: int
    user_word_count: int
    avg_message_length_words: float
    summary_opened: bool
    summary_open_count: int
    total_insight_count: int
    awareness_count: int
    bias_recognition_count: int
    evidence_integration_count: int
    reframing_count: int
    agency_count: int
    card_open_count: int
    highlight_click_count: int
    feedback_count: int
    feedback_note_count: int
    summary_prompt_accepted_count: int
