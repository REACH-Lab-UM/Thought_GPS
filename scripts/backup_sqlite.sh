#!/usr/bin/env sh
set -eu

DB_PATH="${SQLITE_DB_PATH:-backend/data/psychosocial_goal_progress.sqlite3}"
BACKUP_DIR="${SQLITE_BACKUP_DIR:-backend/data/backups}"
TIMESTAMP="$(date -u +"%Y%m%dT%H%M%SZ")"
BACKUP_PATH="${BACKUP_DIR}/psychosocial_goal_progress-${TIMESTAMP}.sqlite3"

if [ ! -f "$DB_PATH" ]; then
  echo "SQLite database not found: $DB_PATH" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
sqlite3 "$DB_PATH" ".backup '${BACKUP_PATH}'"

echo "Created SQLite backup: $BACKUP_PATH"
