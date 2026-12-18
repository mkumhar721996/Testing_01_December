# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.

Other settings (environment variables):

- `MENU_ITEM_LIMIT` (default `500`): most menu items a restaurant can hold. Hidden and sold-out items count.
- `AUTH_DEV_ROLE_HEADER` (default `false`): development only. When `true`, the `X-Dev-Role` header (`customer`, `staff` or `admin`) names the caller's role, because sign-in does not exist yet. Leave it off elsewhere: staff endpoints under `/api/staff/menu` then answer 401.

Tables are created at startup, and the starting sample menu is seeded once.
