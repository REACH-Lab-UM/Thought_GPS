from __future__ import annotations

from typing import Optional

from sqlmodel import Session, select

from app.models.goal import Goal, GoalVersion, utc_now
from app.models.session import (
    ConversationMessage,
    ConversationSession,
    ConversationSessionSummary,
    SessionStateRating,
    SessionLLMRun,
)
from app.core.progress_indicators import PROGRESS_INDICATOR_BY_ID
from app.core.thinking_traps import THINKING_TRAP_BY_ID
from app.schemas.session import (
    CreateSessionResponse,
    MessageRead,
    SendMessageResponse,
    SessionRead,
    SessionStateRatingRead,
    SessionStateRatingRequest,
    SessionStateRatingsResponse,
    SessionSummaryItem,
    SessionSummaryResponse,
    SessionWithMessagesResponse,
)
from app.core.config import llm_enabled
from app.models.progress import ConversationProgressSignal, ProgressSignalFeedback
from app.models.user import User
from app.services.progress_signals import save_progress_detections
from app.services.goal_summary_llm import summarize_goal
from app.services.session_llm import generate_session_response
from app.services.session_summary_llm import generate_session_summary
from app.services.session_llm_types import STAGES, SessionLLMOutput
from app.services.session_stage_rules import (
    build_completion_message,
    build_reframe_transition_message,
    guard_against_repeated_question,
)


INITIAL_ASSISTANT_MESSAGE = (
    "Let's start with what's been on your mind lately. When you think about your "
    "goal, what's been weighing on you — a worry, a feeling, or a thought that keeps "
    "coming up?"
)
MAX_GOAL_OPENING_WORDS = 8
MAX_STAGE_TURNS = {
    "thought": 5,
    "situation": 5,
    "emotion": 2,
    "thinking_trap": 7,
    "reframing": 10,
}
VALID_APP_VARIANTS = {"goal_progress", "baseline"}

DEV_STAGE_SEED_DATA = {
    "thinking_trap": {
        "thought": "I'm afraid I will freeze and fail during my public speaking.",
        "situation": (
            "I was practicing my talk with a research partner, forgot what I wanted "
            "to say, and felt scared the same thing would happen in front of everyone."
        ),
        "emotions": [{"label": "anxiety", "intensity": 8}],
        "thinking_trap_candidates": [
            {
                "trap_id": "fortune_telling",
                "display_name": THINKING_TRAP_BY_ID["fortune_telling"]["display_name"],
                "reason": "The thought predicts the future as if freezing and failing are already decided.",
                "confidence": 0.88,
            },
            {
                "trap_id": "catastrophizing",
                "display_name": THINKING_TRAP_BY_ID["catastrophizing"]["display_name"],
                "reason": "The feared outcome is treated as a disaster rather than one possible difficult moment.",
                "confidence": 0.74,
            },
            {
                "trap_id": "emotional_reasoning",
                "display_name": THINKING_TRAP_BY_ID["emotional_reasoning"]["display_name"],
                "reason": "The anxiety makes the feared outcome feel more certain.",
                "confidence": 0.66,
            },
        ],
    },
    "reframing": {
        "thought": "I'm afraid I will freeze and fail during my public speaking.",
        "situation": (
            "I was practicing my talk with a research partner, forgot what I wanted "
            "to say, and felt scared the same thing would happen in front of everyone."
        ),
        "emotions": [{"label": "anxiety", "intensity": 8}],
        "thinking_trap_candidates": [
            {
                "trap_id": "fortune_telling",
                "display_name": THINKING_TRAP_BY_ID["fortune_telling"]["display_name"],
                "reason": "The thought predicts the future as if freezing and failing are already decided.",
                "confidence": 0.88,
            }
        ],
        "focused_trap_id": "fortune_telling",
        "explored_trap_ids": ["fortune_telling", "catastrophizing"],
        "user_trap_reflection": (
            "I can see that I am treating one rough practice moment as proof that the real talk will fail."
        ),
        "ready_for_reframing": True,
    },
}

DEV_STAGE_MESSAGES = {
    "thinking_trap": [
        (
            "assistant",
            "Let's start with what has been on your mind. When you think about your goal, what negative or stressful thought shows up most strongly?",
            "thought",
        ),
        ("user", "I'm afraid I will freeze and fail during my public speaking.", "thought"),
        (
            "assistant",
            "That sounds like the thought: \"I'm afraid I will freeze and fail during my public speaking.\" What recent moment made that feel especially real?",
            "situation",
        ),
        (
            "user",
            "I was practicing my talk with my research partner and forgot what I wanted to say.",
            "situation",
        ),
        (
            "assistant",
            "When you picture that moment, what emotion comes up, and how intense is it from 0 to 100?",
            "emotion",
        ),
        ("user", "Anxiety, probably 85 out of 100.", "emotion"),
        (
            "assistant",
            "That makes sense. Let's look gently at how the thought is working, not as a label. What part of it makes failure feel so certain right now?",
            "thinking_trap",
        ),
    ],
    "reframing": [
        (
            "assistant",
            "You have noticed that one rough practice moment is starting to feel like proof of the whole future. What is a first rough version of a more balanced thought?",
            "reframing",
        ),
    ],
}


