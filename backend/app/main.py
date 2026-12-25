from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.admin import router as admin_router
from app.api.routes.auth import router as auth_router
from app.api.routes.goals import router as goals_router
from app.api.routes.interactions import router as interactions_router
from app.api.routes.sessions import router as sessions_router
from app.api.routes.users import router as users_router
from app.core.config import get_cors_origins
from app.db import create_db_and_tables


app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    create_db_and_tables()


app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(goals_router)
app.include_router(interactions_router)
app.include_router(sessions_router)
app.include_router(users_router)
