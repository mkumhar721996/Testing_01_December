# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.
Tables are created at startup.

Employee import settings (all optional):

- `EMAIL_BACKEND` — `log` (default) writes invitation emails to the log; `smtp` sends through `SMTP_HOST`.
- `SMTP_HOST` / `SMTP_PORT` — SMTP relay, default `localhost:1025`.
- `MAIL_FROM` — sender address, default `no-reply@localhost`.
- `WEB_BASE_URL` — base of the invitation link `<WEB_BASE_URL>/set-password?token=…`, default `http://localhost:5173`.
- `INVITATION_TTL_HOURS` — how long an invitation stays valid, default `168`.
- `IMPORT_MAX_ROWS` — most employee rows one import file may hold, default `500`.

The import routes (`/api/employee-imports`) are HR only. Until a sign-in story supplies the HR principal
(`app.auth.require_hr`), they answer 401.
