# Entity Auditing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `typeorm-auditing` history tables plus a shared `AuditableEntity` base (`created_by`/`modified_by`/`created_at`/`updated_at`) to `user`, `account`, `charity`, `donation`, `payment`, with migrations and manual actor stamping.

**Architecture:** A `AuditableEntity` base class (extends TypeORM `BaseEntity`) carries the four columns; the five entities extend it. One `@AuditingEntity`-decorated `*Audit` class per table plus the library's `AuditingSubscriber` write history rows automatically. Migrations are generated from TypeORM's schema builder (not hand-typed) so the hand-off DDL matches the subscriber's inserts exactly. Actor columns are stamped manually in the write-path services from `req.user.internal_ref`.

**Tech Stack:** TypeScript (CommonJS), TypeORM 1.1.3 (Active Record), `typeorm-auditing@0.5.6`, PostgreSQL 16, vitest + supertest.

**Spec:** `docs/superpowers/specs/2026-12-03-entity-auditing-design.md`

## Global Constraints

- Audited tables: **`user`, `account`, `charity`, `donation`, `payment`** only. `role`/`user_role` excluded.
- `synchronize: false` — all schema changes go through timestamped migrations run in order; new migrations timestamp **after** `1796298970000`.
- Actor stamping is **manual** (no `AsyncLocalStorage`/subscriber auto-capture). Actor source: `req.user.internal_ref` (uuid). No actor ⇒ leave `created_by`/`modified_by` null; never error.
- The audit columns are added on `feat/entity-audit` via `ALTER`, **not** baked into `feat/create-donation`'s `CREATE TABLE`s.
- CI (`npm test` → `vitest run`) has **no Postgres**; existing tests mock entities. Any DB-dependent test must be skipped unless `RUN_DB_TESTS=1` and must never run in CI.
- Only **push** `feat/create-donation`; do not open/refresh its PR.

## Review Focus

- **Delete auditing** — removing an audited row must insert a `_action='Delete'` history row (library uses `event.databaseEntity` in `afterRemove`). Covered by Task 5 DB test.
- **Silent audit-insert failure from DDL mismatch** — a history-table column whose name/type doesn't match the subscriber's insert would fail or drop data. Covered by Task 5 DB test asserting row contents after create/update/delete.
- **Null actor on public writes** — registration (no `req.user`) must persist with `created_by`/`modified_by` null, not throw. Covered by Task 6 mocked test.
- **`updated_at` / `modified_by` on update** — an update must bump `updated_at` (UpdateDateColumn) and set `modified_by`. Covered by Task 5 DB test (updated_at) and Task 6 mocked test (modified_by).
- **Migration reversibility** — `down()` must drop the audit tables and the added columns cleanly. Covered by Task 5 DB test running migrations down then up.

---

## Task 1 — (branch `feat/create-donation`) donation & payment base tables

**Branch:** check out `feat/create-donation` first. Stage/commit **only** the files named below (the `docs/superpowers/` tree is untracked auditing work — do not add it here).

**Files:**
- Create: `src/db/migrations/1796298980000-CreateDonationTable.ts`
- Create: `src/db/migrations/1796298990000-CreatePaymentTable.ts`
- Modify: `src/db/datasource.ts:1-17` (import `Donation`, `Payment`; add to `entities`)

**Interfaces:**
- Produces: `donation` and `payment` tables matching `src/domain/donation/data/donation.ts` and `src/domain/payment/data/payment.ts`; `Donation`/`Payment` registered in the DataSource. Later tasks (on the rebased branch) ALTER these tables.

- [ ] **Step 1: Write `CreateDonationTable1796298980000`** implementing `MigrationInterface`. `up()` creates table `"donation"` with columns mirroring the entity: `id SERIAL PK`, `internal_ref uuid NOT NULL DEFAULT uuid_generate_v4()`, `amount character varying NOT NULL`, `currency character varying(3) NOT NULL`, `status character varying(20) NOT NULL DEFAULT 'created'`, `CONSTRAINT "PK_donation" PRIMARY KEY ("id")`. `down()` drops it. Follow the exact style of `1796298900000-CreateAccountTable.ts`.

