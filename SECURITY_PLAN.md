# ILOX CRM — Security Plan (Phase 0)

**Date:** 2026-11-20  
**Classification:** Product security baseline (release-blocking controls)  
**Scope:** Multi-tenant SaaS (web + PWA), Supabase/PostgreSQL, Next.js on Vercel, third-party integrations, AI features

---

## 1. Security Objectives & Principles

- **Confidentiality:** strict tenant isolation; no cross-tenant data exposure in UI, API, search, exports, reports, storage, or logs.
- **Integrity:** authenticated/authorized mutations only; validated inputs; signed webhooks/payments; auditable business-critical actions.
- **Availability & resilience:** rate limiting, abuse controls, retry/idempotency safety, monitored jobs and integrations.
- **Least privilege:** minimal roles/permissions, scoped tokens/keys, no service-role exposure to clients.
- **Defense in depth:** RLS + server-side authorization + validated application logic + secure infrastructure defaults.
- **Secure-by-default:** deny-by-default permissions, explicit approval gates for sensitive/AI-driven actions.

---

## 2. Threat Model (high-level)

| Threat | Examples | Primary mitigations |
|---|---|---|
| Broken tenant isolation / IDOR | Accessing another tenant's lead/deal/file/export by ID tampering | RLS on all tenant tables, server-derived tenant context, membership/permission checks, object-level authorization tests |
| Authentication/session abuse | Stolen sessions, weak reset flows, unrevoked access | Supabase Auth best practices, email verification/reset, session revocation tracking, secure cookies/transport |
| Privilege escalation | Tenant admin accessing Super Admin features; user bypassing RBAC | Separate admin guards, backend permission enforcement, audited role changes |
| Injection & XSS | Malicious form/import/API payloads, unsafe rendering | Parameterized DB access, strict Zod validation, output encoding, CSP/headers, upload scanning/validation |
| Webhook/payment forgery & replay | Fake Meta/Razorpay events, duplicate processing | Signature verification, immutable event IDs, idempotency, server-side verification only |
| Token/secret leakage | API keys in client bundle, logs, git | Server-only secrets, env management, encryption for stored credentials, redaction, secret scanning in CI |
| AI misuse / unsafe automation | Unapproved outbound messages, bulk destructive actions | Mandatory approval workflow, executor isolation, action allowlists, limits/loop prevention, audit |
| Data privacy violations | Missing consent/retention/export/delete controls | Consent records, retention/deletion/export workflows, minimization in logs, DPDP-aware processes |

---

## 3. Control Requirements (mapped to product spec)

### 3.1 Tenant isolation & database security
- Enable and enforce **PostgreSQL Row Level Security (RLS)** on every tenant-owned table (and sensitive shared tables as applicable).
- **Never trust `tenant_id` from the browser.** Derive tenant context from verified session/JWT + `memberships` server-side.
- Validate tenant membership and active status on every server-side operation (Route Handlers, Server Actions, jobs handling tenant data).
- Use parameterized queries/ORM-safe patterns; avoid dynamic SQL. Enforce FK constraints and scoped uniqueness.
- Maintain immutable identifiers for inbound webhook/payment events to ensure idempotency and prevent replay side effects.
- **No disabling RLS** to "fix" features; changes must go through reviewed migrations/policies and tests.

### 3.2 Authentication & authorization
- Supabase Auth: email/password, email verification, password reset, secure session handling.
- Support org creation, invitations, multi-org membership and org switching with re-validated membership.
- RBAC with granular permissions (e.g. `leads.view/create/edit/delete/assign/export`, `billing.manage`) enforced **server-side**; UI hiding is non-authoritative.
- User activation/suspension and **session revocation**; audit admin/role/membership changes.
- **Super Admin** area protected by dedicated authorization checks and isolated data access paths.

### 3.3 Secrets, credentials, and cryptography
- Secrets only in environment/secret managers (Vercel/Supabase/project vaults as appropriate); **never commit secrets**.
- **Never expose Supabase service-role keys to the client** or use them to bypass authorization in user-facing flows.
- **Never expose AI provider or third-party API keys to the browser**; all provider calls server-side.
- Encrypt/protect stored OAuth tokens and integration credentials at rest (and in transit via TLS); store references/hashes where full values not needed.
- Rotate/revoke credentials; provide disconnect/revocation guidance per integration.

