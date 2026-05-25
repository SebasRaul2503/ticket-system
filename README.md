# Ticket System

A production-grade, multi-tenant ticket management SaaS platform.

**Stack:** TypeScript · pnpm workspaces · NestJS · Angular 20 · PostgreSQL · Redis · Docker

---

## Quick start

```bash
cp .env.example .env
docker compose up --build
```

That single command:

- builds the API and web images
- starts Postgres + Redis
- runs database migrations
- seeds initial roles / demo tenant (when enabled)
- starts the NestJS API
- starts the Angular dev server
- starts an nginx proxy on `http://localhost:8080`

| Service                     | URL                                                |
| --------------------------- | -------------------------------------------------- |
| Web app (via proxy)         | http://localhost:8080                              |
| Web app (Angular dev server)| http://localhost:4200  *(proxies /api → API)*      |
| API (via proxy)             | http://localhost:8080/api/v1                       |
| API (direct)                | http://localhost:3000                              |
| Swagger / OpenAPI           | http://localhost:3000/api/docs                     |
| Health check                | http://localhost:3000/health                       |
| Postgres                    | `localhost:5432` (user `ticket`, password `ticket`)|
| Redis                       | `localhost:6380`                                   |

Either `:8080` (the nginx reverse proxy) or `:4200` (the Angular dev server
with a built-in `/api` proxy) works as a single entry point.

To stop everything: `docker compose down` (use `down -v` to wipe volumes).

---

## Repository layout

```
.
├── apps/
│   ├── api/                  NestJS backend
│   └── web/                  Angular 20 frontend (standalone, signals)
├── packages/
│   ├── shared/               Cross-app types & DTO contracts
│   ├── tsconfig/             Shared TypeScript configs
│   └── eslint-config/        Shared ESLint configs
├── infrastructure/
│   └── nginx/                Reverse proxy configs (dev + prod)
├── docker-compose.yml
├── pnpm-workspace.yaml
└── README.md
```

---

## Development workflows

### Hot reload (Docker, recommended)

`docker compose up --build` mounts the host source into containers; both API and Web reload on save.

### Running natively

```bash
pnpm install
pnpm --filter @ticket-system/shared build
# In one terminal:
pnpm api:dev
# In another:
pnpm web:dev
```

You'll need local Postgres + Redis (or just run `docker compose up postgres redis`).

### Tests

```bash
pnpm test                 # all workspaces
pnpm --filter @ticket-system/api test:cov
pnpm --filter @ticket-system/web test
```

### Lint / format

```bash
pnpm lint
pnpm format
```

### Migrations

```bash
pnpm migration:run
pnpm migration:revert
pnpm migration:generate apps/api/src/database/migrations/MyMigration
```

---

## Environment variables

See [`.env.example`](./.env.example). Required in production:

- `JWT_ACCESS_SECRET` (≥32 chars)
- `JWT_REFRESH_SECRET` (≥32 chars)
- `POSTGRES_PASSWORD`
- `CORS_ORIGINS`

The API validates `process.env` at boot via `class-validator`; missing or invalid vars
cause a clean fail-fast with a descriptive error.

---

## Architecture highlights

- **Multi-tenant from day one** — every business entity carries `tenant_id`; tenant
  isolation is enforced at the service/repository layer via guards + scoped queries.
- **Strict TypeScript everywhere** — `noImplicitAny`, `strictNullChecks`, shared types.
- **Layered NestJS modules** — config, database, common (filters/guards/decorators),
  modules (auth, users, tenants, tickets, comments).
- **JWT with refresh rotation** — access tokens short-lived (15m); refresh tokens stored
  hashed in Postgres and revocable per session.
- **RBAC with permissions** — system roles `owner`, `admin`, `agent`, `customer`; every
  endpoint is permission-gated.
- **Audit-ready** — Pino structured logs, redacted secrets, request IDs.

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for the full breakdown.

---

## Iterations

The repo is built incrementally; each iteration ends with a green test suite, a
clean migration set, and a working compose stack. See `docs/ITERATIONS.md`.

---

## License

Proprietary. Built to be sold to real companies.
