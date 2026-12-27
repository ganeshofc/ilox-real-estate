# ILOX Real Estate — App Integration QA (Phases 6–8, app side)

Date: 2026-12-27. Scope: Next.js/TypeScript/Tailwind/Supabase **app code only**
(`src/`, `tests/`, config). `supabase/` SQL and other
`docs/security-validation/` files were not modified (owned by the DB agent).
No production deployment, no production SQL, no secrets used or exposed.
All results below were actually executed in this environment; anything not
executed is labelled NOT EXECUTED / BLOCKED.

Environment: Node v24.22.1, npm 10.9.4, no `.env.local` (unconfigured/local
mode), dummy placeholder secret only inside unit tests.

## Commands executed and actual results

| Command | Before fixes | After fixes |
|---|---|---|
| `npm install --no-audit --no-fund` | 440 packages added, exit 0 (deprecation warnings: `whatwg-encoding`, `eslint@9.39.5`) | — |
| `npm run typecheck` (`tsc --noEmit`) | PASS, exit 0 | PASS, exit 0 |
| `npm run lint` (`next lint`) | PASS, "No ESLint warnings or errors" (deprecation notice: `next lint` removed in Next 16) | PASS, same |
| `npm run test` (`vitest run`) | 8 files, **26/26 passed** | 9 files, **37/37 passed** (+11 new regression tests) |
| `npm run build` (`next build`) | PASS, exit 0, 16 routes, middleware 95.9 kB | PASS, exit 0; dashboard routes now dynamic (see F8) |
| `npm run test:e2e` (`playwright test`) | 1st run **2 passed / 2 failed** — Chromium headless shell not installed (`Executable doesn't exist`). After `npx playwright install chromium`: **4/4 passed** | **4/4 passed** (cron test strengthened to also assert unauthenticated GET → 401) |
| Client-bundle secret scan | `grep -rl "SUPABASE_SERVICE_ROLE_KEY\|CRON_SECRET\|META_APP_SECRET" .next/static` → **0 files** | 0 files (re-checked after rebuild) |
| Live Supabase / RLS / Storage / Instagram API | **NOT EXECUTED** — no credentials in this environment; live paths reviewed statically only | NOT EXECUTED |

Installed versions (from `npm ls`, ranges in `package.json`): next 15.5.29,
react/react-dom 19.1.0, typescript 5.8.3, eslint 9.39.5,
eslint-config-next 15.5.29, @supabase/supabase-js 2.120.0, @supabase/ssr
0.6.1, vitest 3.1.2, @playwright/test 1.52.0, zod 3.25.76, tailwindcss
4.1.4. Scripts: `dev`, `build`, `start`, `lint` (`next lint`), `typecheck`,
`test`, `test:watch`, `test:e2e`. No `vercel.json` exists, so **no cron
schedule is defined in-repo**.

## Phase 6 — App/Supabase integration, env, auth guards

Verified good:

- Client/server/admin separation: browser client (`src/lib/supabase/client.ts`,
  `"use client"`) and server client use only the anon key; service-role key is
  read only in `src/lib/supabase/admin.ts`, which starts with
  `import "server-only"`. Grep shows admin client imported only by the cron
  route and `src/lib/data/properties.ts` (also `server-only`). No client
  component imports admin code; secret names absent from `.next/static`.
- `.env.example` contains placeholder names only; server secrets are commented
  and not `NEXT_PUBLIC_`-prefixed. `env.ts` gates live auth/DB behind
  `REALESTATE_LIVE_AUTH_ENABLED` / `REALESTATE_LIVE_DB_ENABLED` **and** a
  configured Supabase URL/anon key; local dev auth additionally requires
  `REALESTATE_ALLOW_LOCAL_DEV_AUTH=true` and non-production `NODE_ENV`.
- Middleware (`src/middleware.ts` → `updateSupabaseSession`) only refreshes the
  Supabase session and no-ops when unconfigured; route protection is in
  `src/lib/auth/guards.ts` (`requireUser/DashboardUser/Permission/Admin/
  Tenant`) and is applied via `(app)/layout.tsx` plus per-page checks.
  Dashboard property detail/edit pages additionally check owner/org/super_admin
  and `notFound()` otherwise.
- Live session role is read from the `profiles` table, not from self-asserted
  signup metadata; signup schema strips any client-supplied role (tested).
- Security headers set in `next.config.ts` (nosniff, SAMEORIGIN frame,
  referrer policy, permissions policy), `poweredByHeader: false`.

Findings / risks (not fixed here, or fixed as noted):

- **F1 (fixed) `CRON_SECRET` lived in the shared `env` object**, which the
  browser Supabase client imports. Next.js strips non-`NEXT_PUBLIC_` values
  from client bundles (verified: 0 hits in `.next/static`), so this was
  defence-in-depth, not a leak. Removed from `env.ts`; the cron route now
  reads `process.env.CRON_SECRET` directly. `instagramIntegrationStatus()`
  still reads `META_APP_SECRET` from the shared module — only called from
  server components/routes today; recommend splitting `env.ts` into
  client-safe and server-only modules before adding client callers.
