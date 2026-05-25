ARG NODE_VERSION=20.19.4

FROM node:${NODE_VERSION}-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.33.4 --activate
WORKDIR /app
ENV CI=true

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/tsconfig/package.json ./packages/tsconfig/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile=false

FROM deps AS build
COPY packages ./packages
COPY apps/web ./apps/web
RUN rm -rf apps/web/dist apps/web/.angular packages/shared/dist && \
    pnpm --filter @ticket-system/shared build && \
    pnpm --filter @ticket-system/web build:prod

FROM nginx:1.27-alpine AS runner
RUN apk add --no-cache curl
COPY --from=build /app/apps/web/dist/web/browser /usr/share/nginx/html
COPY infrastructure/nginx/web.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
  CMD curl -fsS http://localhost/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]

FROM deps AS dev
COPY packages ./packages
COPY apps/web ./apps/web
RUN rm -rf packages/shared/dist && \
    pnpm --filter @ticket-system/shared build
ENV NODE_ENV=development
WORKDIR /app/apps/web
EXPOSE 4200
CMD ["pnpm", "start"]