- [ ] **Step 2: Write `CreatePaymentTable1796298990000`.** `up()` creates table `"payment"`: `id SERIAL PK`, `internal_ref uuid NOT NULL DEFAULT uuid_generate_v4()`, `external_ref character varying`, `donation_internal_ref uuid NOT NULL`, `ordering_party_account_internal_ref uuid NOT NULL`, `counter_party_account_internal_ref uuid NOT NULL`, `amount character varying NOT NULL`, `currency character varying(3) NOT NULL`, `CONSTRAINT "PK_payment" PRIMARY KEY ("id")`. `down()` drops it.

- [ ] **Step 3: Register entities** in `src/db/datasource.ts`: import `Donation` and `Payment`, append both to the `entities` array.

- [ ] **Step 4: Verify build + existing suite.** Run: `npm run build && npm test`. Expected: tsc succeeds; all existing tests pass (they mock entities, so no DB needed).

- [ ] **Step 5: Verify migrations apply (DB).** Run: `docker compose up -d db` then `RUN_DB_TESTS=1 npx tsx -e "import('./src/db/datasource').then(async m=>{const ds=m.default; await ds.initialize(); console.log('migrations ok'); await ds.destroy();})"`. Expected: prints `migrations ok` with no error (migrationsRun creates the new tables).

- [ ] **Step 6: Commit and push.**
```bash
git add src/db/migrations/1796298980000-CreateDonationTable.ts src/db/migrations/1796298990000-CreatePaymentTable.ts src/db/datasource.ts
git commit -m "feat: add donation and payment base tables"
git push origin feat/create-donation
```

## Task 2 — rebase the auditing branch

- [ ] **Step 1:** `git checkout feat/entity-audit`
- [ ] **Step 2:** `git rebase feat/create-donation` (fast-forwards; `feat/entity-audit` had no commits of its own). The untracked `docs/superpowers/` tree is preserved.
- [ ] **Step 3: Commit the spec + plan** on this branch:
```bash
git add docs/superpowers/
git commit -m "docs: entity auditing design and plan"
```

## Task 3 — `AuditableEntity` base class

**Files:**
- Create: `src/domain/common/data/auditable-entity.ts`
- Modify: `src/domain/auth/data/user.ts:6`, `src/domain/ledger/data/account.ts:5`, `src/domain/charity/data/charity.ts:4`, `src/domain/donation/data/donation.ts:5`, `src/domain/payment/data/payment.ts:4` (change `extends BaseEntity` → `extends AuditableEntity`, fix imports)

**Interfaces:**
- Produces: `export abstract class AuditableEntity extends BaseEntity` with instance fields `created_at: Date`, `updated_at: Date`, `created_by: string | null`, `modified_by: string | null`.

- [ ] **Step 1: Write `AuditableEntity`** in `src/domain/common/data/auditable-entity.ts`:
  - `created_at` → `@CreateDateColumn({ type: "timestamp" })`
  - `updated_at` → `@UpdateDateColumn({ type: "timestamp" })`
  - `created_by` → `@Column({ type: "uuid", nullable: true })`, typed `string | null`
  - `modified_by` → `@Column({ type: "uuid", nullable: true })`, typed `string | null`
  - class extends `BaseEntity` (from `typeorm`), marked `abstract`.

- [ ] **Step 2: Repoint the five entities** to `extends AuditableEntity`, removing `BaseEntity` from their `typeorm` imports and importing `AuditableEntity` (relative path). Leave all other columns/relations untouched.

- [ ] **Step 3: Verify build + suite.** Run: `npm run build && npm test`. Expected: tsc succeeds; all existing tests pass (mocks replace these modules; `test/unit/user.test.ts` still constructs `User` and exercises `isValidPassword`, which is unaffected by the base change).

- [ ] **Step 4: Commit.**
```bash
git add src/domain/common/data/auditable-entity.ts src/domain/auth/data/user.ts src/domain/ledger/data/account.ts src/domain/charity/data/charity.ts src/domain/donation/data/donation.ts src/domain/payment/data/payment.ts
git commit -m "feat: add AuditableEntity base with created/modified columns"
```

## Task 4 — audit entities + DataSource wiring

