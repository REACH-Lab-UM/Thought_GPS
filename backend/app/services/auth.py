from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from passlib.context import CryptContext
from sqlmodel import Session, select

from app.models.goal import utc_now
from app.models.user import AuthSession, User
from app.schemas.auth import UserRead


SESSION_COOKIE_NAME = "pgp_session"
SESSION_TTL_DAYS = 14
SESSION_TTL_SECONDS = SESSION_TTL_DAYS * 24 * 60 * 60
VALID_ROLES = {"admin", "participant"}
VALID_STUDY_CONDITIONS = {"goal_progress", "baseline"}

password_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class AuthError(Exception):
    pass


class InvalidCredentialsError(AuthError):
    pass


class InactiveUserError(AuthError):
    pass


class UserAlreadyExistsError(AuthError):
    pass


def hash_password(password: str) -> str:
    return password_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return password_context.verify(password, password_hash)


def create_session_token() -> str:
    return secrets.token_urlsafe(32)


def hash_session_token(session_token: str) -> str:
    return hashlib.sha256(session_token.encode("utf-8")).hexdigest()


def create_user(
    db: Session,
    *,
    username: str,
    password: str,
    role: str,
    study_condition: str = "goal_progress",
    is_active: bool = True,
) -> User:
    normalized_username = username.strip()
    normalized_condition = study_condition.strip().lower()
    if not normalized_username:
        raise ValueError("Username is required.")
    if role not in VALID_ROLES:
        raise ValueError("Role must be admin or participant.")
    if normalized_condition == "tracker":
        normalized_condition = "goal_progress"
    if normalized_condition not in VALID_STUDY_CONDITIONS:
        raise ValueError("Study condition must be goal_progress or baseline.")

    existing_user = db.exec(select(User).where(User.username == normalized_username)).first()
    if existing_user is not None:
        raise UserAlreadyExistsError("A user with that username already exists.")

    user = User(
        username=normalized_username,
        password_hash=hash_password(password),
        role=role,
        study_condition=normalized_condition,
        is_active=is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, username: str, password: str) -> User:
    user = db.exec(select(User).where(User.username == username.strip())).first()
    if user is None or not verify_password(password, user.password_hash):
        raise InvalidCredentialsError("Invalid username or password.")
    if not user.is_active:
        raise InactiveUserError("This account is inactive.")
    return user


def create_auth_session(db: Session, user_id: str) -> tuple[AuthSession, str]:
    raw_token = create_session_token()
    auth_session = AuthSession(
        user_id=user_id,
        session_token_hash=hash_session_token(raw_token),
        expires_at=utc_now() + timedelta(days=SESSION_TTL_DAYS),
    )
    db.add(auth_session)
    db.commit()
    db.refresh(auth_session)
    return auth_session, raw_token


def get_user_for_session_token(db: Session, session_token: str) -> Optional[User]:
    token_hash = hash_session_token(session_token)
    auth_session = db.exec(
        select(AuthSession).where(AuthSession.session_token_hash == token_hash)
    ).first()
    if auth_session is None:
        return None

    if _as_aware_utc(auth_session.expires_at) <= utc_now():
        db.delete(auth_session)
        db.commit()
        return None

    user = db.get(User, auth_session.user_id)
    if user is None or not user.is_active:
        return None
    return user


def delete_session_token(db: Session, session_token: str) -> None:
    token_hash = hash_session_token(session_token)
    auth_session = db.exec(
        select(AuthSession).where(AuthSession.session_token_hash == token_hash)
    ).first()
    if auth_session is None:
        return
    db.delete(auth_session)
    db.commit()


def to_user_read(user: User) -> UserRead:
    return UserRead(
        id=user.id,
        username=user.username,
        role=user.role,
        study_condition=user.study_condition,
        is_active=user.is_active,
        created_at=user.created_at,
    )


def _as_aware_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)