class SessionNotFoundError(Exception):
    pass


class SessionCompletedError(Exception):
    pass


class SessionGoalNotFoundError(Exception):
    pass


def create_session(
    db: Session,
    user_id: str,
    goal_id: Optional[str] = None,
    app_variant: str = "goal_progress",
) -> CreateSessionResponse:
    app_variant = _resolve_app_variant(db, user_id, app_variant)
    goal = _get_goal_for_session(db, user_id, goal_id)
    goal_version = _get_goal_version(db, goal)

    conversation_session = ConversationSession(
        user_id=user_id,
        goal_id=goal.id,
        app_variant=app_variant,
        current_stage="thought",
        status="active",
        collected_data={},
    )
    db.add(conversation_session)
    db.flush()

    assistant_message = ConversationMessage(
        session_id=conversation_session.id,
        role="assistant",
        content=_build_initial_assistant_message(goal_version.text),
        stage="thought",
    )
    db.add(assistant_message)
    db.commit()
    db.refresh(conversation_session)
    db.refresh(assistant_message)

    return CreateSessionResponse(
        session=_to_session_read(conversation_session),
        assistant_message=_to_message_read(assistant_message),
        llm_enabled=llm_enabled(),
        llm_warning=None
        if llm_enabled()
        else "OPENAI_API_KEY is not configured, so replies will use the local fallback.",
    )


def get_session_state(db: Session, user_id: str, session_id: str) -> SessionRead:
    conversation_session = _get_user_session(db, user_id, session_id)
    return _to_session_read(conversation_session)


def complete_session(db: Session, user_id: str, session_id: str) -> SessionRead:
    conversation_session = _get_user_session(db, user_id, session_id)
    conversation_session.current_stage = "completed"
    conversation_session.status = "completed"
    conversation_session.updated_at = utc_now()
    db.add(conversation_session)
    db.commit()
    db.refresh(conversation_session)
    return _to_session_read(conversation_session)


def get_session_state_ratings(
    db: Session,
    user_id: str,
    session_id: str,
) -> SessionStateRatingsResponse:
    conversation_session = _get_user_session(db, user_id, session_id)
    ratings = db.exec(
        select(SessionStateRating).where(
            SessionStateRating.session_id == conversation_session.id,
            SessionStateRating.user_id == user_id,
        )
    ).all()
    by_phase = {rating.phase: rating for rating in ratings}
    return SessionStateRatingsResponse(
        pre=_to_state_rating_read(by_phase["pre"]) if "pre" in by_phase else None,
        post=_to_state_rating_read(by_phase["post"]) if "post" in by_phase else None,
    )


def save_session_state_rating(
    db: Session,
    user_id: str,
    session_id: str,
    phase: str,
    payload: SessionStateRatingRequest,
) -> SessionStateRatingRead:
    normalized_phase = phase.strip().lower()
    if normalized_phase not in {"pre", "post"}:
        raise ValueError("Rating phase must be pre or post.")

    conversation_session = _get_user_session(db, user_id, session_id)
    rating = db.exec(
        select(SessionStateRating).where(
            SessionStateRating.session_id == conversation_session.id,
            SessionStateRating.phase == normalized_phase,
        )
    ).first()
    if rating is None:
        rating = SessionStateRating(
            session_id=conversation_session.id,
            user_id=user_id,
            goal_id=conversation_session.goal_id,
            phase=normalized_phase,
            mood=payload.mood,
            anxiety=payload.anxiety,
            stress=payload.stress,
        )
    else:
        rating.mood = payload.mood
        rating.anxiety = payload.anxiety
        rating.stress = payload.stress
        rating.updated_at = utc_now()

    db.add(rating)
    db.commit()
    db.refresh(rating)
    return _to_state_rating_read(rating)


