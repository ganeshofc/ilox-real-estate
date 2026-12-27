# ILOX CRM — Development Roadmap (Phase 0)

**Date:** 2026-11-20  
**Current state:** Phase 0 (audit + planning) in progress; application not yet scaffolded  
**Delivery model:** Controlled, incremental phases with exit criteria, tests, and reviewable commits

---

## 1. Execution Principles

- Inspect before modifying; preserve unrelated existing artifacts (`qa-reports/`).
- Work phase by phase; do not mark phases complete until exit criteria and required tests pass.
- No mock data presented as production data, no fake integration success, no placeholder controls pretending to work.
- Never disable RLS/security controls to unblock development; never expose secrets/service-role keys.
- Maintain required docs: `README.md`, `CHANGELOG.md`, `IMPLEMENTATION_STATUS.md`, `TEST_REPORT.md`, `SECURITY_AUDIT.md`, `DEPLOYMENT_GUIDE.md` (created/updated as phases progress).
- Explain impact and obtain explicit approval before any destructive database or infrastructure operation.
- When external credentials/approvals are missing, implement adapters/config paths safely and mark integrations **"awaiting configuration"** (not live).

---

## 2. Phase Plan

### PHASE 0 — Repository Audit and Architecture *(current)*
**Objectives**
- Inspect repository, identify existing functionality/deps/config/schema (none for CRM; unrelated QA reports present).
- Produce baseline architecture, schema, ERD, security plan, roadmap, integration matrix.
- Identify dependencies, risks, and sequencing.

