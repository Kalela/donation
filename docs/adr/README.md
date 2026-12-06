# Architecture Decision Records

This folder holds the **Architecture Decision Records (ADRs)** for the donations
service — the project-wide decisions every change is expected to honour.

An ADR captures a single significant decision: its context, the choice made, and
the consequences. Once accepted, an ADR is the authority for that decision; later
code, reviews, and the `engineering-standards` skill validate against these
records before a change is merged.

## When to write one

Write an ADR when a decision is hard to reverse or affects more than the code
touching it, for example:

- A new architectural boundary or layering rule (e.g. domain vs. route vs. db).
- A cross-cutting convention (entity auditing, DTO/entity boundaries, error
  handling, auth).
- Adopting, replacing, or constraining a dependency or framework usage.
- A data-model or migration policy that other features must follow.

A one-off implementation detail local to a single module does not need an ADR.

## How to add one

1. Copy [`0000-template.md`](0000-template.md) to the next number in sequence,
   with a kebab-case slug: `NNNN-short-title.md` (e.g.
   `0002-dto-entity-boundary.md`).
2. Fill in the sections. Keep it short — context, decision, consequences.
3. Set **Status** to `Proposed`, open it in your PR, and change it to `Accepted`
   once the PR merges.
4. Never edit the decision of an `Accepted` ADR in place. To change course, write
   a new ADR that supersedes it: set the old one's status to
   `Superseded by [ADR-NNNN](NNNN-...)` and reference the old one from the new.

## Index

| ADR | Title | Status |
|-----|-------|--------|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-camelcase-identifier-naming.md) | camelCase for identifiers and JSON payloads | Accepted |
| [0003](0003-resource-based-authorization.md) | Resource-based authorization via an in-process check API | Accepted |

_Add a row here for every new ADR._