def get_current_session(
    db: Session,
    user_id: str,
    app_variant: str = "goal_progress",
) -> SessionWithMessagesResponse:
    app_variant = _resolve_app_variant(db, user_id, app_variant)
    goal = _get_goal_for_session(db, user_id, goal_id=None)
    conversation_session = db.exec(
        select(ConversationSession)
        .where(
            ConversationSession.user_id == user_id,
            ConversationSession.goal_id == goal.id,
            ConversationSession.app_variant == app_variant,
            ConversationSession.status != "abandoned",
            ConversationSession.status != "archived",
        )
        .order_by(ConversationSession.updated_at.desc())
    ).first()
    if conversation_session is None:
        raise SessionNotFoundError("Session does not exist.")

    messages = db.exec(
        select(ConversationMessage)
        .where(ConversationMessage.session_id == conversation_session.id)
        .order_by(ConversationMessage.created_at)
    ).all()

    return SessionWithMessagesResponse(
        session=_to_session_read(conversation_session),
        messages=[_to_message_read(message) for message in messages],
    )


def _delete_user_conversations(db: Session, user_id: str) -> None:
    sessions = db.exec(
        select(ConversationSession).where(ConversationSession.user_id == user_id)
    ).all()
    session_ids = [conversation_session.id for conversation_session in sessions]
    if not session_ids:
        return

    llm_runs = db.exec(
        select(SessionLLMRun).where(SessionLLMRun.session_id.in_(session_ids))
    ).all()
    for llm_run in llm_runs:
        db.delete(llm_run)

    summaries = db.exec(
        select(ConversationSessionSummary).where(
            ConversationSessionSummary.session_id.in_(session_ids)
        )
    ).all()
    for summary in summaries:
        db.delete(summary)

    state_ratings = db.exec(
        select(SessionStateRating).where(SessionStateRating.session_id.in_(session_ids))
    ).all()
    for rating in state_ratings:
        db.delete(rating)

    messages = db.exec(
        select(ConversationMessage).where(ConversationMessage.session_id.in_(session_ids))
    ).all()
    progress_signals = db.exec(
        select(ConversationProgressSignal).where(
            ConversationProgressSignal.session_id.in_(session_ids)
        )
    ).all()
    progress_signal_ids = [progress_signal.id for progress_signal in progress_signals]
    if progress_signal_ids:
        progress_feedback = db.exec(
            select(ProgressSignalFeedback).where(
                ProgressSignalFeedback.progress_signal_id.in_(progress_signal_ids)
            )
        ).all()
        for feedback in progress_feedback:
            db.delete(feedback)

    for progress_signal in progress_signals:
        db.delete(progress_signal)
    for message in messages:
        db.delete(message)

    for conversation_session in sessions:
        db.delete(conversation_session)


def create_dev_seed_session(
    db: Session,
    user_id: str,
    stage: str,
    goal_id: Optional[str] = None,
) -> SessionWithMessagesResponse:
    if stage not in DEV_STAGE_SEED_DATA:
        raise ValueError("Unsupported dev seed stage.")

    goal = _get_goal_for_session(db, user_id, goal_id)
    _delete_user_conversations(db, user_id)

    conversation_session = ConversationSession(
        user_id=user_id,
        goal_id=goal.id,
        current_stage=stage,
        status="active",
        collected_data=DEV_STAGE_SEED_DATA[stage],
    )
    db.add(conversation_session)
    db.flush()

    messages = [
        ConversationMessage(
            session_id=conversation_session.id,
            role=role,
            content=content,
            stage=message_stage,
        )
        for role, content, message_stage in DEV_STAGE_MESSAGES[stage]
    ]
    for message in messages:
        db.add(message)

    db.commit()
    db.refresh(conversation_session)
    for message in messages:
        db.refresh(message)

    return SessionWithMessagesResponse(
        session=_to_session_read(conversation_session),
        messages=[_to_message_read(message) for message in messages],
    )


def jump_session_to_stage(
    db: Session,
    user_id: str,
    session_id: str,
    stage: str,
) -> SessionWithMessagesResponse:
    if stage not in {"thinking_trap", "reframing"}:
        raise ValueError("Unsupported dev jump stage.")

    conversation_session = _get_user_session(db, user_id, session_id)
    restart_stage = _handoff_stage_for_target(stage)
    collected_data = _prune_collected_data_for_stage(
        conversation_session.collected_data or {},
        stage,
    )

    _delete_session_messages_from_stage(db, conversation_session.id, stage)

    conversation_session.current_stage = restart_stage
    conversation_session.status = "active"
    conversation_session.collected_data = collected_data
    conversation_session.updated_at = utc_now()
    db.add(conversation_session)
    db.flush()

    assistant_message = ConversationMessage(
        session_id=conversation_session.id,
        role="assistant",
        content=_build_handoff_restart_message(stage, collected_data),
        stage=restart_stage,
    )
    db.add(assistant_message)
    db.commit()
    db.refresh(conversation_session)

    messages = db.exec(
        select(ConversationMessage)
        .where(ConversationMessage.session_id == conversation_session.id)
        .order_by(ConversationMessage.created_at)
    ).all()

    return SessionWithMessagesResponse(
        session=_to_session_read(conversation_session),
        messages=[_to_message_read(message) for message in messages],
    )


