from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session

from app.api.routes.users import CurrentUserDep
from app.db import get_session
from app.schemas.interaction import InteractionEventCreateRequest, InteractionEventRead
from app.services.interactions import (
    InteractionSessionNotFoundError,
    create_interaction_event,
)


router = APIRouter(prefix="/api/interactions", tags=["interactions"])
SessionDep = Annotated[Session, Depends(get_session)]


@router.post("", response_model=InteractionEventRead, status_code=status.HTTP_201_CREATED)
def log_interaction_event(
    payload: InteractionEventCreateRequest,
    session: SessionDep,
    current_user: CurrentUserDep,
) -> InteractionEventRead:
    try:
        return create_interaction_event(session, current_user.id, payload)
    except InteractionSessionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
