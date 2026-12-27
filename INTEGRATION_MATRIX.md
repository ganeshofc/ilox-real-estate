# ILOX CRM — Integration Matrix (Phase 0)

**Date:** 2026-11-20  
**Status:** Planning baseline (no live integrations connected)  
**Policy:** Official APIs only. Adapters are provider-agnostic where possible. Any integration without verified credentials/configuration is marked **Awaiting configuration** and must never be presented as live.

---

## 1. Summary

| Integration | Category | Phase | Implementation approach | Current status | External prerequisites |
|---|---|---|---|---|---|
| Website lead capture (forms/embed/API/webhook) | Inbound leads | P2/P3 | Native form builder + public endpoints + ingestion pipeline | Not started | Domain/CAPTCHA config (optional), anti-spam tuning |
| Public REST API & tenant webhooks | Platform/API | P3 | `/api/v1`, API keys, signed webhooks, retries/idempotency | Not started | API consumer credentials/use cases |
| Meta (Facebook Lead Ads / IG where supported) | Ads/leads | P3 | Official Graph API + OAuth + webhooks + field mapping | Awaiting configuration | Meta app review, permissions, Page/ad account access, webhook subscription |
| WhatsApp Business Cloud API | Messaging | P3/P4 | Official Cloud API adapter, templates, conversation sync, approvals | Awaiting configuration | WABA/phone number, Meta/WhatsApp onboarding, template approvals |
| Google (Ads lead forms / supported lead APIs) | Ads/leads | P3 | Official APIs + OAuth + sync/mapping (capability-based) | Awaiting configuration | Google Cloud project, OAuth consent/scopes, API access |
| Email (Gmail & Microsoft-compatible) | Messaging | P3/P4 | OAuth connectors, sync/send, threading, drafts | Awaiting configuration | Google/Microsoft app registrations, OAuth scopes/consent |
| Telephony provider | Calls | P3/P4 | Provider abstraction + call logs/outcomes; calling/recording via provider | Awaiting configuration | Supported telephony provider account, numbers, credentials, legal recording rules |
| Payment provider (Razorpay target) | Billing | P6 | Payment abstraction; server-side verified webhooks; no frontend-trust | Awaiting configuration | Merchant account/approval, API keys, webhook secrets, plan mapping |
| AI providers (OpenAI/Anthropic/Gemini) | AI assistance | P5 | Server-side provider adapters, usage logging, approval-gated actions | Awaiting configuration | Provider API keys, model selection, budget/limits |
| Push notifications (Web Push / platform support) | Notifications | P4/P7 | Capability-detected PWA push; graceful fallback to in-app/email | Not started | VAPID/Push service config where applicable, browser support varies |
| Error monitoring / observability | Operations | P1/P8 | Structured logs + vendor integration (configurable) | Not selected | Vendor account/DSN and environment config |

---

## 2. Detailed Integration Specifications

### 2.1 Website Lead Capture
- **Capabilities:** hosted form builder, custom fields, embed snippet (HTML/JS), landing page/API/webhook submission, thank-you config, CAPTCHA/spam prevention, UTM/source attribution, consent capture.
- **Auth/security:** public endpoints with validation, rate limiting, origin controls as applicable, idempotency/dedupe.
- **Data flow:** submission -> validate/normalize -> resolve tenant/form -> create/update lead + attribution + consent -> trigger automations/notifications.
- **Failure handling:** validation errors returned safely, ingestion logs, retry for async processing.
- **Dependencies:** tenant domain/form configuration; optional CAPTCHA provider keys.
- **Status:** **Not started** (Phase 2/3).

### 2.2 Public REST API & Webhooks (Platform)
- **Capabilities:** `/api/v1` resources (auth, leads, contacts, companies, deals, pipelines, tasks, activities, conversations, messages, integrations, automation, reports, webhooks), API key management, webhook subscriptions, signed delivery, retries, idempotency, rate limiting, OpenAPI docs.
- **Auth/security:** API keys/scoped tokens, server-side permission checks, tenant scoping, consistent error responses.
- **Idempotency:** idempotency keys for applicable mutations; immutable event IDs for inbound processing.
- **Dependencies:** documentation pipeline and key management UI (admin-controlled).
- **Status:** **Not started** (Phase 3).

### 2.3 Meta (Facebook Lead Ads / Instagram where supported)
- **Capabilities:** OAuth connection, Page/account selection, lead form selection, webhook-based lead ingestion, campaign/ad/form attribution metadata, sync/error logs.
- **Official APIs only:** Meta Graph API / supported lead endpoints; **no scraping or unofficial automation**.
- **Security/compliance:** webhook signature verification, payload validation, token expiry/refresh handling, permission error handling, idempotent ingestion, rate-limit respect, app review compliance.
- **Data flow:** webhook/event fetch -> verify/dedupe -> map external IDs -> upsert lead + attribution -> timeline/automation.
- **Dependencies:** Meta app, approved permissions, webhooks, business assets access.
- **Status:** **Awaiting configuration**.

