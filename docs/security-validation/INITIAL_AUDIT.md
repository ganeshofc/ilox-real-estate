# ILOX Real Estate — Phase 0 Initial Audit (Inventory)

- **Date:** 2026-12-27
- **Scope:** Read-only inventory of the extracted project at `~/workspace/ilox-real-estate`. No code, SQL, or other docs were modified. Nothing was pushed, no SQL was executed, no tests were run in this phase.
- **Secrets handling:** Environment variable **names only** are recorded below. No values were read into this document. The only env file present is `.env.example`.

---

## 1. Headline findings

1. **File count discrepancy:** The handoff said 130 files; the extracted tree actually contains **115 files** (plus 8 empty directories, §3.4). The 15-file difference should be reconciled against the original zip/Windows folder before treating this copy as complete.
2. **No local database tooling in this VM:** `docker`, `supabase` CLI, and `psql` are all **missing** (§7). Local Supabase validation (the planned Docker route) is therefore **BLOCKED** until tooling is installed or an alternative Postgres is provided. Node/npm are present and sufficient.
3. **Legacy CRM migrations coexist with real-estate migrations** and define **conflicting versions of the same tables** (`profiles`, `leads`, `audit_logs`) — see §5.1. This is the single biggest correctness risk: applying 0001–0006 in order does **not** produce the schema 0004 describes, because `create table if not exists` silently keeps the legacy definitions.
4. **The consolidated deployment SQL is correctly scoped** to 0004–0006 only (§5.2) — consistent with the standing rule that legacy 0001–0003 must be excluded.
5. **No `supabase/config.toml`, no `vercel.json`, no `public/`, no `docs/` (before this file), no seed file, no `.git`** in the extracted copy (§6).
6. **`qa-reports/` (14 HTML files, 744K — the largest area by size) is unrelated to this product**: it documents a "QA Commander / BUB Expo 2026" project, not ILOX Real Estate (§8).
7. **Documentation drift:** several root docs describe the legacy ILOX CRM, routes that don't exist, and a migration filename that doesn't match (§5.3). Docs cannot be trusted as ground truth without cross-checking code/SQL.
8. **No hardcoded secrets found** by pattern scan (JWT-shaped strings, `sk-…` keys, credentialed Postgres URLs: none), and `.gitignore` correctly ignores `.env*` except `.env.example` (§4.3, §6.2). This is a pattern scan, not a proof.

---

## 2. Inventory by area

Total: **115 files, ~1.9 MB** (excluding nothing; `node_modules/` and `.next/` are absent).

| Area | Files | Notes |
|---|---|---|
| `src/` | 51 | App Router pages, actions, components, lib (§3.1) |
| Root files | 27 | 15 Markdown docs, configs, `package.json` + `package-lock.json`, `.env.example`, `.gitignore`, `tsconfig.tsbuildinfo` |
| `qa-reports/` | 14 | HTML, unrelated project (§8) |
| `supabase/` | 13 | 6 migrations, 5 SQL tests, 1 deployment SQL, 1 `.temp/cli-latest` |
| `tests/` | 10 | 7 unit, 1 integration, 1 e2e, 1 setup |

By extension: 38 `.ts`, 26 `.tsx`, 15 `.md`, 14 `.html`, 12 `.sql`, 4 `.json`, 1 each `.mjs`, `.css`, `.tsbuildinfo`, `.gitignore`, `.example`, `supabase/.temp/cli-latest`.

### 3.1 `src/` breakdown (51 files)

