summary: |
  Add anonymous menu search. The Web API (FastAPI, `comp_web_api`) gets a public read-only `GET /menu/search?q=` endpoint that does a case-insensitive substring match over menu item name and description in PostgreSQL and returns one flat list across categories (name matches first, then description-only matches), including unavailable items flagged as such. The web app (`comp_web_app`, React + Vite, CSS Modules) gets the approved "Menu search" screen: search field with clear button, live (debounced) results, dish cards showing photo, name, price, description, category and availability, plus idle, loading, no-results ("No dishes match your search") and error states. The repo is still the bare scaffold (health route only, no menu tables, no router, no design-system import), so this plan also creates the minimal menu read model the search needs and loads the design tokens and component stylesheet into the app.
scope:
  - description: |
      API read model: SQLAlchemy 2.0 declarative models `Category(id, name, sort_order)` and `MenuItem(id, category_id, name, description, price_cents, photo_url nullable, available bool, sort_order)`. Price is integer cents (no float money).
    files:
      - apps/api/app/models.py
    rationale: |
      The search needs menu data and none exists in the repo (only `app/db.py` with the engine/session). ADR-0003: data lives in PostgreSQL, reached only by the Web API.
  - description: |
      Idempotent schema creation and seed script, run as `python -m app.init_db` from `apps/api`. It calls `Base.metadata.create_all(engine)` and inserts the sample menu (the same categories/dishes as the prototype's `menu-data`: Starters, Mains, Desserts, Drinks, including unavailable items and items without a photo) only when the `categories` table is empty.
    files:
      - apps/api/app/init_db.py
    rationale: |
      The project has no migration tool (no Alembic in `pyproject.toml`), so a running system needs a repeatable way to get tables and data. Guarded by "table empty" so re-running never duplicates rows.
  - description: |
      Response schemas and the search router. Signature: `def search_menu(q: Annotated[str, Query(max_length=100)] = "", session: Session = Depends(get_session)) -> list[MenuSearchResult]`. `MenuSearchResult` has `id, name, description, price_cents, photo_url, available, category, matched_in` (`"name"` or `"description"`). Logic: `term = q.strip()`; empty term returns `[]`; escape `%`, `_` and `\` in the term and match with `func.lower(col).like(f"%{term.lower()}%", escape="\\")` on name OR description (portable to PostgreSQL and the SQLite test engine); order by name-match first, then category `sort_order`, item `sort_order`, name. No auth dependency (ADR-0005), no external calls. Register the router in `app/main.py` with `app.include_router(menu.router)`.
    files:
      - apps/api/app/schemas.py
      - apps/api/app/routers/menu.py
      - apps/api/app/main.py
    rationale: |
      Delivers AC 1-3, 5-8, 11-13 server-side and keeps the endpoint anonymous (AC 4). Substring matching (not word-prefix) is required by AC 11 ("aesar" finds "Caesar"). Unavailable items are returned with `available: false` (AC 13).
  - description: |
      Load the design system into the app. In `apps/web/src/index.css` add `@import '../design/tokens.css';` and `@import '../design/prototype-utils.css';` before the existing rules (the entry stylesheet is imported at `apps/web/src/main.tsx` line 4). Keep the existing `body` rule but switch its font to `var(--font-family-body)` and colours to `var(--color-fg)` / `var(--color-bg)`. Make the icon sprite available by `import iconsUrl from '../../design/icons.svg?url'` and drawing `<svg class="icon" aria-hidden="true"><use href={`${iconsUrl}#i-search`} /></svg>`.
    files:
      - apps/web/src/index.css
      - apps/web/src/main.tsx
    rationale: |
      The app does not load tokens today (`index.css` has only a `body` rule with `system-ui`). The classes the design uses (`.btn`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-icon`, `.btn-sm`, `.card`, `.badge`, `.badge-success`, `.badge-danger`, `.field`, `.input`, `.page`, `.empty-state`, `.skeleton`, `.alert`, `.toast`, `.stack`) are defined in `apps/web/design/prototype-utils.css`, not in tokens.css, so that file must be imported once next to the tokens.
  - description: |
      Search API client: `export async function searchMenu(term: string, signal?: AbortSignal): Promise<MenuSearchResult[]>` doing `fetch('/menu/search?q=' + encodeURIComponent(term), { signal })`, throwing on a non-2xx response. Exports the `MenuSearchResult` TS type mirroring the API schema. In `vite.config.ts` add `server.proxy` for `/menu` to `http://localhost:8000` so dev needs no CORS (the API has none).
    files:
      - apps/web/src/api/menuSearch.ts
      - apps/web/vite.config.ts
    rationale: |
      Replaces the prototype's inline `menu-data` JSON with real data from the Web API; data reaches the web app only through the API (web stack note).
  - description: |
      `DishCard` component (the "dish card" of the prototype, an `li.card`): photo box (`<img>` with `alt="Photo of {name}"` when `photo_url` is set, otherwise a dashed "No photo yet" placeholder box on `--color-surface-subtle`, no broken-image icon), `h3` name with `<mark>` highlight of the matched term, price formatted `Intl.NumberFormat('en-US', {style:'currency', currency:'USD'}).format(price_cents / 100)` in `--font-weight-semibold`, description with highlight, category line (appends ", matched in description" when `matched_in === 'description'`), availability `badge badge-success` "Available" or `badge badge-danger` "Sold out", and an "Add to order" `btn btn-secondary btn-sm` (disabled with `aria-label="Add {name} to order, unavailable"` for unavailable items). Also a small `highlight(text, term)` helper that returns React nodes (no `dangerouslySetInnerHTML`). CSS Module uses tokens only: `--space-9` photo column, `--space-1/2`, `--density-padding`, `--radius-card`, `--color-surface-subtle`, `--color-border`, `--color-border-strong`, `--color-fg-muted`, `--color-fg-faint`, `--color-primary-soft`, `--radius-sm`, `--font-size-lg`, `--font-size-sm`, `--font-weight-medium`, `--font-weight-semibold`. The "Add to order" button does nothing in this story beyond what Cart & Checkout will own; it is rendered as in the design and wired to no action (see open question).
    files:
      - apps/web/src/components/DishCard.tsx
      - apps/web/src/components/DishCard.module.css
      - apps/web/src/lib/highlight.tsx
    rationale: |
      AC 6-9 and 13 (price, availability, short description, photo; unavailable items marked). Mirrors the approved prototype's `dish()` markup and `.dish*` rules.
  - description: |
      `MenuSearchPage` (page template `no-results` family inside `.page` / `.page-header` / `.page-body`; public header "Our menu" with the `search` icon button that focuses the field, no sidebar and no sign-in). Content: `<h1>` "Search the menu"; `form role="search"` with `<label for="q">Search dishes</label>`, `input.input type="search"`, `field-hint` "Matches dish names and descriptions. No sign-in needed.", clear button (`aria-label="Clear search"`, hidden while empty), and `btn btn-primary` "Search". State machine: idle (empty term; `empty-state` "Find a dish quickly", no request sent), loading (`aria-busy`, "Searching…" `role="status"` and three `.skeleton` cards in the grid), results (`h2.results-head role="status"` "N dishes match “term”" and `ul` grid of `DishCard`), no-results (`empty-state` heading "No dishes match your search", hint text, "Clear search" `btn-secondary`), error (`alert alert-danger role="alert"` "We couldn't search the menu" + "Try again"). Typing triggers a 250 ms debounced `searchMenu` with `AbortController` cancelling stale requests; submit searches immediately. CSS Module: `.menuHeader` (`--header-height`, `--z-sticky`, `--color-surface`, `--color-border`, `--border-width`, `--page-gutter`), `.wrap` (`--container-xl`, `--density-padding`, `--page-gutter`, `--space-8`), `.searchForm` (`--container-md`, `--space-1`), `.searchBox` input padding (`--space-5`, `--control-height-lg`), `.grid` (`--density-gap`, `minmax(min(100%, 24rem), 1fr)`), `.resultsHead` (`--font-size-lg`, `--font-weight-medium`, `--space-3`). Replace `App.tsx` body with `<MenuSearchPage />` (no router exists yet).
    files:
      - apps/web/src/pages/MenuSearchPage.tsx
      - apps/web/src/pages/MenuSearchPage.module.css
      - apps/web/src/App.tsx
    rationale: |
      Delivers AC 3-5 and 10 in the UI and the design's five states (default, idle, no-results, loading, error). The empty message text is exactly the one the AC requires.
