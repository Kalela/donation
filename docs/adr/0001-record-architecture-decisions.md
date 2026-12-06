# ADR-0001: Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-06
- **Deciders:** Engineering

## Context

As the donations service grows, significant architectural decisions — layering
rules, cross-cutting conventions, data-model policies — are made in PRs and chat
and then forgotten. New contributors (human and AI) re-derive or unknowingly
violate them, and reviews have no shared reference to validate against.

## Decision

We will record every significant architecture decision as an Architecture
Decision Record in `docs/adr/`, following the format in
[`0000-template.md`](0000-template.md) and the process in
[`README.md`](README.md). ADRs are the authoritative source for project-wide
decisions, and the `engineering-standards` skill validates changes against them
before a PR summary is written.

## Consequences

- Each new project-wide decision costs one short Markdown file; the payoff is a
  durable, reviewable record instead of tribal knowledge.
- Reviews and the `engineering-standards` skill have a concrete checklist to
  validate changes against.
- ADRs are append-only: superseding a decision means a new ADR, never an in-place
  rewrite, so the history of why the system is shaped as it is stays intact.