| Sub-area | Files | Contents |
|---|---|---|
| `src/app/(app)/` | 10 | Dashboard: home, leads, media, properties (list/new/detail/edit), settings, team + layout |
| `src/app/(public)/` | 3 | login, signup, reset-password |
| `src/app/actions/` | 3 | `auth.ts`, `media.ts`, `property.ts` (server actions) |
| `src/app/api/` | 2 | `health/route.ts`, `jobs/availability-expiry/route.ts` |
| `src/app/` (root) | 5 | `layout.tsx`, `page.tsx`, `globals.css`, `properties/[slug]/page.tsx`, `search/page.tsx` |
| `src/app/auth/callback/` | 1 | `route.ts` |
| `src/components/features/` | 5 | enquiry-form, property-form, property-edit-form, property-media-manager, property-status-controls |
| `src/components/ui/` | 3 | button, card, input (shadcn-style) |
| `src/components/providers.tsx` | 1 | |
| `src/lib/auth/` | 3 | `dev-session.ts`, `guards.ts`, `session.ts` |
| `src/lib/supabase/` | 4 | `admin.ts` (service-role, `server-only`), `client.ts`, `server.ts`, `middleware.ts` |
| `src/lib/data/` | 3 | leads, properties, property-mutations |
| `src/lib/domain/` | 3 | media, property-types, real-estate |
| `src/lib/config/env.ts` | 1 | Central env access (§4.2) |
| `src/lib/rbac/permissions.ts` | 1 | |
| `src/lib/validators/index.ts` | 1 | |
| `src/lib/utils.ts`, `src/middleware.ts` | 2 | |

### 3.2 Root files (27)

- **Docs (15):** `README.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `DEPLOYMENT_GUIDE.md`, `DEPLOYMENT_READINESS_REPORT.md`, `DEVELOPMENT_ROADMAP.md`, `DEVELOPMENT_STATUS.md`, `ENVIRONMENT_VARIABLES.md`, `ER_DIAGRAM.md`, `INTEGRATION_MATRIX.md`, `PROJECT_ARCHITECTURE.md`, `SECURITY_GUIDELINES.md`, `SECURITY_PLAN.md`, `TECHNICAL_ARCHITECTURE.md`, `TESTING_GUIDE.md`
- **Config:** `package.json`, `package-lock.json` (297K), `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `postcss.config.mjs`, `.eslintrc.json`, `next-env.d.ts`, `.gitignore`, `.env.example`
- **Build artifact that should not ship:** `tsconfig.tsbuildinfo` (152K) — it is covered by `.gitignore` (`*.tsbuildinfo`) but was included in the zip. Harmless; delete on cleanup. Same for `next-env.d.ts` (gitignored, regenerated by Next).

### 3.3 `supabase/` (13 files)

| Path | Size | Role |
|---|---|---|
| `migrations/0001_phase1_foundation_schema.sql` | 6.4K | **Legacy CRM** schema (tenants, memberships, tasks, …) |
| `migrations/0002_phase1_rls_policies.sql` | 5.7K | **Legacy CRM** RLS |
| `migrations/0003_phase1_1_rls_hardening.sql` | 6.1K | **Legacy CRM** RLS hardening |
| `migrations/0004_real_estate_foundation.sql` | 27K | Real-estate schema — 18 tables |
| `migrations/0005_real_estate_rls.sql` | 19K | Real-estate RLS policies |
| `migrations/0006_real_estate_profile_trigger_and_helpers.sql` | 2.5K | Profile trigger/helpers |
| `deployment/real_estate_initial_deployment.sql` | 53K | Consolidated 0004+0005+0006 for a fresh project (§5.2) |
| `tests/authorization_escalation_security.sql` | 27K | Manual security regression suite for 0004–0006 |
| `tests/rls_real_estate.sql` | 3.2K | Manual RLS checks (comment-driven) |
| `tests/storage_property_media_policies.sql` | 1.8K | Manual storage bucket policies — **not** in migrations |
| `tests/0004_phase1_1_rls_executable_verification.sql` | 6.6K | **Legacy CRM** pgTAP, for 0001–0003 |
| `tests/tenant_isolation_rls.test.sql` | 1.7K | **Legacy CRM** pgTAP-style |
| `.temp/cli-latest` | — | Contains `v3.6.0` (a Supabase CLI version-check cache; junk, gitignore does not cover `supabase/.temp`) |

### 3.4 Empty directories (8)

