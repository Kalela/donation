# Resource-based Authorization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the admin-role gate on donor-account endpoints with an in-process check API — donor-only create, owner-only edit, ownership derived from the token.

**Architecture:** A small, pure `AuthorizationService` (policy registry + `check(subject, action, resource)`, fail-closed) with policies registered per `resource:action`. An Express `authorize(...)` adapter runs after `verifyToken`, loads the target resource when needed, and maps decisions to 401/403/404. Ownership on create comes from `req.user.internalRef`; the create body no longer carries `userInternalRef`.

**Tech Stack:** TypeScript, Express, TypeORM, Vitest, supertest.

**Spec:** `docs/superpowers/specs/2026-12-06-resource-authorization-design.md`

## Global Constraints

- ADR-0002: camelCase for all TypeScript identifiers and JSON request/response payloads.
- Authorization core is pure domain logic (no Express imports); the middleware is the only HTTP adapter. Routes depend inward.
- `check` is **fail-closed**: an action with no registered policy returns `{ allowed: false }`.
- `verifyToken` always runs before `authorize`; `authorize` still defends with a 401 if `req.user` is absent.
- No relationship-tuple store, schema DSL, or external SpiceDB (Approach C is explicitly out of scope).
- No admin override: create is donor-only, edit is owner-only.

## Review Focus

- Missing/invalid JWT on either ledger route → 401 before any resource load (Task 3 tests `authorize` 401; Task 4/5 integration tests send no token).
- Edit of an account owned by a different donor → 403, no mutation (Task 5 tests).
- Create request that still includes a stray `userInternalRef` in the body → ignored; ownership comes from the token (Task 4 test).
- Edit of a charity account (`userInternalRef === null`) by any donor → denied (Task 2 policy test).
- Unknown/misspelled action string passed to `check` → fail-closed deny, never a throw (Task 1 test).

---

### Task 1: Authorization core (check API + registry)

**Files:**
- Create: `src/domain/auth/authorization/authorization-service.ts`
- Test: `test/unit/authorization-service.test.ts`

**Interfaces:**
- Consumes: `AuthUser` from `src/domain/auth/middleware/model.ts`.
- Produces:
  - `type Decision = { allowed: boolean; reason?: string }`
  - `type Policy = (subject: AuthUser, resource: unknown) => boolean | Promise<boolean>`
  - `class AuthorizationService` with:
    - `register(action: string, policy: Policy): void`
    - `check(subject: AuthUser, action: string, resource?: unknown): Promise<Decision>`

- [ ] **Step 1: Write the failing test** in `test/unit/authorization-service.test.ts`:
  - `"allows when the registered policy returns true"` → register `"x:do"` → true; `check(subject,"x:do",res)` resolves `{ allowed: true }`.
  - `"denies when the registered policy returns false"` → `{ allowed: false }`.
  - `"awaits async policies"` → policy returns a `Promise<boolean>`; decision reflects it.
  - `"fails closed for an unregistered action"` → `check(subject,"nope")` resolves `{ allowed: false }` and does not throw; `reason` is set.

- [ ] **Step 2: Run** `npx vitest run test/unit/authorization-service.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement** the types and `AuthorizationService` in `authorization-service.ts`. Registry is a `Map<string, Policy>`; `check` looks up the policy, `await`s it, wraps the boolean in a `Decision`; missing policy returns a fail-closed `Decision` with a `reason`.

- [ ] **Step 4: Run** the test — Expected: PASS.

- [ ] **Step 5: Commit** `test: + feat: authorization check API core`.

---

### Task 2: Account policies + configured authorizer

**Files:**
- Create: `src/domain/auth/authorization/account-policies.ts`
- Create: `src/domain/auth/authorization/index.ts`
- Test: `test/unit/account-policies.test.ts`

**Interfaces:**
- Consumes: `AuthorizationService`, `Policy` (Task 1); `Account` from `src/domain/ledger/data/account.ts` (type-only, for the resource shape).
- Produces:
  - `const ACCOUNT_CREATE = "account:create"`, `const ACCOUNT_EDIT = "account:edit"` (in `account-policies.ts`).
  - `function registerAccountPolicies(service: AuthorizationService): void`.
  - `index.ts`: `const authorizer = new AuthorizationService()` with `registerAccountPolicies(authorizer)` applied at module load; `export { authorizer }` and re-export the action constants.

- [ ] **Step 1: Write the failing test** in `test/unit/account-policies.test.ts` — build a fresh `AuthorizationService`, call `registerAccountPolicies(service)`, then:
  - `"allows account:create for a donor"` → subject `roles: ["donor"]` → allowed.
  - `"denies account:create for a non-donor"` → subject `roles: ["admin"]` → denied.
  - `"allows account:edit for the owning donor"` → resource `{ userInternalRef: "donor-1" }`, subject `internalRef: "donor-1"` → allowed.
  - `"denies account:edit for a non-owner"` → subject `internalRef: "donor-2"` → denied.
  - `"denies account:edit for a charity account"` → resource `{ userInternalRef: null }` → denied.

- [ ] **Step 2: Run** `npx vitest run test/unit/account-policies.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** `account-policies.ts` (two policies as described; the edit policy narrows `resource` to the `Account` shape and compares `subject.internalRef === resource.userInternalRef`) and `index.ts` (construct + register + export).

