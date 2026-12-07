<!-- arc:generated facts=3a84edcea3fe3c10 template=1 -->

<!-- arc:generated:start section=commands hash=814c47b24f9a -->
# Commands
- Setup (runs on every sync): `(cd apps/api && uv sync) && (cd apps/web && npm ci)`
- Test: `(cd apps/api && uv run --no-sync --offline pytest) && (cd apps/web && npm test)`
- Quick check while working: `(cd apps/api && uv run --no-sync --offline ruff check . && uv run --no-sync --offline pytest -q) && (cd apps/web && npm run devloop)`
- Build: `(cd apps/api && sh build.sh) && (cd apps/web && npm run build)`
<!-- arc:generated:end -->

<!-- arc:generated:start section=definition-of-done hash=72b3baf49f94 -->
# Definition of done
- `(cd apps/api && uv run --no-sync --offline ruff check . && uv run --no-sync --offline pytest -q) && (cd apps/web && npm run devloop)` and `(cd apps/api && uv run --no-sync --offline pytest) && (cd apps/web && npm test)` pass.
<!-- arc:generated:end -->

# Conventions
<!-- Only rules that differ from the default, each a sentence a reviewer can check. -->

# Gotchas
<!-- Misleading code, generated files, env vars, steps that must run in order. -->
- `docs/decisions/ADR-INDEX.md` is referenced but not present in the repo, so don't assume recorded decisions exist.
- PostgreSQL is a self-hosted local container with no directory or command in this repo; confirm it is running before API tests that need it.
- Read `apps/web/design/UI-GUIDELINES.md` before changing UI code in `apps/web`.

<!-- arc:generated:start section=pointers hash=d46b0120faf8 -->
# Pointers
- Commands and components: `.arc/config/setup.yaml`
- UI guidelines: `apps/web/design/UI-GUIDELINES.md`
<!-- arc:generated:end -->
