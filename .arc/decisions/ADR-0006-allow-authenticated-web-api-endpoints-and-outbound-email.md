---
id: ADR-0006
category: cross_cutting
title: Allow authenticated Web API endpoints and outbound email, superseding ADR-0005's
  anonymous-only rule
status: accepted
superseded_by: null
component_id: null
rule: The Web API may expose authenticated endpoints with sessions and roles, and
  may send email (first-password and password-reset links) through a standard SMTP
  relay. This replaces the 'anonymous only' and 'no external third-party systems'
  parts of ADR-0005; the small-scale assumption (hundreds of users) stays.
decision: The Web API may expose authenticated endpoints with sessions and roles,
  and may send email (first-password and password-reset links) through a standard
  SMTP relay. This replaces the 'anonymous only' and 'no external third-party systems'
  parts of ADR-0005; the small-scale assumption (hundreds of users) stays.
evidence:
- type: note
  ref: TESTING-01ST-DEC-STORY-067
- type: note
  ref: TESTING-01ST-DEC-STORY-068
- type: note
  ref: TESTING-01ST-DEC-STORY-072
- type: note
  ref: ADR-0005
- type: note
  ref: ADR-0004
- type: note
  ref: apps/api/app/routers/health.py
- type: note
  ref: apps/api/app/db.py
- type: note
  ref: 'usr_664163e8e635''s answer: stories need sign-in, sessions and emailed links'
contested: true
alternatives:
- option: 'Allow authentication but no outbound email: cannot deliver the emailed
    first-password link in STORY-072 or any reset flow.'
- option: 'Keep ADR-0005 and stay anonymous: STORY-067, 068 and 072 cannot be built.'
decided_by_work_item: TESTING-01ST-DEC-CHORE-073
decided_by_run: run_4bcac45bbd70
---

## The decision to make

May the Web API expose authenticated (non-anonymous) endpoints and send emails (password reset, first-password links), given ADR-0005?

## Why it is needed

STORY-068 and STORY-072 need sign-in, sessions and emailed links; ADR-0005 says the API exposes only endpoints safe for anonymous callers and calls no external third-party systems.

## Context

ADR-0005 (from "No sign-in for now" and "No integrations") limits the Web API to anonymous-safe endpoints and no external calls. STORY-067, STORY-068 and STORY-072 need sign-in, sessions, roles, and emailed first-password and reset links. The API has no auth module today: only app/routers/health.py exists and db.py is the only API file that matches auth/session/email terms. ADR-0004 still requires everything to run locally with no cloud-provider-specific service, and ADR-0003 keeps data behind the Web API.

## Options

### Allow authentication and SMTP email, superseding ADR-0005 in part (recommended)

Cost: New auth module, user/session tables, SMTP config and a local mail catcher; moderate effort

Pros:
- Unblocks STORY-067, 068 and 072 directly
- Keeps the existing architecture: auth lives in the Web API, data in PostgreSQL
- Generic SMTP stays local-runnable, consistent with ADR-0004

Cons:
- Adds security-sensitive code (password hashing, sessions, reset tokens) the team must own and test
- Adds an outbound dependency and delivery failures to handle

### Allow authentication but no outbound email

Cost: Lower infrastructure, but STORY-072 must be rewritten

Pros:
- Keeps ADR-0005's no-external-calls rule
- No mail infrastructure

Cons:
- Cannot deliver the emailed first-password link in STORY-072 or any reset flow
- Admins would have to hand out passwords or links out of band, which is weaker security

### Keep ADR-0005 and stay anonymous

Cost: No build cost, but the stories are dropped or deferred

Pros:
- No new security surface
- No change to current ADRs

Cons:
- STORY-067, 068 and 072 cannot be built; role-based access is impossible

## Decision

The Web API may expose authenticated endpoints with sessions and roles, and may send email (first-password and password-reset links) through a standard SMTP relay. This replaces the 'anonymous only' and 'no external third-party systems' parts of ADR-0005; the small-scale assumption (hundreds of users) stays.

## Outcome

Adopted

## Rationale

The stories cannot be delivered under ADR-0005, and the person has answered that sign-in, sessions and emailed links are needed. Keeping the SMTP integration generic and configurable keeps ADR-0004 (local, no cloud-specific service) intact.

## Alternatives considered

- Allow authentication but no outbound email: cannot deliver the emailed first-password link in STORY-072 or any reset flow.
- Keep ADR-0005 and stay anonymous: STORY-067, 068 and 072 cannot be built.

## Evidence

- TESTING-01ST-DEC-STORY-067
- TESTING-01ST-DEC-STORY-068
- TESTING-01ST-DEC-STORY-072
- ADR-0005
- ADR-0004
- apps/api/app/routers/health.py
- apps/api/app/db.py
- usr_664163e8e635's answer: stories need sign-in, sessions and emailed links
