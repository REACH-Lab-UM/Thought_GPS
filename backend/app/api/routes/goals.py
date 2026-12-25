from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session

from app.db import get_session
from app.api.routes.users import CurrentUserDep
from app.schemas.goal import (
    CurrentGoalResponse,
    GoalCreateRequest,
    GoalHistoryResponse,
    GoalRead,
    GoalUpdateRequest,
)
from app.services.goals import (
    GoalConflictError,
    GoalNotFoundError,
    archive_current_goal,
    create_goal,
    delete_user_data,
    get_current_goal,
    get_goal_history,
    update_current_goal,
)


router = APIRouter(prefix="/api/goals", tags=["goals"])
SessionDep = Annotated[Session, Depends(get_session)]


@router.get("/current", response_model=CurrentGoalResponse)
def read_current_goal(session: SessionDep, current_user: CurrentUserDep) -> CurrentGoalResponse:
    """Fetch the current active goal for the logged-in user, if one exists."""
    user_id = current_user.id
    return CurrentGoalResponse(goal=get_current_goal(session, user_id))


@router.post("", response_model=GoalRead, status_code=status.HTTP_201_CREATED)
def create_initial_goal(
    payload: GoalCreateRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> GoalRead:
    """Create the logged-in user's first active goal."""
    user_id = current_user.id
    try:
        return create_goal(session, user_id, payload.text)
    except GoalConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.patch("/current", response_model=GoalRead)
def update_goal(
    payload: GoalUpdateRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> GoalRead:
    """Save edited goal text as a new version when it changed."""
    user_id = current_user.id
    try:
        return update_current_goal(session, user_id, payload.text)
    except GoalNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/current/archive")
def archive_goal(session: SessionDep, current_user: CurrentUserDep) -> dict:
    """Archive the active goal and current conversation without deleting research data."""
    user_id = current_user.id
    result = archive_current_goal(session, user_id)
    return {"status": "ok", **result}


@router.get("/{goal_id}/versions", response_model=GoalHistoryResponse)
def read_goal_versions(
    goal_id: str,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> GoalHistoryResponse:
    """Fetch the full newest-first version history for one goal."""
    user_id = current_user.id
    try:
        return GoalHistoryResponse(versions=get_goal_history(session, user_id, goal_id))
    except GoalNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.delete("/current")
def delete_demo_goal(session: SessionDep, current_user: CurrentUserDep) -> dict:
    """Delete all logged-in user prototype data so the prototype can start over."""
    user_id = current_user.id
    result = delete_user_data(session, user_id)
    return {"status": "ok", **result}
