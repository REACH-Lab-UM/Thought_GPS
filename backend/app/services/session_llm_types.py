from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


STAGES = ["thought", "situation", "emotion", "thinking_trap", "reframing", "completed"]

STAGE_TRANSITIONS = {
    "thought": "situation",
    "situation": "emotion",
    "emotion": "thinking_trap",
    "thinking_trap": "reframing",
    "reframing": "completed",
    "completed": "completed",
}

MIN_THINKING_TRAP_TURNS = 6
MIN_THINKING_TRAPS_TO_EXPLORE = 2
MIN_REFRAMING_TURNS = 4


class ExtractedEmotion(BaseModel):
    label: str
    intensity: Optional[int] = Field(default=None, ge=0, le=10)


class ThinkingTrapCandidate(BaseModel):
    trap_id: str
    display_name: str
    reason: str
    confidence: float = Field(ge=0, le=1)


class ReframeComponents(BaseModel):
    feeling_acknowledgement: Optional[str] = None
    thinking_trap_response: Optional[str] = None
    alternative_possibility: Optional[str] = None
    action_or_control: Optional[str] = None
    final_reframe: Optional[str] = None


class ProgressIndicatorDetection(BaseModel):
    indicator: str
    present: bool = False
    evidence_quote: Optional[str] = None
    confidence: float = Field(default=0, ge=0, le=1)
    rationale: str = ""


class SessionLLMOutput(BaseModel):
    assistant_message: str

    current_stage: str
    next_stage: str
    stage_complete: bool

    extracted_thought: Optional[str] = None
    extracted_situation: Optional[str] = None
    extracted_emotions: list[ExtractedEmotion] = Field(default_factory=list)

    thinking_trap_candidates: list[ThinkingTrapCandidate] = Field(default_factory=list)

    # The trap currently being explored as a reflection scaffold.
    # This is not selected by the user and should not be framed as a label.
    focused_trap_id: Optional[str] = None

    # Trap ids that have been introduced or explored during the thinking_trap stage.
    explored_trap_ids: list[str] = Field(default_factory=list)

    # The user's reflection about the thinking pattern.
    user_trap_reflection: Optional[str] = None

    # True only when the user has reflected enough to move to reframing.
    ready_for_reframing: bool = False

    # Reframing should be built gradually across multiple user turns.
    reframe_components: ReframeComponents = Field(default_factory=ReframeComponents)
    reframe: Optional[str] = None

    progress_indicators: list[ProgressIndicatorDetection] = Field(default_factory=list)

    safety_flag: Optional[str] = None

    # Risk tier for the latest user message: "low", "moderate", "high", or None.
    # Low/moderate continue the restructuring; high halts it and hands off to a human.
    safety_risk_level: Optional[str] = None