def send_message(
    db: Session,
    user_id: str,
    session_id: str,
    content: str,
) -> SendMessageResponse:
    conversation_session = _get_user_session(db, user_id, session_id)
    if conversation_session.status == "completed":
        raise SessionCompletedError("Session is already completed.")

    goal = _get_owned_goal(db, user_id, conversation_session.goal_id)
    if goal is None:
        raise SessionGoalNotFoundError("Session goal does not exist.")
    goal_version = _get_goal_version(db, goal)

    input_stage = conversation_session.current_stage
    user_message = ConversationMessage(
        session_id=conversation_session.id,
        role="user",
        content=content,
        stage=input_stage,
    )
    db.add(user_message)
    db.flush()

    recent_messages = _get_recent_messages(db, conversation_session.id, limit=12)
    llm_output, raw_output = generate_session_response(
        goal_text=goal_version.text,
        current_stage=input_stage,
        collected_data=conversation_session.collected_data or {},
        recent_messages=recent_messages,
    )
    llm_output = _enforce_stage_turn_limit(
        input_stage=input_stage,
        collected_data=conversation_session.collected_data or {},
        recent_messages=recent_messages,
        llm_output=llm_output,
    )
    assistant_message_before_guard = llm_output.assistant_message
    llm_output = guard_against_repeated_question(
        input_stage=input_stage,
        recent_messages=recent_messages,
        llm_output=llm_output,
    )
    if llm_output.assistant_message != assistant_message_before_guard:
        raw_output["repetition_guard_applied"] = True
    llm_output = _apply_high_risk_safety_stop(input_stage, llm_output)

    assistant_message = ConversationMessage(
        session_id=conversation_session.id,
        role="assistant",
        content=llm_output.assistant_message,
        stage=input_stage,
    )
    db.add(assistant_message)
    db.flush()
    save_progress_detections(
        db,
        session_id=conversation_session.id,
        message_id=user_message.id,
        detections=llm_output.progress_indicators,
    )

    conversation_session.collected_data = _merge_collected_data(
        conversation_session.collected_data or {},
        llm_output,
    )
    effective_next_stage = _effective_next_stage(input_stage, llm_output)
    conversation_session.current_stage = effective_next_stage
    conversation_session.updated_at = utc_now()
    if effective_next_stage == "completed":
        conversation_session.status = "completed"
    db.add(conversation_session)

    llm_run = SessionLLMRun(
        session_id=conversation_session.id,
        user_message_id=user_message.id,
        assistant_message_id=assistant_message.id,
        input_stage=input_stage,
        output_stage=effective_next_stage,
        raw_output=raw_output,
        parsed_output=llm_output.model_dump(mode="json"),
    )
    db.add(llm_run)
    db.commit()
    db.refresh(conversation_session)
    db.refresh(user_message)
    db.refresh(assistant_message)

    return SendMessageResponse(
        user_message=_to_message_read(user_message),
        assistant_message=_to_message_read(assistant_message),
        session=_to_session_read(conversation_session),
        stage_progress={
            "input_stage": input_stage,
            "current_stage": conversation_session.current_stage,
            "next_stage": effective_next_stage,
            "llm_next_stage": llm_output.next_stage,
            "stage_complete": llm_output.stage_complete,
            "status": conversation_session.status,
            "llm_source": raw_output.get("source", "unknown"),
        },
        llm_enabled=raw_output.get("source") == "openai",
        llm_warning=raw_output.get("fallback_reason"),
    )


def get_session_messages(db: Session, user_id: str, session_id: str) -> list[MessageRead]:
    conversation_session = _get_user_session(db, user_id, session_id)
    messages = db.exec(
        select(ConversationMessage)
        .where(ConversationMessage.session_id == conversation_session.id)
        .order_by(ConversationMessage.created_at)
    ).all()
    return [_to_message_read(message) for message in messages]


