#!/bin/sh
set -e

cd /app

echo "[entrypoint] Waiting for postgres on $POSTGRES_HOST:$POSTGRES_PORT..."
ATTEMPTS=0
until node -e "require('net').createConnection({host:'$POSTGRES_HOST',port:$POSTGRES_PORT}).on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))" 2>/dev/null; do
  ATTEMPTS=$((ATTEMPTS+1))
  if [ $ATTEMPTS -gt 60 ]; then
    echo "[entrypoint] Postgres did not become reachable in time"
    exit 1
  fi
  sleep 1
done
echo "[entrypoint] Postgres reachable."

if [ "$RUN_MIGRATIONS_ON_BOOT" = "true" ]; then
  echo "[entrypoint] Running migrations..."
  pnpm --filter @ticket-system/api migration:run || { echo "[entrypoint] migration failed"; exit 1; }
fi

if [ "$RUN_SEED_ON_BOOT" = "true" ]; then
  echo "[entrypoint] Running seed (idempotent)..."
  pnpm --filter @ticket-system/api seed || echo "[entrypoint] seed skipped/failed (non-fatal in dev)"
fi

echo "[entrypoint] Starting API in dev mode..."
cd /app/apps/api
exec pnpm start:dev
