# ADR Index

One line per decision — the rule, not the reasoning. Read the full ADR (`.arc/decisions/ADR-NNNN-*.md`) for context and rationale.

## Accepted — binding rules

| ADR | Category | Status | Rule |
|---|---|---|---|
| ADR-0003 | component | accepted | Application data is stored in PostgreSQL and accessed only by the Web API. |
| ADR-0004 | deployment_target | accepted | Every component runs as a locally runnable process or container with no dependency on a cloud-provider-specific service. |
| ADR-0005 | cross_cutting | accepted | The Web API exposes only endpoints that are safe for anonymous callers and calls no external third-party systems. |
| ADR-0006 | cross_cutting | accepted | The Web API may expose authenticated endpoints with sessions and roles, and may send email (first-password and password-reset links) through a standard SMTP relay. This replaces the 'anonymous only' and 'no external third-party systems' parts of ADR-0005; the small-scale assumption (hundreds of users)… |

## Proposed — not binding (assumptions awaiting a person's confirmation)

| ADR | Category | Status | Rule |
|---|---|---|---|
| ADR-0001 | component | proposed | The Web App reaches data and business logic only through the Web API. |
| ADR-0002 | component | proposed | Only the Web API reads and writes the Relational Database. |