**Files:**
- Create: `src/domain/auth/data/audit/user-audit.ts` (`UserAudit`)
- Create: `src/domain/ledger/data/audit/account-audit.ts` (`AccountAudit`)
- Create: `src/domain/charity/data/audit/charity-audit.ts` (`CharityAudit`)
- Create: `src/domain/donation/data/audit/donation-audit.ts` (`DonationAudit`)
- Create: `src/domain/payment/data/audit/payment-audit.ts` (`PaymentAudit`)
- Modify: `src/db/datasource.ts` (register the five audit entities; add `subscribers: [AuditingSubscriber]`)

**Interfaces:**
- Consumes: the five origin entities from Task 3.
- Produces: five audit entities registered in the DataSource; `AuditingSubscriber` active. Each audit class is the metadata source Task 5 generates history-table DDL from.

- [ ] **Step 1: Write each audit entity** following the library pattern, e.g. `user-audit.ts`:
```ts
import { AuditingAction, AuditingEntity, AuditingEntityDefaultColumns } from "typeorm-auditing";
import { User } from "../user";

@AuditingEntity(User)
export class UserAudit extends User implements AuditingEntityDefaultColumns {
    readonly _seq: number;
    readonly _action: AuditingAction;
    readonly _modifiedAt: Date;
}
```
Repeat for `AccountAudit` (extends `Account`), `CharityAudit`, `DonationAudit`, `PaymentAudit` with the matching relative import.

- [ ] **Step 2: Wire the DataSource** in `src/db/datasource.ts`: import the five audit entities and `AuditingSubscriber` from `typeorm-auditing`; append the audit entities to `entities`; add `subscribers: [AuditingSubscriber]`.

- [ ] **Step 3: Verify build + suite.** Run: `npm run build && npm test`. Expected: tsc succeeds; existing tests pass (route tests build their own app and never import `datasource.ts`).

- [ ] **Step 4: Commit.**
```bash
git add src/domain/*/data/audit/*.ts src/db/datasource.ts
git commit -m "feat: add audit entities and wire AuditingSubscriber"
```

## Task 5 — migrations (add columns + create audit tables) and DB verification

**Files:**
- Create: `src/db/migrations/1796299000000-AddAuditColumns.ts`
- Create: `src/db/migrations/1796299010000-CreateAuditTables.ts`
- Create: `test/integration/auditing.db.test.ts`

**Interfaces:**
- Consumes: audit entities + subscriber (Task 4), origin tables incl. donation/payment (Tasks 1–3).
- Produces: `created_at`/`updated_at`/`created_by`/`modified_by` on all five tables; `user_audit`, `account_audit`, `charity_audit`, `donation_audit`, `payment_audit` history tables.

