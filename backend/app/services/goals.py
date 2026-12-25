from __future__ import annotations

from typing import Optional

from sqlmodel import Session, desc, select

from app.models.goal import Goal, GoalVersion, utc_now
from app.models.progress import ConversationProgressSignal, ProgressSignalFeedback
from app.models.session import (
    ConversationMessage,
    ConversationSession,
    ConversationSessionSummary,
    SessionStateRating,
    SessionLLMRun,
)
from app.schemas.goal import GoalRead, GoalVersionRead


class GoalConflictError(Exception):
    pass


class GoalNotFoundError(Exception):
    pass


def get_current_goal(session: Session, user_id: str) -> Optional[GoalRead]:
    """Return the active goal for a user, already shaped for the current-goal API."""
    goal = _get_active_goal(session, user_id)
    if goal is None or goal.current_version_id is None:
        return None

    current_version = _get_version_by_id(session, goal.current_version_id)
    if current_version is None:
        return None

    return _to_goal_read(goal, current_version)


def create_goal(session: Session, user_id: str, text: str) -> GoalRead:
    """Create the only active goal for the demo user and seed version 1."""
    if _get_active_goal(session, user_id) is not None:
        raise GoalConflictError("An active goal already exists.")

    goal = Goal(user_id=user_id)
    session.add(goal)
    session.flush()

    version = GoalVersion(goal_id=goal.id, version_number=1, text=text)
    session.add(version)
    session.flush()

    goal.current_version_id = version.id
    goal.updated_at = version.created_at
    session.add(goal)
    session.commit()
    session.refresh(goal)
    session.refresh(version)

    return _to_goal_read(goal, version)


def update_current_goal(session: Session, user_id: str, text: str) -> GoalRead:
    """Append a new goal version when text changes, preserving all prior wording."""
    goal = _get_active_goal(session, user_id)
    if goal is None or goal.current_version_id is None:
        raise GoalNotFoundError("Current goal does not exist.")

    current_version = _get_version_by_id(session, goal.current_version_id)
    if current_version is None:
        raise GoalNotFoundError("Current goal version does not exist.")

    if current_version.text == text:
        return _to_goal_read(goal, current_version)

    latest_version_number = _get_latest_version_number(session, goal.id)
    next_version = GoalVersion(
        goal_id=goal.id,
        version_number=latest_version_number + 1,
        text=text,
    )
    session.add(next_version)
    session.flush()

    goal.current_version_id = next_version.id
    goal.updated_at = utc_now()
    session.add(goal)
    _clear_goal_session_summary_cache(session, user_id, goal.id)
    session.commit()
    session.refresh(goal)
    session.refresh(next_version)

    return _to_goal_read(goal, next_version)


def archive_current_goal(session: Session, user_id: str) -> dict:
    """Archive the active goal and active conversations while preserving all data."""
    goal = _get_active_goal(session, user_id)
    if goal is None:
        return {
            "archived_goals": 0,
            "archived_sessions": 0,
        }

    active_sessions = session.exec(
        select(ConversationSession).where(
            ConversationSession.user_id == user_id,
            ConversationSession.goal_id == goal.id,
            ConversationSession.status == "active",
        )
    ).all()
    for conversation_session in active_sessions:
        conversation_session.status = "archived"
        conversation_session.updated_at = utc_now()
        session.add(conversation_session)

    goal.status = "archived"
    goal.updated_at = utc_now()
    session.add(goal)
    session.commit()
    return {
        "archived_goals": 1,
        "archived_sessions": len(active_sessions),
    }


def get_goal_history(session: Session, user_id: str, goal_id: str) -> list[GoalVersionRead]:
    """Return all versions for a goal newest-first with the current version marked."""
    goal = session.exec(select(Goal).where(Goal.id == goal_id, Goal.user_id == user_id)).first()
    if goal is None:
        raise GoalNotFoundError("Goal does not exist.")

    versions = session.exec(
        select(GoalVersion)
        .where(GoalVersion.goal_id == goal_id)
        .order_by(desc(GoalVersion.version_number))
    ).all()

    return [_to_goal_version_read(version, goal.current_version_id) for version in versions]


def delete_current_goal(session: Session, user_id: str) -> int:
    """Clear the demo user's active goal data for the prototype reset control."""
    goal = _get_active_goal(session, user_id)
    if goal is None:
        return 0

    versions = session.exec(select(GoalVersion).where(GoalVersion.goal_id == goal.id)).all()
    for version in versions:
        session.delete(version)
    session.delete(goal)
    session.commit()
    return 1


