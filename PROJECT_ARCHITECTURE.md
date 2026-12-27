# ILOX CRM — Project Architecture (Phase 0)

**Date:** 2026-11-20  
**Status:** Phase 0 baseline (repository audit complete, greenfield application scaffold pending)  
**Product:** ILOX CRM — *Every Lead. Every Channel. One Intelligent CRM.*  
**Owner:** ILOX Ventures Private Limited

---

## 1. Repository Audit Summary

### 1.1 Current workspace state
- **Working directory:** `C:\Users\Dell\Documents\Default Project`
- **Git repository:** No
- **Application source:** None found
- **Package manifests / lockfiles:** None
- **Framework config:** None
- **Environment files:** None
- **Database schema/migrations:** None
- **CI/CD config:** None

### 1.2 Existing artifacts (preserved)
- `qa-reports/` (unrelated BUB Expo 2026 QA HTML reports; must not be modified or removed)
  - `independent-verification-report.html`
  - `p1-remediation-plan.html`
  - `qa-discovery-report-2026-11-19.html`
  - `qa-execution-report-2026-11-19.html`

### 1.3 Audit conclusion
The repository is effectively **greenfield for ILOX CRM**. No existing application functionality to preserve. Phase 1 will establish the initial Next.js/Supabase foundation, repository hygiene, and migration baseline.

---

## 2. Product & Architecture Goals

- **Commercial multi-tenant SaaS** for SMB to enterprise customers across industries.
- **Strict tenant isolation** (PostgreSQL RLS + server-side authorization; never trust client tenant IDs).
- **Modular monolith** initially for delivery speed and maintainability; clear domain boundaries for future extraction if needed.
- **Provider-agnostic integrations** (AI, messaging, telephony, payments) via adapter interfaces.
- **Human-in-the-loop AI** for sensitive/external actions with approval workflow and audit trail.
- **Responsive web + installable PWA** (Android/iOS/desktop browsers) with safe offline behavior.
- **Compliance-aware** design (consent, retention, export/delete, auditability) aligned with Indian DPDP considerations.

---

## 3. Technology Stack (preferred, Phase 0 decision)

### Frontend
- Next.js (App Router), React, TypeScript (`strict: true`)
- Tailwind CSS, shadcn/ui, Lucide icons
- React Hook Form + Zod
- TanStack Query (server state/caching where appropriate)
- Recharts (analytics visualizations)

### Backend / Platform
- Supabase: PostgreSQL, Auth, Storage, Realtime (selective), Edge Functions (where appropriate)
- Next.js Route Handlers / Server Actions for application APIs and server-side orchestration
- Background jobs: scheduled/queued processing (Supabase-compatible job strategy; implementation choice finalized in Phase 1–3 based on deployment constraints)

### Mobile / PWA
- Web App Manifest, Service Worker, install prompt, push (where supported), offline fallback/read cache with safe sync queue

### Infrastructure & Delivery
- Git/GitHub, Vercel, Supabase managed Postgres
- Environment-specific configuration, CI checks, database migrations, structured logging, error monitoring

---

## 4. High-Level System Architecture

```text
+-----------------------------------------------------------------------------------+
|                               Clients (Web / PWA)                                 |
|  Tenant users, Super Admins, public website/form embeds (scoped endpoints)        |
+-------------------------------+---------------------------------------------------+
                                | HTTPS (TLS)
                                v
+-----------------------------------------------------------------------------------+
|                        Next.js App (Vercel) - Modular Monolith                    |
|  - App Router UI (RSC + client components)                                        |
|  - Route Handlers / Server Actions (/api/v1/*, internal APIs)                     |
|  - Auth/session guards, RBAC/permission checks, tenant membership resolution       |
|  - Domain services, validation (Zod), audit logging, rate limiting hooks           |
|  - Integration adapters (Meta/Google/WhatsApp/Email/Telephony/Payments/AI)         |
|  - Approval orchestration, workflow engine, webhook/idempotency handling           |
+-----------+---------------------------+---------------------------+---------------+
            |                           |                           |
            v                           v                           v
+---------------------+     +---------------------------+   +----------------------+
| Supabase Auth       |     | Supabase PostgreSQL       |   | Supabase Storage     |
| - sessions/JWT      |     | - tenant data + RLS       |   | - tenant-scoped files|
| - email verify/reset|     | - migrations, indexes     |   | - signed access      |
+---------------------+     | - audit/events/logs       |   +----------------------+
                            +-------------+-------------+
                                          |
                                          v
                            +---------------------------+
                            | Background Processing     |
                            | - webhooks ingest/retry   |
                            | - sync jobs, notifications|
                            | - automation/schedules    |
                            | - AI task orchestration   |
                            +-------------+-------------+
                                          |
                                          v
+-----------------------------------------------------------------------------------+
| External Providers (official APIs only, via adapters)                             |
| Meta Graph/Lead Ads, WhatsApp Cloud API, Google APIs, Email OAuth providers,      |
| Telephony provider, Payment provider (e.g. Razorpay), AI providers (configurable) |
+-----------------------------------------------------------------------------------+
```