tests:
  - |
    API test infrastructure (write first): `apps/api/tests/conftest.py` builds an in-memory SQLite engine (`create_engine("sqlite://", poolclass=StaticPool)`), `Base.metadata.create_all`, seeds categories Starters/Mains with items including 'Chicken Caesar Salad' (Starters), 'Margherita pizza' (Mains, description "...fresh basil..."), 'Slow-braised beef ragù' (unavailable), and overrides `app.dependency_overrides[get_session]`. Unrelated to Postgres so the suite runs offline; the PostgreSQL path is covered by `init_db` plus the portable `lower()/LIKE` query.
  - |
    AC1 `apps/api/tests/test_menu_search.py`:
    ```python
    def test_name_match(client):
        r = client.get("/menu/search", params={"q": "pizza"})
        assert r.status_code == 200
        assert "Margherita pizza" in [i["name"] for i in r.json()]
    ```
  - |
    AC2:
    ```python
    def test_description_only_match(client):
        items = client.get("/menu/search", params={"q": "basil"}).json()
        hit = next(i for i in items if i["name"] == "Margherita pizza")
        assert hit["matched_in"] == "description"
    ```
  - |
    AC3 two categories in one list, name matches ordered before description matches:
    ```python
    def test_cross_category_single_list(client):
        items = client.get("/menu/search", params={"q": "lemon"}).json()
        assert {i["category"] for i in items} >= {"Desserts", "Drinks"}
        assert [i["matched_in"] for i in items] == sorted(
            [i["matched_in"] for i in items], key=lambda m: m != "name")
    ```
  - |
    AC4 anonymous: the request is sent with no `Authorization` header or cookie and must succeed:
    ```python
    def test_search_needs_no_sign_in(client):
        r = client.get("/menu/search", params={"q": "pizza"}, headers={})
        assert r.status_code == 200
    ```
  - |
    AC5 `assert client.get("/menu/search", params={"q": "xylophone"}).json() == []`. Also: blank `q=" "` returns `[]`, and `q="%"` returns `[]` (wildcards escaped), and `q` over 100 characters returns 422.
  - |
    AC6-9 shape: every result has `price_cents` (int), `available` (bool), `description` (str), and `photo_url` key (str or null):
    ```python
    item = client.get("/menu/search", params={"q": "caesar"}).json()[0]
    assert item["price_cents"] == 1250
    assert set(item) >= {"price_cents", "available", "description", "photo_url", "category"}
    ```
  - |
    AC11/AC12 partial and case-insensitive:
    ```python
    @pytest.mark.parametrize("q", ["aesar", "CHICKEN"])
    def test_partial_and_case_insensitive(client, q):
        names = [i["name"] for i in client.get("/menu/search", params={"q": q}).json()]
        assert "Chicken Caesar Salad" in names
    ```
  - |
    AC13 unavailable item still listed: `item = client.get("/menu/search", params={"q": "ragù"}).json()[0]; assert item["available"] is False`.
  - |
    `apps/api/tests/test_init_db.py`: running the seed function twice against the SQLite engine leaves the same row count (`assert count_after_second_run == count_after_first_run`) and no error.
  - |
    Web, `apps/web/src/pages/MenuSearchPage.test.tsx` (vitest + Testing Library, `vi.stubGlobal('fetch', ...)`). AC1/AC3: type "lemon" with fake timers advanced 250 ms; `expect(fetch).toHaveBeenCalledWith('/menu/search?q=lemon', expect.anything())` and `expect(await screen.findAllByRole('listitem')).toHaveLength(3)` for a mocked three-item response from two categories in one `list` with `name: 'Search results'`.
  - |
    AC4 web: the page renders with no sign-in UI and no request carries credentials: `expect(screen.queryByText(/sign in/i)).toBeNull()` before and after a search; the idle state "Find a dish quickly" shows and `fetch` was not called before any input.
  - |
    AC5/AC10 web: mocked `[]` response gives `expect(await screen.findByText('No dishes match your search')).toBeInTheDocument()` and `expect(screen.queryAllByRole('listitem')).toHaveLength(0)`; the "Clear search" button empties the field and returns to idle.
  - |
    AC6-9, 13 web, `apps/web/src/components/DishCard.test.tsx`: price `expect(screen.getByText('$12.50')).toBeInTheDocument()`; description text shown; `expect(screen.getByRole('img', { name: 'Photo of Chicken Caesar Salad' })).toBeInTheDocument()` when `photo_url` set and `expect(screen.getByText('No photo yet')).toBeInTheDocument()` when null; available shows 'Available' with an enabled 'Add Chicken Caesar Salad to order' button; `available: false` shows 'Sold out' and `expect(screen.getByRole('button', { name: /unavailable/ })).toBeDisabled()`.
  - |
    AC11/AC12 web highlight: `highlight('Chicken Caesar Salad', 'AESAR')` renders `<mark>aesar</mark>` inside "Caesar" (case-insensitive, original casing kept); text containing `<b>` renders as text, not markup.
  - |
    Loading and error states web: while the promise is pending `expect(screen.getByText('Searching…')).toBeInTheDocument()` and the busy region has `aria-busy="true"`; a rejected fetch shows `getByRole('alert')` with "We couldn't search the menu", and "Try again" re-issues the request.
  - |
    Update `apps/web/src/App.test.tsx`: replace the `comp_web_app` heading assertion with `expect(screen.getByRole('heading', { level: 1, name: 'Search the menu' })).toBeInTheDocument()`.
