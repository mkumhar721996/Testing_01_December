# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.
Set `CURRENCY` (default `USD`) for the currency code returned with item prices.

Menu data: with PostgreSQL running, `uv run python -m app.seed` creates any missing menu tables
and inserts two sample dishes. It is safe to re-run. Item detail: `GET /menu/items/{item_id}`.
