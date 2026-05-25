# Roadmap

The platform has been built across 7 iterations covering Phase 1 (foundation)
and Phase 2 (core ticketing). This document tracks the remaining phases.

## ✓ Phase 1 — Foundation (delivered)

Iterations 1–3: monorepo, Docker, multi-tenant data model, JWT auth with
rotating refresh, RBAC + permission guards, tenant isolation.

## ✓ Phase 2 — Core ticketing (delivered)

Iteration 4–6: ticket entity with status state machine, per-tenant numbering,
assignments, comments (public + internal), search/filter/pagination, and the
Angular UI for the full CRUD flow.

## Phase 3 — Dashboards, metrics, SLA, notifications

- Dashboard endpoints: counts by status/priority/type, average resolution time,
  ticket volume per assignee.
- SLA module: SLA definitions per priority + tenant (first-response, resolve);
  events fired on ticket transitions; breach detection cron.
- Notification module: email + in-app, opt-in per user.
- Reporting export (CSV).

Suggested layout:

```
apps/api/src/modules/sla
apps/api/src/modules/notifications
apps/api/src/modules/reporting
```

## Phase 4 — Automations, rules, audit, knowledge base

- Audit log: append-only event log per tenant. Reuse `BaseEntity` + a query
  on every mutation via a NestJS interceptor.
- Rule engine: when-this-then-that for tickets (auto-assign, auto-tag,
  escalate on SLA breach).
- Knowledge base: hierarchical articles per tenant, full-text search.

## Phase 5 — Public API, webhooks, integrations

- Personal access tokens with scoped permissions.
- Webhook subscriptions per tenant; delivery worker with retry/backoff.
- First-party integrations: Slack, MS Teams, generic SMTP.
- OpenAPI export with versioning.

## Cross-cutting

- E2E suite (Playwright) once the UI matures.
- Observability: OTel traces + Prometheus metrics.
- i18n.
- Storybook for the Angular component library extracted into `packages/ui`.
