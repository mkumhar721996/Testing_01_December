# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.

## Database

- Create the schema before starting the API: `uv run alembic upgrade head` (roll back with `uv run alembic downgrade base`).
- Tests need a reachable PostgreSQL. They use `TEST_DATABASE_URL`
  (default `postgresql+psycopg://postgres:postgres@localhost:5432/app_test`), create that database if it is missing, rebuild its schema with `alembic upgrade head` and empty the tables between tests. Never point it at a database you care about.

## Caller identity (temporary)

Until the Access epic delivers sign-in, every endpoint except `/health` and `/meta/defect-options` identifies the caller by an `X-User-Id` header holding a `users.id`. A missing or unknown id gives 401. This stand-in departs from ADR-0005 (anonymous-safe endpoints) by agreement and is replaced by real sign-in later. The web app sends the id from `localStorage['userId']`, falling back to `VITE_DEV_USER_ID`.
