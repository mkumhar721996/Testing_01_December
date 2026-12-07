summary: |
  Build the defect record and its list/detail views end to end. The Web API (FastAPI + PostgreSQL, `apps/api`) gets
  tables for defects and defect history, plus minimal user / project / project-member tables as stand-ins for the
  Access epic. It also gets endpoints to create, list (free-text search plus five filters), view and edit defects,
  with the permission rules from the acceptance criteria: the reporter edits title and description, a project
  manager sets severity, priority and owner, only project members see a project's defects, and nothing deletes a
  defect. The React app (`apps/web`) gets the approved "Defect list" and "Defect detail" screens: a table with search
  and filters, a "Report defect" modal, and a split detail page with an edit form, owner/severity/priority selects and
  a history list. It also loads the design tokens, which the app does not do today. Work is TDD: API pytest
  integration tests and vitest component tests per acceptance criterion first, then the minimum code.

scope:
  - description: |
      Dependencies and migration tooling for the API. Add Alembic and a `migrations/` environment that reads
      `settings.database_url`. Add a pytest `conftest.py` that points at a throwaway PostgreSQL database
      (`TEST_DATABASE_URL`, default `postgresql+psycopg://postgres:postgres@localhost:5432/app_test`), runs
      `alembic upgrade head` once per session, truncates tables between tests, and overrides `get_session`.
    files:
      - apps/api/pyproject.toml
      - apps/api/alembic.ini
      - apps/api/migrations/env.py
      - apps/api/migrations/script.py.mako
      - apps/api/tests/conftest.py
    rationale: |
      The repo has only an engine and session factory (`apps/api/app/db.py`), no models and no migrations.
      ADR-0003 puts application data in PostgreSQL behind the API.

  - description: |
      Schema and models (migration 0001). Tables:
      `users(id, name)`, `projects(id, name)`, `project_members(project_id, user_id, role in ('manager','member'))`
      are minimal stand-ins the Access epic will own.
      `defects(id, project_id, title NOT NULL, description NOT NULL DEFAULT '', severity NOT NULL CHECK in
      (Critical, Major, Minor, Trivial), priority NULL CHECK in (High, Medium, Low), status NOT NULL DEFAULT 'New',
      reporter_id NOT NULL, assignee_id NULL, created_at, updated_at, search_vector)`.
      `search_vector` is a `GENERATED ALWAYS AS (setweight(to_tsvector('english', title), 'A') ||
      setweight(to_tsvector('english', description), 'B')) STORED` column with a GIN index. Add btree indexes on
      `(project_id, status)`, `(project_id, severity)`, `(project_id, priority)`, `(project_id, assignee_id)`,
      `(project_id, reporter_id)` and `(project_id, created_at DESC)`.
      `defect_history(id, defect_id, actor_id, at, field, old_value, new_value, text)`.
      No DELETE route exists for defects, and the FKs from `defect_history` to `defects` have no cascade.
    files:
      - apps/api/app/models.py
      - apps/api/migrations/versions/0001_defects.py
    rationale: |
      Answers the deferred search question: Postgres full-text search with a weighted, indexed, generated column
      keeps search fast as defects grow and ranks title matches above description matches (AC14). The enum values
      are fixed by CHECK constraints so exactly the AC12/AC13 choices exist.

  - description: |
      Caller identity and permissions. `app/auth.py` adds `get_current_user(x_user_id: int = Header(...), session=Depends(get_session)) -> User`
      (401 if absent or unknown) and `require_member(session, user, project_id) -> ProjectMember`, which raises 404
      for a non-member so another project's defects are neither listed nor confirmed to exist (AC16).
      `app/services/permissions.py` holds `can_edit_text(user, defect)` (the reporter only) and `can_triage(member)`
      (role is manager).
    files:
      - apps/api/app/auth.py
      - apps/api/app/services/__init__.py
      - apps/api/app/services/permissions.py
    rationale: |
      Sign-in belongs to the Access epic, but the ACs need a caller. This is a thin, replaceable seam.
      See the first open question, which concerns ADR-0005.

  - description: |
      Defect API (`app/routers/defects.py`, `app/schemas.py`, `app/services/defects.py`), registered in `app/main.py`.
      `POST /projects/{project_id}/defects` takes `{title, description?, severity, priority?}` and returns 201. Status
      is forced to New, assignee to null and reporter to the caller. A blank or whitespace-only title or a missing
      severity gives 422 and creates nothing (AC25, AC26). A history row "Reported this defect" is written.
      `GET /projects/{project_id}/defects?q=&status=&severity=&priority=&assignee=&reporter=&limit=50&offset=0`
      returns `{items, total}`. `assignee=none` filters to unassigned. `q` uses
      `websearch_to_tsquery('english', :q)` against `search_vector` ordered by `ts_rank` desc, then `id` desc, and
      also matches the key (`DEF-221`) exactly. Without `q` the order is `created_at` desc. Filters are ANDed and
      always scoped to `project_id`.
      `GET /defects/{id}` returns the defect with `key` (`DEF-<id>`), reporter and assignee as `{id, name}`, the
      viewer's `permissions {can_edit_text, can_triage}` and `history` newest first. 404 for a non-member.
      `PATCH /defects/{id}` with any of title, description, severity, priority, assignee_id. title and description
      require the reporter (any status, AC18). severity, priority and assignee_id require a manager. Any forbidden
      field gives 403 and the whole request is rejected with no change (AC21 to AC24). The assignee must be a member
      of the project (422 otherwise), and null clears it. Each changed field adds a `defect_history` row (AC19).
      Status is not accepted (Defect Lifecycle epic). There is no DELETE route, so `DELETE /defects/{id}` returns 405
      and the defect stays (AC17).
      `GET /meta/defect-options` returns `{severities:[Critical,Major,Minor,Trivial], priorities:[High,Medium,Low]}`
      so the UI and API share one source (AC12, AC13).
      `GET /projects` (the caller's projects) and `GET /projects/{id}/members` (for the owner select and the
      owner/reporter filters).
    files:
      - apps/api/app/main.py
      - apps/api/app/schemas.py
      - apps/api/app/routers/defects.py
      - apps/api/app/routers/projects.py
      - apps/api/app/routers/meta.py
      - apps/api/app/services/defects.py
    rationale: |
      Implements every AC server-side. Permission checks run before any write, so a rejected PATCH leaves the row
      untouched. A single list query serves search and the five filters, so the GIN and btree indexes apply.

  - description: |
      Member removal behaviour (AC20). `services/memberships.py` adds
      `remove_member(session, project_id: int, user_id: int, actor_id: int) -> None`. In one transaction it deletes
      the `project_members` row, sets `assignee_id = NULL` on that project's defects owned by the user, and writes a
      history row "<name> removed from the project; owner cleared" for each. No HTTP endpoint is added, because
      managing membership is the Access epic's. It calls this function.
    files:
      - apps/api/app/services/memberships.py
    rationale: |
      Keeps the invariant "an owner is always a current member" in the defect domain, whichever epic triggers the removal.

  - description: |
      Load the design system in the app, once. `main.tsx` imports `../design/tokens.css` and
      `../design/prototype-utils.css` before `./index.css`. The latter defines every class the prototype uses
      (`.page`, `.page-header`, `.toolbar`, `.table-wrap`, `.table`, `.badge-*`, `.field`, `.input`, `.select`,
      `.textarea`, `.modal`, `.backdrop`, `.alert-*`, `.empty-state`, `.skeleton`, `.avatar`, `.toast`, `.split`,
      `.card`, `.stack`, `.cluster`). Copy `design/icons.svg` to `public/icons.svg` and reference it as
      `<use href="/icons.svg#i-plus"/>`. Drop the hard-coded `system-ui` font in `index.css` so the token fonts apply.
      Add `AppShell.tsx` and `AppShell.module.css` as the sidebar app shell from `design/app-shell.html`: Overview,
      Boards (`aria-current="page"` while on defects), My tasks and Settings, with header Search/Alerts/avatar.
      `<main class="app-content">` is the single content landmark. The shell's `.app-*` rules were not found in any
      stylesheet under `design/`, so they are ported from the inline `<style>` of `app-shell.html`, token-only.
    files:
      - apps/web/src/main.tsx
      - apps/web/src/index.css
      - apps/web/public/icons.svg
      - apps/web/src/AppShell.tsx
      - apps/web/src/AppShell.module.css
    rationale: |
      Today the app imports no tokens (`main.tsx` imports only `./index.css`, which is `body{margin:0;font-family:system-ui}`).

  - description: |
      API client and routing. `src/api/types.ts` and `src/api/client.ts` expose `listDefects(projectId, params)`,
      `getDefect(id)`, `createDefect`, `patchDefect`, `getMembers`, `getDefectOptions`. Every call sends
      `X-User-Id` from `localStorage['userId']`, falling back to `import.meta.env.VITE_DEV_USER_ID`. A non-2xx response
      throws `ApiError{status, detail}`. Add `react-router-dom`. `App.tsx` routes `/projects/:projectId/defects`
      (list) and `/defects/:defectId` (detail) inside `AppShell`, and `/` redirects to the first project's list.
    files:
      - apps/web/src/api/types.ts
      - apps/web/src/api/client.ts
      - apps/web/src/App.tsx
      - apps/web/package.json
    rationale: |
      ADR-0003 says the browser reaches data only through the Web API.

  - description: |
      Defect list screen ("Defect list", page template `table`), `features/defects/DefectListPage.tsx` with
      `DefectListPage.module.css`. It has an `<h1>` "Defects" and the project name, plus a `.page-actions` "Report
      defect" button (icon `plus`, `aria-hidden`). A `.toolbar` search form (`role="search"`, label "Search
      defects", hint "Searches only projects you are a member of") sits over Status, Severity, Priority, Owner
      (includes "Unassigned") and Reporter selects. Search is debounced and the selects apply immediately.
      A live count (`aria-live="polite"`) sits over a `.table-wrap > .table` with columns Key (mono), Title (link to
      the detail view), Status badge (`badge-info`, `-primary`, `-success`, plain), Severity badge (Critical
      `badge-danger`, Major `badge-warning`, Minor `badge-info`, Trivial plain), Priority ("Not set" when null) and
      Owner (`.avatar` initials plus name, or "Unassigned" in `--color-fg-muted`).
      States: loading (five `.skeleton` rows at `--control-height-md`, "Loading defects…", `aria-busy`); empty ("No
      defects reported yet" with a Report defect button); no-results ("No defects match" with "Clear search and
      filters"); error (`.alert-danger` "We couldn’t load the defects" with "Try again").
      Tokens: `--space-*`, `--density-gap`, `--density-padding`, `--density-row-height`, `--control-height-md`,
      `--color-fg-muted`, `--color-primary-text`, `--font-family-mono`, `--font-size-sm`, `--font-weight-medium`.
      Row title link uses `.row-link` rules ported from the prototype's `<style>`. The filters grid
      `repeat(auto-fit, minmax(140px, 1fr))` has a raw 140px that no token covers (see open questions).
    files:
      - apps/web/src/features/defects/DefectListPage.tsx
      - apps/web/src/features/defects/DefectListPage.module.css
      - apps/web/src/features/defects/DefectBadges.tsx
      - apps/web/src/features/defects/PersonCell.tsx
    rationale: |
      Covers AC1, 3, 5, 12–16, 27 in the UI. Options for the selects come from the API, not hard-coded.

  - description: |
      "Report a defect" modal (`CreateDefectModal.tsx`; `role="dialog"`, `aria-modal`, focus moves in and returns on
      close, Escape closes). Fields: Title (required), Description (optional), Severity (required, placeholder
      "Choose severity", options from `/meta/defect-options`), Priority (optional). The note reads "Reporter: <you>.
      Status starts as New and the owner as Unassigned until a project manager assigns it." Submit validates
      client-side: `.field-error` "Enter a title so people can recognise this defect." and "Choose a severity.",
      with `aria-invalid` and focus on the first bad field. On submit the button reads "Reporting…" and is disabled.
      On success the modal closes, the list reloads and a toast reads "DEF-n reported. Status New, owner unassigned."
      A server 422 or 5xx shows an `.alert-danger` in the modal.
    files:
      - apps/web/src/features/defects/CreateDefectModal.tsx
      - apps/web/src/features/defects/CreateDefectModal.module.css
      - apps/web/src/components/Toast.tsx
    rationale: |
      Covers AC1, 2, 4, 25, 26, 27 in the UI.

  - description: |
      Defect detail screen ("Defect detail", page template `split`), `features/defects/DefectDetailPage.tsx`.
      The header has "Back to defects", the mono key "DEF-n in <project>", the `<h1>` title, and "Delete defect"
      (icon `trash`) which opens a modal "Defects can’t be deleted … closed, not removed" with "Back to defect"
      and calls no API. A role note `.alert-info`, an `.alert-success` "This defect is resolved. The reporter can
      still update its description." when the status is Resolved, and an `.alert-warning` after member removal
      (derived from the latest history row) all show.
      Left card "Details": Status badge (read only), Severity, Priority and Owner. These are `<select>`s when
      `permissions.can_triage`, otherwise read-only values with the hint "Only a project manager can change this."
      Owner shows "Unassigned" plus current members. A change saves immediately via PATCH, refocuses the control and
      toasts "Severity set to Major". Reporter shows an avatar.
      Right: a "Title and description" `.card` that is a form with "Save changes" when `can_edit_text`, otherwise
      read-only text with "Only the reporter can change the title and description." Below it a "History" `.card`
      with `.history` rows ("6 Dec, Priya Nair" over the text). Dates are relative within a week and absolute ("12
      Dec") after that.
      States: loading (skeleton), error (alert plus retry), 404 ("We couldn’t find this defect"), and a save error
      shown next to the field in `.field-error`, with the previous values kept. UI permissions mirror the API's
      `permissions` object and are never inferred from role names client-side.
    files:
      - apps/web/src/features/defects/DefectDetailPage.tsx
      - apps/web/src/features/defects/DefectDetailPage.module.css
      - apps/web/src/features/defects/DeleteNoticeModal.tsx
      - apps/web/src/features/defects/HistoryList.tsx
      - apps/web/src/lib/formatDate.ts
    rationale: |
      Covers AC6–11, 17–24 in the UI. Tokens: `--font-size-xl`, `--space-1`, `--density-gap`, `--color-border`, `--border-width`.

  - description: |
      Documentation of the new settings and local run steps in `apps/api/README.md`: `DATABASE_URL`,
      `TEST_DATABASE_URL`, `alembic upgrade head`, and the `X-User-Id` stand-in.
    files:
      - apps/api/README.md
    rationale: |
      New env var and migration step.

tests:
  - |
    API, `apps/api/tests/test_defect_create.py` (AC1 to 4, 25 to 27). Write first. Fixtures: `project`, `manager`
    (Marcus), `reporter` (Priya, member), `outsider`.
    ```python
    def test_member_creates_defect_and_it_is_listed(client, project, reporter):  # AC1
        r = client.post(f"/projects/{project.id}/defects", headers=h(reporter),
                        json={"title": "Crash", "description": "d", "severity": "Major", "priority": "High"})
        assert r.status_code == 201
        items = client.get(f"/projects/{project.id}/defects", headers=h(reporter)).json()["items"]
        assert [i["title"] for i in items] == ["Crash"]

    def test_new_defect_is_new_unassigned_with_reporter(...):  # AC2, 3, 4
        body = create(...).json()
        assert body["status"] == "New" and body["assignee"] is None
        assert body["reporter"]["id"] == reporter.id

    @pytest.mark.parametrize("payload", [{"title": "  ", "severity": "Minor"}, {"title": "x"}])
    def test_invalid_create_is_rejected(...):  # AC25, 26
        assert r.status_code == 422
        assert client.get(list_url, headers=h(reporter)).json()["total"] == 0

    def test_title_and_severity_only_is_enough(...):  # AC27
        assert create({"title": "T", "severity": "Trivial"}).status_code == 201
    ```
  - |
    API, `tests/test_defect_list.py` (AC5, 14, 15, 16). Write first.
    ```python
    def test_list_items_show_status_severity_owner(...):  # AC5
        item = items[0]
        assert {"status", "severity", "assignee"} <= item.keys()

    def test_search_matches_description_only(...):  # AC14
        d = make_defect(title="Refund webhook", description="gateway timeout retries")
        got = client.get(url, params={"q": "timeout"}, headers=h(member)).json()["items"]
        assert [i["id"] for i in got] == [d.id]

    @pytest.mark.parametrize("field,value", [("status","Resolved"),("severity","Critical"),
        ("priority","Low"),("assignee",None),("reporter",None)])
    def test_filter_returns_only_matching(...):  # AC15, one filter at a time
        assert all(i[field_key] == expected for i in got) and 0 < len(got) < total_seeded

    def test_other_project_is_not_searchable(...):  # AC16
        assert client.get(f"/projects/{other.id}/defects", params={"q": "ledger"}, headers=h(member)).status_code == 404
        assert client.get(f"/projects/{mine.id}/defects", params={"q": "ledger"}, headers=h(member)).json()["items"] == []
    ```
    Also assert that title matches rank above description-only matches, and that `EXPLAIN` on the search query uses
    `ix_defects_search_vector` (GIN) once the table holds enough seeded rows (guards the "stays fast" question).
  - |
    API, `tests/test_defect_detail_and_edit.py` (AC6 to 11, 18, 19, 21 to 24). Write first.
    ```python
    def test_detail_shows_core_fields(...):  # AC6
        assert body.keys() >= {"title","description","priority","reporter","status","severity","assignee","history"}

    def test_reporter_saves_title_and_description(...):  # AC7
        r = client.patch(url, headers=h(reporter), json={"title": "New", "description": "Newer"})
        assert r.status_code == 200 and get().json()["title"] == "New"

    def test_manager_sets_severity_priority(...):  # AC8, 9
        assert client.patch(url, headers=h(manager), json={"severity": "Critical"}).status_code == 200
        assert get()["severity"] == "Critical"

    def test_manager_assigns_then_reassigns(...):  # AC10, 11
        patch(manager, {"assignee_id": leila.id}); assert get()["assignee"]["id"] == leila.id
        patch(manager, {"assignee_id": tomas.id}); assert get()["assignee"]["id"] == tomas.id

    def test_reporter_edits_description_of_resolved_defect(...):  # AC18
        set_status(defect, "Resolved")  # direct DB write, status transitions are another epic
        assert patch(reporter, {"description": "More"}).status_code == 200

    def test_title_change_listed_in_history(...):  # AC19
        assert any("title" in h["text"].lower() and "Old" in h["text"] and "New" in h["text"] for h in get()["history"])

    def test_non_reporter_cannot_change_title(...):  # AC21
        assert patch(member, {"title": "Hijack"}).status_code == 403 and get()["title"] == before

    @pytest.mark.parametrize("field,value", [("severity","Trivial"),("priority","Low")])
    def test_reporter_non_manager_cannot_triage(...):  # AC22, 23
        assert patch(reporter, {field: value}).status_code == 403 and get()[field] == before

    def test_non_manager_cannot_assign(...):  # AC24
        assert patch(member, {"assignee_id": leila.id}).status_code == 403 and get()["assignee"] == before
    ```
    Also: a non-member assignee gives 422, and a PATCH mixing an allowed and a forbidden field changes neither.
  - |
    API, `tests/test_defect_options_and_delete.py` (AC12, 13, 17).
    ```python
    def test_severity_and_priority_choices_are_exact(...):  # AC12, 13
        o = client.get("/meta/defect-options", headers=h(member)).json()
        assert o["severities"] == ["Critical", "Major", "Minor", "Trivial"]
        assert o["priorities"] == ["High", "Medium", "Low"]
        assert client.post(url, headers=h(member), json={"title": "x", "severity": "Blocker"}).status_code == 422

    def test_defect_cannot_be_deleted(...):  # AC17
        assert client.delete(f"/defects/{d.id}", headers=h(manager)).status_code == 405
        assert client.get(f"/defects/{d.id}", headers=h(manager)).status_code == 200
        assert d.id in [i["id"] for i in client.get(list_url, headers=h(manager)).json()["items"]]
    ```
  - |
    API, `tests/test_member_removal.py` (AC20).
    ```python
    def test_removing_owner_clears_assignment(session, defect_assigned_to_leila, project, manager):
        remove_member(session, project.id, leila.id, actor_id=manager.id)
        d = client.get(f"/defects/{defect_assigned_to_leila.id}", headers=h(manager)).json()
        assert d["assignee"] is None
        assert any("removed from the project" in e["text"] for e in d["history"])
    ```
    Also: defects owned by other members are unchanged.
  - |
    API migration, `tests/test_migration.py`. This is the first schema, so there is no pre-existing data. Check that
    `alembic upgrade head` followed by `downgrade base` and `upgrade head` again succeeds, and that the CHECK
    constraints reject `severity='Blocker'` and `priority='Urgent'` at the database level.
  - |
    Web, `src/features/defects/DefectListPage.test.tsx`, vitest with `fetch` stubbed (AC1, 3, 5, 12 to 16, 27).
    ```tsx
    expect(await screen.findByRole('link', { name: 'Refund webhook is sent twice' })).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /DEF-221/ });
    expect(within(row).getByText('Unassigned')).toBeInTheDocument();      // AC3
    expect(within(row).getByText('Minor')).toBeInTheDocument();           // AC5
    await user.type(screen.getByRole('searchbox', { name: 'Search defects' }), 'timeout');
    expect(fetchMock).toHaveBeenLastCalledWith(expect.stringContaining('q=timeout'), expect.anything());  // AC14
    await user.selectOptions(screen.getByLabelText('Severity'), 'Critical');
    expect(fetchMock).toHaveBeenLastCalledWith(expect.stringContaining('severity=Critical'), expect.anything()); // AC15
    expect(within(screen.getByLabelText('Severity')).getAllByRole('option').map(o => o.textContent))
      .toEqual(['All severities', 'Critical', 'Major', 'Minor', 'Trivial']);  // AC12
    ```
    States: skeleton while loading (`aria-busy`), "No defects reported yet", "No defects match" with a Clear action
    that resets the query, and the error alert whose "Try again" refetches. `@testing-library/user-event` is a new
    dev dependency.
  - |
    Web, `CreateDefectModal.test.tsx` (AC1, 2, 4, 25 to 27).
    ```tsx
    await user.click(screen.getByRole('button', { name: 'Report defect' }));   // submit with empty form
    expect(screen.getByText('Enter a title so people can recognise this defect.')).toBeVisible();   // AC25
    expect(screen.getByText('Choose a severity.')).toBeVisible();                                    // AC26
    expect(postMock).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText('Title'), 'Crash');
    await user.selectOptions(screen.getByLabelText('Severity'), 'Minor');
    await user.click(screen.getByRole('button', { name: 'Report defect' }));                          // AC27
    expect(postMock).toHaveBeenCalledWith(expect.objectContaining({ title: 'Crash', severity: 'Minor' }));
    expect(await screen.findByText('DEF-222 reported. Status New, owner unassigned.')).toBeInTheDocument(); // AC2, 4
    ```
  - |
    Web, `DefectDetailPage.test.tsx` (AC6 to 11, 17 to 24).
    ```tsx
    // manager (permissions.can_triage = true, can_edit_text = false)
    await user.selectOptions(await screen.findByLabelText('Severity'), 'Critical');
    expect(patchMock).toHaveBeenCalledWith(7, { severity: 'Critical' });                              // AC8
    expect(await screen.findByText('Severity set to Critical')).toBeInTheDocument();
    // owner options are 'Unassigned' plus the project members only                                   // AC10, 11
    // reporter (can_edit_text = true, can_triage = false)
    expect(screen.queryByRole('combobox', { name: 'Severity' })).not.toBeInTheDocument();             // AC22, 23
    expect(screen.getAllByText('Only a project manager can change this.')).toHaveLength(3);           // AC24
    await user.clear(screen.getByLabelText('Title')); await user.type(screen.getByLabelText('Title'), 'New');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'New' })).toBeInTheDocument();        // AC7
    // read-only member
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();                                 // AC21
    // resolved defect still editable by reporter                                                     // AC18
    expect(screen.getByLabelText('Description')).toBeEnabled();
    // history                                                                                         // AC19
    expect(screen.getByText(/Changed the title from "Old" to "New"/)).toBeInTheDocument();
    // delete
    await user.click(screen.getByRole('button', { name: 'Delete defect' }));
    expect(screen.getByRole('dialog', { name: 'Defects can’t be deleted' })).toBeInTheDocument();
    expect(deleteMock).not.toHaveBeenCalled();                                                         // AC17
    ```
    Also check: blank-title save shows `.field-error` and makes no request, a save failure keeps the old values
    visible, and the unassigned-after-removal warning shows (AC20).
  - |
    Web, `AppShell.test.tsx` and the design wiring. Boards carries `aria-current="page"`, exactly one `<h1>` is
    rendered per route, and `main.tsx` imports `tokens.css`. Extend `e2e/app.spec.ts` (Playwright) with one
    happy path: report a defect, find it by searching a description word, open it, change its title as the reporter.

assumptions_or_open_questions:
  - |
    Scale is unknown. The deferred project-wide questions on scale (EPIC-002, CHORE-015) are still open, so the plan
    assumes roughly tens of projects and up to about 100k defects per project. It uses indexed Postgres full-text search
    plus `limit/offset` paging (default 50) and no search service. That fits ADR-0004 and ADR-0005 and is revisited
    if the answer is much larger.
  - |
    Environments, hosting and backup (CHORE-015) are not answered. The plan assumes local PostgreSQL in a container
    as in ADR-0004. Automated tests need a reachable PostgreSQL (`TEST_DATABASE_URL`). If the CI or sandbox running
    `pytest` has no Postgres, the API tests will error at setup, and this must be provisioned before implementation.
  - |
    Users, projects and memberships do not exist in the repo (no models, no routes). The minimal `users`, `projects` and
    `project_members` tables here are stand-ins. The Access epic should take ownership, and its migration may replace
    them. Seed data for local use is not planned. Tests create their own rows.
  - |
    Defect status values New, In progress, Resolved and Closed appear in the prototype's filters, but transitions
    belong to the Defect Lifecycle epic. This plan only stores `status` (default New), shows it and filters on it.
    Tests set Resolved directly in the database.
  - |
    The story and prototype say "project", while the UI guidelines' brand wording says use "board" (not project).
    The plan follows the story and prototype ("project"), with defects reached under the Boards nav section as the
    prototype does.
  - |
    The prototype's search input also matches the defect key (`DEF-221`). The plan keeps that. The story only
    requires title and description.
  - |
    A manager who is not the reporter cannot edit the title or description (AC21 and the prototype's role notes say
    only the reporter can). A manager who is also the reporter can do everything except status.
  - |
    The prototype's `.filters` grid (`minmax(140px, 1fr)`) and the `.modal` width (`min(100% - var(--space-4), var(--container-sm))`)
    use a raw 140px that no token covers. The plan uses `--container-sm`-based widths and `--space-10` multiples as
    the nearest tokens, and a designer should confirm.
  - |
    Advisory design review items: the list's title links at phone width are under 36px tall, and the page content
    is not inside a landmark. The plan puts content inside `<main>` and gives `.row-link` `min-height: var(--control-height-md)`, since the
    whole row is the tap target in dense tables.
  - |
    The design-system `.app-*` shell classes are only defined inline in `design/app-shell.html`, so `AppShell.module.css`
    ports them. Search, Alerts and the avatar in the shell header are non-functional placeholders in this story.

open_questions:
  - question: |
      How does the API know who is calling until the Access epic delivers sign-in, given ADR-0005 says endpoints must be safe for anonymous callers?
    options:
      - Temporary X-User-Id header dependency, replaced by real sign-in later
      - Wait for the Access epic's sign-in before building this story
      - Treat every caller as a seeded manager (no per-user checks)
    recommendation: Temporary X-User-Id header dependency, replaced by real sign-in later
    rationale: |
      The ACs (membership scoping, reporter-only edits, manager-only triage) cannot be met for anonymous callers, so
      they conflict with ADR-0005 as worded. The header is trivially spoofable, so it is only acceptable pre-release.
      `app/auth.py` isolates it to one dependency. Without this the story cannot be built or tested.
    durable: true
    deviates_adr: [ADR-0005]

decisions:
  - decision: Use PostgreSQL full-text search on a generated weighted tsvector column with a GIN index for defect search.
    rationale: |
      Answers the deferred search question. It needs no extra service, ranks title above description, matches word
      forms (`timeout`, `timeouts`), and stays fast through the index. It runs inside the database ADR-0003 mandates.
    alternatives:
      - ILIKE '%term%' scans (no index, slow as defects grow)
      - pg_trgm trigram index (typo tolerance, but weaker ranking and an extension to provision)
      - External search engine (violates ADR-0004/0005 spirit, more to run)
    durable: true
    evidence:
      - apps/api/migrations/versions/0001_defects.py
      - apps/api/app/services/defects.py
    scope: api
    status: follows
    follows_adr: [ADR-0003]
  - decision: Return 404 rather than 403 when a user requests a project or defect they are not a member of.
    rationale: |
      AC16 says the defect "is not listed". 404 also avoids confirming that another project's defect exists.
    alternatives:
      - 403 Forbidden (reveals existence)
    durable: true
    evidence:
      - apps/api/app/auth.py
    scope: api
    status: proposed
  - decision: Reject a whole PATCH with 403 and no change when any field in it is outside the caller's rights.
    rationale: |
      AC21 to AC24 require the previous value to remain. All-or-nothing avoids partial saves the person did not expect.
    alternatives:
      - Silently ignore forbidden fields (hides the failure)
      - Apply the allowed fields and report the rest
    durable: false
    evidence: []
    scope: api
    status: proposed
  - decision: Defects are never deleted. No DELETE route exists and history rows have no cascading foreign key.
    rationale: Scope says "defects are closed, never deleted". The detail page's "Delete defect" button only explains this, as the prototype does.
    alternatives:
      - Soft-delete flag (still implies deletion)
    durable: true
    evidence:
      - apps/api/app/routers/defects.py
    scope: api
    status: proposed
  - decision: Send the permissions the viewer has in the defect response (`permissions.can_edit_text`, `permissions.can_triage`) and have the UI render from them.
    rationale: Keeps the role rules in one place (the API), so the web app never duplicates them.
    alternatives:
      - Client derives rights from the member role and reporter id
    durable: true
    evidence:
      - apps/api/app/services/permissions.py
    scope: project-wide
    status: proposed
  - decision: Manage schema with Alembic migrations, and run API integration tests against a real PostgreSQL database.
    rationale: Generated tsvector columns and CHECK constraints are Postgres features that a SQLite substitute cannot verify.
    alternatives:
      - SQLAlchemy create_all in tests (skips the migration)
      - SQLite in tests (no full-text search)
    durable: true
    evidence:
      - apps/api/tests/conftest.py
    scope: api
    status: follows
    follows_adr: [ADR-0003]
  - decision: Add react-router-dom for the list and detail routes and @testing-library/user-event for interaction tests.
    rationale: Two linkable screens need URLs. user-event gives realistic typing and select events for the filter and form tests.
    alternatives:
      - State-based view switching (no deep links)
      - fireEvent only
    durable: true
    evidence:
      - apps/web/package.json
    scope: web
    status: proposed

estimated_points: 8

package_dependencies:
  - name: alembic
    version: ">=1.13"
    ecosystem: pip
    rationale: Versioned schema migrations for the defect tables, generated search column and constraints.
    component_id: comp_web_api
  - name: react-router-dom
    version: "^7.0.0"
    ecosystem: npm
    rationale: Routes for the defect list and defect detail screens.
    component_id: comp_web_app
  - name: "@testing-library/user-event"
    version: "^14.5.0"
    ecosystem: npm
    rationale: Typing, select and click interactions in the list, modal and detail component tests.
    component_id: comp_web_app

notes: |
  ### Data & rollout
  - **Existing data**: None exists. Migration 0001 creates the first tables (`apps/api/migrations/versions/0001_defects.py`), so no rows are altered. `tests/test_migration.py` checks upgrade, downgrade and re-upgrade, and the CHECK constraints.
  - **Backfill / seed**: None needed. No seed data is planned. Users, projects and memberships come from the Access epic (or test fixtures).
  - **Settings**: `DATABASE_URL` (already read in `apps/api/app/config.py`, default `postgresql+psycopg://postgres:postgres@localhost:5432/app`) and the new test-only `TEST_DATABASE_URL`, both documented in `apps/api/README.md`. Web: optional `VITE_DEV_USER_ID` for local use until sign-in exists.
  - **Provisioning**: a reachable PostgreSQL instance (local container, ADR-0004) and `alembic upgrade head` run before the API starts.
  - **Order and rollback**: migrate, then deploy API, then web. Roll back with `alembic downgrade base`, which only drops this story's tables, since nothing else uses them yet.

  Ordering: write the API tests and the migration first (red), then services and routes, then the web tests, then components.
  Nothing under `.github/workflows/**` is touched, so `deferred_by_restriction` is empty. If CI needs a Postgres service for the new API tests, that workflow change is a follow-up for someone with wider access.

  Design source read: `TESTING-01ST-DEC-STORY-016-design-handoff.html` (screens "Defect list" and "Defect detail", states default, loading, empty, no-results, error, and detail modes manager, reporter, member, resolved, unassigned) and `design/prototype-utils.css`, which defines every class named above. `design-pack.json` has no annotated elements, so the HTML is the only record of the design. The prototype's seed data (Payments API, Priya Nair and so on) is sample data and is not carried into production code.

  ```mermaid
  flowchart TD
    main[main.tsx] --> App[App.tsx]
    App --> Shell[AppShell]
    Shell --> List[DefectListPage]
    Shell --> Detail[DefectDetailPage]
    List --> Create[CreateDefectModal]
    List --> Client[api/client.ts]
    Detail --> Client
    Client -->|HTTP| Router[routers/defects.py]
    Router --> Auth[auth.py]
    Router --> Svc[services/defects.py]
    Svc --> Perm[services/permissions.py]
    Svc --> Models[models.py]
    Mem[services/memberships.py] --> Models
    Models --> DB[(PostgreSQL)]
    Existing[app/db.py get_session] --> Router
    classDef touched fill:#f96,color:#000
    class main,App,Shell,List,Detail,Create,Client,Router,Auth,Svc,Perm,Models,Mem touched
  ```

review_focus: |
  IN: defect record, list/detail views, create/edit/search/filter, history and permission rules, plus the minimal user/project/member stand-in tables.
  OUT: status transitions, sign-in and roles, how people join projects, import, and deletion. The riskiest areas are the PATCH permission checks (all-or-nothing, 403) and the project-membership scoping on every read path (404 for non-members), plus the `X-User-Id` stand-in, which deliberately departs from ADR-0005 pending an answer to the open question. The "Delete defect" button is intentionally only an explanation modal, and search ranking and the GIN index are deliberate answers to the deferred search question.