- [ ] **Step 4: Run** the test — Expected: PASS.

- [ ] **Step 5: Commit** `feat: account authorization policies`.

---

### Task 3: `authorize` Express middleware

**Files:**
- Create: `src/domain/auth/middleware/authorize.ts`
- Test: `test/unit/authorize-middleware.test.ts`

**Interfaces:**
- Consumes: `authorizer` from `../authorization` (Task 2); `AuthUser`.
- Produces:
  - `function authorize(action: string, loadResource?: (req: Request) => Promise<unknown | null>, notFoundMessage?: string): RequestHandler`
  - Global augmentation: `Express.Request.resource?: unknown` (stashed loaded resource).

Behavior: no `req.user` → `401 { message: "Unauthorized access" }`; if `loadResource` given and it resolves `null`/`undefined` → `404 { message: notFoundMessage ?? "Resource not found" }`; `authorizer.check(req.user, action, resource)` denied → `403 { message: "Access denied" }`; allowed → stash resource on `req.resource`, call `next()`.

- [ ] **Step 1: Write the failing test** in `test/unit/authorize-middleware.test.ts` using mocked `req`/`res`/`next` (follow `test/unit/rbac.test.ts` style) and a spied/mocked `authorizer.check`:
  - `"returns 401 when no user is present"` → `next` not called.
  - `"returns 404 with the supplied message when the resource is missing"` → loader resolves `null`.
  - `"returns 403 when check denies"` → `check` resolves `{ allowed: false }`.
  - `"calls next and stashes the resource when check allows"` → `check` resolves `{ allowed: true }`; `req.resource` set to the loaded value; `next` called once.
  - `"passes the loaded resource to check"` → assert `check` called with `(req.user, action, loadedResource)`.

- [ ] **Step 2: Run** `npx vitest run test/unit/authorize-middleware.test.ts` — Expected: FAIL.

- [ ] **Step 3: Implement** `authorize.ts` per the behavior above. Mock `../authorization` in the test so `authorizer.check` is controllable.

- [ ] **Step 4: Run** the test — Expected: PASS.

- [ ] **Step 5: Commit** `feat: authorize middleware adapter`.

---

### Task 4: Donor-account create — token-derived ownership + donor-only gate

**Files:**
- Modify: `src/routes/ledger/models/donor-account-creation-request.ts` (remove `userInternalRef`)
- Modify: `src/domain/ledger/service/donor-account-creation-service.ts`
- Modify: `src/routes/ledger/ledger.ts` (POST wiring)
- Modify: `test/integration/ledger-routes.test.ts` (create cases)

**Interfaces:**
- Consumes: `verifyToken`; `authorize`, `ACCOUNT_CREATE` (Tasks 2–3).
- Produces: `POST /api/ledger/accounts` protected by `verifyToken, authorize(ACCOUNT_CREATE)`; owner stamped from `req.user.internalRef`.

Service changes:
- `validateFields` no longer requires/validates `userInternalRef`.
- Owner `= req.user!.internalRef`. `validateDonorExistance(owner)` and `validateDonorRole(owner)` run against the owner (kept as authoritative/defense-in-depth per the spec). `saveAccount` sets `userInternalRef: owner`, `createdBy: owner`, `modifiedBy: owner`.