---

## 5. Modular Monolith Structure (planned)

Single deployable Next.js application with strict internal module boundaries:

```text
/app
  /(public)                 # marketing/auth/public pages, embed endpoints (scoped)
  /(app)                    # authenticated tenant app shell
  /(admin)                  # platform super-admin area (separate guards/layout)
  /api/v1/...               # versioned public/internal API route handlers
/components
  /ui                       # shadcn primitives
  /features/<domain>        # feature UI components
/lib
  /auth                     # session, membership, guards
  /rbac                     # permission definitions & checks
  /db                       # Supabase clients (server-only/service contexts), query helpers
  /domain/<module>          # business logic/services (no direct UI concerns)
  /integrations/<provider>  # adapter interfaces + provider implementations
  /ai                       # provider adapters, prompt/orchestration, approval gates
  /automation               # workflow evaluation/execution engine
  /webhooks                 # signature verification, idempotency, delivery/retry
  /billing                  # entitlements, usage metering, payment verification
  /observability            # logging, error reporting, audit helpers
  /validators               # Zod schemas
  /jobs                     # background task definitions/handlers
/supabase
  /migrations               # SQL migrations (schema, RLS, functions, triggers)
  /seed                     # non-production seed data only
/docs                       # architecture/security/runbooks (phase deliverables kept in root per spec)
/tests
  /unit
  /integration
  /e2e
```

**Boundary rules**
- UI components do not access privileged secrets or service-role clients.
- Domain services own business rules (validation beyond shape, transitions, approval requirements).
- Database access centralized; tenant context derived server-side.
- Integration/provider specifics isolated behind adapters; core CRM depends on interfaces/events.
- Background jobs and webhooks are idempotent and auditable.

---

## 6. Domain Modules (initial)

| Module | Responsibilities | Key entities |
|---|---|---|
| Tenancy & Platform | tenant lifecycle, settings, branding, domains, feature flags | tenants, tenant_settings, subscriptions |
| Identity & Access | auth flows, memberships, roles/permissions, invitations, sessions | profiles, memberships, roles, permissions |
| CRM Core | leads, contacts, companies, activities, notes, tags, custom fields, dedupe | leads, contacts, companies, lead_* |
| Sales | pipelines, stages, deals/products, forecasts/targets, lost reasons | pipelines, deals, sales_* |
| Communications | inbox/conversations, messages, channels, call/email logs, templates | conversations, messages, communication_* |
| Integrations | connections, credentials, sync/webhooks, external mappings | integrations, webhook_*, external_id_mappings |
| Automation | triggers/conditions/actions, executions, schedules, notifications | automation_*, scheduled_tasks |
| AI | provider config, insights/summaries/drafts, approvals, usage | ai_* tables + approval workflow |
| Reporting & Files | dashboards, saved reports/filters, exports, stored files | report_*, export_jobs, stored_files |
| Billing & Entitlements | plans, usage, invoices/events, feature gating | subscription_*, invoices, billing_events |
| Super Admin | platform oversight, tenant ops, health/usage, maintenance | admin-only views/actions + audit |

---

## 7. Multi-Tenancy & Authorization Model

- **Tenant boundary:** every tenant-owned business record includes `tenant_id` (UUID) and is protected by RLS.
- **Identity source of truth:** Supabase Auth user -> `profiles` + `memberships` (active, non-suspended) determine tenant access.
- **Tenant context resolution:** resolved server-side from authenticated session and explicit, validated membership selection (never from arbitrary client-supplied tenant IDs).
- **Authorization layers:**
  1. Authentication (valid session)
  2. Tenant membership (user belongs to tenant, active)
  3. RBAC permission check (e.g. `leads.view`, `billing.manage`)
  4. Row/object-level constraints via RLS and service logic
