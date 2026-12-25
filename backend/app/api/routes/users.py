from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlmodel import Session, select

from app.db import get_session
from app.models.goal import utc_now
from app.models.user import User
from app.schemas.auth import PasswordResetRequest, UserCreateRequest, UserRead
from app.services.auth import (
    SESSION_COOKIE_NAME,
    UserAlreadyExistsError,
    create_user,
    get_user_for_session_token,
    hash_password,
    to_user_read,
)


SessionDep = Annotated[Session, Depends(get_session)]
router = APIRouter(prefix="/api/users", tags=["users"])


def get_current_user(request: Request, session: SessionDep) -> User:
    session_token = request.cookies.get(SESSION_COOKIE_NAME)
    if not session_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not logged in.",
        )

    user = get_user_for_session_token(session, session_token)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not logged in.",
        )
    return user


CurrentUserDep = Annotated[User, Depends(get_current_user)]


def get_current_user_id(current_user: CurrentUserDep) -> str:
    return current_user.id


def require_admin(current_user: CurrentUserDep) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return current_user


AdminUserDep = Annotated[User, Depends(require_admin)]


@router.get("", response_model=list[UserRead])
def list_users(session: SessionDep, _: AdminUserDep) -> list[UserRead]:
    users = session.exec(select(User).order_by(User.created_at)).all()
    return [to_user_read(user) for user in users]


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_admin_managed_user(
    payload: UserCreateRequest,
    session: SessionDep,
    _: AdminUserDep,
) -> UserRead:
    try:
        user = create_user(
            session,
            username=payload.username,
            password=payload.password,
            role=payload.role,
            study_condition=payload.study_condition,
        )
    except UserAlreadyExistsError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return to_user_read(user)


@router.post("/{user_id}/reset-password", response_model=UserRead)
def reset_user_password(
    user_id: str,
    payload: PasswordResetRequest,
    session: SessionDep,
    _: AdminUserDep,
) -> UserRead:
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.password_hash = hash_password(payload.password)
    user.updated_at = utc_now()
    session.add(user)
    session.commit()
    session.refresh(user)
    return to_user_read(user)