- **F2 Live memberships are always empty**: `getAppSession()` returns
  `memberships: []` in live mode, so org/agency features, `requireTenant()`
  org resolution, and org-scoped listing cannot work live yet. Team page is a
  placeholder. This is an integration gap, not a security hole.
- **F3 Mode-mismatch fallthrough**: when live DB is enabled but the session is
  local (or vice versa), mutations in `property-mutations.ts` / media actions
  silently fall through to the ephemeral in-memory dev store instead of
  erroring. In production the dev store is empty and dev auth is disabled, so
  impact is mainly confusing behaviour in misconfigured staging. Recommend
  failing closed with an explicit error.
- **F4 Local dev auth is intentionally weak**: unsigned JSON cookie session,
  any-password sign-in auto-creating an `owner`, gated by env flag +
  non-production. Safe only if `REALESTATE_ALLOW_LOCAL_DEV_AUTH` is never set
  on a deployed environment; a staging deploy with `NODE_ENV != production`
  and the flag on would allow forged `super_admin` cookies.
- **F5 (fixed) Open-redirect surface in `/auth/callback`**: `next` was
  concatenated unsanitised. Now only same-site absolute paths are accepted
  (`//host`, absolute URLs and backslash variants fall back to `/dashboard`),
  with regression tests.
- **F6 (fixed) Dashboard routes were statically prerendered** in an
  unconfigured build (baking in the `/login` redirect). `(app)/layout.tsx`
  now exports `dynamic = "force-dynamic"`; build output confirms all
  `/dashboard*` routes are `ƒ` dynamic.
- **F7 `/api/health` is unauthenticated** and discloses integration mode
  (supabaseConfigured/liveAuth/liveDatabase/instagram mode). Low severity;
  consider trimming detail in production.

## Phase 7 — Property visibility, statuses, media/storage, Instagram, cron

Verified good:

- Public visibility is consistently **published + `status = available` +
  non-expired** in live queries (`getPropertyBySlug`, `searchProperties`:
  `is_published=true`, `status='available'`,
  `expires_at IS NULL OR expires_at > now`) and in local mode via
  `canStatusBePubliclyAvailable()`. Statuses:
  `available|sold|rented|leased|on_hold|expired|withdrawn`; non-available
  statuses are never publicly listed. Status changes set/clear
  `last_confirmed_at`, `next_confirmation_due_at`, `expires_at` (7/10/14-day
  defaults from env) and rely on a DB trigger for history (DB side not
  verified here).
- Storage: uploads go to the `property-media` bucket
  (`SUPABASE_STORAGE_BUCKET_PROPERTY_MEDIA`) under `<userId>/<propertyId>/…`
  with `upsert:false`, after MIME/extension/size validation (images ≤10 MB
  JPG/PNG/WEBP/AVIF; videos ≤100 MB MP4/WEBM/MOV). Only the private
  `storage_path` is stored; reads generate short-lived signed URLs
  (default 3600 s) via the service-role client in the server-only data layer.
  Media and social data are separate (`property_media` vs
  `social_accounts`/`social_media` in the dev model).
- Instagram: **official Meta API is NOT implemented** — only a status stub
  (`pending_configuration` / `configured_not_connected`, never a fake
  "connected"), disabled Connect/Sync buttons, and honest UI copy. Manual
  fallback works: add media by URL (http/https only) in both modes, file
  upload in live mode. Documented `/api/integrations/instagram/*` routes do
  not exist.
- Cron route fails closed when `CRON_SECRET` is unset, accepts
  `Authorization: Bearer …` (Vercel) and `x-cron-secret`, expires only
  still-`available` past-expiry rows (idempotent re-check in the UPDATE), and
  writes an audit log row per expiry.

Findings fixed in this pass (each with regression tests):

- **F8 Cron only exported POST** — Vercel Cron invokes GET, so a Vercel
  schedule would have received 405 and listings would never auto-expire.
  Added GET handler sharing the same auth/logic; secret comparison is now
  timing-safe (`timingSafeEqual`); expiry scan capped at 500 rows/run
  (idempotent, remainder picked up next run). Note: still **no `vercel.json`
  cron schedule in-repo** — deployment must add it (needs separate approval).
- **F9 Anonymous public enquiries were broken in live mode**:
  `createLeadAction` required a live session, so logged-out visitors fell
  through to the (empty in production) dev store and got "Property not
  found". Now the live branch runs for anonymous visitors too (RLS insert
  policy remains the DB gate — **must be confirmed by DB validation**), and
  `customer_profile_id` is only set for live sessions. Local mode also lacked
  the published/available/non-expired check; added for parity. Owner/org are
  derived from the property row, never trusted from the client; honeypot +
  10-minute duplicate guard present.
