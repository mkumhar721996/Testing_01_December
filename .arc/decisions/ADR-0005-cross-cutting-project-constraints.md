---
id: ADR-0005
category: cross_cutting
title: 'Cross-cutting: Project constraints'
status: accepted
superseded_by: null
component_id: null
rule: The Web API exposes only endpoints that are safe for anonymous callers and calls
  no external third-party systems.
decision: '- No sign-in: users are anonymous and the Web API has no authentication
  yet.

  - No third-party integrations: the system calls no external APIs.

  - Small scale: expected load is hundreds of users.'
evidence:
- type: human
  ref: 'Accepted: No sign-in for now'
- type: human
  ref: 'Accepted: No integrations, small scale (hundreds of users)'
basis: stated
---

## Context

Grounded in the person's words ("Accepted: No sign-in for now"), the person's words ("Accepted: No integrations, small scale (hundreds of users)").

## Decision

**Rule.** The Web API exposes only endpoints that are safe for anonymous callers and calls no external third-party systems.

- No sign-in: users are anonymous and the Web API has no authentication yet.
- No third-party integrations: the system calls no external APIs.
- Small scale: expected load is hundreds of users.

## Revisit when

What this decision rests on, named under Evidence, changes.

## Evidence

Basis: stated.
- human: Accepted: No sign-in for now
- human: Accepted: No integrations, small scale (hundreds of users)
