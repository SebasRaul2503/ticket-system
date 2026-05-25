# Deployment

The repo ships with two Dockerfile targets:

- `apps/api/Dockerfile`
  - `dev` — used by `docker-compose.yml`; pnpm with bind-mounted source, watches.
  - `runner` — production image: Node 20 alpine, distroless-style; runs as `app`
    user; tini as PID 1; healthcheck on `/health/live`.
- `apps/web/Dockerfile`
  - `dev` — runs `ng serve --host 0.0.0.0`.
  - `runner` — nginx 1.27 serving the built `dist/web/browser`. SPA fallback +
    `/api` proxy to `api:3000`.

## Local dev

```bash
cp .env.example .env
docker compose up --build
```

Stack: postgres, redis, api (dev mode), web (dev mode), nginx proxy.

## Production-style smoke test (local)

Build the runner targets:

```bash
docker build -f apps/api/Dockerfile --target runner -t ticket-system-api:prod .
docker build -f apps/web/Dockerfile --target runner -t ticket-system-web:prod .
```

Run with externalised secrets and a managed Postgres / Redis.

## Required environment variables (production)

| Name                 | Notes                                         |
| -------------------- | --------------------------------------------- |
| `NODE_ENV`           | `production`                                  |
| `PORT`               | API port (default `3000`)                     |
| `POSTGRES_HOST`      | resolvable hostname                            |
| `POSTGRES_PORT`      |                                                |
| `POSTGRES_USER`      |                                                |
| `POSTGRES_PASSWORD`  | use a secret manager — not env files          |
| `POSTGRES_DB`        |                                                |
| `REDIS_HOST`         |                                                |
| `REDIS_PORT`         |                                                |
| `REDIS_PASSWORD`     | optional                                       |
| `JWT_ACCESS_SECRET`  | ≥ 32 chars, rotate periodically                |
| `JWT_REFRESH_SECRET` | ≥ 32 chars                                     |
| `JWT_ACCESS_TTL`     | e.g. `15m`                                     |
| `JWT_REFRESH_TTL`    | e.g. `7d`                                      |
| `CORS_ORIGINS`       | comma-separated list of origins                |
| `BCRYPT_ROUNDS`      | `12` recommended in production                 |
| `SWAGGER_ENABLED`    | `false` in production                          |
| `THROTTLE_TTL_MS`    |                                                |
| `THROTTLE_LIMIT`     |                                                |
| `LOG_LEVEL`          | `info` or `warn`                               |
| `RUN_MIGRATIONS_ON_BOOT` | `true` for the first replica; `false` for others to avoid races |

## Migrations

Run before traffic hits a new revision:

```bash
docker run --rm \
  -e POSTGRES_HOST=... -e POSTGRES_PORT=... -e POSTGRES_USER=... \
  -e POSTGRES_PASSWORD=... -e POSTGRES_DB=... \
  ticket-system-api:prod \
  node dist/main.js migration:run    # or run via the migration CLI
```

(Or use a dedicated migration job in your CD pipeline that runs the
`pnpm migration:run` task using the build image.)

## Observability

- Logs are Pino-structured JSON in production; ship to your logging backend.
- `/health/ready` for k8s readiness probe.
- `/health/live` for liveness.
- Metrics endpoint to be added in a future iteration.

## Reverse proxy

In production the system expects to sit behind a TLS-terminating reverse proxy
(nginx, Cloudflare, ALB, etc.). The bundled nginx in `apps/web` is for the
single-host docker-compose convenience. In a clustered deployment, replace it
with your real edge: route `/api/v1/*` to the API service and everything else
to the web service.

## Scaling

- API is stateless — scale horizontally behind the proxy.
- Refresh tokens are stored in Postgres so any instance can validate/rotate.
- Postgres needs the usual hardening (replication, PITR, connection pooler).
- Redis is reserved for future use (caching, rate-limit backing); currently
  the throttler keeps state in-process per instance.