- [ ] **Step 1: Update the create integration tests** in `test/integration/ledger-routes.test.ts`:
  - `validAccount` drops `userInternalRef`; a donor token is `tokenFor("donor-1", ["donor"])`.
  - `"returns 401 when no token is provided"` (already present) stays.
  - Replace the admin-era cases: `"returns 403 for a non-donor caller"` (token `roles: ["admin"]`) → `Account.create` not called.
  - `"creates an account owned by the authenticated donor and returns 201"` → `createArg.userInternalRef === "donor-1"`, `createdBy`/`modifiedBy === "donor-1"`.
  - `"ignores any userInternalRef supplied in the body"` → send `{ ...validAccount, userInternalRef: "someone-else" }` with the donor-1 token → `createArg.userInternalRef === "donor-1"`.
  - Keep the 422 (missing fields / bad currency), 404 (donor does not exist), 403 ("User is not a donor" — stale token: `UserRole.findOneBy` → null), 500 (role not seeded), 400 (account exists) cases, each sending the donor token.

- [ ] **Step 2: Run** `npx vitest run test/integration/ledger-routes.test.ts` — Expected: FAIL on the create cases.

- [ ] **Step 3: Implement** the model, service, and route changes above.

- [ ] **Step 4: Run** the create tests — Expected: PASS.

- [ ] **Step 5: Commit** `feat: donor-only account creation with token-derived ownership`.

---

### Task 5: Donor-account edit — owner-only gate + stashed resource

**Files:**
- Modify: `src/domain/ledger/service/account-edit-service.ts`
- Modify: `src/routes/ledger/ledger.ts` (PATCH wiring + `loadAccountByRef`)
- Modify: `test/integration/ledger-routes.test.ts` (edit cases)

**Interfaces:**
- Consumes: `verifyToken`; `authorize`, `ACCOUNT_EDIT` (Tasks 2–3); `Account`.
- Produces: `PATCH /api/ledger/accounts/:internalRef` protected by `verifyToken, authorize(ACCOUNT_EDIT, loadAccountByRef, "Account does not exist")`. `loadAccountByRef(req) = Account.findOneBy({ internalRef: req.params.internalRef })`.

Service changes:
- `editAccount` uses `req.resource as Account` instead of `findAccount`; `findAccount` is removed. Actor `= req.user!.internalRef` stamped onto `modifiedBy`. Field validation/mutation logic is unchanged.

Note: the account now loads in the middleware (before body validation), so for the 422 edit cases the loader must find an account first. Set `Account.findOneBy` to a stored account in those tests and assert 422; the old `findOneBy not called` assertions are removed.

- [ ] **Step 1: Update the edit integration tests** in `test/integration/ledger-routes.test.ts` — owner token `tokenFor("donor-1", ["donor"])`, stored account `userInternalRef: "donor-1"`:
  - `"returns 401 when no token is provided"` (already present) stays.
  - `"returns 403 when the caller does not own the account"` → stored `userInternalRef: "donor-1"`, token for `"donor-2"` → `stored.save` not called.
  - `"updates the provided fields and returns 200"` → owner token; asserts fields + `stored.save` called + `modifiedBy === "donor-1"`.
  - `"returns 404 when the account does not exist"` → `findOneBy` → null → body message `"Account does not exist"`.
  - 422 cases (no field / bad status / bad currency): mock `findOneBy` → stored account, send owner token, assert 422.

- [ ] **Step 2: Run** `npx vitest run test/integration/ledger-routes.test.ts` — Expected: FAIL on the edit cases.

- [ ] **Step 3: Implement** the service and route changes above.

- [ ] **Step 4: Run** the full file, then the whole suite `npx vitest run` — Expected: PASS (all).

- [ ] **Step 5: Commit** `feat: owner-only account edit via resource authorization`.

---

### Task 6: ADR + lint/typecheck sweep

**Files:**
- Create: `docs/adr/0003-resource-based-authorization.md`
- Modify: `docs/adr/README.md` (index row)

- [ ] **Step 1:** Write ADR-0003 (Status: Accepted; date 2026-12-06) recording the in-process check-API decision, the donor-only/owner-only rules, token-derived ownership, and the rejected alternatives (admin-gate stopgap, full ReBAC). Reference the design doc. Add the index row to `README.md`.

- [ ] **Step 2: Run** `npm run lint` — Expected: clean. (Note: `tsc --noEmit` reports pre-existing TS6059 `rootDir` errors on test files, unrelated to this change — do not treat as a regression.)

- [ ] **Step 3: Commit** `docs: ADR-0003 resource-based authorization`.
