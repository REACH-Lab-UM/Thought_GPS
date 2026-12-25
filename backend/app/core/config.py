import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv


DEFAULT_MODEL = "gpt-5.4"
DEFAULT_ENVIRONMENT = "development"
DEFAULT_UMICH_API_BASE = "https://api.toolkit.umgpt.umich.edu/v1"

BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_DIR.parent
DEFAULT_SQLITE_DB_PATH = BACKEND_DIR / "data" / "psychosocial_goal_progress.sqlite3"
DEFAULT_CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

load_dotenv(REPO_ROOT / ".env")


def get_openai_api_key() -> Optional[str]:
    """Return the configured direct OpenAI API key, or None when missing."""
    api_key = os.getenv("OPENAI_API_KEY")
    return api_key.strip() if api_key and api_key.strip() else None


def use_umich_key() -> bool:
    """Use the U-M GPT Toolkit gateway by default unless explicitly disabled."""
    value = os.getenv("USE_UMICH_KEY", "true")
    return value.strip().lower() in {"1", "true", "yes", "on"}


def get_llm_api_key() -> Optional[str]:
    """Return the active LLM API key based on the configured provider switch."""
    if use_umich_key():
        api_key = os.getenv("UMICH_API_KEY")
    else:
        api_key = os.getenv("OPENAI_API_KEY")

    return api_key.strip() if api_key and api_key.strip() else None


def get_llm_api_base() -> Optional[str]:
    """Return the active LLM API base URL, if a custom gateway is configured."""
    if use_umich_key():
        api_base = os.getenv("UMICH_API_BASE", DEFAULT_UMICH_API_BASE)
        return api_base.strip() if api_base and api_base.strip() else DEFAULT_UMICH_API_BASE

    api_base = os.getenv("OPENAI_API_BASE")
    return api_base.strip() if api_base and api_base.strip() else None


def get_openai_model() -> str:
    """Return the configured OpenAI model, falling back to the default model."""
    model = os.getenv("OPENAI_MODEL")
    return model.strip() if model and model.strip() else DEFAULT_MODEL


def get_sqlite_db_path() -> Path:
    """Return the configured SQLite database path for local development."""
    configured_path = os.getenv("SQLITE_DB_PATH")
    if not configured_path or not configured_path.strip():
        return DEFAULT_SQLITE_DB_PATH

    path = Path(configured_path.strip()).expanduser()
    if not path.is_absolute():
        path = REPO_ROOT / path
    return path


def get_database_url() -> str:
    """Return a SQLAlchemy database URL for the configured SQLite database."""
    database_url = os.getenv("DATABASE_URL")
    if database_url and database_url.strip():
        return database_url.strip()

    return f"sqlite:///{get_sqlite_db_path()}"


def get_cors_origins() -> list[str]:
    """Return allowed browser origins for cross-origin API requests."""
    configured_origins = os.getenv("CORS_ORIGINS")
    if not configured_origins or not configured_origins.strip():
        return DEFAULT_CORS_ORIGINS

    return [
        origin.strip()
        for origin in configured_origins.split(",")
        if origin.strip()
    ]


def llm_enabled() -> bool:
    """Report whether backend LLM features can run."""
    return get_llm_api_key() is not None


def auth_cookie_secure() -> bool:
    """Use secure cookies automatically in production, with an env override for deployments."""
    explicit_value = os.getenv("AUTH_COOKIE_SECURE")
    if explicit_value is not None:
        return explicit_value.strip().lower() in {"1", "true", "yes", "on"}

    environment = os.getenv("ENVIRONMENT", DEFAULT_ENVIRONMENT).strip().lower()
    return environment == "production"
