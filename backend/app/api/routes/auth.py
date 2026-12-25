from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlmodel import Session

from app.api.routes.users import get_current_user
from app.core.config import auth_cookie_secure
from app.db import get_session
from app.models.user import User
from app.schemas.auth import AuthUserResponse, LoginRequest
from app.services.auth import (
    InactiveUserError,
    InvalidCredentialsError,
    SESSION_COOKIE_NAME,
    SESSION_TTL_SECONDS,
    authenticate_user,
    create_auth_session,
    delete_session_token,
    to_user_read,
)


router = APIRouter(prefix="/api/auth", tags=["auth"])
SessionDep = Annotated[Session, Depends(get_session)]
CurrentUserDep = Annotated[User, Depends(get_current_user)]


@router.post("/login", response_model=AuthUserResponse)
def login(payload: LoginRequest, response: Response, session: SessionDep) -> AuthUserResponse:
    try:
        user = authenticate_user(session, payload.username, payload.password)
    except (InvalidCredentialsError, InactiveUserError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc

    _, raw_token = create_auth_session(session, user.id)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=raw_token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        secure=auth_cookie_secure(),
        samesite="lax",
        path="/",
    )
    return AuthUserResponse(user=to_user_read(user))


@router.post("/logout")
def logout(request: Request, response: Response, session: SessionDep) -> dict:
    session_token = request.cookies.get(SESSION_COOKIE_NAME)
    if session_token:
        delete_session_token(session, session_token)

    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        httponly=True,
        secure=auth_cookie_secure(),
        samesite="lax",
        path="/",
    )
    return {"status": "ok"}


@router.get("/me", response_model=AuthUserResponse)
def me(current_user: CurrentUserDep) -> AuthUserResponse:
    return AuthUserResponse(user=to_user_read(current_user))
