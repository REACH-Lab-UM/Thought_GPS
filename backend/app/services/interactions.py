from __future__ import annotations

import re
from collections import Counter, defaultdict

from sqlmodel import Session, select

from app.models.goal import Goal, GoalVersion
from app.models.interaction import InteractionEvent
from app.models.progress import ConversationProgressSignal, ProgressSignalFeedback
from app.models.session import ConversationMessage, ConversationSession, SessionStateRating
from app.models.user import User
from app.schemas.interaction import (
    InteractionEventCreateRequest,
    InteractionEventRead,
    StudyMetricRead,
)


VALID_EVENT_TYPES = {
    "summary_opened",
    "progress_card_opened",
    "progress_highlight_clicked",
    "summary_prompt_accepted",
}


class InteractionSessionNotFoundError(Exception):
    pass


def create_interaction_event(
    db: Session,
    user_id: str,
    payload: InteractionEventCreateRequest,
) -> InteractionEventRead:
    event_type = payload.event_type.strip()
    if event_type not in VALID_EVENT_TYPES:
        raise ValueError("Unsupported interaction event type.")

    conversation_session = None
    if payload.session_id:
        conversation_session = db.get(ConversationSession, payload.session_id)
        if conversation_session is None or conversation_session.user_id != user_id:
            raise InteractionSessionNotFoundError("Session does not exist.")

    event = InteractionEvent(
        user_id=user_id,
        session_id=conversation_session.id if conversation_session else None,
        goal_id=conversation_session.goal_id if conversation_session else None,
        app_variant=conversation_session.app_variant if conversation_session else "unknown",
        event_type=event_type,
        event_payload=payload.event_payload,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return _to_event_read(event)


def get_study_metrics(db: Session) -> list[StudyMetricRead]:
    users_by_id = {user.id: user for user in db.exec(select(User)).all()}
    goal_versions_by_goal_id = _get_goal_versions_by_goal_id(db)
    sessions = db.exec(
        select(ConversationSession).order_by(ConversationSession.created_at)
    ).all()
    session_ids = [session.id for session in sessions]

    messages_by_session: dict[str, list[ConversationMessage]] = defaultdict(list)
    signals_by_session: dict[str, list[ConversationProgressSignal]] = defaultdict(list)
    events_by_session: dict[str, list[InteractionEvent]] = defaultdict(list)
    feedback_by_signal_id: dict[str, list[ProgressSignalFeedback]] = defaultdict(list)
    ratings_by_session: dict[str, dict[str, SessionStateRating]] = defaultdict(dict)

    if session_ids:
        for message in db.exec(
            select(ConversationMessage)
            .where(ConversationMessage.session_id.in_(session_ids))
            .order_by(ConversationMessage.created_at)
        ).all():
            messages_by_session[message.session_id].append(message)

        progress_signals = db.exec(
            select(ConversationProgressSignal).where(
                ConversationProgressSignal.session_id.in_(session_ids)
            )
        ).all()
        for signal in progress_signals:
            signals_by_session[signal.session_id].append(signal)

        signal_ids = [signal.id for signal in progress_signals]
        if signal_ids:
            for feedback in db.exec(
                select(ProgressSignalFeedback).where(
                    ProgressSignalFeedback.progress_signal_id.in_(signal_ids)
                )
            ).all():
                feedback_by_signal_id[feedback.progress_signal_id].append(feedback)

        for event in db.exec(
            select(InteractionEvent).where(InteractionEvent.session_id.in_(session_ids))
        ).all():
            if event.session_id:
                events_by_session[event.session_id].append(event)

        for rating in db.exec(
            select(SessionStateRating).where(SessionStateRating.session_id.in_(session_ids))
        ).all():
            ratings_by_session[rating.session_id][rating.phase] = rating

    metrics = []
    for conversation_session in sessions:
        user = users_by_id.get(conversation_session.user_id)
        goal_version = goal_versions_by_goal_id.get(conversation_session.goal_id)
        messages = messages_by_session.get(conversation_session.id, [])
        user_messages = [message for message in messages if message.role == "user"]
        signals = signals_by_session.get(conversation_session.id, [])
        events = events_by_session.get(conversation_session.id, [])
        ratings = ratings_by_session.get(conversation_session.id, {})
        pre_rating = ratings.get("pre")
        post_rating = ratings.get("post")
        event_counts = Counter(event.event_type for event in events)
        indicator_counts = Counter(signal.indicator for signal in signals)
        user_word_count = sum(_word_count(message.content) for message in user_messages)
        last_activity_at = max(
            [conversation_session.updated_at, *[message.created_at for message in messages]],
        )
        feedback_rows = [
            feedback
            for signal in signals
            for feedback in feedback_by_signal_id.get(signal.id, [])
        ]

        metrics.append(
            StudyMetricRead(
                session_id=conversation_session.id,
                user_id=conversation_session.user_id,
                username=user.username if user else "unknown",
                app_variant=conversation_session.app_variant,
                status=conversation_session.status,
                goal_id=conversation_session.goal_id,
                goal_length_words=_word_count(goal_version.text) if goal_version else 0,
                pre_mood=pre_rating.mood if pre_rating else None,
                pre_anxiety=pre_rating.anxiety if pre_rating else None,
                pre_stress=pre_rating.stress if pre_rating else None,
                post_mood=post_rating.mood if post_rating else None,
                post_anxiety=post_rating.anxiety if post_rating else None,
                post_stress=post_rating.stress if post_rating else None,
                mood_change=_rating_change(pre_rating, post_rating, "mood"),
                anxiety_change=_rating_change(pre_rating, post_rating, "anxiety"),
                stress_change=_rating_change(pre_rating, post_rating, "stress"),
                has_pre_rating=pre_rating is not None,
                has_post_rating=post_rating is not None,
                created_at=conversation_session.created_at,
                last_activity_at=last_activity_at,
                conversation_duration_seconds=max(
                    0,
                    int((last_activity_at - conversation_session.created_at).total_seconds()),
                ),
                completed=conversation_session.status == "completed",
                user_message_count=len(user_messages),
                user_word_count=user_word_count,
                avg_message_length_words=round(
                    user_word_count / len(user_messages),
                    2,
                )
                if user_messages
                else 0,
                summary_opened=event_counts["summary_opened"] > 0,
                summary_open_count=event_counts["summary_opened"],
                total_insight_count=len(signals),
                awareness_count=indicator_counts["awareness"],
                bias_recognition_count=indicator_counts["bias_recognition"],
                evidence_integration_count=indicator_counts["evidence_integration"],
                reframing_count=indicator_counts["reframing"],
                agency_count=indicator_counts["agency"],
                card_open_count=event_counts["progress_card_opened"],
                highlight_click_count=event_counts["progress_highlight_clicked"],
                feedback_count=len(feedback_rows),
                feedback_note_count=sum(1 for feedback in feedback_rows if feedback.note.strip()),
                summary_prompt_accepted_count=event_counts["summary_prompt_accepted"],
            )
        )
    return metrics


def _get_goal_versions_by_goal_id(db: Session) -> dict[str, GoalVersion]:
    goals = db.exec(select(Goal)).all()
    versions = db.exec(
        select(GoalVersion).order_by(GoalVersion.created_at, GoalVersion.version_number)
    ).all()
    latest_versions_by_goal_id: dict[str, GoalVersion] = {}
    versions_by_id = {version.id: version for version in versions}

    for version in versions:
        latest_versions_by_goal_id[version.goal_id] = version

    versions_by_goal_id: dict[str, GoalVersion] = {}
    for goal in goals:
        if goal.current_version_id and goal.current_version_id in versions_by_id:
            versions_by_goal_id[goal.id] = versions_by_id[goal.current_version_id]
        elif goal.id in latest_versions_by_goal_id:
            versions_by_goal_id[goal.id] = latest_versions_by_goal_id[goal.id]
    return versions_by_goal_id


def _to_event_read(event: InteractionEvent) -> InteractionEventRead:
    return InteractionEventRead(
        id=event.id,
        session_id=event.session_id,
        goal_id=event.goal_id,
        app_variant=event.app_variant,
        event_type=event.event_type,
        event_payload=event.event_payload,
        created_at=event.created_at,
    )


def _word_count(text: str) -> int:
    return len(re.findall(r"\b[\w']+\b", text or ""))


def _rating_change(
    pre_rating: SessionStateRating | None,
    post_rating: SessionStateRating | None,
    field: str,
) -> int | None:
    if pre_rating is None or post_rating is None:
        return None
    return int(getattr(post_rating, field)) - int(getattr(pre_rating, field))
