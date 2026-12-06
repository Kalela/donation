# ADR-0002: camelCase for identifiers and JSON payloads

- **Status:** Accepted
- **Date:** 2026-12-06
- **Deciders:** Engineering

## Context

TypeScript identifiers in the codebase are inconsistent: some models and entities
use `snake_case` field names (e.g. `account_holder_name`, `account_alias`,
`internal_ref` in `src/routes/ledger/models/account-edit-request.ts` and the
`src/domain/**/data` entities), while idiomatic TypeScript and the rest of the
code use `camelCase`. The inconsistency leaks into HTTP request/response JSON,
where it becomes part of the API contract, and leaves contributors (human and AI)
guessing which casing to use for new code.

Two scopes need separating:

- **Code identifiers and the JSON wire contract** — variables, parameters,
  object properties, and the request/response bodies clients send and receive.
- **Database column names** — a TypeORM entity's property name defaults to its DB
  column name, so renaming entity properties would otherwise force column
  renames. DB column casing is a persistence detail, not part of the API, and
  renaming live columns is costly and risky.

## Decision

We will use **`camelCase` for all TypeScript identifiers and for every JSON
request and response payload** — including the properties of request/response
models. `PascalCase` is reserved for types, classes, interfaces, and enums;
`UPPER_SNAKE_CASE` for module-level constants.

**Database columns stay `snake_case`.** Entity *properties* are `camelCase` like
all other code, and the snake_case column name is produced by a TypeORM
`SnakeNamingStrategy` (or an explicit `@Column({ name: '...' })` where a strategy
is not applied). This keeps "camelCase everywhere" true for code and the wire
without rewriting the schema.

This decision is **enforced mechanically** by an ESLint
`@typescript-eslint/naming-convention` rule (see Consequences), so a violation
fails lint/CI rather than relying on review.

## Consequences

- **Breaking API change.** Existing snake_case request/response fields
  (`account_holder_name`, `account_alias`, `user_internal_ref`,
  `account_number`, ...) become camelCase, changing the JSON keys clients send
  and receive. This must be coordinated with any API consumers and called out in
  the release notes.
- **Follow-up refactor required.** The current snake_case models and entities
  predate this ADR. They are migrated in a dedicated change that: (1) adds the
  TypeORM `SnakeNamingStrategy` so DB columns are untouched, (2) renames entity
  properties and request/response model fields to camelCase, and (3) does so
  TDD-first per the `engineering-standards` skill. Until that lands, the existing
  files are known, recorded debt — not a counter-example to this ADR.
- **Enforcement.** Add ESLint with `@typescript-eslint/naming-convention`
  configured roughly as:

  ```jsonc
  "@typescript-eslint/naming-convention": [
    "error",
    { "selector": "default",            "format": ["camelCase"] },
    { "selector": "variable",           "format": ["camelCase", "UPPER_CASE"] },
    { "selector": "typeLike",           "format": ["PascalCase"] },
    { "selector": "enumMember",         "format": ["PascalCase"] },
    { "selector": "property",           "format": ["camelCase"] },
    { "selector": "objectLiteralProperty",
      "format": null,
      "filter": { "regex": "^[a-z]+(_[a-z]+)+$", "match": false } }
  ]
  ```

  The exact selectors are finalised when the rule is wired up; the intent is:
  camelCase properties everywhere, PascalCase types, no snake_case members. A
  wire-mapping layer, if one is introduced instead of renaming columns, is the
  only place snake_case keys may appear, and only as string-keyed maps.
- **The AI follows this automatically.** The `engineering-standards` skill's ADR
  Compliance step reads this record, so new code is checked against it without
  any change to the skill itself.
