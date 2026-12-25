from __future__ import annotations

import argparse
import sys
from pathlib import Path

from sqlmodel import Session

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db import create_db_and_tables, engine
from app.models.goal import utc_now
from app.models.user import User
from app.services.auth import UserAlreadyExistsError, create_user, hash_password
from sqlmodel import select


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Create an admin-created prototype user.")
    parser.add_argument("--username", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--role", choices=["admin", "participant"], required=True)
    parser.add_argument(
        "--study-condition",
        choices=["goal_progress", "baseline"],
        default="goal_progress",
        help="Research condition for participant routing.",
    )
    parser.add_argument("--inactive", action="store_true")
    parser.add_argument(
        "--reset-existing",
        action="store_true",
        help="Update password, role, and active status when the username already exists.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    create_db_and_tables()
    with Session(engine) as session:
        try:
            user = create_user(
                session,
                username=args.username,
                password=args.password,
                role=args.role,
                study_condition=args.study_condition,
                is_active=not args.inactive,
            )
        except UserAlreadyExistsError as exc:
            if not args.reset_existing:
                raise SystemExit(str(exc)) from exc
            user = session.exec(select(User).where(User.username == args.username.strip())).first()
            if user is None:
                raise SystemExit(str(exc)) from exc
            user.password_hash = hash_password(args.password)
            user.role = args.role
            user.study_condition = args.study_condition
            user.is_active = not args.inactive
            user.updated_at = utc_now()
            session.add(user)
            session.commit()
            session.refresh(user)

    print(
        f"Saved {user.role} user '{user.username}' "
        f"({user.study_condition}) with id {user.id}."
    )


if __name__ == "__main__":
    main()