def get_session_summary(db: Session, user_id: str, session_id: str) -> SessionSummaryResponse:
    conversation_session = _get_user_session(db, user_id, session_id)
    goal = _get_owned_goal(db, user_id, conversation_session.goal_id)
    if goal is None:
        raise SessionGoalNotFoundError("Session goal does not exist.")
    goal_version = _get_goal_version(db, goal)

    messages = db.exec(
        select(ConversationMessage)
        .where(ConversationMessage.session_id == conversation_session.id)
        .order_by(ConversationMessage.created_at)
    ).all()
    cached_summary = db.get(ConversationSessionSummary, conversation_session.id)
    latest_message_id = messages[-1].id if messages else None
    if (
        cached_summary
        and cached_summary.message_count == len(messages)
        and cached_summary.latest_message_id == latest_message_id
    ):
        cached_accomplishments = [] if conversation_session.app_variant == "baseline" else [
            _normalize_summary_item(SessionSummaryItem.model_validate(item))
            for item in cached_summary.accomplishments
        ]
        return SessionSummaryResponse(
            goal=cached_summary.goal_text,
            overall_summary=cached_summary.overall_summary,
            accomplishments=cached_accomplishments,
            status=cached_summary.status,
            llm_enabled=cached_summary.raw_output.get("source") == "openai",
            llm_warning=cached_summary.raw_output.get("fallback_reason"),
        )

    collected_data = conversation_session.collected_data or {}
    summary_output, raw_output = generate_session_summary(
        app_variant=conversation_session.app_variant,
        goal_text=goal_version.text,
        status=conversation_session.status,
        collected_data=collected_data,
        messages=messages,
    )
    accomplishments = (
        []
        if conversation_session.app_variant == "baseline"
        else _summary_items_from_llm(summary_output.accomplishments)
    )
    _save_session_summary_cache(
        db,
        session_id=conversation_session.id,
        message_count=len(messages),
        latest_message_id=latest_message_id,
        goal_text=goal_version.text,
        overall_summary=summary_output.overall_summary,
        accomplishments=accomplishments,
        status=conversation_session.status,
        raw_output=raw_output,
    )

    return SessionSummaryResponse(
        goal=goal_version.text,
        overall_summary=summary_output.overall_summary,
        accomplishments=accomplishments,
        status=conversation_session.status,
        llm_enabled=raw_output.get("source") == "openai",
        llm_warning=raw_output.get("fallback_reason"),
    )


def _save_session_summary_cache(
    db: Session,
    *,
    session_id: str,
    message_count: int,
    latest_message_id: Optional[str],
    goal_text: str,
    overall_summary: str,
    accomplishments: list[SessionSummaryItem],
    status: str,
    raw_output: dict,
) -> None:
    cached_summary = db.get(ConversationSessionSummary, session_id)
    if cached_summary is None:
        cached_summary = ConversationSessionSummary(
            session_id=session_id,
            message_count=message_count,
            latest_message_id=latest_message_id,
            goal_text=goal_text,
            overall_summary=overall_summary,
            accomplishments=[
                item.model_dump(mode="json") for item in accomplishments
            ],
            status=status,
            raw_output=raw_output,
        )
        db.add(cached_summary)
    else:
        cached_summary.message_count = message_count
        cached_summary.latest_message_id = latest_message_id
        cached_summary.goal_text = goal_text
        cached_summary.overall_summary = overall_summary
        cached_summary.accomplishments = [
            item.model_dump(mode="json") for item in accomplishments
        ]
        cached_summary.status = status
        cached_summary.raw_output = raw_output
        cached_summary.updated_at = utc_now()

    db.commit()


def _summary_items_from_llm(llm_items: list) -> list[SessionSummaryItem]:
    items = []
    seen = set()
    for item in llm_items:
        indicator = PROGRESS_INDICATOR_BY_ID.get(item.indicator)
        if indicator is None or item.indicator in seen:
            continue
        seen.add(item.indicator)
        items.append(
            SessionSummaryItem(
                indicator=item.indicator,
                title=indicator["display_name"],
                therapy_term=indicator.get("therapy_term"),
                stage=indicator["stage_label"],
                description=item.description,
            )
        )
    return items


def _normalize_summary_item(item: SessionSummaryItem) -> SessionSummaryItem:
    indicator = PROGRESS_INDICATOR_BY_ID.get(item.indicator)
    if indicator is None:
        return item
    return SessionSummaryItem(
        indicator=item.indicator,
        title=indicator["display_name"],
        therapy_term=indicator.get("therapy_term"),
        stage=indicator["stage_label"],
        description=item.description,
    )


def _get_goal_for_session(db: Session, user_id: str, goal_id: Optional[str]) -> Goal:
    if goal_id:
        goal = _get_owned_goal(db, user_id, goal_id)
    else:
        goal = db.exec(
            select(Goal).where(Goal.user_id == user_id, Goal.status == "active")
        ).first()

    if goal is None or goal.current_version_id is None:
        raise SessionGoalNotFoundError("Current goal does not exist.")
    return goal


def _get_owned_goal(db: Session, user_id: str, goal_id: str) -> Optional[Goal]:
    return db.exec(select(Goal).where(Goal.id == goal_id, Goal.user_id == user_id)).first()


