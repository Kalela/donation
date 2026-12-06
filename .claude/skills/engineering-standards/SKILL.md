---
name: engineering-standards
description: Use when implementing any feature, bugfix, or refactor in the donations service — code that must meet Senior/Principal engineering standards for SOLID, KISS, TDD, documentation, and project ADR compliance. Triggers on "implement this", "write the code for", "fix this bug", "refactor this". Do NOT use for pure design discussion with no code; use a direct conversation instead.
---

# Engineering Standards

## Overview

Every code implementation in the donations service follows Senior/Principal
engineer standards: SOLID principles, KISS, TDD discipline, inline documentation,
validation against the project ADRs in `docs/adr/`, and a PR summary at the end.

This is a TypeScript / Node service (Express, TypeORM, Vitest). Tests run with
`npm test` (`vitest run`) or `npm run test:watch`.

## Critical rules (read first)

- **TDD first.** Write the failing Vitest test before the implementation. No exceptions.
- **SOLID + KISS.** One responsibility per unit; depend on abstractions; simplest design that works.
- **Comment sparingly.** A comment states a consequence or a rejected alternative; it never restates the code. TSDoc blocks go on exported classes, functions and types where the name does not already say it, and on non-exported members only to record a *why*.
- **Validate against the project ADRs in `docs/adr/` before the PR summary**; never claim compliance without checking the ADRs that apply.
- **End every task with a PR Summary block.**

The detailed standard for each rule follows below.

## Non-Negotiable Rules

### 1. TDD First

Write the test before writing implementation code. No exceptions.

- **RED:** Write a failing Vitest test that defines the expected behaviour. Run `npm test` and watch it fail.
- **GREEN:** Write the minimal implementation to make it pass.
- **REFACTOR:** Clean up without breaking the test.

Tests live under `test/`; mirror the `src/` structure (e.g. `src/domain/donation` →
`test/domain/donation`). Prefer unit tests at the domain layer and `supertest`
integration tests for route behaviour.

If you cannot write a test first (e.g. framework constraint, infrastructure-only
change such as a migration), state that explicitly and explain why.

### 2. SOLID + KISS

| Principle                 | What it means in practice                                                    |
|---------------------------|------------------------------------------------------------------------------|
| **Single Responsibility** | One class/function/module does one thing. If you need "and" to describe it, split it. |
| **Open/Closed**           | Extend via abstraction, not by editing existing logic.                       |
| **Liskov Substitution**   | Subtypes must honour the contract of their parent.                           |
| **Interface Segregation** | Small, focused interfaces/types. No "god" interface.                         |
| **Dependency Inversion**  | Depend on abstractions. Inject dependencies rather than constructing them inline. |
| **KISS**                  | Prefer the simplest design that works. No speculative complexity.            |

Respect the existing layering: `src/domain` holds business logic, `src/routes`
the HTTP layer, `src/db` persistence and migrations. Keep dependencies pointing
inward — routes depend on domain, not the reverse.

### 3. Documentation

**The default is no comment.** Add one only when a reader would otherwise have to
reconstruct intent from the body. Good names and small functions are the primary
documentation; a comment is what is left when they are not enough. Rename or
extract before you reach for prose.

**One test governs every row below.** A comment must state a *consequence* or an
*explicitly rejected alternative* — something that would stop being true if a
decision here were reversed. A sentence that merely describes what the member is
or does fails the test, whatever its visibility, and is deleted rather than
reworded.

| Where | Rule |
|---|---|
| **Exported class / function** | TSDoc block only if its role, or a decision that shaped it, is not recoverable from the name and module. |
| **Exported type / interface** | TSDoc block only where the name does not already convey the contract — a unit, a nullability guarantee, an invariant the type assumes. |
| **Field / property** | Doc block only for a constraint or consequence not visible in the declaration — a nullability contract, or a column/type mapping chosen deliberately over the obvious one and what breaks if it is changed. Never to restate the name or the type. |
| **Non-exported member** | No doc block that restates what it does — its contract is its name and its call site. One or two lines are allowed **only** to record a *why* about the member as a whole that passes the test above and has no single line to sit on. |
| **Inside any function** | An inline comment is allowed only for the non-obvious *why* at that line: a workaround, an external-system quirk, an ordering or concurrency constraint, a deliberately rejected simpler approach. One line where possible. |

**Length follows content, not a budget.** Most doc blocks are one or two lines.
A block recording several decisions — each passing the test above — is as long as
those decisions require. Trim the prose, never the reasons.

Skip entirely: getters/setters, obvious re-exports, trivial CRUD, and anything
whose name already says it.

**Never** restate what the code does (`// increment the counter`), narrate steps
(`// loop over donations`), annotate the change itself (`// added for GWWC-123`),
write a doc block whose only content is the member name in prose, or leave
commented-out code behind.

### 4. ADR Compliance