def delete_user_data(session: Session, user_id: str) -> dict:
    """Clear all persisted prototype data for one logged-in user."""
    sessions = session.exec(
        select(ConversationSession).where(ConversationSession.user_id == user_id)
    ).all()
    session_ids = [conversation_session.id for conversation_session in sessions]

    deleted_llm_runs = 0
    deleted_messages = 0
    deleted_progress_feedback = 0
    deleted_progress_signals = 0
    deleted_state_ratings = 0
    deleted_summaries = 0
    if session_ids:
        llm_runs = session.exec(
            select(SessionLLMRun).where(SessionLLMRun.session_id.in_(session_ids))
        ).all()
        for llm_run in llm_runs:
            session.delete(llm_run)
        deleted_llm_runs = len(llm_runs)

        summaries = session.exec(
            select(ConversationSessionSummary).where(
                ConversationSessionSummary.session_id.in_(session_ids)
            )
        ).all()
        for summary in summaries:
            session.delete(summary)
        deleted_summaries = len(summaries)

        state_ratings = session.exec(
            select(SessionStateRating).where(SessionStateRating.session_id.in_(session_ids))
        ).all()
        for rating in state_ratings:
            session.delete(rating)
        deleted_state_ratings = len(state_ratings)

        progress_signals = session.exec(
            select(ConversationProgressSignal).where(
                ConversationProgressSignal.session_id.in_(session_ids)
            )
        ).all()
        progress_signal_ids = [progress_signal.id for progress_signal in progress_signals]
        if progress_signal_ids:
            progress_feedback = session.exec(
                select(ProgressSignalFeedback).where(
                    ProgressSignalFeedback.progress_signal_id.in_(progress_signal_ids)
                )
            ).all()
            for feedback in progress_feedback:
                session.delete(feedback)
            deleted_progress_feedback = len(progress_feedback)

        for progress_signal in progress_signals:
            session.delete(progress_signal)
        deleted_progress_signals = len(progress_signals)

        messages = session.exec(
            select(ConversationMessage).where(ConversationMessage.session_id.in_(session_ids))
        ).all()
        for message in messages:
            session.delete(message)
        deleted_messages = len(messages)

    for conversation_session in sessions:
        session.delete(conversation_session)

    goals = session.exec(select(Goal).where(Goal.user_id == user_id)).all()
    goal_ids = [goal.id for goal in goals]
    deleted_versions = 0
    if goal_ids:
        versions = session.exec(
            select(GoalVersion).where(GoalVersion.goal_id.in_(goal_ids))
        ).all()
        for version in versions:
            session.delete(version)
        deleted_versions = len(versions)

    for goal in goals:
        session.delete(goal)

    session.commit()
    return {
        "deleted_goals": len(goals),
        "deleted_goal_versions": deleted_versions,
        "deleted_sessions": len(sessions),
        "deleted_messages": deleted_messages,
        "deleted_llm_runs": deleted_llm_runs,
        "deleted_progress_feedback": deleted_progress_feedback,
        "deleted_progress_signals": deleted_progress_signals,
        "deleted_state_ratings": deleted_state_ratings,
        "deleted_summaries": deleted_summaries,
    }


def _get_active_goal(session: Session, user_id: str) -> Optional[Goal]:
    return session.exec(
        select(Goal).where(Goal.user_id == user_id, Goal.status == "active")
    ).first()


def _clear_goal_session_summary_cache(
    session: Session,
    user_id: str,
    goal_id: str,
) -> None:
    goal_sessions = session.exec(
        select(ConversationSession).where(
            ConversationSession.user_id == user_id,
            ConversationSession.goal_id == goal_id,
        )
    ).all()
    for conversation_session in goal_sessions:
        cached_summary = session.get(ConversationSessionSummary, conversation_session.id)
        if cached_summary is not None:
            session.delete(cached_summary)


def _get_version_by_id(session: Session, version_id: str) -> Optional[GoalVersion]:
    return session.get(GoalVersion, version_id)


def _get_latest_version_number(session: Session, goal_id: str) -> int:
    latest_version = session.exec(
        select(GoalVersion)
        .where(GoalVersion.goal_id == goal_id)
        .order_by(desc(GoalVersion.version_number))
    ).first()
    return latest_version.version_number if latest_version else 0


def _to_goal_read(goal: Goal, version: GoalVersion) -> GoalRead:
    return GoalRead(
        id=goal.id,
        text=version.text,
        version_number=version.version_number,
        is_current=version.id == goal.current_version_id,
        created_at=goal.created_at,
        last_updated_at=goal.updated_at,
    )


def _to_goal_version_read(version: GoalVersion, current_version_id: Optional[str]) -> GoalVersionRead:
    return GoalVersionRead(
        id=version.id,
        goal_id=version.goal_id,
        text=version.text,
        version_number=version.version_number,
        is_current=version.id == current_version_id,
        created_at=version.created_at,
    )
