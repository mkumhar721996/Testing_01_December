# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.

## Test system and migrations

- `TEST_SYSTEM_URL`: address of the test system a run targets. Empty (the default) means it is not configured, so it counts as unreachable and no run can be created.
- `TEST_SYSTEM_TIMEOUT_SECONDS`: how long to wait when checking it can be reached (default `5`).
- Apply the schema with `uv run alembic upgrade head` before starting the API; roll back with `uv run alembic downgrade base`.
- ARC's test credentials sent to `POST /api/runs` are held in memory only and never stored.