assumptions_or_open_questions:
  - |
    The item's parent story for browsing (TESTING-01ST-DEC-STORY-020) is not in this branch: the repo holds only the health route and a placeholder `App`. I could not find any menu tables, menu endpoints or Menu page, so this plan creates a minimal `categories` / `menu_items` model. If story 020 lands first with its own model, the model, `init_db` and DishCard should be reconciled with it (same tables, same card) rather than duplicated.
  - |
    Deferred question on partial words, misspellings, ordering and speed: answered as follows. Partial words are supported as case-insensitive substring matching (AC 11). Misspelling tolerance (fuzzy match) is out of scope; the no-results hint tells the visitor to check spelling. Ordering is name matches first, then description-only matches, then menu order. Speed: results are requested after a 250 ms debounce with a single indexed-scan-free `LIKE` over a small menu; no numeric latency target was given, so none is enforced or tested.
  - |
    Project-wide questions on peak load, launch environments, backup and monitoring, and record retention are not answerable from the story and do not change this change; a leading-wildcard `LIKE` is a sequential scan, acceptable for a restaurant-sized menu. If the menu grows to thousands of items, a `pg_trgm` GIN index would be a follow-up.
  - |
    The UI guidelines say screens carry no photography, but AC 9 and the approved design require a dish photo. The AC and the approved design win; the photo sits in a fixed-ratio 1:1 box with `--radius-card` and `--color-surface-subtle` while loading or missing, per the guidelines' image rules.
  - |
    The prototype's "Add to order" button only shows a stand-in toast ("handled in Cart & Checkout"). Cart is a later story, so the button is rendered per the design but triggers nothing here and the toast is not built. The advisory review notes a 28px tap target on phones for `btn-sm`; kept as drawn.
  - |
    The prototype loads `app.css` and uses `.field-hint`, `.stack-sm`, `.alert-danger`, `.page-title` and `.container` classes. `apps/web/design/` has no `app.css`; `prototype-utils.css` defines the others I could confirm by search (`.btn*`, `.card`, `.badge-*`, `.field`, `.input`, `.page`, `.empty-state`, `.skeleton`, `.alert`, `.toast`, `.stack`). `.field-hint`, `.stack-sm` and `.alert-danger` need confirming in that file when implementing; any not defined there are styled in the CSS Modules on the same tokens.
  - |
    The clear control in the design is the text character "×" inside an icon-only button with `aria-label="Clear search"`; the icon set has no close glyph. Kept as drawn rather than inventing an icon.
  - |
    Photos: `photo_url` is a nullable string. No image storage or upload exists; the seed uses no real image files, so seeded dishes either point at no photo (placeholder shown) or at URLs the owner supplies later. Where photos are actually hosted is unknown.
