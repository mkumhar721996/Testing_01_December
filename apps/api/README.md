# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.
Tables are created at startup (`Base.metadata.create_all`) until a migration tool is added.

## Dashboard accounts

Team members sign in with a cookie session. Every signed-in member has the same access.
New accounts get an emailed single-use link to set their own password (ADR-0006).

| Variable | Default | Purpose |
| --- | --- | --- |
| `SMTP_HOST` | empty | SMTP relay; empty means no mail can be sent and account creation returns 502 |
| `SMTP_PORT` | `25` | Relay port |
| `SMTP_FROM` | empty | Sender address |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | empty | When a username is set the connection uses STARTTLS and logs in |
| `WEB_BASE_URL` | `http://localhost:5173` | Base of the set-password link |
| `SESSION_TTL_HOURS` | `12` | Sign-in lifetime |
| `SET_PASSWORD_TTL_HOURS` | `72` | Set-password link lifetime |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS |
| `BOOTSTRAP_EMAIL`, `BOOTSTRAP_NAME`, `BOOTSTRAP_PASSWORD` | empty | First account, created at startup when missing |
