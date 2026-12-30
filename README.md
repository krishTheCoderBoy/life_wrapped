# Life Wrapped 2027

A personal planner with an illustrated Next.js dashboard and a FastAPI backend. The original planner remains accessible from **Open planner** and includes the approval-based agent. Registration starts with an empty account.

## Local development on Windows

With dependencies installed, run `.\start-local.ps1` from this directory and open http://127.0.0.1:3000. The launcher starts the API and frontend together. SQLite uses data.sqlite3 when DATABASE_URL is blank.

For first-time setup or separate terminals, start the API in PowerShell.

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app:app --reload
```

In another terminal, start the frontend.

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:3000. Next.js forwards API requests to http://127.0.0.1:8000. Override BACKEND_ORIGIN for a different API address. SQLite uses the existing data.sqlite3 by default. Docker is optional.

## Storage and migrations

Set DATABASE_URL in .env for a dedicated Neon PostgreSQL database. Retain the SSL parameters supplied by Neon. Before starting the server or worker, activate the Python environment and run `python -m alembic upgrade head`. Existing local SQLite records remain in their original database. Selecting a new database starts a separate dataset. Back up existing data before changing its schema.

## AI and scheduled briefings

Configure a server-side key and model identifier for Groq or OpenRouter in .env. DEFAULT_LLM_PROVIDER sets the default. LLM_FALLBACK_PROVIDER enables a single alternate attempt. Set a provider's SUPPORTS_TOOLS flag only for models that accept structured tool calls. The adapter otherwise validates JSON plans. The local rule-based planner remains available through **Open planner → AI Agent**.

In **Account & notifications**, choose a timezone and enable desired briefings. Run Redis separately, set REDIS_URL and start these two processes from the project root with the virtual environment active.

```powershell
python -m celery -A backend.app.workflows.briefings:worker worker --pool=solo --loglevel=INFO
python -m celery -A backend.app.workflows.briefings:worker beat --loglevel=INFO
```

The scheduler checks every five minutes. Delivery uses local hours 07, 13 and 20, plus 18 on Sunday. Notices appear in the account inbox. A unique account/date/workflow key prevents repeat delivery.

## Agent response streaming

Set GROQ_SUPPORTS_STREAMING or OPENROUTER_SUPPORTS_STREAMING to 1 for a configured model that supports streamed chat completions. The Life agent screen displays draft reply text as it arrives. After validation, it displays proposed changes for editing, approval or rejection. Returning to the screen restores outstanding proposals during their one-hour review window.

## Email and account recovery

Set SMTP_HOST, SMTP_PORT, SMTP_FROM and FRONTEND_ORIGIN for email links. Set SMTP_USER and SMTP_PASSWORD if your relay requires authentication. The mail client uses STARTTLS. Verification and reset links expire after 30 minutes. Password reset revokes existing sessions.

## Verification

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
cd frontend
npm run build
npx playwright test
```

Browser tests use installed Chrome and a disposable database. See PROGRESS.md for verified paths, remaining features and external service checks.
