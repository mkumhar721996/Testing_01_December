# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.

## Accounts

Create the tables and the first admin once on deployment (the password comes from
`FIRST_ADMIN_PASSWORD` or a prompt, never a flag; it refuses when an admin already exists):

`FIRST_ADMIN_PASSWORD=... uv run python -m app.cli create-first-admin --email you@example.com`

Settings (environment or `.env`):

- `SESSION_TTL_HOURS` (168): how long a sign-in lasts.
- `FIRST_PASSWORD_TTL_HOURS` (72): how long an emailed first-password link works.
- `SMTP_HOST` (empty): SMTP relay. When empty nothing is sent and the link is logged.
- `SMTP_PORT` (25), `SMTP_FROM` (`no-reply@localhost`), `SMTP_USERNAME`, `SMTP_PASSWORD` (empty; a username enables STARTTLS and login).
- `APP_BASE_URL` (`http://localhost:5173`): base of the link in the email.
- `COOKIE_SECURE` (false): set true behind HTTPS so the session cookie is Secure.