### 3.4 Input/output safety & application hardening
- Validate all inputs with Zod (API, forms, imports, webhooks); normalize/validate emails and phone numbers.
- Output encoding and safe rendering; no unsafe HTML sinks without sanitization (and avoid where possible).
- **CSRF protections** where applicable for cookie/session-based flows; same-site/secure cookie settings per platform defaults.
- **XSS protections:** strict content handling, CSP/security headers configured for deployment, dependency hygiene.
- **Secure file uploads:** allowlists (MIME/extension), size limits, tenant-scoped storage paths, signed access, malware-scanning strategy where supported.

### 3.5 API, webhooks, and integrations
- Public APIs under `/api/v1` with auth middleware, permission checks, pagination, consistent errors, and **rate limiting**.
- Webhook signature verification (e.g. Meta, payment provider), payload schema validation, timestamp/tolerance checks where supported.
- Idempotency keys/immutable external event IDs for ingestion and retries; safe exponential backoff; delivery logs.
- Least-privilege OAuth scopes; handle token expiry/refresh and permission errors gracefully; log integration failures without leaking secrets.

### 3.6 AI safety & approval enforcement
- AI is **assistive**: recommendations/drafts/summaries with reasons; no speculative claims presented as facts.
- All sensitive AI actions pass through approval service: generate -> validate -> approval request -> authorize -> approve/reject -> execute -> audit.
- AI components cannot directly invoke side-effecting external executors; only approved, server-side executors perform actions.
- Configurable low-risk internal automations allowed only via explicit admin settings with auditability.
- Log AI usage/outputs metadata with minimization (avoid storing unnecessary sensitive message content).

### 3.7 Data privacy, consent, retention, and portability (DPDP-aware)
- Capture and store **consent records** (channel, status, source, timestamp, evidence) especially for WhatsApp/email communications.
- Tenant-configurable **retention policies** and **offboarding/deletion workflows** (with safeguards and audit).
- Authorized **data export** controls (permission-gated, logged, expiring export artifacts).
- Minimize sensitive data in logs/telemetry; apply encryption in transit and at rest via supported infrastructure.
- Provide mechanisms to support data principal rights processes at tenant level (operational workflows documented during implementation).

### 3.8 Frontend & PWA security
- No auth tokens or sensitive CRM/customer data in insecure browser storage (localStorage/sessionStorage) or shared caches.
- Service worker caches limited to safe static assets and offline fallback; sensitive API responses excluded.
- Offline queued actions are explicit, user-visible, and revalidated on sync; prevent duplicate/conflicting side effects.
- Secure embed/form endpoints for website lead capture with spam prevention (CAPTCHA option), origin/rate controls, and validation.

### 3.9 Logging, monitoring, and audit
- **Audit logs** for security-relevant and critical business events (auth/admin/permission changes, exports, approvals, integration/billing actions, deletions/merges).
- Structured logs with redaction of passwords, tokens, secrets, and unnecessary sensitive content.
- Error monitoring and alerting per environment; health visibility for integrations and jobs (Super Admin).

---

## 4. Security Testing & Verification (phase-gated)

### Mandatory tests
- Tenant A cannot read/update/delete Tenant B leads/deals/contacts/conversations/files/storage.
- Unauthorized users cannot export records or access restricted settings/billing/integrations.
- Forged/invalid webhook signatures rejected; **replayed webhooks do not create duplicates**.
- Expired/revoked OAuth tokens handled safely without leakage.
- AI cannot bypass approval for sensitive actions; approval state/actor/timestamps recorded.
- Public API cannot expose private tenant information; rate limits enforced.

### Methods
- Integration tests using real DB JWTs/membership contexts.
- **pgTAP** (or equivalent) for PostgreSQL RLS/policy verification where appropriate.
- Playwright E2E for end-to-end permission, approval, and isolation journeys.
- Automated checks in CI (type/lint/tests) and pre-release security audit (Phase 8).

---

## 5. Incident Readiness & Operations

- Documented backup/restore verification and recovery procedures (Phase 8).
- Credential rotation/revocation runbooks for integrations and platform secrets.
- Tenant suspension/offboarding procedures with data handling controls.
- Severity-based vulnerability remediation; **no unresolved critical/high release-blocking issues** at release.

---

## 6. Open Items to Finalize During Implementation
- Select and configure error monitoring and secret-scanning tooling in CI.
- Define exact CSP/header policy per deployment domains/embeds.
- Finalize encryption approach for stored provider credentials consistent with Supabase/Vercel capabilities.
- Formalize data retention schedules and DSR-operational runbooks per tenant/legal guidance.
- Complete threat-model review before Phase 8 hardening sign-off.
