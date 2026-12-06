# ADR-0004: Monetary amounts stored as numeric(23,8)

- **Status:** Proposed
- **Date:** 2026-12-06
- **Deciders:** Engineering

## Context

Monetary amounts on the `donation` and `payment` entities were persisted as
`varchar` columns, with the TypeScript property typed `string`. The domain layer
already models money precisely — `MonetaryAmount.amount` is a `decimal.js`
`Decimal` (`src/domain/common/models/monetary-amount.ts`), and services do all
arithmetic in `Decimal`, calling `.toString()` only at the persistence boundary.

`varchar` for an amount has drawbacks: the database cannot enforce that the value
is numeric or bounded, and ordering/aggregation are lexical rather than numeric
(`"100" < "20"`). We considered three column types:

- **`varchar`** — the status quo; no numeric guarantees.
- **`double precision` / float** — rejected: binary floating point cannot
  represent decimal fractions exactly, which is unacceptable for money.
- **`numeric(precision, scale)`** — exact decimal arithmetic and DB-enforced
  range/scale.

A second question is the TypeScript type. The `pg` driver returns `numeric`
columns as **strings** (not JS `number`) specifically to avoid float precision
loss, so the natural mapping for the entity property is `string`, not `number`
and not `Decimal` (TypeORM has no native `Decimal` mapping without a custom
column transformer).

## Decision

We will store monetary amount columns as **`numeric(23,8)`** — 23 total digits of
precision with 8 digits of scale (fractional). This is applied to
`donation.amount` and `payment.amount`, and is the standard for any future
monetary amount column.

The entity property **stays typed `string`**, matching what the `pg` driver
returns. `decimal.js` `Decimal` remains confined to the domain/service layer;
conversion happens at the persistence boundary (`Decimal` ⇄ `string`), not in the
entity. We will **not** add a TypeORM column transformer to surface `Decimal` on
the entity.

`23,8` gives 15 integer digits and 8 fractional digits: large enough for any
realistic fiat total (up to ~10^15 major units) while carrying 8 decimal places,
which covers sub-cent fiat splits and 8-decimal crypto-style denominations
without rounding at the storage layer.

## Consequences

- **Database enforces the contract.** Non-numeric values are rejected, and values
  are range/scale-checked, sorted, and aggregated numerically.
- **Read-back format changes.** A `numeric(23,8)` value reads back as a
  scale-padded string (e.g. `"60"` persists and returns as `"60.00000000"`). Code
  that compares amount strings by raw equality must normalise through `Decimal`
  (`new Decimal(a).equals(b)`) rather than `===`. Domain code already routes
  amounts through `Decimal`, so this is safe there; the existing integration
  tests mock the entities and assert the pre-persistence `Decimal.toString()`
  value, so they are unaffected.
- **Migration required.** Column type changes are delivered by an ALTER migration
  (`AmountColumnsToNumeric`), casting existing values with `USING amount::numeric`
  and reversible via `USING amount::character varying`. Future amount columns are
  created as `numeric(23,8)` directly.
- **New constraint for other features.** Any new monetary amount column uses
  `@Column({ type: "numeric", precision: 23, scale: 8 })` with a `string`
  property, not `varchar`, `float`, or a bare `number`. The
  `engineering-standards` skill's ADR Compliance step validates against this.
- **No transformer.** Keeping the entity property a `string` preserves the
  entity-as-dumb-DTO boundary and avoids coupling persistence to `decimal.js`.
