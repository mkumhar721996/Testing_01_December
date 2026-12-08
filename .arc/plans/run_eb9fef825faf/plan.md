summary: |
  Build the public, read-only "Menu" page end to end. The Web API (FastAPI + PostgreSQL via SQLAlchemy, already wired in `apps/api/app/db.py`) gets menu tables (category, menu item), an anonymous `GET /menu` endpoint that returns only non-empty categories with each item's name, price, short description, photo URL and availability, and a seed script for local data. The web app (React + Vite + CSS Modules) gets a `MenuPage` built from the approved prototype: category chips, a section per category, item cards (photo box left, text right), Available / Sold out badge, a disabled "Add to order" button for sold-out items, text placeholder for missing photos, and loading / empty / error states. The design tokens and the design kit stylesheet are loaded into the app for the first time. No sign-in, no write endpoints, no admin controls.
scope:
  - description: |
      API data model: SQLAlchemy 2.0 declarative models `MenuCategory` (id, name, sort_order) and `MenuItem` (id, category_id FK, name, description, price_cents int NOT NULL, photo_url nullable, is_available bool NOT NULL default true, sort_order). Price is stored as integer minor units so the value staff set is returned exactly (AC5). Add a `Base` in `app/models.py` and a `create_tables()` helper (metadata.create_all) in `app/db.py`; the menu tables are created by it. Restaurant Admin (a separate story) will write these tables; this story only reads them.
    files:
      - apps/api/app/models.py
      - apps/api/app/db.py
    rationale: |
      The menu data does not exist yet (only health router, engine and session factory exist), and ADR-0003 requires it to live in PostgreSQL behind the Web API. No migration tool is a dependency today, so tables are created idempotently with create_all instead of adding Alembic.
  - description: |
      API read endpoint. `GET /menu` in a new router, response models `MenuResponse(currency: str, categories: list[MenuCategoryOut])`, `MenuCategoryOut(id, name, items)`, `MenuItemOut(id, name, description, price_cents, photo_url, available)`. Query categories ordered by sort_order, items ordered by sort_order, and omit categories with zero items (AC9). Unavailable items are included with `available: false` (AC3). No auth dependency, no write routes (ADR-0005, AC6/AC7). Currency is a constant `"USD"` from `app/config.py` (`menu_currency: str = "USD"`). Register the router in `app/main.py`.
    files:
      - apps/api/app/routers/menu.py
      - apps/api/app/main.py
      - apps/api/app/config.py
    rationale: |
      One anonymous, read-only endpoint is what ADR-0005 allows and what the page needs. Filtering empty categories on the server keeps every client consistent.
  - description: |
      Local seed script that inserts a sample menu (categories incl. one empty, an unavailable item, an item without photo) idempotently (skips when any category exists), run with `uv run python -m app.seed`. Not run automatically.
    files:
      - apps/api/app/seed.py
    rationale: |
      A running local system needs rows to show until Restaurant Admin exists; the prototype's sample dishes are used only here, never as a front-end fixture.
  - description: |
      Load the design system into the app once. In `apps/web/src/main.tsx` add `import '../design/tokens.css'` and `import '../design/prototype-utils.css'` before `./index.css` (the app does not load either today: `main.tsx` imports only `./index.css`, which sets only body margin and a system font). prototype-utils.css defines the kit classes the prototype uses: `.page`, `.page-header`, `.page-title`, `.page-body`, `.stack`, `.stack-lg`, `.card`, `.badge`, `.badge-success`, `.badge-danger`, `.chip`, `.btn`, `.btn-secondary`, `.btn-sm`, `.alert`, `.alert-danger`, `.empty-state`, `.skeleton`, `.field-hint`. Update `index.css` body to use `var(--font-family-body)`, `var(--color-bg)` and `var(--color-fg)`.
    files:
      - apps/web/src/main.tsx
      - apps/web/src/index.css
    rationale: |
      Every UI step styles only with tokens and kit classes; they must be loaded for that to work. The prototype's own `app.css` link is not in the repo, so classes the prototype takes from it that are missing from prototype-utils.css are defined in the module CSS below (see open questions).
  - description: |
      Web API client and types: `fetchMenu(signal?: AbortSignal): Promise<Menu>` doing `fetch('/api/menu')` (no credentials, no auth header), throwing on non-2xx. Types `Menu`, `MenuCategory`, `MenuItem` mirror the API. `formatPrice(cents: number, currency: string): string` uses `Intl.NumberFormat('en-US', { style: 'currency', currency })` on `cents / 100`. Add a Vite dev proxy `/api` -> `http://localhost:8000` (path rewritten to strip `/api`) in `vite.config.ts`.
    files:
      - apps/web/src/menu/api.ts
      - apps/web/src/menu/format.ts
      - apps/web/vite.config.ts
    rationale: |
      The web app reaches data only through the Web API (stack note for comp_web_app). The proxy keeps the browser same-origin in dev so no CORS config is needed.
  - description: |
      `MenuPage` UI per the approved prototype (screen "Menu", page template `table` family, public header only, no sidebar shell and no sign-in link). Components in `apps/web/src/menu/`: `MenuPage` (state machine loading | error | empty | ready; fetches on mount; `Try again` and `Reload the menu` refetch), `CategoryChips` (a `nav` with `aria-label="Menu categories"`, one `.chip` button per category, sticky under the header, scrolls to `#cat-<id>`), `MenuSection` (`section` + `h2`, `ul` grid), `DishCard` (`li.card`: photo box, `h3` name, price, description, foot with `.badge-success` "Available" or `.badge-danger` "Sold out" and the `Add to order` `.btn .btn-secondary .btn-sm` which is `disabled` with `aria-label="Add <name> to order, unavailable"` when sold out), `PhotoBox` (`<img alt="Photo of <name>">` in a 1:1 box with `--color-surface-subtle` while missing or loading; when `photo_url` is null shows the text "No photo yet" in a dashed box; an `onError` falls back to the same placeholder, never a broken-image icon), `MenuSkeleton`. `h1` "Menu" first in `<main>` with a `role="status"` summary "N dishes in M categories". Error: `.alert .alert-danger role="alert"` "We couldn't load the menu" + `Try again`. Empty (no categories returned): `.empty-state` "The menu isn't published yet" + `Reload the menu`. The `Add to order` button on an available item is rendered enabled but has no handler and does nothing: ordering belongs to Cart & Checkout (the prototype's toast is a stand-in and is not built). No edit or availability controls anywhere (AC7). The prototype's header search icon button is omitted: search is story 021 and an inert control would be a dead action.
      Tokens used by `MenuPage.module.css` (copied from the prototype's inline CSS, no literals): `--header-height`, `--z-sticky`, `--z-dropdown`, `--space-1`, `--space-2`, `--space-3`, `--space-8`, `--space-9` (photo column), `--density-padding`, `--density-gap`, `--page-gutter`, `--container-xl`, `--color-surface`, `--color-bg`, `--color-border`, `--color-border-strong`, `--color-surface-subtle`, `--color-fg`, `--color-fg-muted`, `--color-fg-faint`, `--radius-card`, `--border-width`, `--font-family-heading`, `--font-weight-heading`, `--font-weight-medium`, `--font-weight-semibold`, `--font-size-sm`, `--font-size-lg`, `--font-size-xl`, `--font-size-2xl`, `--font-size-3xl`, `--line-height-tight`, `--control-height-lg`. Grid: `grid-template-columns: repeat(auto-fill, minmax(min(100%, 24rem), 1fr))` so a phone gets one column with no horizontal scroll (AC8); text uses `overflow-wrap: anywhere` and `min-width: 0`. Chips row may scroll horizontally inside itself only. Replace `App.tsx` content with `<MenuPage />` (the page is the whole app for now; no router is added).
    files:
      - apps/web/src/App.tsx
      - apps/web/src/App.module.css
      - apps/web/src/menu/MenuPage.tsx
      - apps/web/src/menu/MenuPage.module.css
      - apps/web/src/menu/CategoryChips.tsx
      - apps/web/src/menu/MenuSection.tsx
      - apps/web/src/menu/DishCard.tsx
      - apps/web/src/menu/PhotoBox.tsx
      - apps/web/src/menu/MenuSkeleton.tsx
      - apps/web/src/menu/types.ts
    rationale: |
      Builds the approved design with the project's CSS Modules convention. Icons: none are drawn (the only icon in the design, header search, is dropped).
  - description: |
      Update the existing smoke tests that assert the placeholder heading `comp_web_app` (`App.test.tsx`, `e2e/app.spec.ts`) to the new page.
    files:
      - apps/web/src/App.test.tsx
      - apps/web/e2e/app.spec.ts
    rationale: |
      The old heading disappears when App renders the menu.
tests:
  - |
    AC1 (API, write first) `apps/api/tests/test_menu.py`, using an in-memory SQLite engine with `Base.metadata.create_all` and `app.dependency_overrides[get_session]`:
    ```python
    body = client.get("/menu").json()
    assert [c["name"] for c in body["categories"]] == ["Starters", "Mains"]
    assert body["categories"][0]["items"][0] == {
        "id": ANY, "name": "Soup", "description": "Daily soup", "price_cents": 750,
        "photo_url": "https://x/soup.jpg", "available": True,
    }
    ```
  - |
    AC1 (web) `src/menu/MenuPage.test.tsx` with `fetchMenu` mocked: sections and items render under their category.
    ```tsx
    const starters = await screen.findByRole('region', { name: 'Starters' });
    expect(within(starters).getByRole('heading', { name: 'Burrata' })).toBeInTheDocument();
    expect(within(starters).getByText('$11.50')).toBeInTheDocument();
    expect(within(starters).getByText('Creamy burrata')).toBeInTheDocument();
    expect(within(starters).getByRole('img', { name: 'Photo of Burrata' })).toBeInTheDocument();
    ```
  - |
    AC2 (API + web) API: `assert item["available"] is True` for an available row. Web: `expect(within(card).getByText('Available')).toBeInTheDocument();`
  - |
    AC3 (API + web) API: unavailable row still returned: `assert [i["available"] for i in mains["items"]] == [True, False]`. Web: `expect(within(card).getByText('Sold out')).toBeInTheDocument();` and the card is still in the document.
  - |
    AC4 (web) `expect(screen.getByRole('button', { name: 'Add Ragu to order, unavailable' })).toBeDisabled();` and `expect(screen.getByRole('button', { name: 'Add Pizza to order' })).toBeEnabled();`. API: no POST/PUT/PATCH/DELETE on `/menu`: `assert client.post("/menu").status_code == 405`.
  - |
    AC5 (API + web) API: seed `price_cents=1150`, `assert item["price_cents"] == 1150`. Unit `format.test.ts`: `expect(formatPrice(1150, 'USD')).toBe('$11.50');` and `expect(formatPrice(400, 'USD')).toBe('$4.00');`. Web: the rendered price equals the formatted API price.
  - |
    AC6 (API + web) API: request without any Authorization header or cookie returns 200: `assert client.get("/menu").status_code == 200`. Web: `fetchMenu` is called with no credentials; `expect(screen.queryByText(/sign in|log in/i)).not.toBeInTheDocument();`. Playwright `e2e/menu.spec.ts` opens `/` with route-mocked `/api/menu` and asserts the list is visible.
  - |
    AC7 (web) `expect(screen.queryByRole('button', { name: /edit|delete|mark|toggle|sold out/i })).not.toBeInTheDocument();` (the Sold out badge is text, not a control) and no `checkbox`/`switch` roles exist in the page.
  - |
    AC8 (web e2e) `e2e/menu.spec.ts` at viewport 375x667 with a mocked menu holding a long name and description:
    ```ts
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
    await expect(page.getByRole('heading', { name: 'Burrata with roasted tomatoes' })).toBeVisible();
    ```
    plus visibility of its price, description, photo and the Available badge. jsdom cannot assert layout, so this is Playwright.
  - |
    AC9 (API + web) API: a category with no items is absent: `assert "Seasonal specials" not in [c["name"] for c in body["categories"]]`. Web: with the API returning only non-empty categories, `expect(screen.queryByRole('region', { name: 'Seasonal specials' })).not.toBeInTheDocument();` and the summary reads "5 dishes in 2 categories". Also the empty state: `categories: []` shows `The menu isn't published yet` and the `Reload the menu` button refetches.
  - |
    AC10 (web) item with `photo_url: null`: `expect(within(card).getByText('No photo yet')).toBeInTheDocument(); expect(within(card).queryByRole('img')).not.toBeInTheDocument();` and an `<img>` whose load fails (`fireEvent.error`) swaps to the same text.
  - |
    States (web) loading shows `aria-busy` skeleton before the promise resolves; a rejected `fetchMenu` shows `expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load the menu");` and clicking `Try again` refetches and renders the list.
assumptions_or_open_questions:
  - |
    Restaurant Admin (the writer of menu content, prices and the available / sold out switch) does not exist in this repo (searched `apps/api/app` and `apps/web/src`; only health router, db session and a placeholder App exist). This plan creates the read side tables with the column names above; the Restaurant Admin story must write to the same tables, so the schema should be agreed with whoever owns it.
  - |
    Photos: where staff-uploaded photo files are stored and served is not defined. The plan only reads a `photo_url` string and renders it; uploading and serving is left to Restaurant Admin. Photos are assumed to be loadable by the browser from that URL (an external host would conflict with nothing in ADR-0005, which only restricts the API's own outbound calls).
  - |
    Currency is assumed USD (the prototype assumes it too; no source gives one), set by the `menu_currency` setting.
  - |
    Open deferred questions (peak customers and menu size, phone load-time target; environments, backup and monitoring; record retention) are not answered by the story. The plan returns the whole menu in one response with no pagination or caching, which is adequate for a typical restaurant menu (tens to low hundreds of items); a load-time target or large menus would need pagination or caching and is not planned here.
  - |
    The prototype links an `app.css` that is not in `apps/web/design/` (only `tokens.css` and `prototype-utils.css`). Classes the prototype uses that I could not find defined in prototype-utils.css (for example `.field-hint`, `.toast`) are not assumed; the implementer should grep prototype-utils.css and, for any class absent there, define it in `MenuPage.module.css` on tokens. The toast is not built.
  - |
    Prototype vs AC: the prototype shows an enabled "Add to order" button on available items that only shows a toast; ordering belongs to Cart & Checkout. The plan keeps the enabled button with no behaviour so AC4 (disabled only when unavailable) is testable. Reviewer may prefer to drop the button for available items until Cart & Checkout lands.
  - |
    The prototype's header search icon button is omitted (story 021 owns search); say so if you want it drawn as a disabled placeholder instead.
  - |
    Photos in the prototype are placeholder boxes with the word "Photo"; production renders the real image. No fixed size beyond the prototype's `--space-9` (96px) column is defined for phones.
decisions:
  - decision: Store prices as integer minor units (`price_cents`) and format them in the web app.
    rationale: Avoids float rounding so the displayed price is exactly what staff set (AC5).
    alternatives:
      - NUMERIC(10,2) returned as a string
      - float
    durable: true
    evidence:
      - apps/api/app/models.py
    scope: project-wide
    status: proposed
  - decision: Serve the menu from one anonymous read-only `GET /menu` that already excludes empty categories.
    rationale: Satisfies ADR-0005 and keeps filtering in one place.
    alternatives:
      - Separate categories and items endpoints joined in the browser
    durable: true
    evidence:
      - apps/api/app/routers/menu.py
    scope: api
    status: follows
    follows_adr:
      - ADR-0005
  - decision: Create tables with SQLAlchemy `create_all` rather than adding a migration tool.
    rationale: No migration dependency exists; adding Alembic is a larger cross-story choice.
    alternatives:
      - Add Alembic (new dependency)
    durable: true
    evidence:
      - apps/api/app/db.py
    scope: api
    status: proposed
  - decision: Run API tests against in-memory SQLite through a `get_session` dependency override.
    rationale: Tests run offline with no Postgres container; only portable column types are used in the models.
    alternatives:
      - Require a Postgres test container
    durable: false
    evidence: []
    scope: api
    status: proposed
  - decision: Hold the image box with `--color-surface-subtle` and show a text placeholder for a missing or failed photo.
    rationale: Required by AC10 and the imagery rule of no broken-image icon.
    alternatives: []
    durable: false
    evidence: []
    scope: web
    status: proposed
open_questions: []
estimated_points: 5
package_dependencies: []
notes: |
  ### Data & rollout

  - **Existing data**: new tables only (`menu_category`, `menu_item`); no existing rows are altered, so nothing existing can be locked out.
  - **Backfill / seed**: `uv run python -m app.seed` loads sample rows for local use; it is idempotent (does nothing when categories exist). A real deployment's content comes from Restaurant Admin.
  - **Settings**: `menu_currency` in `apps/api/app/config.py`, default `"USD"` (safe when unset). Existing `database_url` is reused.
  - **Provisioning**: the tables must exist before `/menu` is called: `create_tables()` is called from the FastAPI startup in `app/main.py` and by the seed script. PostgreSQL itself is the existing local container.
  - **Order and rollback**: deploy API (creates tables) before the web app. Rollback: drop the two tables; nothing else reads them.

  Design sources read: the approved prototype HTML and design-pack.json (one screen "Menu" with states default, loading, empty, error; no annotated elements). Tokens are loaded today nowhere in the app (`apps/web/src/main.tsx:4` imports only `./index.css`), hence the scope item. Vitest config sets CSS modules to non-scoped class names (`vite.config.ts:12`), so tests can query class names.

  ```mermaid
  flowchart TD
    main_tsx[web main.tsx] --> App[web App.tsx]
    App --> MenuPage[web menu/MenuPage.tsx]
    MenuPage --> api_ts[web menu/api.ts]
    api_ts -->|GET /menu| menu_router[api routers/menu.py]
    menu_router --> db_py[api db.py get_session]
    menu_router --> models[api models.py]
    main_py[api main.py] --> menu_router
    main_py --> health[api routers/health.py]
    classDef touched fill:#f96,color:#000
    class main_tsx,App,MenuPage,api_ts,menu_router,db_py,models,main_py touched
  ```
review_focus: |
  IN: the read-only public menu (API table, `GET /menu`, seed, web page with loading/empty/error states). OUT: Restaurant Admin writes, photo upload, search (story 021), cart / ordering and the unavailable-item cart flag (Cart & Checkout), auth. Riskiest: the schema (Restaurant Admin must adopt it), price formatting from integer cents, and the phone layout with no horizontal scroll (verified only in Playwright). Deliberate: the enabled "Add to order" button on available items has no behaviour, and the prototype's header search button is not built.