- [ ] **Step 1: Generate the exact DDL.** With `docker compose up -d db` and the existing migrations already applied (so the five origin tables exist without the new columns), create a throwaway `gen-ddl.ts` at the project root (run `npx tsx gen-ddl.ts`, then delete it — do **not** commit it):
```ts
import "reflect-metadata"; import "dotenv/config";
import ds from "./src/db/datasource";
(async () => {
  await ds.initialize();
  const sql = await ds.driver.createSchemaBuilder().log();
  console.log("--UP--"); sql.upQueries.forEach(q => console.log(q.query + ";"));
  console.log("--DOWN--"); sql.downQueries.forEach(q => console.log(q.query + ";"));
  await ds.destroy();
})();
```
The `upQueries` are the `ADD COLUMN` statements (4 per table × 5) and the `CREATE TABLE "<x>_audit"` + index statements. Review the output: keep only the audit-related statements; if a spurious diff appears on a pre-existing column, stop and report it (it signals an entity/DB drift outside this task's scope).

- [ ] **Step 2: Write `AddAuditColumns1796299000000`** — `up()` runs the reviewed `ALTER TABLE ... ADD COLUMN` statements for `user`, `account`, `charity`, `donation`, `payment`; `down()` drops those columns.

- [ ] **Step 3: Write `CreateAuditTables1796299010000`** — `up()` runs the reviewed `CREATE TABLE "<x>_audit"` + `CREATE INDEX` statements; `down()` drops the five audit tables.

- [ ] **Step 4: Write the guarded DB test** `test/integration/auditing.db.test.ts`. Top of file:
```ts
const runDb = process.env.RUN_DB_TESTS === "1";
const d = runDb ? describe : describe.skip;
```
Inside `d("entity auditing (postgres)", ...)`, in `beforeAll` initialize the DataSource (import `src/db/datasource`) so `migrationsRun` applies migrations. Tests:
  - `it("creates audit tables and columns")` — query `information_schema.columns` and assert `user_audit`/`payment_audit` exist and `account` has `created_by`, `modified_by`, `created_at`, `updated_at`.
  - `it("writes Create/Update/Delete history rows")` — create a `Charity`, update its `name`, remove it; then `CharityAudit.find({ order: { _seq: "ASC" } })` and assert three rows with `_action` `Create`, `Update`, `Delete` and the expected `name` values (this is the DDL-match guard).
  - `it("stamps and bumps updated_at on update")` — set `created_by`/`modified_by` on a `Charity`, save, record `updated_at`, update, save; assert `updated_at` increased and `modified_by` persisted.
  - `it("down() then up() is clean")` — run `dataSource.undoLastMigration()` twice then re-run migrations; assert no throw and audit tables absent then present.

- [ ] **Step 5: Verify (DB).** Run: `docker compose up -d db && RUN_DB_TESTS=1 npm test`. Expected: the `auditing.db` suite passes. Then run plain `npm test`. Expected: the suite is skipped and all other tests pass (CI-equivalent).

- [ ] **Step 6: Commit.**
```bash
git add src/db/migrations/1796299000000-AddAuditColumns.ts src/db/migrations/1796299010000-CreateAuditTables.ts test/integration/auditing.db.test.ts
git commit -m "feat: migrations for audit columns and history tables"
```

## Task 6 — manual actor stamping in services

**Files:**
- Modify: `src/domain/ledger/service/donor-account-creation-service.ts` (`saveAccount`)
- Modify: `src/domain/ledger/service/account-edit-service.ts` (`applyChanges`)
- Modify: `src/domain/donation/service/create-donation-service.ts` (`createDonationRecord`, `createPayments`, status-update save)
- Modify (tests): `test/integration/ledger-routes.test.ts`, `test/integration/donation-routes.test.ts`

**Interfaces:**
- Consumes: `req.user?.internal_ref` (already on `Request`); `AuditableEntity` columns from Task 3.

- [ ] **Step 1: Write failing stamping tests (mocked, no DB).**
  - In `ledger-routes.test.ts`, extend the account-create test: send an authenticated request (set `req.user` — add the `verifyToken` path or inject via a stub header consistent with existing auth tests) and assert `mockedAccount.create.mock.calls[0][0]` includes `created_by` and `modified_by` equal to the caller's `internal_ref`.
  - Add an account-edit assertion that the stored entity's `modified_by` is set before `save()`.
  - In `donation-routes.test.ts`, assert `Donation.create`'s first arg carries `created_by`/`modified_by` = donor ref, and each `Payment.create` arg too.
  - For a public registration request (no token), assert the created user's `created_by`/`modified_by` are `null`/undefined (unstamped).

- [ ] **Step 2: Run tests, verify they fail.** Run: `npm test`. Expected: the new assertions FAIL (columns not yet stamped).

- [ ] **Step 3: Implement stamping.** Thread `req.user?.internal_ref` into each save helper:
  - `saveAccount`: set `created_by` and `modified_by` on the `Account.create({...})` payload.
  - `applyChanges`: set `account.modified_by = actor` before `account.save()`.
  - `createDonationRecord`: set `created_by`/`modified_by` on the `Donation.create` payload; `createPayments`: set both on each `Payment.create` payload; the status-update save sets `modified_by`.
  - Where there is no actor (registration), set nothing (columns stay null). Pass the actor as an added parameter to the private helpers; keep existing call sites working.

- [ ] **Step 4: Run tests, verify pass.** Run: `npm test`. Expected: all pass.

- [ ] **Step 5: Commit.**
```bash
git add src/domain/ledger/service/*.ts src/domain/donation/service/create-donation-service.ts test/integration/ledger-routes.test.ts test/integration/donation-routes.test.ts
git commit -m "feat: stamp created_by/modified_by from authenticated user"
```

## Task 7 — push and finish

- [ ] **Step 1:** `git push -u origin feat/entity-audit`
- [ ] **Step 2:** Open a PR **targeting `feat/create-donation`** (stacked), per the spec. Report the URL.
- [ ] **Step 3:** Final full verification: `docker compose up -d db && RUN_DB_TESTS=1 npm test` (all pass incl. audit DB suite) and `npm run build` (clean).