Before writing the PR summary, validate the implementation against the project's
**Architecture Decision Records** in [`docs/adr/`](../../../docs/adr/) — the
project-wide decisions every change must honour.

**How to validate:**

- Read `docs/adr/README.md` and scan the ADR index for every `Accepted` record.
- Check the change against each ADR whose subject area it touches (a new domain
  service, a DTO/entity boundary, a DB migration, auth, error handling, etc.).

Skip ADRs that are clearly irrelevant to the change (e.g. an auth ADR for a pure
formatting change), but note that they were considered and skipped. Do not
silently ignore them.

**Output a compliance summary** listing the ADRs that did NOT match, plus a
one-line confirmation of what was checked:

```text
## ADR Compliance

**Checked:** <N> ADRs relevant to this change (ADR-0001, ADR-000X, ...).

**Did not match:**

| ADR | Title | Violation | Fix |
|-----|-------|-----------|-----|
| ADR-000X | <title> | <what the change does that the ADR forbids> | <how to fix> |

**Matched:** all other relevant ADRs (ADR-0001, ...), no violations found.
```

If every relevant ADR matched, write "**Did not match:** none, all <N> relevant
ADRs satisfied." explicitly. Never claim compliance without having checked the
ADRs that apply. If `docs/adr/` holds only the bootstrap ADR-0001, say so — there
is simply little to check yet.

### 5. PR Summary

End every implementation task with a PR summary block:

```text
## PR Summary

**What:** One sentence describing the change.

**Why:** The business or technical reason.

**How:** Key design decisions and trade-offs made.

**Testing:** What tests cover this and what scenarios they exercise.
```

## Worked example

**Input:** "Implement a method to reverse a donation and restore the donor's ledger balance."

```text
RED:      Write donation.service.test.ts: reverseRestoresBalance() asserting the
          ledger balance returns to its prior value. Run npm test -> fails (method
          does not exist).
GREEN:    Add DonationService.reverse(donationId) with the minimal logic to pass.
REFACTOR: Extract a LedgerAdjuster; inject it (Dependency Inversion); keep
          reverse() to one responsibility.
DOC:      One-line TSDoc on the exported reverse() only — the ledger side effect
          is not in the name. No doc block on LedgerAdjuster's private internals.
          One inline "why" line on the idempotency guard.

## ADR Compliance
**Checked:** 2 ADRs relevant to this change (ADR-0001, ADR-000X).
**Did not match:** none, all 2 relevant ADRs satisfied.

## PR Summary
**What:** Reverse a donation and restore the donor's ledger balance.
**Why:** Reversed donations must not leave balance stranded in the ledger.
**How:** New reverse() path; LedgerAdjuster injected; idempotent on already-reversed donations.
**Testing:** Unit test for restore + idempotency; supertest integration test for the reverse endpoint.
```

## Rationalizations — STOP

Under deadline or sunk-cost pressure these excuses will surface. None hold:

| Excuse | Reality |
|--------|---------|
| "I'll add the tests after, the code clearly works" | Tests-after = "what does this do?" Tests-first = "what should this do?" Write the failing test first. No exceptions. |
| "Too simple to need a test" | Simple code breaks. The test is 30 seconds. |
| "Writing the test first is slower right now" | Tests-after that pass immediately prove nothing. The test must have failed once. |
| "The ADRs don't really apply to this change" | "Doesn't apply" is a per-ADR decision you record, not a blanket skip. Name each ADR you skipped and why. |
| "It's an urgent fix, skip the ADR check" | The ADR check is where boundary/convention violations get caught. Urgency raises the cost of shipping a violation, not lowers it. |
| "I'll write the PR summary later" | Later = never. The summary is the last step of the task, not a follow-up. |
| "More comments can't hurt" | Every comment is a maintenance liability that goes stale and buries the code it surrounds. Comment the *why* that the code cannot state; delete the rest. |
| "It's not exported, but it's complicated — it needs a doc block" | Complicated internal code needs a better name or a split, not a doc block. Fix the code first; only a *why* that survives the rename earns a line. |

## Red Flags: Stop and Reconsider

- Writing implementation before a test exists
- A class/function/module that does two unrelated things
- A dependency constructed inside a class instead of injected
- A route handler reaching past the domain layer into persistence
- A comment that says *what* the code does instead of *why*
- A doc block on a non-exported member that restates what it does
- A comment compensating for a bad name — rename or extract instead
- Skipping the ADR compliance check, or claiming compliance without checking the relevant ADRs
- No PR summary at the end of the task

## Quick Reference

```text
Task received
  -> Write failing test (RED)         [npm test]
  -> Minimal implementation (GREEN)
  -> Refactor (REFACTOR)
  -> Document only the non-obvious (exported class/function/type doc blocks; why-comments)
  -> Validate against docs/adr/ ADRs  -> ADR Compliance summary
  -> Write PR Summary block
```
