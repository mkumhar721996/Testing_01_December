---
id: ADR-0004
category: deployment_target
title: 'Deployment target: Runs locally or in a dev-only environment; no cloud provider'
status: accepted
superseded_by: null
component_id: null
rule: Every component runs as a locally runnable process or container with no dependency
  on a cloud-provider-specific service.
decision: Runs locally or in a dev-only environment; no cloud provider, region or
  production topology chosen yet.
evidence:
- type: human
  ref: "Not chosen yet \u2014 run locally or dev-only for now"
basis: stated
---

## Context

Grounded in the person's words ("Not chosen yet — run locally or dev-only for now").

## Decision

**Rule.** Every component runs as a locally runnable process or container with no dependency on a cloud-provider-specific service.

Runs locally or in a dev-only environment; no cloud provider, region or production topology chosen yet.

## Revisit when

The deployment target or its hosting constraints change.

## Evidence

Basis: stated.
- human: Not chosen yet — run locally or dev-only for now