decisions:
  - decision: Expose menu search as an anonymous `GET /menu/search?q=` returning a flat JSON list.
    rationale: Matches the one-list result the design shows, needs no auth (AC 4), and fits the ADR that the API only exposes anonymous-safe endpoints.
    alternatives:
      - Filter on the existing browse endpoint with a query parameter
      - Search in the browser over the whole menu fetched once
    durable: true
    evidence:
      - apps/api/app/routers/menu.py
    scope: api
    status: follows
    follows_adr:
      - ADR-0005
  - decision: Match case-insensitive substring on name and description, ordering name matches before description-only matches.
    rationale: AC 11 and 12 need infix and case-insensitive matching; the design's assumptions list the same ordering.
    alternatives:
      - PostgreSQL full-text search (word-based, fails "aesar")
      - Trigram fuzzy matching (misspellings, extra extension and index)
    durable: false
    evidence: []
    scope: api
    status: proposed
  - decision: Store prices as integer cents and format in the web app as USD.
    rationale: Avoids float rounding; the prototype's assumption is USD.
    alternatives:
      - Numeric string in the API
      - Float dollars
    durable: true
    evidence:
      - apps/api/app/models.py
    scope: project-wide
    status: proposed
  - decision: Run API tests against an in-memory SQLite engine through a `get_session` dependency override, using only portable `lower()` and `LIKE`.
    rationale: Tests must pass with `pytest --offline` and no database container; the existing session dependency is already injectable.
    alternatives:
      - Require a running PostgreSQL for tests
    durable: true
    evidence:
      - apps/api/app/db.py
    scope: api
    status: proposed
  - decision: Create tables and seed data with an idempotent `python -m app.init_db` script rather than adding a migration framework.
    rationale: The project has no migration tool and adding Alembic is larger than this story.
    alternatives:
      - Add Alembic
      - Run create_all at application startup
    durable: true
    evidence:
      - apps/api/pyproject.toml
    scope: api
    status: proposed
  - decision: Debounce typed input by 250 ms and cancel stale requests with AbortController; submit searches immediately.
    rationale: The design shows live results as the visitor types plus a Search button.
    alternatives:
      - Search only on submit
    durable: false
    evidence: []
    scope: web
    status: proposed
  - decision: Proxy `/menu` to the API in the Vite dev server instead of enabling CORS.
    rationale: Keeps the API unchanged and same-origin fetches in the client.
    alternatives:
      - Add CORSMiddleware
      - A VITE_API_URL setting
    durable: true
    evidence:
      - apps/web/vite.config.ts
    scope: web
    status: proposed
