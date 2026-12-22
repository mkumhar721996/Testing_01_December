# comp_web_api

FastAPI service (Python 3.12, PostgreSQL, uv).

- Test: `uv run pytest`
- Build: `./build.sh`
- Run: `uv run uvicorn app.main:app --host 127.0.0.1 --port 8000`

Set `DATABASE_URL` (e.g. `postgresql+psycopg://user:pass@host:5432/db`) to configure the database.

## Drupal page migration

Run from `apps/api`, with `DATABASE_URL` set. The export is an offline JSON list of Drupal nodes
(`nid`, `type`, `status`, `path_alias`, `title`, `paragraphs`, `fields`).

```
uv run python -m app.migration.cli inventory --export export.json  # once, at kickoff (frozen)
uv run python -m app.migration.cli migrate --export export.json
uv run python -m app.migration.cli closeout                        # exits non-zero unless ok
```

Pages are served at `GET /api/pages/{path}`; counts at `GET /api/migration/closeout`.
