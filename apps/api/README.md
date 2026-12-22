# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.

## Sign-in settings

All are read from the environment (or `.env`) and have safe defaults when unset.

| Variable | Default | Meaning |
| --- | --- | --- |
| `SESSION_IDLE_MINUTES` | `30` | Minutes without a request before a session ends. |
| `LOCKOUT_THRESHOLD` | `5` | Consecutive failed sign-ins that lock an account. |
| `LOCKOUT_MINUTES` | `15` | How long a locked account refuses sign-in. |
| `RESET_TOKEN_HOURS` | `1` | How long an emailed reset link works. |
| `MIN_PASSWORD_LENGTH` | `8` | Shortest accepted new password. |
| `SMTP_HOST` / `SMTP_PORT` | `localhost` / `1025` | SMTP relay used for reset emails. |
| `SMTP_FROM` | `no-reply@product.example.com` | Sender address of reset emails. |
| `APP_BASE_URL` | `http://localhost:5173` | Web app address; the reset link is `{APP_BASE_URL}/reset/{token}`. |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS so the session cookie is `Secure`. |

Tables are created at startup (`create_all`); there is no migration tool yet.
