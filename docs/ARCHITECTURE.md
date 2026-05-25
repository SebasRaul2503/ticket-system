# Architecture

## High-level

```
┌────────────┐    ┌─────────────────┐    ┌─────────────┐
│  Angular   │ ─► │  nginx (proxy)  │ ─► │  NestJS API │
│  (web)     │    │  /api → :3000   │    │  (Node 20)  │
└────────────┘    │  /    → :4200   │    └──────┬──────┘
                  └─────────────────┘           │
                                       ┌────────┼────────┐
                                       ▼                 ▼
                                ┌────────────┐   ┌────────────┐
                                │ Postgres16 │   │  Redis 7   │
                                └────────────┘   └────────────┘
```

## Multi-tenancy

The system uses a **shared schema, row-level tenant_id** model:

- Every business entity inherits `TenantScopedEntity` (`id`, `tenant_id`, timestamps,
  soft delete).
- `TenantGuard` extracts `tenantId` from the JWT and attaches it to the request.
- Services use a `TenantContext` (request-scoped) that is asserted in every query.
- Composite indexes `(tenant_id, ...)` are applied to every queryable column.

Why this model (vs schema-per-tenant or db-per-tenant): operational simplicity,
cheap onboarding of new tenants, much easier cross-cutting features (audit, reporting).
Migration risk is mitigated by:

1. Mandatory tenant_id on every query (enforced by repository base class)
2. Integration tests covering tenant isolation
3. (Future) optional Postgres RLS as defense-in-depth

## RBAC

- **Roles** are per-tenant (system seeds `owner`, `admin`, `agent`, `customer`).
- **Permissions** are global enum values (`ticket:create`, `ticket:read:all`, …).
- A user has many roles; permissions are the union.
- `@RequirePermissions(...)` decorator + `PermissionsGuard` gate endpoints.

## Auth flow

1. `POST /auth/register-tenant` — creates a tenant, the owner user, system roles, returns tokens.
2. `POST /auth/login` — verifies password, issues access (15m) + refresh (7d).
3. `POST /auth/refresh` — rotates the refresh token (one-time use, parent revoked).
4. `POST /auth/logout` — revokes the refresh token family.

Refresh tokens are stored as bcrypt hashes in `auth_refresh_tokens(user_id, token_hash, expires_at, revoked_at)`.

## Error handling

Global exception filter normalizes every error to:

```json
{ "statusCode": 400, "message": "...", "error": "Bad Request", "timestamp": "...", "path": "..." }
```

## Logging

- Pino structured logs.
- Request IDs propagated via `X-Request-Id`.
- Redacts `authorization`, `cookie`, `password`, `token` fields.

## Migration strategy

- TypeORM with **explicit migrations** — `synchronize` is forbidden in any env.
- Each migration is reversible.
- The dev entrypoint runs `migration:run` on container boot.

## Future-proofing

- A `mobile/` app can be added under `apps/` without touching the backend.
- The `packages/shared` package guarantees DTO/type parity across clients.
- Webhooks + public API are designed to live in `modules/integrations/`.
