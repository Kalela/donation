# Resource-based authorization (check API) — design

- **Date:** 2026-12-06
- **Status:** Accepted (strictly donor-only create / owner-only edit; no admin override)
- **Related:** PR #10 (admin-gate stopgap this replaces), `src/domain/auth/middleware/rbac.ts`

## Intent and why

The donor-account endpoints are currently gated by a blanket `verifyRole(["admin"])`
(PR #10). That is the wrong model: account administration is not an admin action.
We want **resource-based authorization**:

- **Create** a donor account → allowed for the `donor` role.
- **Edit** a donor account → only the donor who **owns** the account.

Rather than scatter `if (user.x === resource.y)` checks through the services, we
introduce a small, central **check API** shaped like SpiceDB/AuthZed's
`Check(subject, permission, object)` — one place where authorization decisions
live, pluggable per resource, callable the same way from every future endpoint
(donations, payments, charities). This is Approach **B** from the brainstorm:
the *check-API shape* of SpiceDB, backed by the data we already model, without a
relationship-tuple store.

## Goals

- A single `check(subject, action, resource)` entry point returning an allow/deny decision.
- Policies registered per `resource:action`, so adding a rule never edits existing ones (OCP).
- An Express adapter (`authorize(...)`) that runs after `verifyToken`, loads the
  target resource when needed, and returns 401 / 403 / 404 appropriately.
- Donor-account create gated to the `donor` role; ownership stamped from the token.
- Donor-account edit gated to the owning donor.
- The loaded resource is reused by the handler (no double DB fetch).

## Non-goals / anti-goals

- **No relationship-tuple store**, schema DSL, or graph-walking checker (that is
  Approach C / real SpiceDB — revisit only when permissions become relational:
  teams, delegation, shared accounts).
- Not running an external SpiceDB service.
- Not reworking authentication (`verifyToken`) or the login/JWT contract.
- Not a generic field-level permission system — only the two rules above, on a
  seam that generalises.

## Constraints

- TypeScript / Express / TypeORM; Vitest; ADR-0002 (camelCase identifiers + JSON).
- Roles arrive on the JWT as `req.user.roles`; `req.user.internalRef` is the principal.
- Ownership already exists as `Account.userInternalRef` (nullable; charity accounts
  use `charityInternalRef` and are out of scope for this endpoint).
- Layering: authorization core is pure domain logic (no Express); the middleware
  is the HTTP adapter. Routes depend inward.

## Approaches considered

- **A — Ownership middleware only.** Smallest; two bespoke checks. Rejected:
  doesn't give the reusable `check()` seam you asked for.
- **B — In-process check API (chosen).** Policy registry + resource loaders + a
  `check(subject, action, resource)` core, with an Express adapter. SpiceDB's
  check-API shape without the tuple store. Call sites stay stable if the backing
  resolver is later swapped for real SpiceDB.
- **C — Real Zanzibar/ReBAC.** Tuple table, tuple writes on create, graph
  checker (or external SpiceDB). Rejected for now: heavy machinery for ownership
  we already model with a column; no relational permissions exist yet.

## The design

### Vocabulary (SpiceDB-aligned)

- **Subject** — the authenticated principal: `AuthUser` (`{ internalRef, roles }`).
- **Action** — `"account:create"`, `"account:edit"` (`"<resource>:<verb>"`).
- **Resource** — the object acted on; `null` for type-level actions like create.
- **Decision** — `{ allowed: boolean; reason?: string }`.
- **Policy** — `(subject, resource) => boolean | Promise<boolean>`, registered per action.

### Authorization core (pure, no Express)

New module under `src/domain/auth/authorization/`:

- A registry mapping an action string to its policy.
- `check(subject, action, resource): Promise<Decision>` — looks up the policy,
  runs it, returns allow/deny. Unknown action → deny by default (fail closed).

Account policies registered here:

- `account:create` → `subject.roles.includes("donor")`.
- `account:edit` → `subject.internalRef === resource.userInternalRef`.

### Express adapter

`authorize(action, loadResource?)` middleware factory, run **after** `verifyToken`:

1. No `req.user` → 401 (defensive; `verifyToken` should already guarantee it).
2. If `loadResource` given: load it; missing → 404. Stash on `req` for the handler.
3. `check(req.user, action, resource)` → deny → 403; allow → `next()`.

Routes become:

```
router.post(url, verifyToken, authorize("account:create"), createAccount);
router.patch(url, verifyToken, authorize("account:edit", loadAccountByRef), editAccount);
```

`loadAccountByRef` reads `:internalRef` via `Account.findOneBy`. The edit handler
reuses the stashed account instead of re-fetching.

### Ownership from the token (API contract change)

- `userInternalRef` is **removed** from `DonorAccountCreationRequest`.
- The creation service derives the owner from `req.user.internalRef`, and stamps
  it as both `userInternalRef` and the `createdBy`/`modifiedBy` audit actor.
- The service's existing DB validations (donor exists, has an active `donor`
  grant) are kept as authoritative/defense-in-depth, now run against the
  token's principal rather than a body field — this catches a stale token whose
  donor grant was revoked. *(Builder's call; recorded here.)*

### What this replaces

The `verifyRole(["admin"])` gate added in PR #10 on the two ledger routes is
removed in favour of `authorize(...)`. `verifyRole` itself stays for other uses.

## Open decision for sign-off

- **Admin override.** As stated, create is donor-only and edit is owner-only,
  with **no admin access**. If support/ops ever needs break-glass create or edit,
  that would be an added policy branch (e.g. `subject.roles.includes("admin")`).
  Default in this design: no override. Flag if you want admins retained.

## Left to the builder (the plan)

- Exact module/file layout under `src/domain/auth/authorization/`.
- TDD order (core policies → middleware → route/contract wiring).
- Test updates: `ledger-routes.test.ts` (401/403/owner cases, dropped body field,
  token-derived ownership), plus unit tests for the check core and `authorize`.
- Whether this warrants a new ADR recording the authorization approach.
