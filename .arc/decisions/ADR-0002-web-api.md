---
id: ADR-0002
category: component
title: Web API
status: proposed
superseded_by: null
component_id: comp_web_api
responsibility: 'Serves the Web App: business logic, validation and persistence of
  application data.'
kind: api_service
split_reason: Server-side runtime that owns business logic and is the only writer
  of the database.
talks_to:
- component_id: comp_relational_database
  interaction: sync
  evidence: want to create common web application
rule: Only the Web API reads and writes the Relational Database.
evidence:
- type: human
  ref: want to create common web application
basis: assumed
---

## Context

Kept separate because Server-side runtime that owns business logic and is the only writer of the database.

Grounded in the person's words ("want to create common web application").

## Decision

**Rule.** Only the Web API reads and writes the Relational Database.

Serves the Web App: business logic, validation and persistence of application data.

## Talks to

- **Relational Database** (sync) — want to create common web application

## Alternatives considered

The draft recorded none for this component.

## Consequences

The draft recorded none for this component.

## Revisit when

A person confirms or replaces this assumption.

## Evidence

Basis: assumed.
- human: want to create common web application