`src/types/`, `src/app/admin/`, `src/app/api/integrations/instagram/`, `src/app/api/leads/`, `src/app/api/properties/`, `src/app/(app)/media/`, `src/app/(app)/properties/new/`, `src/components/layout/`

These signal planned-but-unbuilt areas (admin UI, Instagram integration API, REST leads/properties APIs). Note `src/app/(app)/properties/new/` is empty while the real route lives at `src/app/(app)/dashboard/properties/new/` — a leftover. Empty dirs also explain part of the 115-vs-130 gap only if the zip counted directories; they don't account for 15 files.

### 3.5 Encoding quirk

Many files (35 checked: most of `src/lib/**`, actions, API routes, tests, `.gitignore`, `tsconfig.json`, `vitest.config.ts`, `postcss.config.mjs`, `.eslintrc.json`, several docs) start with a **UTF-8 BOM** — typical of Windows editors. TypeScript/Next tolerate this; JSON parsers generally do too, but BOMs in `.gitignore`/configs can cause subtle tooling surprises and noisy diffs. Recommend a one-time BOM strip in a later cleanup phase (not done here).

---

## 4. Stack, versions, environment

### 4.1 `package.json`

- Name `real-estate-availability-platform`, version `0.1.0`, `private: true`.
- Scripts: `dev`, `build`, `start`, `lint` (`next lint`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:watch`, `test:e2e` (`playwright test`).
- **No `engines` field, no `.nvmrc`/`.node-version`** — Node version is unpinned in the repo.
- Declared vs lockfile-resolved (lockfileVersion 3):

| Package | Declared | Locked | Engine floor (from lockfile) |
|---|---|---|---|
| next | ^15.5.14 | 15.5.29 | Node ^18.18 \|\| ^19.8 \|\| >=20 |
| react / react-dom | ^19.1.0 | 19.1.0 | — |
| typescript | ^5.8.3 | 5.8.3 | >=14.17 |
| @supabase/supabase-js | ^2.49.4 | 2.120.0 | **Node >=22.0.0** |
| @supabase/ssr | ^0.6.1 | (in lock) | — |
| vitest | ^3.1.2 | 3.1.2 | ^18 \|\| ^20 \|\| >=22 |
| @playwright/test | ^1.52.0 | 1.52.0 | >=18 |
| eslint | ^9.25.1 | 9.39.5 | ^18.18 \|\| ^20.9 \|\| >=21.1 |
| tailwindcss / @tailwindcss/postcss | ^4.1.4 | (in lock) | Tailwind v4 (CSS-first, `@import "tailwindcss"` in `globals.css`; no `tailwind.config.*`, which is correct for v4) |

- **Effective Node floor is 22** (from `@supabase/supabase-js` 2.120.0), even though Next 15 itself allows 18.18+. `@types/node` is ^22.20.8, consistent with Node 22. Recommend pinning `"engines": { "node": ">=22" }` + `.nvmrc` in a later phase.
- **ESLint config mismatch risk:** `eslint` 9 + `eslint-config-next` 15.5.14, but config is legacy `.eslintrc.json` (`extends: next/core-web-vitals, next/typescript`) with **no flat `eslint.config.*`**. ESLint 9 defaults to flat config; `next lint` bridges this in Next 15 but is deprecated/removed in later Next versions. Verify `npm run lint` actually runs when dependencies are installed; plan migration to flat config.
- `next.config.ts`: `reactStrictMode`, `typedRoutes`, `poweredByHeader: false`, security headers (nosniff, SAMEORIGIN framing, referrer-policy, permissions-policy). **No CSP header** — note for the security phase.
- `tsconfig.json`: `strict: true`, path alias `@/* → ./src/*`.

### 4.2 Environment variables (names only)

**Defined (uncommented) in `.env.example` (17):**
`NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_DEFAULT_CITY`, `NEXT_PUBLIC_DEFAULT_STATE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_MAPS_PROVIDER`, `REALESTATE_LIVE_AUTH_ENABLED`, `REALESTATE_LIVE_DB_ENABLED`, `REALESTATE_ALLOW_LOCAL_DEV_AUTH`, `REALESTATE_INSTAGRAM_SYNC_INTERVAL_HOURS`, `REALESTATE_AVAILABILITY_CONFIRM_DAYS`, `REALESTATE_AVAILABILITY_UNCONFIRMED_DAYS`, `REALESTATE_AVAILABILITY_EXPIRE_DAYS`, `SUPABASE_STORAGE_BUCKET_PROPERTY_MEDIA`, `REALESTATE_MEDIA_SIGNED_URL_TTL_SECONDS`

**Present in `.env.example` only as commented-out (13):**
`SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `DATABASE_URL`, `META_APP_ID`, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, `INSTAGRAM_REDIRECT_URI`, `INSTAGRAM_TOKEN_ENCRYPTION_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_MAPBOX_TOKEN`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`

**Actually read in code (`src/`, via `src/lib/config/env.ts` plus `admin.ts`):**
All of the uncommented set except `REALESTATE_INSTAGRAM_SYNC_INTERVAL_HOURS` (declared, never read), **plus** `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` (server-only, `src/lib/supabase/admin.ts` has `import "server-only"` — good), `META_APP_ID`, `META_APP_SECRET`, `INSTAGRAM_REDIRECT_URI`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_MAPBOX_TOKEN`, and `NODE_ENV`/`CI` (tooling).

**Findings:**

1. `CRON_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` are **required by code but commented out** in `.env.example` — a fresh setup copying the example will silently have cron rejecting all requests (fail-closed, good) and no admin client. They should be uncommented with placeholder values in a later phase.
2. `DATABASE_URL`, `META_WEBHOOK_VERIFY_TOKEN`, `INSTAGRAM_TOKEN_ENCRYPTION_KEY`, `RAZORPAY_*` are documented/example-only; no code reads them (payments/Instagram webhook not implemented — consistent with empty `src/app/api/integrations/instagram/`).
3. **Name conflict:** `README.md` says `META_APP_WEBHOOK_VERIFY_TOKEN`; `.env.example` and `ENVIRONMENT_VARIABLES.md` say `META_WEBHOOK_VERIFY_TOKEN`. One of them is wrong; since no code reads either, fix docs when Instagram is built.
4. `ENVIRONMENT_VARIABLES.md` otherwise matches `.env.example`.
5. Feature flags `REALESTATE_LIVE_AUTH_ENABLED` / `REALESTATE_LIVE_DB_ENABLED` / `REALESTATE_ALLOW_LOCAL_DEV_AUTH` gate live Supabase vs local-dev mode; `isLocalDevAuthAllowed()` also requires `NODE_ENV !== "production"` (`src/lib/config/env.ts`). Docs state live auth/DB are currently **not enabled/not tested** — consistent with `DEPLOYMENT_READINESS_REPORT.md` and `DEVELOPMENT_STATUS.md`.

### 4.3 Secret hygiene

- Only `.env.example` present; no `.env`, `.env.local`, etc. in the zip. ✔
- Pattern scan for JWT-shaped strings, `sk-…` keys, and credentialed `postgres://` URLs across the tree (excluding lockfile): **none found**. (Pattern scan only — not a substitute for a proper secret scanner in a later phase.)
- Service-role key is read only in `src/lib/supabase/admin.ts`, guarded by `server-only`, never `NEXT_PUBLIC_`-prefixed. ✔ (Usage sites of the admin client still need review in the security phase.)

---

## 5. Duplicates, conflicts, legacy references

### 5.1 Legacy CRM (0001–0003) vs real-estate (0004–0006) — HIGH RISK

- 0001 creates legacy tables: `tenants`, `tenant_settings`, `memberships`, `user_invitations`, `tasks`, plus **`profiles`, `leads`, `audit_logs`**.
- 0004 creates the 18 real-estate tables: `profiles`, `organizations`, `organization_members`, `properties`, `property_media`, `property_status_history`, `availability_checks`, `leads`, `saved_properties`, `social_accounts`, `social_media`, `property_social_media`, `sync_jobs`, `subscription_plans`, `subscriptions`, `notifications`, `reports`, `audit_logs`.
- **Conflict:** `profiles`, `leads`, and `audit_logs` are defined in **both** 0001 and 0004 with **different columns** (e.g. legacy `leads.tenant_id → tenants` vs real-estate `leads.property_id → properties`, `owner_profile_id`; legacy `audit_logs.tenant_id/actor_user_id` vs `organization_id/actor_profile_id`; legacy `profiles.id` plain PK vs 0004 `references auth.users(id)`). Both use `create table if not exists`, so applying 0001→0006 in order silently keeps the **legacy** shape and 0005's RLS policies/triggers referencing real-estate columns would then fail or misbehave. **Conclusion: 0001–0003 must never be applied to the real-estate database** (matches the standing rule), and the legacy files should be moved out of `supabase/migrations/` (e.g. `supabase/legacy-crm/`) in a later phase so `supabase db reset` / CLI migration runs can't pick them up by accident. Not done in Phase 0 (no SQL changes allowed).
- Legacy references also remain in: `supabase/tests/0004_phase1_1_rls_executable_verification.sql` and `tenant_isolation_rls.test.sql` (both pgTAP, explicitly for 0001–0003), `tests/integration/tenant-isolation.test.ts` (name is legacy-flavoured; content needs checking in test phase), and root docs titled "ILOX CRM — … (Phase 0)": `DEVELOPMENT_ROADMAP.md`, `ER_DIAGRAM.md`, `INTEGRATION_MATRIX.md`, `PROJECT_ARCHITECTURE.md`, `SECURITY_PLAN.md`.
- Tenant/organization vocabulary is mixed across code and docs (`tenants`/`memberships` legacy vs `organizations`/`organization_members` current). Any doc mentioning tenants should be treated as legacy until verified.

### 5.2 Consolidated deployment SQL — correctly scoped

`supabase/deployment/real_estate_initial_deployment.sql` (53K, header dated 2026-12-20, "security-hardened revision 4") states it contains **only 0004+0005+0006**, legacy CRM excluded, with section markers confirming the three parts, 3 begin/commit blocks, 52 policies, RLS on all 18 tables, and profile/org-owner escalation fixes. It explicitly does **not** create the storage bucket or `storage.objects` policies (separate manual step; see `supabase/tests/storage_property_media_policies.sql`). **Caveat:** whether the consolidated file is still byte-identical to the current 0004–0006 sources was **not** verified in Phase 0 — that diff is a recommended Phase 1/2 check, because drift between the two copies is a classic failure mode. Long-term, prefer one source of truth (migrations) and generate the consolidated file, or drop it.

### 5.3 Documentation drift (examples)

- `README.md` lists `0006_real_estate_storage_and_functions.sql`; actual file is `0006_real_estate_profile_trigger_and_helpers.sql`. README also says "apply migrations in order" then hedges about applying only real-estate ones — the hedge must become the instruction (§5.1).
- `API_DOCUMENTATION.md` documents `/api/integrations/instagram/{connect,callback,sync}` and `/api/jobs/instagram-sync`; **none exist** (only `/api/health`, `/api/jobs/availability-expiry`, `/auth/callback`). README's Instagram setup section likewise describes unbuilt flow.
- Overlapping doc set: `PROJECT_ARCHITECTURE.md` vs `TECHNICAL_ARCHITECTURE.md`; `SECURITY_PLAN.md` (legacy CRM) vs `SECURITY_GUIDELINES.md`; `DEPLOYMENT_GUIDE.md` vs `DEPLOYMENT_READINESS_REPORT.md` vs `DEVELOPMENT_STATUS.md`. `DEPLOYMENT_READINESS_REPORT.md` appears most current (states live verification NOT DONE, `CRON_SECRET` missing) and is the most trustworthy status doc.
- `README.md` references a `docs/` folder that didn't exist until this audit created `docs/security-validation/`.

### 5.4 Vercel / cron config

- **No `vercel.json`, no `.vercel/`** — so no cron schedule is defined in-repo. `DEPLOYMENT_GUIDE.md` instructs adding Vercel Cron manually for `/api/jobs/availability-expiry` (daily) with `Authorization: Bearer <CRON_SECRET>`.
- The route (`src/app/api/jobs/availability-expiry/route.ts`) accepts both `x-cron-secret` and Vercel's `Authorization: Bearer` header, and rejects when `CRON_SECRET` is unset (fail-closed ✔). Timing-safe comparison should be checked in the security phase (plain `!==` per initial read).
- Recommendation: add `vercel.json` with the cron definition in the deployment-prep phase so the schedule is versioned, after confirming plan limits (Hobby cron restrictions).

---

## 6. Missing files & `.gitignore` coverage

### 6.1 Missing / absent

| Item | Status | Impact |
|---|---|---|
| `README.md` | **Present** (5.4K) | But contains drift (§5.3) |
| `supabase/config.toml` | **Missing** | `supabase start`/`db reset` local stack cannot run as-is; must be generated (`supabase init`) before local validation |
| `supabase/seed.sql` | Missing | No local seed data; local testing needs fixtures |
| `supabase/functions/` | Missing | No Edge Functions (docs say "Edge Functions-ready" only) |
| `public/` | **Missing** | No static assets, favicon, manifest, robots — Next will 404 `/favicon.ico`; no `src/app/icon.*` either |
| `vercel.json` / `.vercel/` | Missing | Cron + deployment settings not versioned (§5.4) |
| `docs/` | Missing until this audit | Now contains `docs/security-validation/` |
| `.git/` | Missing | Extracted zip, not a repo checkout — no history, no remote; version control must be (re)established before changes |
| `.nvmrc`, `engines` | Missing | Node unpinned (§4.1) |
| `eslint.config.*` (flat) | Missing | Legacy `.eslintrc.json` with ESLint 9 (§4.1) |
| `Dockerfile` / `docker-compose*` | Missing | Expected — local Supabase via CLI/Docker was the plan, but Docker itself is absent in this VM (§7) |
| CI config (`.github/workflows/`) | Missing | No automated test/lint/build gate |
| `node_modules/`, `.next/` | Absent (correct) | Dependencies not installed in this copy |

### 6.2 `.gitignore` (311 bytes)

Covers: `.env`, `.env.*` with `!.env.example` ✔, `node_modules`, `.pnpm-store`, `.next`, `out`, `next-env.d.ts`, `coverage`, `dist`, `*.tsbuildinfo`, `test-results`, `playwright-report`, `.DS_Store`, `Thumbs.db`, `.vscode/*` (except extensions), `.idea`, `.supabase`.

Gaps / notes:

- `supabase/.temp/` is **not** ignored (only root `.supabase` is) — and a `.temp/cli-latest` file is already in the tree. Add `supabase/.temp/`.
- `qa-reports/` is not ignored — decide whether it belongs in this repo at all (§8); if kept, it will be committed.
- `.env*` coverage is good, but note `.gitignore` itself has a BOM (§3.5); verify the first pattern (`# Environment` comment line) still parses — the `.env` line is second, so impact is likely nil, but confirm when the repo is initialised (`git check-ignore`).
- No ignore for local Supabase volumes beyond `.supabase`; revisit after `supabase init`.

---

## 7. Tooling availability in this VM

Checked 2026-12-27:

| Tool | Status | Version / path |
|---|---|---|
| node | ✔ present | v24.22.1 (`/usr/bin/node`) — satisfies Node >=22 floor (§4.1) |
| npm | ✔ present | 10.9.4 |
| npx | ✔ present | 10.9.4 |
| git | ✔ present | 2.43.0 |
| docker | ✘ **missing** | `command not found` |
| supabase CLI | ✘ **missing** | `command not found` |
| psql | ✘ **missing** | `command not found` |

**Implication:** The planned "local Supabase via Docker" validation cannot run in this VM as-is. Options for later phases: (a) install Docker + Supabase CLI in the VM (may not be permitted/possible in this environment), (b) install standalone Postgres + pgTAP and stub the `auth` schema/`auth.uid()` helpers to exercise 0004–0006 + RLS tests, or (c) run validation against a throwaway hosted Supabase project (conflicts with the user's project-limit constraint and the "never run production SQL automatically" rule — would need explicit approval and a non-production project). This decision blocks Phases 2–5 below.

---

## 8. `qa-reports/` relevance

14 HTML files, 744K (largest area by bytes). Titles: "Enterprise QA Commander — Architecture & Implementation Plan" v1–v7, "QA Commander — … BUB Expo 2026" (discovery, execution, independent verification, P1 remediation), "Universal QA Architecture Upgrade" (plan, preparation, post-upgrade verification). A keyword check finds incidental mentions of real-estate/Supabase in 5 files, but the subject is a QA-tooling project for "BUB Expo 2026", **not** the ILOX Real Estate platform, its schema, or its RLS. **Verdict: not relevant to this validation; almost certainly copied into the folder by accident.** Recommend removing from the project (or archiving elsewhere) in a cleanup phase — it inflates the repo and will confuse future audits. Not touched in Phase 0.

---

## 9. Test frameworks present

| Framework | Config | Files | Cases (grep count, **not run**) |
|---|---|---|---|
| Vitest 3.1.2 (+ Testing Library, jsdom) | `vitest.config.ts` (jsdom, globals, `tests/setup.ts`, excludes e2e) | 7 unit + 1 integration | unit: availability 3, availability-visibility 2, lead-guards 3, media-validation 3, rbac 5, search-visibility 1, validators 7 (=24); integration: tenant-isolation 2 |
| Playwright 1.52 | `playwright.config.ts` (chromium, baseURL `127.0.0.1:3100`, webServer `npm run start`) | `tests/e2e/smoke.spec.ts` | 4 |
| SQL manual suites | — | `supabase/tests/authorization_escalation_security.sql`, `rls_real_estate.sql`, `storage_property_media_policies.sql` | Manual, not wired to any runner |
| SQL pgTAP (legacy) | — | `supabase/tests/0004_phase1_1_rls_executable_verification.sql`, `tenant_isolation_rls.test.sql` | Target legacy 0001–0003; headers state NOT EXECUTED |

Notes: Playwright e2e requires a production build (`npm run start`) and browser binaries. No test was executed in Phase 0; pass/fail status is **unknown** and must not be claimed. The SQL security suite is the most important artifact for later phases but is manual-only — automating it (pgTAP or a scripted psql harness) is recommended once a local Postgres exists.

---

## 10. Risks summary

| # | Risk | Severity | Evidence |
|---|---|---|---|
| R1 | Applying migrations 0001–0006 in order corrupts the real-estate schema silently (`if not exists` keeps legacy `profiles`/`leads`/`audit_logs`) | **High** | §5.1 |
| R2 | Local DB validation blocked: no Docker/Supabase CLI/psql in VM; no `supabase/config.toml` | **High** (blocks phases) | §6.1, §7 |
| R3 | Extracted copy may be incomplete: 115 files vs 130 claimed; no `.git` history | Medium | §1, §3.4 |
| R4 | Consolidated deployment SQL may have drifted from 0004–0006 sources (unverified) | Medium | §5.2 |
| R5 | Storage bucket + `storage.objects` policies exist only as a manual script, not in migrations/deployment SQL — easy to forget, media could be exposed or broken | Medium | §3.3, §5.2 |
| R6 | Docs describe unbuilt features/routes and legacy CRM as if current — decisions based on docs alone will be wrong | Medium | §5.3 |
| R7 | `CRON_SECRET`/`SUPABASE_SERVICE_ROLE_KEY` commented out in `.env.example`; cron not defined in `vercel.json` | Medium | §4.2, §5.4 |
| R8 | No CSP header; cron secret compared with `!==` (verify) | Low–Medium | §4.1, §5.4 |
| R9 | ESLint 9 with legacy `.eslintrc.json`; `next lint` deprecated path — lint may silently not run | Low | §4.1 |
| R10 | `qa-reports/` (unrelated, 744K) and build artifacts (`tsconfig.tsbuildinfo`, `supabase/.temp/`) pollute the tree | Low | §3.2, §8 |
| R11 | BOMs in 35 files; empty leftover directories | Low | §3.4, §3.5 |

---

## 11. Recommended actions (for later phases; none done in Phase 0)

1. Reconcile the 115-vs-130 file count against the source zip/Windows folder; initialise git (or restore the real repo) before any edits.
2. Decide the local-DB route given no Docker in VM (§7 options a–c) — this unblocks everything downstream.
3. Move legacy 0001–0003 + legacy pgTAP tests out of `supabase/migrations/`/`supabase/tests/` into a clearly-marked legacy folder; keep consolidated SQL scoped to 0004–0006 only.
4. Diff `supabase/deployment/real_estate_initial_deployment.sql` against 0004–0006; then pick a single source of truth.
5. `supabase init` to create `config.toml`; add `seed.sql` with test fixtures; fold storage bucket/policies into a migration (0007) or a scripted setup step.
6. Fix `.env.example` (uncomment `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` with placeholders), resolve the `META_*WEBHOOK_VERIFY_TOKEN` naming conflict, drop or implement unused vars.
7. Add `vercel.json` (cron), `public/` basics (favicon/robots), `engines`/`.nvmrc` (Node >=22), flat ESLint config, CI workflow.
8. Correct README/API docs to match reality (migration filename, unbuilt Instagram routes, legacy doc titles) or archive legacy CRM docs.
9. Remove/archive `qa-reports/`, `tsconfig.tsbuildinfo`, `supabase/.temp/`; add `supabase/.temp/` to `.gitignore`; strip BOMs; delete empty leftover dirs.
10. Automate `authorization_escalation_security.sql` + RLS checks in the local harness; run Vitest/Playwright/typecheck/build and record real results (no PASS without execution).

---

## 12. Task tracker — Phase 0–10

Phase names beyond Phase 0 are working labels for the commissioned programme (database security validation → local Supabase → debugging → deployment preparation); confirm/adjust against the master prompt as phases start. Status values: `TODO` / `IN PROGRESS` / `BLOCKED` / `DONE` (DONE only with executed evidence).

| Phase | Scope (working label) | Status | Blocker / note |
|---|---|---|---|
| 0 | Inventory & initial audit (this document) | IN PROGRESS | Audit written; awaiting review + 115-vs-130 reconciliation |
| 1 | Static review of 0004–0006 + deployment-SQL drift diff; legacy isolation plan | TODO | — |
| 2 | Local Supabase/Postgres environment setup (`config.toml`, tooling) | BLOCKED | No docker/supabase/psql in VM (§7); route decision needed |
| 3 | Apply 0004–0006 locally; schema verification | BLOCKED | Depends on Phase 2 |
| 4 | RLS & security tests (H1–H6, authorization-escalation suite) executed locally | BLOCKED | Depends on Phase 3 |
| 5 | Storage bucket/policies validation | BLOCKED | Depends on Phase 2; policies currently manual-only |
| 6 | App checks: install, typecheck, lint, unit/integration tests | TODO | Node 24 present; deps not installed yet |
| 7 | E2E (Playwright) + cron/health route checks | TODO | Needs build + browsers; `CRON_SECRET` unset |
| 8 | Debugging/fixes from Phases 4–7 findings | TODO | No fixes before evidence |
| 9 | Deployment preparation (env, `vercel.json`, runbook, rollback) | TODO | Production SQL/deploy needs separate explicit approval |
| 10 | Final report & handover | TODO | — |

---

*End of Phase 0 initial audit. No code, SQL, or other documents were modified; nothing was pushed; no SQL or tests were executed.*

> **Post-inventory note (same day):** `node_modules/` (~456M) appeared in the tree at 05:15 IST, during/just after this audit — installed by parallel work, not by this audit. The 115-file inventory above reflects the tree as extracted, before that install.