- **Super Admin:** separate role/context and guarded admin routes; no tenant-admin access to platform-wide data.
- **UI gating** mirrors permissions for UX only; backend enforcement is mandatory.

---

## 8. Data, API, and Integration Principles

- **API style:** REST, versioned from `/api/v1`, Zod validation, consistent error envelope, pagination/filtering, rate limiting.
- **Idempotency:** required for webhook ingestion, payment verification, retries, and selected mutating operations (idempotency keys / immutable external event IDs).
- **Webhooks:** signature verification, payload validation, dedupe, retry with backoff, delivery logs.
- **Realtime:** used selectively (e.g. inbox/notifications/pipeline updates) with RLS-safe subscriptions.
- **Files:** tenant-scoped storage paths, signed/authorized access, upload validation (type/size), no public leakage.
- **Migrations:** all schema changes via SQL migrations in version control; no manual production drift.

---

## 9. AI & Automation Architecture (safety-first)

- **Provider abstraction:** `AIProvider` interface (chat/completions/structured outputs as needed) with server-side adapters (OpenAI/Anthropic/Gemini configurable). Keys stored server-side only.
- **AI outputs:** recommendations, scores with explanations, summaries, drafts, suggested actions — persisted with provenance/usage logs.
- **Approval gate (mandatory for sensitive actions):**
  - AI/service generates proposed action -> validation -> `ai_approval_requests` -> notify authorized approver -> approve/reject (reason, expiry) -> execute via approved action executor -> record result + audit log.
  - **Sensitive examples:** outbound WhatsApp/email, important reassignment, deal value/close changes, deletes, bulk ops, external comms.
  - AI components cannot call side-effecting executors directly; execution only through approval/authorization service.
- **Automation engine:** trigger/condition/action graph with enable/disable, execution history, retry, limits, loop prevention, idempotency, timezone-aware scheduling.

---

## 10. PWA & Offline Strategy

- Installable manifest + service worker, standalone mode, offline fallback page.
- **Caching policy:** static assets cacheable via safe strategies; **never cache sensitive CRM API responses in shared/public caches**.
- **No sensitive data in insecure browser storage** (no auth tokens/PII in localStorage). Rely on secure session handling.
- **Offline writes:** explicit user-visible queued actions only, revalidated and conflict-checked on sync; show pending-sync state.
- Feature support (push/background sync) detected per browser; no unsupported claims.

---

## 11. Observability, Quality, and Operations

- **Logging:** structured server logs with correlation/request IDs; redact secrets and sensitive content.
- **Error monitoring:** integrated service (configured per environment) with release/environment tagging.
- **Audit logs:** security- and business-critical events (auth, permission/admin changes, exports, approvals, integration actions).
- **CI checks (planned):** typecheck, lint, unit/integration tests, migration checks, build; E2E/security suites per phase gates.
- **Backups/recovery:** Supabase-managed backups + documented restore/verification procedures (Phase 8).

---

## 12. Key Architectural Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Cross-tenant data leakage | Critical | RLS on all tenant tables, server-derived tenant context, membership checks, IDOR tests, no service-role bypass for user flows |
| AI performing sensitive actions | High | Mandatory approval workflow, executor isolation, audit trail, admin-configurable low-risk exceptions only |
| Webhook duplication/replay | High | Signature verification, immutable event IDs, idempotency keys, dedupe storage |
| Provider/API variability & limits | Medium/High | Adapter interfaces, rate-limit handling, retries/backoff, sync/error logs, "awaiting config" states |
| Complex schema/RLS performance | Medium | Normalized core schema, targeted indexes, query review, pagination, measured budgets |
| Offline/PWA data safety | Medium | No sensitive caching, explicit queued sync, revalidation/conflict handling |

---

## 13. Phase 0 Decisions Requiring Confirmation During Implementation
- Final background job mechanism compatible with Vercel+Supabase constraints (Edge Functions/cron/external queue) chosen in Phase 1/3 with idempotent handlers.
- Payment provider integration details (Razorpay) implemented when merchant credentials/approval available; abstraction delivered earlier.
- Real-time scope (which entities) finalized to balance UX and complexity.
- Production error-monitoring vendor selection (environment-configured).

**Next:** see `DATABASE_SCHEMA.md`, `ER_DIAGRAM.md`, `SECURITY_PLAN.md`, `DEVELOPMENT_ROADMAP.md`, and `INTEGRATION_MATRIX.md`.