**Deliverables**
- `PROJECT_ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `ER_DIAGRAM.md`, `SECURITY_PLAN.md`, `DEVELOPMENT_ROADMAP.md`, `INTEGRATION_MATRIX.md`

**Exit criteria**
- All Phase 0 documents completed and consistent with product requirements.
- Risks, blockers, and external dependencies explicitly identified.

---

### PHASE 1 — Foundation
**Scope**
- Initialize Next.js (App Router, TS strict), Tailwind, shadcn/ui, lint/format/typecheck baseline.
- Supabase project integration scaffolding (env management, server/client helpers with safe boundaries).
- Authentication (email/password, verification, reset), organization/tenant creation, invitations, multi-org membership & switching.
- RBAC/permissions framework, server-side guards/middleware.
- Initial DB migrations: tenancy/IAM/core reference tables, RLS policies, helper functions/triggers.
- Basic app shell and dashboard skeleton (real-data-ready structure).

**Key risks/dependencies**
- Supabase project/env credentials required for live auth/db operations.
- RLS policy correctness critical before feature expansion.

**Exit criteria**
- All authentication and tenant isolation tests pass (membership enforcement, RLS baseline, permission checks).

---

### PHASE 2 — Core CRM
**Scope**
- Leads, contacts, companies, custom fields, tags, lead sources/statuses.
- Lead assignment/ownership history, activity timeline, notes, duplicate detection/review (no ambiguous auto-merge).
- Search, filters, sorting, saved views, pagination, bulk actions (permission-gated).
- CSV/XLSX import with validation and export (authorized).
- Sales pipelines, stages, deals/products, deal activities, lost reasons, Kanban/table/calendar views.

**Key risks/dependencies**
- Data model/index performance for large lead tables; import/export correctness and authorization.

**Exit criteria**
- Complete manual lead-to-deal workflow works end-to-end with validations and audit history.

---

### PHASE 3 — Integrations
**Scope**
- Integration framework (connections, credentials, status, testing, sync/error logs, disconnect/revocation guidance).
- Website lead capture (form builder/embed/API/webhook, spam/consent/UTM, idempotent ingestion).
- Public REST API `/api/v1` foundations (keys, auth, rate limiting, pagination, idempotency) and webhook framework (signed delivery/retry).
- Provider adapters/flows: Meta (official Graph/Lead Ads), Google (supported lead APIs/Ads), WhatsApp Business Cloud API, Email (Gmail/Microsoft OAuth), Telephony provider abstraction.

**Key risks/dependencies**
- External app reviews, OAuth credentials, phone numbers, and provider approvals may be unavailable.
- Strict compliance with provider policies/rate limits and signature verification.

**Exit criteria**
- Each connected integration passes its relevant end-to-end test in a configured/sandbox environment.
- Unconfigured integrations implemented as adapters and clearly marked **awaiting configuration** (never claimed live).

---

### PHASE 4 — Communication and Tasks
**Scope**
- Unified communication inbox, conversation threading/history, message tracking and statuses.
- Call logs, follow-up calendar, task management (personal/team), overdue alerts.
- In-app/browser/email notifications (capability-aware), timezone-safe scheduling.

**Key risks/dependencies**
- Real-time updates scope vs complexity; push support varies by browser/platform.

**Exit criteria**
- Users can track the entire customer interaction lifecycle across supported channels/tasks.

---

### PHASE 5 — Automation and AI
**Scope**
- Workflow engine (triggers/conditions/actions), builder UI, execution history, retries, limits, loop prevention, idempotency.
- AI provider adapters (server-side), lead insights/scoring with explanations, conversation summaries, drafts/suggestions.
- Approval management for sensitive actions; AI usage monitoring/logs.
- Configurable low-risk internal automation (admin-controlled) without bypassing safeguards.

**Key risks/dependencies**
- AI provider credentials/cost controls; ensuring no sensitive action executes without required approval.

**Exit criteria**
- No sensitive AI action can execute without the required approval; executions are traceable and audited.

---

### PHASE 6 — Analytics and Billing
**Scope**
- Dashboard analytics (overview, source/employee/campaign/pipeline) using real DB data only.
- Custom/scheduled reports and authorized exports (CSV/XLSX/PDF).
- Subscription plans/entitlements, usage metering, lifecycle (trial/upgrade/downgrade/renew/cancel/grace), invoices/payment status.
- Payment-provider abstraction and Razorpay integration when credentials/merchant approval available; **server-side signed webhook verification only**.

**Key risks/dependencies**
- Payment gateway credentials/approval; accurate metering and entitlement enforcement.

**Exit criteria**
- Analytics and billing validated against actual records and verified (or explicitly pending) payment events.

---

### PHASE 7 — Mobile PWA
**Scope**
- Mobile-first navigation and layouts for essential workflows (leads, pipeline, conversations, tasks, approvals).
- PWA manifest, icons, service worker, install prompt, offline fallback, safe cache strategies.
- Push notifications/background sync where supported; explicit pending-sync UX and revalidation.
- Device/browser testing (Chrome Desktop/Android, Safari iPhone/iPad, Edge Desktop).

**Key risks/dependencies**
- Platform/browser capability differences (iOS push/background limitations).

**Exit criteria**
- All essential mobile CRM operations pass device testing; no sensitive data cached insecurely.

---

### PHASE 8 — Production Hardening
**Scope**
- Full security audit, RLS/permission/integration/payment/webhook verification.
- Performance optimization (query/index tuning, pagination, budgets), load considerations.
- Error monitoring, structured logging/redaction review, backup & recovery procedures and verification.
- CI/CD pipelines, deployment configuration, documentation completion.

**Key risks/dependencies**
- Environment parity and third-party production credentials/callbacks.

**Exit criteria**
- No unresolved critical or high-severity release-blocking defects; security and recovery checks verified.

---

### PHASE 9 — Production Release
**Scope**
- Production environment configuration, Supabase production migrations (reviewed/applied safely), domains/SSL.
- OAuth callback and webhook verification in production.
- Production smoke tests, backup/monitoring verification, release documentation.

**Exit criteria**
- Production environment verified; final implementation report delivered.

---

## 3. Cross-Cutting Backlog (all phases)
- Documentation maintenance (`README`, `CHANGELOG`, `IMPLEMENTATION_STATUS`, `TEST_REPORT`, `SECURITY_AUDIT`, `DEPLOYMENT_GUIDE`).
- OpenAPI generation and integration examples as APIs stabilize.
- Accessibility (WCAG 2.2 AA targets), performance budgets, and UX polish.
- Meaningful commits per completed phase/milestone.

---

## 4. Dependencies & Blockers (known at Phase 0)

| Dependency / blocker | Needed for | Status | Mitigation |
|---|---|---|---|
| Supabase project (URL/anon/service keys, auth/storage config) | Phase 1+ runtime DB/auth/storage | Not configured | Scaffold env templates; block live DB ops until provided; never use service key client-side |
| Vercel/GitHub repo & CI secrets | Deployment/CI | Not configured | Prepare configs and pipelines; verify locally/CI when available |
| Meta app, permissions, webhooks, tokens | Meta Lead Ads/WhatsApp integrations | Not configured | Build adapters + verification/idempotency; mark awaiting configuration |
| Google Cloud OAuth/app & lead APIs access | Google integrations | Not configured | Official APIs only; mark awaiting configuration |
| WhatsApp Business Platform (Cloud API) number/templates/approval | WhatsApp messaging | Not configured | Template/consent/window handling in code; mark awaiting configuration |
| Email provider OAuth apps (Google/Microsoft) | Email sync/send | Not configured | OAuth adapter scaffolding; mark awaiting configuration |
| Telephony provider account/credentials | Calling/recording | Not configured | Provider abstraction; no false calling capability |
| Payment provider (Razorpay) merchant approval/keys/webhooks | Billing payments | Not configured | Entitlements + abstraction; verify signed webhooks server-side when available |
| AI provider API keys (OpenAI/Anthropic/Gemini) | AI features | Not configured | Server-side adapter/config; feature flags and usage logging; disabled until configured |
| Error monitoring vendor/account | Production observability | Not selected | Structured logging in place; integrate vendor in Phase 8 |

---

## 5. Risk Register (summary)

| Risk | Likelihood | Impact | Owner/phase | Mitigation |
|---|---|---|---|---|
| RLS misconfiguration causing leakage | Medium | Critical | P1–P8 | Policy reviews, pgTAP/integration isolation tests, no service-role bypass |
| Integration delays due to external approvals | High | High | P3–P6 | Adapter-first implementation, clear "awaiting configuration" states |
| Approval workflow bypass in AI/automation | Medium | High | P5 | Central executor gate, immutable audit, mandatory tests |
| Webhook replay/duplication | Medium | High | P3/P6 | Signature checks, immutable event IDs, idempotency |
| Performance degradation on large datasets | Medium | Medium | P2–P8 | Indexing, server-side pagination/filters, performance budgets |
| PWA/offline handling of sensitive data | Medium | High | P7 | No sensitive caching, explicit queued sync & revalidation |

---

## 6. Immediate Next Actions (post-Phase 0)
1. Obtain approval to scaffold the Next.js + Supabase foundation (Phase 1) and create required repo documentation files.
2. Provision/configure Supabase and Vercel environment variables in a secure manner (outside source control).
3. Implement Phase 1 migrations, auth, tenancy, RBAC, and RLS with passing isolation tests before CRM feature work.
4. Proceed sequentially through phases, updating `IMPLEMENTATION_STATUS.md` and `TEST_REPORT.md` at each gate.
