# Donations

A backend service for processing charitable donations, built with
[TypeScript](https://www.typescriptlang.org/), [Express](https://expressjs.com/),
[TypeORM](https://typeorm.io/) and [PostgreSQL](https://www.postgresql.org/).

> **Status:** early stage. User registration and authentication are implemented
> (JWT-based, with role-based access control); the donation/payment side of the
> data model is documented ahead of implementation.

## Overview

The service is intended to record donations and settle them as one or more
payments between accounts. A single donation can be split across multiple
recipients (for example, 50% to a charity and 50% to a fund), with each payment
drawing its payment method from the processing scheme attached to the ordering
party's account.

Users register and authenticate against the service; each user holds one or more
roles (`donor`, `admin`, `charity`) which gate access to protected routes.

See [`docs/data_model.puml`](docs/data_model.puml) for the full entity model and
relationships.

## Requirements

- [Node.js](https://nodejs.org/) (see `node` in `devDependencies`; the project
  targets a current release)
- npm
- [PostgreSQL](https://www.postgresql.org/) — run your own instance, or use the
  provided Docker Compose service (see [Database](#database)).

## Environment variables

The server reads configuration from a `.env` file at the project root (loaded via
[`dotenv`](https://github.com/motdotla/dotenv)). This file is git-ignored; create
it locally with:

| Variable       | Description                                                        |
| -------------- | ------------------------------------------------------------------ |
| `POSTGRES_URI` | PostgreSQL connection string, e.g. `postgres://user:pass@host:5432/db`. |
| `JWT_SECRET`   | Secret key used to sign and verify JWT auth tokens.                |
| `PORT`         | Port for the HTTP server (the code currently defaults to `3000`).  |

Example `.env`:

```bash
POSTGRES_URI=postgres://donations:example@localhost:5432/donations
JWT_SECRET=change-me
PORT=3000
```

## Database

The schema is managed with TypeORM. Migrations (table creation and seeding of the
application roles) run automatically on startup, and entity synchronization is
enabled, so the first run provisions the schema for you.

A [Docker Compose](compose.yaml) file is included to run PostgreSQL 16 locally:

```bash
docker compose up -d db
```

This starts Postgres with database `donations`, user `donations`, password
`example`, on port `5432` — matching the example `POSTGRES_URI` above. Data
persists in the `pgdata` volume.

## Getting started

```bash
# Install dependencies
npm install

# Start the database (or point POSTGRES_URI at your own instance)
docker compose up -d db

# Create your .env (see Environment variables above)

# Run in development mode (auto-reloads on file changes)
npm run dev
```

The server starts on [http://localhost:3000](http://localhost:3000).

```bash
curl http://localhost:3000/
# Hello, TypeScript + Express!
```

## API

| Method | Route                       | Description                                             |
| ------ | --------------------------- | ------------------------------------------------------- |
| `GET`  | `/`                         | Placeholder health/hello route.                         |
| `POST` | `/api/auth/donor/register`  | Register a new donor (`firstName`, `lastName`, `email`, `password`). |
| `POST` | `/api/auth/login`           | Log in (`email`, `password`); returns a JWT valid for 1 day. |

### Authentication & authorization

Protected routes expect a bearer token in the `Authorization` header
(`Authorization: Bearer <token>`). The `verifyToken` middleware validates the JWT
and attaches the decoded user to the request; the `verifyRole([...])` middleware
restricts a route to the given roles. Passwords are hashed with
[`bcryptjs`](https://github.com/dcodeIO/bcrypt.js) before storage.

Example:

```bash
# Register a donor
curl -X POST http://localhost:3000/api/auth/donor/register \
  -d firstName=Ada -d lastName=Lovelace \
  -d email=ada@example.com -d password=secret

# Log in and capture the token
curl -X POST http://localhost:3000/api/auth/login \
  -d email=ada@example.com -d password=secret
```

## Scripts

| Script               | Description                                               |
| -------------------- | --------------------------------------------------------- |
| `npm run dev`        | Run the server with `tsx watch` (hot reload from `src/`). |
| `npm run build`      | Compile TypeScript to `dist/` via `tsc`.                  |
| `npm start`          | Run the compiled server from `dist/server.js`.            |
| `npm test`           | Run the test suite once with [Vitest](https://vitest.dev/). |
| `npm run test:watch` | Run the test suite in watch mode.                         |

For a production-style run, build first and then start:

```bash
npm run build
npm start
```

## Testing

Tests use [Vitest](https://vitest.dev/) with
[Supertest](https://github.com/ladjs/supertest) for HTTP-level integration tests.
Configuration lives in `vitest.config.ts` (it enables TypeORM's decorator
transpilation and loads `test/setup.ts`).

```bash
npm test
```

The unit/integration suite runs without a database. The auditing system is
verified separately against a real Postgres, because TypeORM cannot load the
`.ts` migration files under Vitest's transform. Start the database and run the
verification script:

```bash
podman compose up -d db   # or: docker compose up -d db
npx tsx scripts/verify-audit.ts
```

It applies the migrations, exercises create/update/delete so the audit history
tables are populated, and checks stamping and migration reversibility.

## Project structure

```
.
├── docs/
│   └── data_model.puml       # Entity-relationship model (PlantUML)
├── src/
│   ├── db/
│   │   ├── datasource.ts      # TypeORM DataSource (Postgres, migrations, sync)
│   │   └── migrations/        # Schema creation + role seeding
│   ├── domain/
│   │   └── auth/
│   │       ├── data/          # User / Role / UserRole entities and enums
│   │       └── middleware/    # JWT verification and role-based access control
│   ├── routes/
│   │   └── auth.ts            # /api/auth register and login handlers
│   └── server.ts             # Express application entry point
├── test/
│   ├── integration/          # Supertest route tests
│   ├── unit/                 # Middleware and entity unit tests
│   └── setup.ts
├── compose.yaml              # Local PostgreSQL via Docker Compose
├── package.json
├── tsconfig.json             # Compiles src/ -> dist/ (CommonJS, ES2020, strict, decorators)
├── vitest.config.ts
└── README.md
```

## Data model

The data model (PlantUML) covers the core entities:

- **user** / **role** / **user_roles** — users (with name and email) and their
  roles, resolved through a join table that carries a per-assignment status (a
  user can hold multiple roles).
- **donation** — a donation that can result in multiple **payment**s.
- **payment** — a transfer between an ordering party account and a counter party
  account.
- **account** — an account belonging to a user or a charity.
- **processing_scheme** — the payment method configuration attached to an account.
- **charity** — a donation recipient.

To render the diagram, install [PlantUML](https://plantuml.com/) and run:

```bash
plantuml docs/data_model.puml
```
