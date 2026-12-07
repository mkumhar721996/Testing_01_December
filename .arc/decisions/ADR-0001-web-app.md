---
id: ADR-0001
category: component
title: Web App
status: proposed
superseded_by: null
component_id: comp_web_app
responsibility: Browser-based user interface of the web application; calls the Web
  API.
kind: web_ui
split_reason: Runs in the user's browser, a different runtime from the API.
talks_to:
- component_id: comp_web_api
  interaction: sync
  evidence: want to create common web application
rule: The Web App reaches data and business logic only through the Web API.
evidence:
- type: human
  ref: want to create common web application
basis: assumed
---

## Context

Kept separate because Runs in the user's browser, a different runtime from the API.

Grounded in the person's words ("want to create common web application").

## Decision

**Rule.** The Web App reaches data and business logic only through the Web API.

Browser-based user interface of the web application; calls the Web API.

## Talks to

- **Web API** (sync) — want to create common web application

## Alternatives considered

The draft recorded none for this component.

## Consequences

The draft recorded none for this component.

## Revisit when

A person confirms or replaces this assumption.

## Evidence

Basis: assumed.
- human: want to create common web application
