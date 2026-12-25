from __future__ import annotations

from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlmodel import Session

from app.api.routes.users import AdminUserDep
from app.db import get_session
from app.services.admin import export_all_data, export_user_data, get_admin_stats
from app.services.interactions import get_study_metrics
from app.schemas.interaction import StudyMetricRead


router = APIRouter(prefix="/api/admin", tags=["admin"])
SessionDep = Annotated[Session, Depends(get_session)]


@router.get("/stats")
def read_admin_stats(session: SessionDep, _: AdminUserDep) -> dict[str, int]:
    return get_admin_stats(session)


@router.get("/study-metrics", response_model=list[StudyMetricRead])
def read_study_metrics(session: SessionDep, _: AdminUserDep) -> list[StudyMetricRead]:
    return get_study_metrics(session)


@router.get("/export")
def download_all_data(session: SessionDep, _: AdminUserDep) -> JSONResponse:
    return _download_json(
        export_all_data(session),
        f"psychosocial-export-all-{_today()}.json",
    )


@router.get("/users/{user_id}/data")
def read_user_data(user_id: str, session: SessionDep, _: AdminUserDep) -> dict:
    data = export_user_data(session, user_id)
    if data is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    return data


@router.get("/users/{user_id}/export")
def download_user_data(user_id: str, session: SessionDep, _: AdminUserDep) -> JSONResponse:
    data = export_user_data(session, user_id)
    if data is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    username = data["user"]["username"]
    return _download_json(
        data,
        f"psychosocial-export-user-{username}-{_today()}.json",
    )


def _download_json(content: dict, filename: str) -> JSONResponse:
    return JSONResponse(
        content=content,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _today() -> str:
    return datetime.now(timezone.utc).date().isoformat()
