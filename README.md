# Thought GPS

Thought GPS is a research prototype for setting goals, working through a guided conversation, and reviewing progress signals. It uses a Next.js frontend, a FastAPI backend, and a local SQLite database.

## Run locally

Install Node.js 22+ and Python 3.12+. From the repository root, start the backend in one terminal:

```sh
cd backend
npm install
npm run create-user -- --username admin --password CHANGE_ME --role admin
npm run dev
```

Replace `CHANGE_ME` with a local password. The installer creates a Python virtual environment in `backend/.venv`. Account creation initializes the SQLite database under `backend/data/`. Create the first admin once per database. To reset its password, add `--reset-existing` to the account creation command.

From the repository root, start the frontend in a second terminal:

```sh
cd frontend
npm install
npm run dev
```

Open [the login page](http://localhost:3000/login). The frontend forwards API requests to the backend on port 8000. Use [the admin page](http://localhost:3000/admin) to create participant accounts, reset passwords, inspect saved data, or export JSON. Treat exports as sensitive research data.

## Optional API key

The app uses its built-in fallback replies and summaries when the selected provider has no API key. To try live model responses, copy `.env.development.example` to `.env` in the repository root. Set the credentials and restart the backend.

| Provider | Environment variables |
| --- | --- |
| U-M GPT Toolkit | `USE_UMICH_KEY=true`, `UMICH_API_KEY` |
| OpenAI or another OpenAI-compatible API | `USE_UMICH_KEY=false`, `OPENAI_API_KEY`, and `OPENAI_API_BASE` if using a custom endpoint |

Set `OPENAI_MODEL` if your key requires a different model. Keep `.env` private.

To back up the local SQLite database, run `sh scripts/backup_sqlite.sh` from the repository root with the `sqlite3` CLI installed. Backups go to `backend/data/backups/`.
