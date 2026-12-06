# ADR-0003: Resource-based authorization via an in-process check API

- **Status:** Accepted
- **Date:** 2026-12-06
- **Deciders:** Engineering

## Context

The donor-account endpoints were first protected with a blanket
`verifyRole(["admin"])` gate (a stopgap). That is the wrong model: creating and
editing a donor account is not an administrative action. The rules we actually
want are **resource-based**:

- Creating a donor account is allowed for the `donor` role.
- Editing a donor account is allowed only for the donor who **owns** it.

Ownership is already modelled by `Account.userInternalRef`. The question was how
to express these rules without scattering `if (user.x === resource.y)` checks
through the services, and in a way that generalises to the donations, payments,
and charity endpoints that will need authorization next.

The team referenced SpiceDB/AuthZed (Zanzibar-style ReBAC): a schema of
definitions/relations/permissions, a stored relationship-tuple graph, and a
`Check(subject, permission, object)` API. That model is powerful but heavy, and
nothing in the current domain is relational (no teams, delegation, sharing, or
inherited permissions) — ownership is a single column.

## Decision

We adopt an **in-process authorization check API** — the *check-API shape* of
SpiceDB without a relationship-tuple store:

- A pure `AuthorizationService` (`src/domain/auth/authorization/`) with a policy
  registry keyed by an action string (`"<resource>:<verb>"`) and a
  `check(subject, action, resource?)` method. `check` is **fail-closed**: an
  action with no registered policy is denied.
- Policies are registered per action (`registerAccountPolicies`), so adding a
  rule never edits an existing one (Open/Closed). A process-wide configured
  `authorizer` singleton applies every resource's policies.
- An Express adapter `authorize(action, loadResource?, notFoundMessage?)` runs
  after `verifyToken`: it loads the target resource (404 if missing), runs the
  check (403 on deny), and stashes the loaded resource on `req.resource` for the
  handler to reuse.

Account policies: `account:create` requires the `donor` role; `account:edit`
requires `subject.internalRef === account.userInternalRef`.

**Ownership is derived from the token, never the request body.** `userInternalRef`
is removed from the account-creation request; the owner is `req.user.internalRef`.

There is **no admin override**: create is donor-only, edit is owner-only. The
services keep their DB-level donor checks as defense-in-depth against a stale
token whose grant was revoked.

### Alternatives rejected

- **Blanket admin gate** (the stopgap): wrong actor model; replaced here.
- **Bespoke ownership middleware only**: delivers the two rules but gives no
  reusable check seam for the next endpoints.
- **Full Zanzibar/ReBAC (real SpiceDB or a local tuple store)**: heavy machinery
  for ownership we already model with a column; revisit only when permissions
  become relational. The chosen call sites (`authorize(...)` / `check(...)`) do
  not change if the backing resolver is later swapped for SpiceDB.

## Consequences

- **Breaking API change.** `POST /api/ledger/accounts` no longer accepts
  `userInternalRef` in the body; a donor can only create an account they own.
  Any client passing it must drop it. Call this out in release notes.
- **New authorization seam.** Future endpoints gate with
  `verifyToken, authorize("<resource>:<verb>", loader?)` and register a policy,
  rather than adding role lists. `verifyRole` remains for purely role-gated routes.
- **Request ordering.** On edit, the resource now loads in the middleware before
  body validation, so a malformed edit of an existing, owned account triggers one
  resource lookup before the 422. Acceptable.
- **No existence-leak hardening yet.** A missing account returns 404 and a
  non-owned account returns 403, matching prior behaviour; distinguishing them
  can leak existence. Revisit if that becomes a concern.
- **Design record.** Full design in
  `docs/superpowers/specs/2026-12-06-resource-authorization-design.md`.