- **F10 Local-mode tenant leaks**: media delete had no ownership check, and
  `listPropertyLeads` / `listPropertyStatusHistory` returned rows for any
  property. Added owner/org/super_admin checks mirroring the other local
  paths. (Live mode relies on RLS for these reads — app code adds no explicit
  owner filter on `listMyLeads`/`listPropertyLeads`; if RLS is wrong, leads
  leak. DB agent to confirm.)
- **F11 Media kind was an unchecked cast** of form input; now whitelisted to
  `image|video`. Upload verified property access only *after* writing to
  storage (orphan objects for inaccessible properties); now checks first and
  best-effort deletes the object if the DB insert fails.
- **F12 PostgREST filter injection via search text**: `q`/city/district/
  locality were interpolated into `or()`/ILIKE patterns unsanitised, so
  commas/parentheses could alter filter structure and `%`/`_` acted as
  wildcards. Added `sanitizeSearchTerm()` and applied it to all free-text
  search inputs. (Top-level published/available/expiry filters are ANDed
  separately, so this could not bypass visibility, but could break/broaden
  search.)
- **F13 Expiry boundary mismatch**: local visibility used `exp < now`
  (visible at the exact expiry instant) vs DB `expires_at > now`. Aligned to
  `exp <= now`.

Remaining risks / gaps (not fixed):

- Signed media URLs are minted with the service-role client for any media row
  the data layer returns, including public search — intended for published
  listings, but it means storage privacy depends entirely on the property
  query filters + RLS returning only appropriate rows. `storagePath` is also
  included in `PropertyRecord` objects passed to client components.
- Upload path uses the uploader's user id while `owner_profile_id` may be a
  different (org) owner; storage RLS policies must match this convention
  (DB-side check).
- Media delete removes the DB row before the storage object and ignores
  storage errors (possible orphans). Cron audit-log insert errors are ignored
  while `expiredCount` still increments.
- Public property page exposes contact phone/WhatsApp links to anonymous
  visitors by design; confirm this matches the product privacy decision.
- No rate limiting on lead submission beyond honeypot + duplicate window;
  no CAPTCHA.

## Phase 8 — Test quality and build QA

- Existing suite (26 tests) is mostly pure-logic: RBAC, validators,
  visibility, media validation. Two files (`lead-guards`, `search-visibility`)
  **mirror production logic locally instead of importing it**, and
  `tenant-isolation.test.ts` only string-matches SQL artifacts — it does not
  execute RLS. Those tests can pass while production code drifts.
- Root cause found: server modules import `"server-only"`, which Next.js
  resolves internally but Vitest cannot, so server code was untestable.
  Added a Vitest alias to `tests/stubs/server-only.ts`, enabling direct tests
  of route handlers and server actions. New
  `tests/unit/app-integration-qa.test.ts` (11 tests) covers cron auth
  (GET/POST, fail-closed, wrong secret), callback redirect sanitisation,
  lead eligibility, media tenant boundary + kind whitelist, local leads
  isolation, search sanitisation, and the expiry boundary — all against real
  production modules with only `next/cache` and the session mocked.
- E2E smoke (4 tests) covers health state, cron 401 (now GET+POST), home/
  search rendering, and no privileged-role field on signup. It runs against
  `next start` on port 3100 in unconfigured mode and asserts live flags are
  false; there is **no E2E coverage of authenticated dashboard flows, live
  Supabase, storage upload, or Instagram** (all BLOCKED on credentials).
- `next lint` is deprecated (removed in Next 16); migrate to ESLint CLI
  before upgrading Next. `.eslintrc.json` uses legacy format.

## Files changed in this pass

- `src/app/api/jobs/availability-expiry/route.ts` — GET handler, timing-safe
  secret check, direct `CRON_SECRET` read, 500-row cap.
- `src/lib/config/env.ts` — removed `cronSecret` from shared env object.
- `src/app/auth/callback/route.ts` — same-site `next` sanitisation.
- `src/app/actions/property.ts` — anonymous live leads, local lead visibility.
- `src/app/actions/media.ts` — kind whitelist, local delete ownership,
  upload access-check-first + orphan cleanup.
- `src/lib/data/leads.ts` — local tenant filters for leads/history.
- `src/lib/data/properties.ts`, `src/lib/utils.ts` — search-term sanitisation.
- `src/lib/domain/real-estate.ts` — expiry boundary `<=`.
- `src/app/(app)/layout.tsx` — `force-dynamic` for dashboard.
- `vitest.config.ts`, `tests/stubs/server-only.ts` — testability alias.
- `tests/unit/app-integration-qa.test.ts` — 11 new regression tests.
- `tests/e2e/smoke.spec.ts` — cron GET 401 assertion.
- This file. (`node_modules/`, `.next/` are gitignored build artifacts.)

## Verdict

App side: typecheck, lint, 37/37 unit tests, production build, and 4/4 E2E
**PASS as executed** in unconfigured/local mode. Live Supabase auth/DB/RLS/
Storage, Instagram official API, org memberships, and any production
deployment remain **NOT EXECUTED / not implemented** and must not be reported
as working until validated with real (non-production first) credentials and
separate deployment approval.
