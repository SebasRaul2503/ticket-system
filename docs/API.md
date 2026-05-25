# HTTP API

Versioned under `/api/v1`. All non-public endpoints require a Bearer access token
on `Authorization: Bearer <jwt>`. Swagger UI lives at `/api/docs` when
`SWAGGER_ENABLED=true`.

## Auth

| Method | Path                          | Auth | Description                                        |
| ------ | ----------------------------- | ---- | -------------------------------------------------- |
| POST   | `/auth/register-tenant`       | —    | Create a tenant + owner user. Returns tokens.      |
| POST   | `/auth/login`                 | —    | Returns access + refresh tokens.                   |
| POST   | `/auth/refresh`               | —    | Rotates refresh; old token becomes invalid.        |
| POST   | `/auth/logout`                | —    | Revokes the entire refresh-token family.           |
| GET    | `/auth/me`                    | ✓   | Current user, tenant, roles, permissions.          |

## Tickets

All endpoints scoped to the authenticated tenant. Visibility further refined
by `TICKET_READ_ALL` / `TICKET_READ_ASSIGNED` / `TICKET_READ_OWN`.

| Method | Path                              | Permission                                        | Notes                                              |
| ------ | --------------------------------- | ------------------------------------------------- | -------------------------------------------------- |
| GET    | `/tickets`                        | one of READ_*                                     | Paged. Filters: status, priority, type, search…   |
| POST   | `/tickets`                        | `ticket:create`                                   | Reporter = current user.                           |
| GET    | `/tickets/:id`                    | visible to actor                                   | 404 if not visible (no enumeration).               |
| PATCH  | `/tickets/:id`                    | `ticket:update:*` (+ `ticket:assign` for assignee) | Workflow-checked status transitions.               |
| DELETE | `/tickets/:id`                    | `ticket:delete`                                    | Soft delete.                                        |
| GET    | `/tickets/:id/comments`           | visible to actor                                   | Filters internal comments unless `comment:internal`. |
| POST   | `/tickets/:id/comments`           | `comment:create` (+ `comment:internal` if internal) |                                                    |
| DELETE | `/tickets/comments/:commentId`    | `comment:delete:any` OR `:own`-on-self            |                                                    |

## Health

| Method | Path                | Auth | Description                                   |
| ------ | ------------------- | ---- | --------------------------------------------- |
| GET    | `/health`           | —    | Process uptime + timestamp.                   |
| GET    | `/health/live`      | —    | Liveness — for k8s/docker healthchecks.       |
| GET    | `/health/ready`     | —    | Readiness — runs `SELECT 1` against DB.       |

## Error shape

Every error normalises to:

```json
{
  "statusCode": 400,
  "message": "validation failed",
  "error": "Bad Request",
  "timestamp": "2026-05-24T03:00:00.000Z",
  "path": "/api/v1/tickets"
}
```

`message` is either a string or an array of strings (for validation errors).
