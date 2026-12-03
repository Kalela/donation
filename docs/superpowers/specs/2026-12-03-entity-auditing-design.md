# Entity Auditing — Design

**Date:** 2026-12-03
**Status:** Awaiting approval

## Intent / why

Add change-history auditing to the existing database tables using
[`typeorm-auditing`](https://github.com/kibae/typeorm-auditing), plus a shared
base entity that stamps *who* created and last modified each row and *when*.
Together these answer two questions about every audited row: **what changed and
when** (history tables) and **who did it** (`created_by` / `modified_by`).

## Goals

- A shared `AuditableEntity` base class carrying `created_by`, `modified_by`,
  `created_at`, `updated_at`.
- The existing committed tables retrofitted with those four columns.
- A `*_audit` history table per audited table, populated automatically on
  insert/update/delete by the library's subscriber.
- Migrations (not `synchronize`) for both the new columns and the history
  tables, consistent with the project's existing migration-driven schema.
- `created_by` / `modified_by` stamped **manually** from the authenticated user.

## Scope (audited tables)

**`user`, `account`, `charity`, `donation`, `payment`.** `role` and `user_role`
are explicitly excluded (reference/assignment data). `donation` and `payment`
have no base table yet (see Branch sequencing); their tables are created first
on `feat/create-donation`, then audited here like the rest.

## Non-goals

- Automatic/implicit actor capture via request-scoped context
  (`AsyncLocalStorage`) or a stamping subscriber. Explicitly rejected in favour
  of manual stamping (see Approaches).
- Auditing `role` / `user_role`.
- Backfilling `created_by` / `modified_by` for pre-existing rows (they stay
  null).

## Anti-goals (what would make this a failure)

- Audit rows that silently fail to insert because the hand-written history-table
  DDL doesn't match what the library's subscriber expects. This is the main
  correctness risk and is explicitly verified (see Testing).
- Breaking the existing public registration/login flow because stamping assumes
  an authenticated actor that isn't there.

## Constraints / findings

- **TypeORM is at 1.1.3** (a real major release), but `typeorm-auditing@0.5.6`
  declares a peer of `typeorm@^0.3.0` and deep-imports
  `typeorm/metadata-builder/MetadataUtils`. Verified statically: that path and
  `getInheritanceTree` still exist in 1.1.3, and `getMetadataArgsStorage`,
  `EventSubscriber`, `BaseEntity`, `CreateDateColumn`, `AuditingSubscriber`,
  `AuditingEntity` all resolve at runtime. The library **loads**; runtime
  behaviour of the generated history tables is pinned down by an integration
  test rather than assumed.
- The project uses **Active Record** (`Entity.create(...).save()`,
  `Entity.findOneBy(...)`), `synchronize: false`, and migrations run on startup
  (`migrationsRun: true`) in timestamp order.
- The library's subscriber records changes but has **no actor context** — hence
  manual stamping.
- Authed routes expose `req.user.internal_ref` (uuid). Services already receive
  `(req, res)`, so the actor is in hand with minimal plumbing.
- **Registration and login are public** (no `verifyToken`). Self-registration
  has no acting user, so those `created_by`/`modified_by` stay null.
- Column name note: the request listed `created_by` twice; the fourth field is
  read as **`updated_at`**.
- **Branch state:** `feat/entity-audit` (this work) currently points at the same
  commit as `feat/create-donation` (`6411920 "feat: Add create donation
  functionality"`), already on `origin`. That commit added the `Donation` /
  `Payment` entities and `DonationService` **but no migrations**, and did **not**
  register them in the DataSource — so the donation feature cannot persist yet.

## Branch sequencing (per the requested workflow)

1. **On `feat/create-donation`** — complete the donation feature's schema:
   add plain `CREATE TABLE` migrations for `donation` and `payment` (no audit
   columns) and register `Donation` / `Payment` in `datasource.ts` `entities`.
   Commit and push.
2. **Rebase `feat/entity-audit` onto the updated `feat/create-donation`.**
3. **On `feat/entity-audit`** — all the auditing work below, treating
   `donation` / `payment` identically to the other audited tables.

**My call (correct me if wrong):** the four audit columns are added on the
auditing branch via `ALTER` for *all five* tables uniformly — they are **not**
baked into `feat/create-donation`'s `CREATE TABLE`s. This keeps
`feat/create-donation` a self-contained donation feature with no auditing
dependency. (You'd picked "bake them in" when table-creation lived inside this
task; splitting it to its own branch makes ALTER the cleaner seam.)

PRs: `feat/create-donation` already exists on `origin`; I'll push the schema
commit there and surface whether to open/refresh its PR to `main` rather than
auto-opening, since it's your in-flight feature. The auditing PR targets
`feat/create-donation` (stacked) until that merges.

## Approaches considered

### Actor capture (the decided fork)
- **A — Manual stamping (chosen).** Each service sets `created_by` (on create)
  and `modified_by` (on create + update) from `req.user.internal_ref`. Explicit,
  testable, no hidden global state. Cost: every write site must remember to
  stamp. Chosen because the codebase is small and has few write sites.
- **B — Automatic via `AsyncLocalStorage` + stamping subscriber.** Transparent
  to call sites but adds request-scoped global state and more moving parts.
  Rejected per decision.

### History mechanism
- **Use `typeorm-auditing` (chosen).** Confirmed loadable under 1.1.3. Gives the
  decorator + subscriber for free.
- **Hand-rolled subscriber / DB triggers (fallback, not taken).** Would only be
  needed if the library proved broken at runtime; static checks make this
  unlikely. If the integration test reveals a break, we revisit.

## How it will be built (decided)

### 1. `AuditableEntity` base class
New abstract class at `src/domain/common/data/auditable-entity.ts`, extending
TypeORM's `BaseEntity`:

- `created_at` — `@CreateDateColumn` (timestamp, DB-managed).
- `updated_at` — `@UpdateDateColumn` (timestamp, DB-managed).
- `created_by` — `@Column({ type: "uuid", nullable: true })`, stamped manually.
- `modified_by` — `@Column({ type: "uuid", nullable: true })`, stamped manually.

All four nullable-or-defaulted so existing rows, seeded/system rows, and
public self-registration remain valid. Existing entities change `extends
BaseEntity` → `extends AuditableEntity`.

### 2. Audited tables
**`user`, `account`, `charity`, `donation`, `payment`** (see Scope). Each gets
the four columns (via `ALTER`) and a history table. `donation`/`payment` tables
must already exist from step 1 of the branch sequencing.

### 3. Audit (history) entities
One per audited table, e.g. `UserAudit` at
`src/domain/auth/data/audit/user-audit.ts`:

```ts
@AuditingEntity(User)
export class UserAudit extends User implements AuditingEntityDefaultColumns {
    readonly _seq: number;
    readonly _action: AuditingAction;
    readonly _modifiedAt: Date;
}
```

Because the audit entity extends the origin (which now extends
`AuditableEntity`), each history table automatically mirrors the four audit
columns too. Default history table name is `<origin>_audit`.

### 4. DataSource wiring (`src/db/datasource.ts`)
- Add all audit entities to `entities`.
- Add `subscribers: [AuditingSubscriber]`.

### 5. Migrations (`synchronize: false`)
Two new migrations, timestamped **after** the latest existing one
(`1796298970000`) so tables exist first:

- `AddAuditColumns` (~`1796299000000`): `ALTER TABLE` each of the five audited
  tables (`user`, `account`, `charity`, `donation`, `payment`) to add
  `created_at timestamp NOT NULL DEFAULT now()`, `updated_at timestamp NOT NULL
  DEFAULT now()`, `created_by uuid`, `modified_by uuid`.
- `CreateAuditTables` (~`1796299010000`): `CREATE TABLE "<name>_audit"` for each,
  with `_seq BIGSERIAL PRIMARY KEY`, `_action varchar(20) NOT NULL`,
  `_modifiedAt timestamp NOT NULL DEFAULT now()`, then every origin column
  (including the four audit columns) as **nullable** mirrors, plus an index on
  the origin `id`. `down()` drops them.

**DDL-accuracy method:** rather than hand-typing the mirror columns and risking
a mismatch with what the subscriber inserts, the audit-table DDL will be
generated by running TypeORM's schema builder against a throwaway database with
the audit entities registered, then the reviewed SQL is pasted into the
migration. The integration test is the backstop.

### 6. Manual stamping sites
- `DonorAccountCreationService.saveAccount` — set `created_by` and `modified_by`
  = `req.user.internal_ref` on create.
- `AccountEditService.applyChanges` — set `modified_by` = `req.user.internal_ref`
  on update.
- `DonationService` (authed; `donorRef = req.user.internal_ref`) — stamp
  `created_by`/`modified_by` on the `Donation` and each `Payment` it creates,
  and `modified_by` on the donation's status update to `executing`.
- `RegistrationService` (public): the `User` create has no actor → left null.
  (My call; alternative is stamping the new user as their own creator.)
- Actor threaded by passing `req.user?.internal_ref` into the existing save
  helpers.

### 7. Testing
A Postgres-backed integration test (vitest; uses the `compose.yaml` database or
a test DB — plan will confirm existing test infra) asserting:
- migrations run cleanly and the four columns exist on each audited table;
- an insert/update/delete of an audited entity produces `*_audit` rows with the
  right `_action`;
- `created_by` / `modified_by` are persisted when stamped and null otherwise.
This test is the gate that proves the hand-written history DDL matches the
library's runtime inserts.

## Left to the builder

- Exact generated history-table DDL (via the schema-builder method above).
- Test-infrastructure details (how the suite reaches a Postgres instance).
- Precise migration timestamps within the stated ordering.

## Decisions resolved

- Actor capture: **manual stamping** (not automatic).
- Scope: **user, account, charity, donation, payment**; role/user_role excluded.
- donation/payment base tables created first on `feat/create-donation`, this
  branch rebased onto it.
- Audit columns added uniformly via `ALTER` on the auditing branch (my call; see
  Branch sequencing).