def _get_goal_version(db: Session, goal: Goal) -> GoalVersion:
    goal_version = db.exec(
        select(GoalVersion).where(
            GoalVersion.id == goal.current_version_id,
            GoalVersion.goal_id == goal.id,
        )
    ).first()
    if goal_version is None:
        raise SessionGoalNotFoundError("Current goal version does not exist.")
    return goal_version


def _build_initial_assistant_message(goal_text: str) -> str:
    short_goal = summarize_goal(goal_text)
    if short_goal:
        return (
            f"As you work toward {short_goal}, let's start with what's been on your "
            "mind. What's been weighing on you lately — a worry, a feeling, or a "
            "thought that keeps coming up?"
        )

    # Fallback when no LLM summary is available: quote the goal only if it is short
    # enough to read naturally inline; otherwise open without restating it.
    goal_reference = _short_goal_reference(goal_text)
    if not goal_reference:
        return INITIAL_ASSISTANT_MESSAGE

    return (
        f"As you work on {goal_reference}, let's start with what's been on your mind. "
        "What's been weighing on you lately — a worry, a feeling, or a thought that "
        "keeps coming up?"
    )


def _short_goal_reference(goal_text: str) -> str:
    text = goal_text.strip().strip(" ,.;:!?")
    if not text:
        return ""

    # Do not truncate mid-sentence — a chopped fragment reads as broken. Quote the
    # goal verbatim only when it is short; otherwise return "" so the caller opens
    # without an awkward partial quote.
    if len(text.split()) > MAX_GOAL_OPENING_WORDS:
        return ""

    return f'"{text}"'


def _get_user_session(db: Session, user_id: str, session_id: str) -> ConversationSession:
    conversation_session = db.exec(
        select(ConversationSession).where(
            ConversationSession.id == session_id,
            ConversationSession.user_id == user_id,
        )
    ).first()
    if conversation_session is None:
        raise SessionNotFoundError("Session does not exist.")
    return conversation_session


def _get_recent_messages(
    db: Session,
    session_id: str,
    limit: int,
) -> list[ConversationMessage]:
    messages = db.exec(
        select(ConversationMessage)
        .where(ConversationMessage.session_id == session_id)
        .order_by(ConversationMessage.created_at)
    ).all()
    return messages[-limit:]


def _apply_high_risk_safety_stop(
    input_stage: str,
    llm_output: SessionLLMOutput,
) -> SessionLLMOutput:
    """On high risk, halt restructuring: never advance the stage, regardless of what
    the model emitted.

    The model's message handles the human hand-off (per the Safety prompt); this is
    the structural guarantee that the conversation does not keep progressing through
    the CBT stages while someone is in acute crisis.
    """
    if (llm_output.safety_risk_level or "").lower() != "high":
        return llm_output
    if llm_output.next_stage == input_stage and not llm_output.stage_complete:
        return llm_output
    return llm_output.model_copy(
        update={"next_stage": input_stage, "stage_complete": False}
    )


def _effective_next_stage(input_stage: str, llm_output: SessionLLMOutput) -> str:
    if llm_output.next_stage not in STAGES:
        return input_stage

    if llm_output.next_stage != "completed":
        return llm_output.next_stage

    # Complete the session once the model has captured an actual reframe, so the
    # closing message can stay natural instead of being forced to contain a fixed
    # phrase. Without this, a natural closing keeps the session in "reframing" and
    # the model restates the reframe again next turn. The marker check below remains
    # as a fallback.
    if llm_output.reframe and llm_output.reframe.strip():
        return "completed"

    assistant_message = llm_output.assistant_message.strip().lower()
    completion_markers = [
        "conversation is complete",
        "session is complete",
        "we're complete",
        "we are complete",
        "completed this",
    ]
    if any(marker in assistant_message for marker in completion_markers):
        return "completed"

    return input_stage


