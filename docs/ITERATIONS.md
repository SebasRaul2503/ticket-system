# Iterations

Each iteration ends with: green tests, passing lint, clean docker-compose boot,
and a focused commit.

## Iteration 1 — Foundation

- pnpm workspaces (`apps/api`, `apps/web`, `packages/shared|tsconfig|eslint-config`)
- Shared TypeScript + ESLint + Prettier configs
- NestJS skeleton: config validation, logging, global filter, health probes, swagger
- Angular 20 skeleton: standalone components, signals, router, landing page
- Docker Compose stack (Postgres, Redis, API dev, Web dev, nginx proxy)
- `.env.example`, READMEs, architecture doc
- Tests: env-validation, health controller, app component

## Iteration 2 — Data model

- `BaseEntity` + `TenantScopedEntity` (uuid, timestamps, soft delete, tenant_id)
- Tenant, Role, Permission, User entities
- Initial migration
- Seed: system roles + (optional) demo tenant

## Iteration 3 — Auth

- JWT access/refresh with rotation
- Bcrypt password hashing
- Guards: JwtAuthGuard, TenantGuard, PermissionsGuard
- Endpoints: register-tenant, login, refresh, logout, me
- Throttler tightened on /auth/*
- Unit + integration tests

## Iteration 4 — Ticketing

- Ticket entity (status, priority, type, reporter, assignee, tags)
- Comments (internal vs public)
- CRUD with tenant-isolated queries
- Per-tenant ticket-number sequence
- Integration tests covering tenant isolation

## Iteration 5 — Frontend foundation

- Auth interceptor with refresh-on-401
- Auth guards
- Login / register-tenant / app shell
- API client services using `@ticket-system/shared` types

## Iteration 6 — Ticketing UI

- Ticket list (filters, pagination)
- Ticket detail + comments thread
- Create / edit / assign / status transitions

## Iteration 7 — CI/CD & validation

- GitHub Actions: lint, test, build, image build
- Full e2e validation of golden paths
- Production Dockerfile target verified
