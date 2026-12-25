from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class ProgressSignalFeedbackRead(BaseModel):
    status: str
    note: str = ""
    updated_at: datetime


class ProgressSignalRead(BaseModel):
    id: str
    message_id: str
    excerpt: str
    confidence: float
    rationale: str
    created_at: datetime
    feedback: Optional[ProgressSignalFeedbackRead] = None


class ProgressIndicatorRead(BaseModel):
    indicator: str
    title: str
    therapy_term: Optional[str] = None
    stage: str
    description: str
    present: bool
    highlights: list[ProgressSignalRead] = []


class ProgressSignalsResponse(BaseModel):
    signals: list[ProgressIndicatorRead]


class ProgressSignalFeedbackRequest(BaseModel):
    status: str
    note: str = ""


class ProgressSignalFeedbackResponse(BaseModel):
    progress_signal_id: str
    feedback: ProgressSignalFeedbackRead
