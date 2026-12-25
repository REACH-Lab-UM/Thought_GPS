from collections.abc import Generator

from sqlmodel import Session, SQLModel, create_engine

from app.core.config import get_database_url, get_sqlite_db_path

database_path = get_sqlite_db_path()
database_path.parent.mkdir(parents=True, exist_ok=True)
sqlite_url = get_database_url()
engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})


def create_db_and_tables() -> None:
    """Import registered SQLModel tables and create any missing SQLite tables."""
    from app.models.goal import Goal, GoalVersion  # noqa: F401
    from app.models.interaction import InteractionEvent  # noqa: F401
    from app.models.session import (  # noqa: F401
        ConversationMessage,
        ConversationSession,
        ConversationSessionSummary,
        SessionStateRating,
        SessionLLMRun,
    )
    from app.models.progress import ConversationProgressSignal, ProgressSignalFeedback  # noqa: F401
    from app.models.user import AuthSession, User  # noqa: F401

    SQLModel.metadata.create_all(engine)
    _migrate_users_study_condition()
    _migrate_conversation_sessions_app_variant()
    _migrate_conversation_sessions_goal_version_id()
    _repair_legacy_conversation_session_fk_target()


def get_session() -> Generator[Session, None, None]:
    """Provide one database session per FastAPI request."""
    with Session(engine) as session:
        yield session


def _migrate_users_study_condition() -> None:
    """Add study condition to existing SQLite users."""
    if not sqlite_url.startswith("sqlite"):
        return

    with engine.begin() as connection:
        table_rows = connection.exec_driver_sql(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='users'"
        ).all()
        if not table_rows:
            return

        columns = connection.exec_driver_sql("PRAGMA table_info(users)").all()
        has_study_condition = "study_condition" in {column[1] for column in columns}
        if not has_study_condition:
            connection.exec_driver_sql(
                "ALTER TABLE users ADD COLUMN study_condition VARCHAR NOT NULL DEFAULT 'goal_progress'"
            )

        connection.exec_driver_sql(
            "UPDATE users SET study_condition = 'goal_progress' WHERE study_condition = 'tracker'"
        )
        connection.exec_driver_sql(
            "CREATE INDEX IF NOT EXISTS ix_users_study_condition ON users (study_condition)"
        )


def _migrate_conversation_sessions_app_variant() -> None:
    """Add session app variant to existing SQLite databases."""
    if not sqlite_url.startswith("sqlite"):
        return

    with engine.begin() as connection:
        table_rows = connection.exec_driver_sql(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='conversation_sessions'"
        ).all()
        if not table_rows:
            return

        columns = connection.exec_driver_sql("PRAGMA table_info(conversation_sessions)").all()
        has_app_variant = "app_variant" in {column[1] for column in columns}
        if not has_app_variant:
            connection.exec_driver_sql(
                "ALTER TABLE conversation_sessions ADD COLUMN app_variant VARCHAR NOT NULL DEFAULT 'goal_progress'"
            )

        connection.exec_driver_sql(
            "UPDATE conversation_sessions SET app_variant = 'goal_progress' WHERE app_variant = 'tracker'"
        )
        connection.exec_driver_sql(
            "CREATE INDEX IF NOT EXISTS ix_conversation_sessions_app_variant "
            "ON conversation_sessions (app_variant)"
        )


def _migrate_conversation_sessions_goal_version_id() -> None:
    """Remove the obsolete session goal-version association from SQLite databases."""
    if not sqlite_url.startswith("sqlite"):
        return

    with engine.begin() as connection:
        table_rows = connection.exec_driver_sql(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='conversation_sessions'"
        ).all()
        if not table_rows:
            return

        columns = connection.exec_driver_sql("PRAGMA table_info(conversation_sessions)").all()
        if "goal_version_id" not in {column[1] for column in columns}:
            return

        connection.exec_driver_sql("DROP INDEX IF EXISTS ix_conversation_sessions_goal_version_id")
        connection.exec_driver_sql(
            "ALTER TABLE conversation_sessions DROP COLUMN goal_version_id"
        )


def _repair_legacy_conversation_session_fk_target() -> None:
    """Repair databases migrated by the old table-rebuild migration."""
    if not sqlite_url.startswith("sqlite"):
        return

    with engine.begin() as connection:
        stale_references = connection.exec_driver_sql(
            """
            SELECT 1
            FROM sqlite_master
            WHERE sql LIKE '%conversation_sessions_legacy%'
            LIMIT 1
            """
        ).all()
        if not stale_references:
            return

        connection.exec_driver_sql("PRAGMA writable_schema=ON")
        connection.exec_driver_sql(
            """
            UPDATE sqlite_master
            SET sql = replace(
                sql,
                'REFERENCES "conversation_sessions_legacy"',
                'REFERENCES conversation_sessions'
            )
            WHERE sql LIKE '%conversation_sessions_legacy%'
            """
        )
        connection.exec_driver_sql("PRAGMA writable_schema=OFF")
        schema_version = connection.exec_driver_sql("PRAGMA schema_version").scalar_one()
        connection.exec_driver_sql(f"PRAGMA schema_version = {schema_version + 1}")
