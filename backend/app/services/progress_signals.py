from __future__ import annotations

from sqlmodel import Session, select

from app.core.progress_indicators import PROGRESS_INDICATOR_BY_ID, PROGRESS_INDICATORS
from app.models.goal import utc_now
from app.models.progress import ConversationProgressSignal, ProgressSignalFeedback
from app.schemas.progress import (
    ProgressIndicatorRead,
    ProgressSignalFeedbackRead,
    ProgressSignalFeedbackResponse,
    ProgressSignalRead,
    ProgressSignalsResponse,
)
from app.services.session_llm_types import ProgressIndicatorDetection


ALLOWED_FEEDBACK_STATUSES = {"agree", "disagree", "unsure"}
MAX_FEEDBACK_NOTE_LENGTH = 200


def save_progress_detections(
    db: Session,
    session_id: str,
    message_id: str,
    detections: list[ProgressIndicatorDetection],
) -> None:
    for detection in detections:
        if not detection.present:
            continue
        if detection.indicator not in PROGRESS_INDICATOR_BY_ID:
            continue
        if not detection.evidence_quote:
            continue

        db.add(
            ConversationProgressSignal(
                session_id=session_id,
                message_id=message_id,
                indicator=detection.indicator,
                evidence_quote=detection.evidence_quote,
                confidence=detection.confidence,
                rationale=detection.rationale,
            )
        )


def get_progress_signals(db: Session, session_id: str, user_id: str) -> ProgressSignalsResponse:
    rows = db.exec(
        select(ConversationProgressSignal)
        .where(ConversationProgressSignal.session_id == session_id)
        .order_by(ConversationProgressSignal.created_at)
    ).all()
    row_ids = [row.id for row in rows]
    feedback_by_signal_id: dict[str, ProgressSignalFeedback] = {}
    if row_ids:
        feedback_rows = db.exec(
            select(ProgressSignalFeedback).where(
                ProgressSignalFeedback.progress_signal_id.in_(row_ids),
                ProgressSignalFeedback.user_id == user_id,
            )
        ).all()
        feedback_by_signal_id = {
            feedback.progress_signal_id: feedback for feedback in feedback_rows
        }

    rows_by_indicator: dict[str, list[ConversationProgressSignal]] = {}
    for row in rows:
        rows_by_indicator.setdefault(row.indicator, []).append(row)

    return ProgressSignalsResponse(
        signals=[
            _to_progress_indicator_read(
                indicator,
                rows_by_indicator.get(indicator["id"], []),
                feedback_by_signal_id,
            )
            for indicator in PROGRESS_INDICATORS
        ]
    )


def save_progress_signal_feedback(
    db: Session,
    *,
    note: str,
    progress_signal_id: str,
    session_id: str,
    status: str,
    user_id: str,
) -> ProgressSignalFeedbackResponse:
    if status not in ALLOWED_FEEDBACK_STATUSES:
        raise ValueError("Feedback status must be agree, disagree, or unsure.")

    normalized_note = note.strip()
    if len(normalized_note) > MAX_FEEDBACK_NOTE_LENGTH:
        raise ValueError("Feedback note must be 200 characters or fewer.")

    progress_signal = db.get(ConversationProgressSignal, progress_signal_id)
    if progress_signal is None or progress_signal.session_id != session_id:
        raise LookupError("Progress signal not found.")

    feedback = db.exec(
        select(ProgressSignalFeedback).where(
            ProgressSignalFeedback.progress_signal_id == progress_signal_id,
            ProgressSignalFeedback.user_id == user_id,
        )
    ).first()
    if feedback is None:
        feedback = ProgressSignalFeedback(
            progress_signal_id=progress_signal_id,
            user_id=user_id,
            status=status,
            note=normalized_note,
        )
        db.add(feedback)
    else:
        feedback.status = status
        feedback.note = normalized_note
        feedback.updated_at = utc_now()

    db.commit()
    db.refresh(feedback)
    return ProgressSignalFeedbackResponse(
        progress_signal_id=progress_signal_id,
        feedback=_to_feedback_read(feedback),
    )


def _to_progress_indicator_read(
    indicator: dict,
    rows: list[ConversationProgressSignal],
    feedback_by_signal_id: dict[str, ProgressSignalFeedback],
) -> ProgressIndicatorRead:
    return ProgressIndicatorRead(
        indicator=indicator["id"],
        title=indicator["display_name"],
        therapy_term=indicator.get("therapy_term"),
        stage=indicator["stage_label"],
        description=indicator["description"],
        present=bool(rows),
        highlights=[
            ProgressSignalRead(
                id=row.id,
                message_id=row.message_id,
                excerpt=row.evidence_quote,
                confidence=row.confidence,
                rationale=row.rationale,
                created_at=row.created_at,
                feedback=(
                    _to_feedback_read(feedback_by_signal_id[row.id])
                    if row.id in feedback_by_signal_id
                    else None
                ),
            )
            for row in rows
        ],
    )


def _to_feedback_read(feedback: ProgressSignalFeedback) -> ProgressSignalFeedbackRead:
    return ProgressSignalFeedbackRead(
        status=feedback.status,
        note=feedback.note,
        updated_at=feedback.updated_at,
    )
