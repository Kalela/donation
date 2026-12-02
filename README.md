# Donations

A backend service for processing charitable donations, built with
[TypeScript](https://www.typescriptlang.org/) and [Express](https://expressjs.com/).

> **Status:** early scaffold. The server currently exposes a single placeholder
> route; the data model is documented ahead of implementation.

## Overview

The service is intended to record donations and settle them as one or more
payments between accounts. A single donation can be split across multiple
recipients (for example, 50% to a charity and 50% to a fund), with each payment
drawing its payment method from the processing scheme attached to the ordering
party's account.

See [`docs/data_model.puml`](docs/data_model.puml) for the full entity model and
relationships.

## Requirements

- [Node.js](https://nodejs.org/) (see `node` in `devDependencies`; the project
  targets a current release)
- npm

## Getting started

```bash
# Install dependencies
npm install

# Run in development mode (auto-reloads on file changes)
npm run dev
```

The server starts on [http://localhost:3000](http://localhost:3000).

```bash
curl http://localhost:3000/
# Hello, TypeScript + Express!
```

## Scripts

| Script          | Description                                               |
| --------------- | --------------------------------------------------------- |
| `npm run dev`   | Run the server with `tsx watch` (hot reload from `src/`). |
| `npm run build` | Compile TypeScript to `dist/` via `tsc`.                  |
| `npm start`     | Run the compiled server from `dist/server.js`.            |

For a production-style run, build first and then start:

```bash
npm run build
npm start
```

## Project structure

```
.
├── docs/
│   └── data_model.puml   # Entity-relationship model (PlantUML)
├── src/
│   └── server.ts         # Express application entry point
├── package.json
├── tsconfig.json         # Compiles src/ -> dist/ (CommonJS, ES2020, strict)
└── README.md
```

## Data model

The data model (PlantUML) covers the core entities:

- **user** / **role** / **user_roles** — users and their roles, resolved through
  a join table (a user can hold multiple roles).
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