def _enforce_stage_turn_limit(
    *,
    input_stage: str,
    collected_data: dict,
    recent_messages: list[ConversationMessage],
    llm_output: SessionLLMOutput,
) -> SessionLLMOutput:
    if llm_output.next_stage != input_stage:
        return llm_output

    max_turns = MAX_STAGE_TURNS.get(input_stage)
    if max_turns is None:
        return llm_output

    user_turns = _count_user_messages_in_stage(recent_messages, input_stage)
    if user_turns < max_turns:
        return llm_output

    latest_user_message = _latest_user_message(recent_messages)

    if input_stage == "thought":
        extracted_thought = llm_output.extracted_thought or latest_user_message
        return llm_output.model_copy(
            update={
                "assistant_message": (
                    "That gives us a clear enough thought to work with. Let's connect it to a "
                    "real moment — when did it show up most recently?"
                ),
                "next_stage": "situation",
                "stage_complete": True,
                "extracted_thought": extracted_thought,
            }
        )

    if input_stage == "situation":
        return llm_output.model_copy(
            update={
                "assistant_message": (
                    "That gives us enough of the moment to work with. When you picture that happening, "
                    "what emotion comes up most strongly, and how intense is it from 0 to 10?"
                ),
                "next_stage": "emotion",
                "stage_complete": True,
                "extracted_situation": llm_output.extracted_situation or latest_user_message,
            }
        )

    if input_stage == "emotion":
        thought = collected_data.get("thought") or llm_output.extracted_thought or "that thought"
        return llm_output.model_copy(
            update={
                "assistant_message": (
                    "That gives us enough of the feeling to work with. When an emotion is that strong, "
                    f"it can make \"{thought}\" feel more certain than it is. What part of that thought "
                    "feels most convincing in the moment?"
                ),
                "next_stage": "thinking_trap",
                "stage_complete": True,
            }
        )

    if input_stage == "thinking_trap":
        return llm_output.model_copy(
            update={
                "assistant_message": build_reframe_transition_message(),
                "next_stage": "reframing",
                "stage_complete": True,
                "ready_for_reframing": True,
            }
        )

    if input_stage == "reframing":
        return llm_output.model_copy(
            update={
                "assistant_message": build_completion_message(),
                "next_stage": "completed",
                "stage_complete": True,
                "reframe": llm_output.reframe or latest_user_message or collected_data.get("reframe"),
            }
        )

    return llm_output


def _count_user_messages_in_stage(
    messages: list[ConversationMessage],
    stage: str,
) -> int:
    return sum(1 for message in messages if message.role == "user" and message.stage == stage)


def _latest_user_message(messages: list[ConversationMessage]) -> str:
    for message in reversed(messages):
        if message.role == "user":
            return message.content.strip()
    return ""


def _delete_session_messages_from_stage(
    db: Session,
    session_id: str,
    stage: str,
) -> None:
    cached_summary = db.get(ConversationSessionSummary, session_id)
    if cached_summary:
        db.delete(cached_summary)

    stage_order = ["thought", "situation", "emotion", "thinking_trap", "reframing", "completed"]
    target_index = stage_order.index(stage)
    stages_to_delete = stage_order[target_index:]

    messages = db.exec(
        select(ConversationMessage).where(
            ConversationMessage.session_id == session_id,
            ConversationMessage.stage.in_(stages_to_delete),
        )
    ).all()
    message_ids = [message.id for message in messages]
    if message_ids:
        progress_signals = db.exec(
            select(ConversationProgressSignal).where(
                ConversationProgressSignal.message_id.in_(message_ids)
            )
        ).all()
        progress_signal_ids = [progress_signal.id for progress_signal in progress_signals]
        if progress_signal_ids:
            progress_feedback = db.exec(
                select(ProgressSignalFeedback).where(
                    ProgressSignalFeedback.progress_signal_id.in_(progress_signal_ids)
                )
            ).all()
            for feedback in progress_feedback:
                db.delete(feedback)

        for progress_signal in progress_signals:
            db.delete(progress_signal)

    llm_runs = db.exec(
        select(SessionLLMRun).where(SessionLLMRun.session_id == session_id)
    ).all()
    for llm_run in llm_runs:
        if (
            llm_run.user_message_id in message_ids
            or llm_run.assistant_message_id in message_ids
            or llm_run.input_stage in stages_to_delete
            or llm_run.output_stage in stages_to_delete
        ):
            db.delete(llm_run)

    for message in messages:
        db.delete(message)


def _prune_collected_data_for_stage(collected_data: dict, stage: str) -> dict:
    pruned = dict(collected_data)
    if stage == "thinking_trap":
        for key in [
            "focused_trap_id",
            "explored_trap_ids",
            "user_trap_reflection",
            "ready_for_reframing",
            "reframe_components",
            "reframe",
        ]:
            pruned.pop(key, None)
    elif stage == "reframing":
        for key in ["reframe_components", "reframe"]:
            pruned.pop(key, None)
        pruned["ready_for_reframing"] = True
    return pruned


def _handoff_stage_for_target(stage: str) -> str:
    if stage == "thinking_trap":
        return "emotion"
    if stage == "reframing":
        return "thinking_trap"
    return stage


