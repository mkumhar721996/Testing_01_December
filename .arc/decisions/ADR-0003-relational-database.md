---
id: ADR-0003
category: component
title: Relational Database
status: accepted
superseded_by: null
component_id: comp_relational_database
responsibility: Persistent store for application data; runs on PostgreSQL.
kind: infrastructure
split_reason: Backing service the project uses but does not build.
rule: Application data is stored in PostgreSQL and accessed only by the Web API.
evidence:
- type: human
  ref: 'Accepted: PostgreSQL'
basis: stated
---

## Context

Kept separate because Backing service the project uses but does not build.

Grounded in the person's words ("Accepted: PostgreSQL").

## Decision

**Rule.** Application data is stored in PostgreSQL and accessed only by the Web API.

Persistent store for application data; runs on PostgreSQL.

## Alternatives considered

The draft recorded none for this component.

## Consequences

The draft recorded none for this component.

## Revisit when

The reason it is kept separate no longer holds (Backing service the project uses but does not build).

## Evidence

Basis: stated.
- human: Accepted: PostgreSQL
