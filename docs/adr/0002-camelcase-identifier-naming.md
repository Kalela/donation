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
- **Migration carried out.** The snake_case models and entities that predated
  this ADR were renamed to camelCase in `refactor/fields-fixup`. DB columns were
  kept snake_case via explicit `@Column({ name: "snake_case" })` on each renamed
  entity property (the dependency-free alternative to a global
  `SnakeNamingStrategy`, chosen given the unusual `typeorm@1.1.3` and the
  `typeorm-auditing` subscriber). Table names derive from the (unchanged) entity
  class names, so no `@Entity` or migration change was needed. The audit history
  entities inherit the parent columns, so they followed automatically.
- **Enforcement.** The rule lives in `eslint.config.mjs`
  (`@typescript-eslint/naming-convention`), as finally wired up:

  ```jsonc
  { "selector": "default",               "format": ["camelCase"], "leadingUnderscore": "allow" },
  { "selector": "variable",              "format": ["camelCase", "UPPER_CASE"], "leadingUnderscore": "allow" },
  { "selector": "parameter",             "format": ["camelCase"], "leadingUnderscore": "allow" },
  { "selector": "import",                "format": ["camelCase", "PascalCase"] },
  { "selector": "typeLike",              "format": ["PascalCase"] },
  { "selector": "enumMember",            "format": ["camelCase", "PascalCase"] },
  { "selector": "property",              "format": ["camelCase"], "leadingUnderscore": "allow" },
  { "selector": "typeProperty",          "format": ["camelCase"] },
  { "selector": "objectLiteralProperty", "format": ["camelCase", "PascalCase"] }
  ```

  Notes: PascalCase is allowed for class imports and for object-literal keys that
  name a type/entity (e.g. repository mock maps); a leading underscore is allowed
  for framework-mandated fields such as `typeorm-auditing`'s `_modifiedAt`;
  enum-member names follow the existing lowercase style (valid camelCase). In
  every case `snake_case` is still rejected, which is the point.
- **The AI follows this automatically.** The `engineering-standards` skill's ADR
  Compliance step reads this record, so new code is checked against it without
  any change to the skill itself.
