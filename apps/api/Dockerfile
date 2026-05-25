ARG NODE_VERSION=20.19.4

FROM node:${NODE_VERSION}-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.33.4 --activate
WORKDIR /app
ENV CI=true PNPM_HOME=/usr/local/share/pnpm
ENV PATH=$PNPM_HOME:$PATH

# ---- Dependencies (cached) ----
FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/tsconfig/package.json ./packages/tsconfig/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile=false

# ---- Build ----
FROM deps AS build
COPY packages ./packages
COPY apps/api ./apps/api
RUN rm -f apps/api/tsconfig.build.tsbuildinfo apps/api/tsconfig.tsbuildinfo && \
    rm -rf apps/api/dist packages/shared/dist && \
    pnpm --filter @ticket-system/shared build && \
    pnpm --filter @ticket-system/api build && \
    ls -la apps/api/dist | head -20

# ---- Production deps only ----
FROM base AS prod-deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/tsconfig/package.json ./packages/tsconfig/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --prod --frozen-lockfile=false

# ---- Runtime ----
FROM node:${NODE_VERSION}-alpine AS runner
RUN apk add --no-cache tini curl && \
    addgroup -S app && adduser -S app -G app
WORKDIR /app
ENV NODE_ENV=production
COPY --from=prod-deps --chown=app:app /app/node_modules ./node_modules
COPY --from=prod-deps --chown=app:app /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build --chown=app:app /app/packages/shared/dist ./packages/shared/dist
COPY --from=build --chown=app:app /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build --chown=app:app /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=app:app /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=app:app /app/package.json /app/pnpm-workspace.yaml ./
USER app
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
  CMD curl -fsS http://localhost:3000/health/live || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]

# ---- Dev runtime (used by docker-compose for development) ----
FROM deps AS dev
COPY packages ./packages
COPY apps/api ./apps/api
RUN rm -rf packages/shared/dist && \
    pnpm --filter @ticket-system/shared build
ENV NODE_ENV=development
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["pnpm", "start:dev"]