def _build_handoff_restart_message(stage: str, collected_data: dict) -> str:
    thought = collected_data.get("thought") or "that thought"
    situation = collected_data.get("situation")

    if stage == "thinking_trap":
        if situation:
            return (
                f"Let's rewind to the step right before thinking traps. When you picture that situation — {situation} — "
                "what emotion comes up, and how intense is it?"
            )
        return (
            f"Let's rewind to the step right before thinking traps. When you picture the moment behind \"{thought},\" "
            "what emotion comes up, and how intense is it?"
        )

    trap_id = collected_data.get("focused_trap_id") or (
        (collected_data.get("explored_trap_ids") or [None])[-1]
    )
    if trap_id:
        return (
            f"Let's rewind to the step right before reframing. The thought \"{thought}\" has been getting pulled "
            f"by {trap_id.replace('_', ' ')}. Ready to look at it from a different angle?"
        )
    return (
        f"Let's rewind to the step right before reframing. Ready to look at \"{thought}\" "
        "from a different angle?"
    )


def _merge_collected_data(collected_data: dict, llm_output: SessionLLMOutput) -> dict:
    merged = dict(collected_data)
    if llm_output.extracted_thought:
        merged["thought"] = llm_output.extracted_thought
    if llm_output.extracted_situation:
        merged["situation"] = llm_output.extracted_situation
    if llm_output.extracted_emotions:
        merged["emotions"] = [
            emotion.model_dump(mode="json") for emotion in llm_output.extracted_emotions
        ]
    if llm_output.thinking_trap_candidates:
        merged["thinking_trap_candidates"] = [
            candidate.model_dump(mode="json") for candidate in llm_output.thinking_trap_candidates
        ]
    if llm_output.focused_trap_id:
        merged["focused_trap_id"] = llm_output.focused_trap_id
    if llm_output.explored_trap_ids:
        merged["explored_trap_ids"] = _ordered_unique(
            [
                *(merged.get("explored_trap_ids") or []),
                *llm_output.explored_trap_ids,
            ]
        )
    if llm_output.user_trap_reflection:
        merged["user_trap_reflection"] = llm_output.user_trap_reflection
    if llm_output.ready_for_reframing:
        merged["ready_for_reframing"] = llm_output.ready_for_reframing
    reframe_components = llm_output.reframe_components.model_dump(
        mode="json",
        exclude_none=True,
    )
    if reframe_components:
        merged["reframe_components"] = {
            **(merged.get("reframe_components") or {}),
            **reframe_components,
        }
    if llm_output.reframe:
        merged["reframe"] = llm_output.reframe
    if llm_output.safety_flag:
        merged["safety_flag"] = llm_output.safety_flag
    if llm_output.safety_risk_level:
        merged["safety_risk_level"] = llm_output.safety_risk_level
    return merged


def _ordered_unique(values: list[str]) -> list[str]:
    seen = set()
    unique_values = []
    for value in values:
        if value and value not in seen:
            unique_values.append(value)
            seen.add(value)
    return unique_values


def _to_session_read(conversation_session: ConversationSession) -> SessionRead:
    return SessionRead(
        id=conversation_session.id,
        goal_id=conversation_session.goal_id,
        app_variant=conversation_session.app_variant,
        current_stage=conversation_session.current_stage,
        status=conversation_session.status,
        collected_data=conversation_session.collected_data or {},
        created_at=conversation_session.created_at,
        updated_at=conversation_session.updated_at,
    )


def _to_state_rating_read(rating: SessionStateRating) -> SessionStateRatingRead:
    return SessionStateRatingRead(
        id=rating.id,
        session_id=rating.session_id,
        user_id=rating.user_id,
        goal_id=rating.goal_id,
        phase=rating.phase,
        mood=rating.mood,
        anxiety=rating.anxiety,
        stress=rating.stress,
        created_at=rating.created_at,
        updated_at=rating.updated_at,
    )


def _normalize_app_variant(app_variant: str) -> str:
    normalized = app_variant.strip().lower()
    if normalized == "tracker":
        normalized = "goal_progress"
    if normalized not in VALID_APP_VARIANTS:
        raise ValueError("App variant must be goal_progress or baseline.")
    return normalized


def _resolve_app_variant(db: Session, user_id: str, requested: str) -> str:
    """Decide the session's app_variant.

    Participants are locked to their assigned study_condition, so a client can never
    place a participant in the wrong arm of the study (which would leak or suppress
    goal-progress features). Admins are exempt from the condition routing guards and
    may preview either variant, so their requested value is honored.
    """
    requested_variant = _normalize_app_variant(requested)
    user = db.get(User, user_id)
    if user is not None and user.role != "admin":
        return _normalize_app_variant(user.study_condition)
    return requested_variant


def _to_message_read(message: ConversationMessage) -> MessageRead:
    return MessageRead(
        id=message.id,
        role=message.role,
        content=message.content,
        stage=message.stage,
        created_at=message.created_at,
    )
