from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session

from app.api.routes.users import CurrentUserDep
from app.db import get_session
from app.schemas.session import (
    CreateSessionResponse,
    DevSessionCreateRequest,
    MessageCreateRequest,
    MessageRead,
    SendMessageResponse,
    SessionCreateRequest,
    SessionRead,
    SessionStateRatingRequest,
    SessionStateRatingRead,
    SessionStateRatingsResponse,
    SessionSummaryResponse,
    SessionWithMessagesResponse,
)
from app.schemas.progress import (
    ProgressSignalFeedbackRequest,
    ProgressSignalFeedbackResponse,
    ProgressSignalsResponse,
)
from app.services.progress_signals import get_progress_signals, save_progress_signal_feedback
from app.services.sessions import (
    SessionCompletedError,
    SessionGoalNotFoundError,
    SessionNotFoundError,
    complete_session,
    create_session,
    create_dev_seed_session,
    get_current_session,
    get_session_messages,
    get_session_state,
    get_session_state_ratings,
    get_session_summary,
    jump_session_to_stage,
    save_session_state_rating,
    send_message,
)


router = APIRouter(prefix="/api/sessions", tags=["sessions"])
SessionDep = Annotated[Session, Depends(get_session)]


@router.post("", response_model=CreateSessionResponse, status_code=status.HTTP_201_CREATED)
def start_session(
    payload: SessionCreateRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> CreateSessionResponse:
    user_id = current_user.id
    try:
        return create_session(session, user_id, payload.goal_id, payload.app_variant)
    except SessionGoalNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/dev/seed", response_model=SessionWithMessagesResponse)
def seed_dev_session(
    payload: DevSessionCreateRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> SessionWithMessagesResponse:
    user_id = current_user.id
    try:
        return create_dev_seed_session(session, user_id, payload.stage, payload.goal_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SessionGoalNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/{session_id}/dev/jump", response_model=SessionWithMessagesResponse)
def jump_dev_session(
    session_id: str,
    payload: DevSessionCreateRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> SessionWithMessagesResponse:
    user_id = current_user.id
    try:
        return jump_session_to_stage(session, user_id, session_id, payload.stage)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/current", response_model=SessionWithMessagesResponse)
def read_current_session(
    session: SessionDep,
    current_user: CurrentUserDep,
    app_variant: str = Query(default="goal_progress"),
) -> SessionWithMessagesResponse:
    user_id = current_user.id
    try:
        return get_current_session(session, user_id, app_variant)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except SessionGoalNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/{session_id}", response_model=SessionRead)
def read_session(
    session_id: str,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> SessionRead:
    user_id = current_user.id
    try:
        return get_session_state(session, user_id, session_id)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/{session_id}/complete", response_model=SessionRead)
def complete_conversation_session(
    session_id: str,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> SessionRead:
    user_id = current_user.id
    try:
        return complete_session(session, user_id, session_id)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/{session_id}/state-ratings", response_model=SessionStateRatingsResponse)
def read_session_state_ratings(
    session_id: str,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> SessionStateRatingsResponse:
    user_id = current_user.id
    try:
        return get_session_state_ratings(session, user_id, session_id)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.put("/{session_id}/state-ratings/{phase}", response_model=SessionStateRatingRead)
def upsert_session_state_rating(
    session_id: str,
    phase: str,
    payload: SessionStateRatingRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> SessionStateRatingRead:
    user_id = current_user.id
    try:
        return save_session_state_rating(session, user_id, session_id, phase, payload)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{session_id}/messages", response_model=SendMessageResponse)
def create_message(
    session_id: str,
    payload: MessageCreateRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> SendMessageResponse:
    user_id = current_user.id
    try:
        return send_message(session, user_id, session_id, payload.content)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except SessionGoalNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except SessionCompletedError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get("/{session_id}/messages", response_model=list[MessageRead])
def read_messages(
    session_id: str,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> list[MessageRead]:
    user_id = current_user.id
    try:
        return get_session_messages(session, user_id, session_id)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/{session_id}/summary", response_model=SessionSummaryResponse)
def read_session_summary(
    session_id: str,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> SessionSummaryResponse:
    user_id = current_user.id
    try:
        return get_session_summary(session, user_id, session_id)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except SessionGoalNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("/{session_id}/progress-signals", response_model=ProgressSignalsResponse)
def read_progress_signals(
    session_id: str,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> ProgressSignalsResponse:
    user_id = current_user.id
    try:
        get_session_state(session, user_id, session_id)
        return get_progress_signals(session, session_id, user_id)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.put(
    "/{session_id}/progress-signals/{progress_signal_id}/feedback",
    response_model=ProgressSignalFeedbackResponse,
)
def update_progress_signal_feedback(
    session_id: str,
    progress_signal_id: str,
    payload: ProgressSignalFeedbackRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> ProgressSignalFeedbackResponse:
    user_id = current_user.id
    try:
        get_session_state(session, user_id, session_id)
        return save_progress_signal_feedback(
            session,
            note=payload.note,
            progress_signal_id=progress_signal_id,
            session_id=session_id,
            status=payload.status,
            user_id=user_id,
        )
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