### 2.4 WhatsApp Business (Cloud API)
- **Capabilities:** business number connection, template sync, inbound/outbound messages, conversation history, delivery/read statuses (where available), media attachments, approved template messaging, 24h/service window handling, consent/opt-out, agent assignment.
- **Official APIs only:** WhatsApp Business Platform / Cloud API; **no WhatsApp Web or unofficial automation**.
- **Human approval:** AI-drafted outbound messages require explicit approval before send.
- **Compliance:** opt-in/consent enforcement, template and window policies, opt-out handling.
- **Dependencies:** WABA setup, verified number, template approvals, webhooks/credentials.
- **Status:** **Awaiting configuration**.

### 2.5 Google (Lead Integrations)
- **Capabilities (capability-based):** Google Ads lead form integration and supported Google lead acquisition APIs, OAuth, account connection, lead sync, campaign attribution, sync monitoring.
- **Constraints:** only officially supported/documented endpoints and flows; no claims of universal lead APIs across all Google products.
- **Security:** OAuth token handling, scope minimization, idempotent sync, error/retry logging.
- **Dependencies:** Google Cloud project, OAuth consent, API/product access.
- **Status:** **Awaiting configuration**.

### 2.6 Email (Gmail / Microsoft-compatible)
- **Capabilities:** OAuth account connection, inbound sync, outbound send, contact matching, threading, history, templates, draft generation, delivery tracking where supported, unsubscribe management.
- **Human approval:** no AI-generated email sent without explicit approval.
- **Security:** token encryption, least-privilege scopes, audit of sends, careful handling of sensitive content.
- **Dependencies:** provider app registrations, scopes, tenant mailbox authorization.
- **Status:** **Awaiting configuration**.

### 2.7 Telephony Provider Abstraction
- **Capabilities:** call logging (in/out), duration, outcomes, lead association, notes, follow-up scheduling, recording URL where legally permitted and available.
- **Constraints:** actual calling/recording requires a connected supported provider and credentials; CRM must not claim native calling without provider.
- **Adapter interface:** provider connect/test, webhook/call event ingestion, normalized call records, error handling.
- **Dependencies:** telephony vendor selection/account, numbers, compliance (recording consent/laws).
- **Status:** **Awaiting configuration**.

### 2.8 Payment Provider (Billing)
- **Capabilities:** plan subscriptions, trials, upgrades/downgrades, renewal/cancellation, usage-based entitlements, invoices, payment status, grace periods.
- **Provider strategy:** abstraction layer; Razorpay targeted for India when merchant credentials/approval available.
- **Security:** **never trust frontend callbacks**; verify signed payment webhooks/events server-side; idempotent billing event processing.
- **Dependencies:** merchant onboarding/approval, keys, webhook secrets, tax/invoice configuration.
- **Status:** **Awaiting configuration**.

### 2.9 AI Providers
- **Capabilities:** lead qualification/priority/scoring explanations, conversation summaries, suggested next actions, draft generation, objection/intent analysis, performance insights, CRM NL assistance.
- **Architecture:** server-side adapters (OpenAI/Anthropic/Gemini configurable), no browser-exposed keys, usage/cost logging, provider/model settings per tenant/platform policy.
- **Safety:** sensitive actions require approval workflow; outputs are advisory with reasons.
- **Dependencies:** provider API keys, quotas/budgets, selected models.
- **Status:** **Awaiting configuration**.

### 2.10 Push Notifications & PWA Capabilities
- **Capabilities:** browser push and in-app notifications; background sync where supported.
- **Constraints:** capability-detected; no claims of unsupported native background execution/push on specific platforms.
- **Dependencies:** push service/VAPID configuration (as chosen), user permission flows.
- **Status:** **Not started** (Phase 4/7).

---

## 3. Cross-Integration Requirements

- **Adapter pattern:** all external providers behind interfaces (connect, validate, sync/send, handle webhook, map errors) to keep CRM core provider-independent.
- **Credential lifecycle:** connect, test, status, refresh/expiry handling, disconnect, revocation guidance, secure storage.
- **Observability:** per-integration sync logs, webhook delivery logs, error surfaces in UI and Super Admin health views.
- **Idempotency & retries:** immutable external event IDs, dedupe checks, exponential backoff, dead-letter/review paths as needed.
- **Rate limiting:** respect provider limits; internal throttling/queueing for burst protection.
- **Tenant isolation:** all integration data, credentials, mappings, and logs scoped by `tenant_id` and RLS-protected.
- **Compliance:** consent/opt-in/out (messaging), data minimization in logs, audit of external actions.

---

## 4. Configuration Checklist (to go live per integration)

- [ ] Credentials/keys stored server-side (env/secret manager), never in client or repo
- [ ] OAuth scopes/permissions approved and least-privilege
- [ ] Webhook endpoints registered and signature verification enabled
- [ ] Idempotency and replay protection verified with tests
- [ ] Token refresh/expiry and disconnect flows tested
- [ ] Rate-limit and error-handling behavior validated
- [ ] Tenant isolation and audit logging verified
- [ ] End-to-end test passed in sandbox/staging before production enablement
- [ ] Status updated from **Awaiting configuration** to **Verified/Live** in `IMPLEMENTATION_STATUS.md`
