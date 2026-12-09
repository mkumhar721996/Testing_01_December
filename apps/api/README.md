# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.

Account settings (environment overrides, defaults in `app/config.py`): `SESSION_IDLE_MINUTES=30`,
`MAX_FAILED_LOGINS=5`, `LOCKOUT_MINUTES=15`, `LINK_TTL_MINUTES=60`,
`WEB_BASE_URL=http://localhost:5173`, `COOKIE_SECURE=false` (set `true` behind HTTPS). Verification
and reset emails are written to the `outbox_emails` table; the API calls no mail provider.
