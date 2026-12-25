from __future__ import annotations

from typing import Any

from sqlmodel import Session, select

from app.models.goal import Goal, GoalVersion
from app.models.interaction import InteractionEvent
from app.models.progress import ConversationProgressSignal, ProgressSignalFeedback
from app.models.session import (
    ConversationMessage,
    ConversationSession,
    ConversationSessionSummary,
    SessionStateRating,
    SessionLLMRun,
)
from app.models.user import User
from app.services.interactions import get_study_metrics


def get_admin_stats(db: Session) -> dict[str, int]:
    return {
        "users": len(db.exec(select(User)).all()),
        "goals": len(db.exec(select(Goal)).all()),
        "goal_versions": len(db.exec(select(GoalVersion)).all()),
        "sessions": len(db.exec(select(ConversationSession)).all()),
        "messages": len(db.exec(select(ConversationMessage)).all()),
        "progress_feedback": len(db.exec(select(ProgressSignalFeedback)).all()),
        "progress_signals": len(db.exec(select(ConversationProgressSignal)).all()),
        "interaction_events": len(db.exec(select(InteractionEvent)).all()),
        "state_ratings": len(db.exec(select(SessionStateRating)).all()),
        "summaries": len(db.exec(select(ConversationSessionSummary)).all()),
    }


def export_all_data(db: Session) -> dict[str, Any]:
    users = db.exec(select(User).order_by(User.created_at)).all()
    return {
        "scope": "all",
        "stats": get_admin_stats(db),
        "study_metrics": [_model_dump(metric) for metric in get_study_metrics(db)],
        "users": [_export_user(db, user) for user in users],
    }


def export_user_data(db: Session, user_id: str) -> dict[str, Any] | None:
    user = db.get(User, user_id)
    if user is None:
        return None
    return {
        "scope": "user",
        "user": _export_user(db, user),
    }


def _export_user(db: Session, user: User) -> dict[str, Any]:
    goals = db.exec(
        select(Goal).where(Goal.user_id == user.id).order_by(Goal.created_at)
    ).all()
    goal_ids = [goal.id for goal in goals]
    goal_versions = (
        db.exec(
            select(GoalVersion)
            .where(GoalVersion.goal_id.in_(goal_ids))
            .order_by(GoalVersion.created_at)
        ).all()
        if goal_ids
        else []
    )

    sessions = db.exec(
        select(ConversationSession)
        .where(ConversationSession.user_id == user.id)
        .order_by(ConversationSession.created_at)
    ).all()
    session_ids = [session.id for session in sessions]
    messages = _rows_for_sessions(db, ConversationMessage, session_ids)
    progress_signals = _rows_for_sessions(db, ConversationProgressSignal, session_ids)
    progress_signal_ids = [signal.id for signal in progress_signals]
    progress_feedback = (
        db.exec(
            select(ProgressSignalFeedback)
            .where(ProgressSignalFeedback.progress_signal_id.in_(progress_signal_ids))
            .order_by(ProgressSignalFeedback.created_at)
        ).all()
        if progress_signal_ids
        else []
    )
    summaries = _rows_for_sessions(db, ConversationSessionSummary, session_ids)
    llm_runs = _rows_for_sessions(db, SessionLLMRun, session_ids)
    interaction_events = _rows_for_sessions(db, InteractionEvent, session_ids)
    state_ratings = _rows_for_sessions(db, SessionStateRating, session_ids)

    return {
        "id": user.id,
        "username": user.username,
        "role": user.role,
        "study_condition": user.study_condition,
        "is_active": user.is_active,
        "created_at": _serialize(user.created_at),
        "updated_at": _serialize(user.updated_at),
        "goals": [_model_dump(goal) for goal in goals],
        "goal_versions": [_model_dump(version) for version in goal_versions],
        "sessions": [_model_dump(session) for session in sessions],
        "messages": [_model_dump(message) for message in messages],
        "progress_feedback": [_model_dump(feedback) for feedback in progress_feedback],
        "progress_signals": [_model_dump(signal) for signal in progress_signals],
        "summaries": [_model_dump(summary) for summary in summaries],
        "llm_runs": [_model_dump(run) for run in llm_runs],
        "interaction_events": [_model_dump(event) for event in interaction_events],
        "state_ratings": [_model_dump(rating) for rating in state_ratings],
    }


def _rows_for_sessions(db: Session, model: type, session_ids: list[str]) -> list:
    if not session_ids:
        return []
    return db.exec(select(model).where(model.session_id.in_(session_ids))).all()


def _model_dump(model: Any) -> dict[str, Any]:
    return {
        key: _serialize(value)
        for key, value in model.model_dump(mode="python").items()
        if key not in {"password_hash", "session_token_hash"}
    }


def _serialize(value: Any) -> Any:
    if hasattr(value, "isoformat"):
        return value.isoformat()
    if isinstance(value, list):
        return [_serialize(item) for item in value]
    if isinstance(value, dict):
        return {key: _serialize(item) for key, item in value.items()}
    return value