open_questions:
  - question: Does story 020 (menu browsing) define the menu tables and the dish card, or should this story create them?
    options:
      - Create a minimal model and card here
      - Wait for story 020 and reuse its model
    recommendation: Create a minimal model and card here
    rationale: Nothing from story 020 is in the repository, so this story cannot work without its own minimal model; the work is small and easy to merge with 020's later.
    durable: true
estimated_points: 5
package_dependencies: []
notes: |
  ### Data & rollout
  - **Existing data**: None exists. The migration-free `init_db` only creates two new tables (`categories`, `menu_items`); no existing table is altered.
  - **Backfill / seed**: `python -m app.init_db` (run from `apps/api`) creates the tables if missing and seeds the sample menu only when `categories` is empty, so it is safe to re-run. Covered by `tests/test_init_db.py`.
  - **Settings**: None new. Uses the existing `database_url` in `apps/api/app/config.py`. The Vite dev proxy target is hard-coded to `http://localhost:8000` in `apps/web/vite.config.ts`.
  - **Provisioning**: the PostgreSQL container from the existing setup must be running and `init_db` run once before the endpoint returns data.
  - **Order and rollback**: run `init_db` before deploying the API code that queries the tables. Rollback: drop `menu_items` then `categories`; nothing else depends on them.

  ### Findings
  - API structure read: `apps/api/app/main.py` (includes `health.router`), `app/db.py` (`get_session` dependency, SQLAlchemy 2.0), `app/config.py`, `tests/test_health.py` (TestClient pattern). Ruff line length is 100.
  - Web structure read: `src/main.tsx` imports `./index.css` (no tokens), `App.tsx` is a placeholder, vitest config uses jsdom with globals and `css.modules.classNameStrategy: 'non-scoped'`, `include: src/**/*.test.{ts,tsx}`. There is no router.
  - Design read: prototype handoff HTML and `design-pack.json` (screen "Menu search", states default/idle/no-results/loading/error). The pack has no annotated elements or component map, so components are named from the prototype's markup.
  - Where the design's first-listed heading order advisory (`h3` after `h2` results head) is concerned, the card name stays an `h3` under the `h2` results heading; the idle and no-results states also use `h2`.

  ```mermaid
  flowchart TD
    main_tsx[web main.tsx] --> App[web App.tsx]
    main_tsx --> indexcss[web index.css]
    indexcss --> tokens[design tokens.css and prototype-utils.css]
    App --> Page[MenuSearchPage]
    Page --> Card[DishCard]
    Page --> Client[api/menuSearch.ts]
    Client -->|GET /menu/search| Router[routers/menu.py]
    Main[api main.py] --> Router
    Router --> Models[models.py]
    Router --> DB[db.py get_session]
    Init[init_db.py] --> Models
    DB --> PG[(PostgreSQL)]
    classDef touched fill:#f96,color:#000
    class main_tsx,App,indexcss,Page,Card,Client,Router,Main,Models,Init touched
  ```
review_focus: |
  In scope: the anonymous `GET /menu/search` endpoint, the minimal menu model plus idempotent seed, and the "Menu search" screen with its five states; out of scope are browsing by category, item detail, cart and "Add to order", fuzzy or misspelling-tolerant search and photo hosting. Riskiest parts are the query (wildcard escaping, name-before-description ordering, portability between PostgreSQL and the SQLite test engine) and building a menu model that story 020 may also define. The photo and the h3-under-h2 headings are deliberate (AC 9 and the approved design override the "no photography" guideline); styling must use tokens only and the design-system CSS must be imported from `index.css`.
