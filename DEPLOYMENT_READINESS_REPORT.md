# Consolidated Deployment Readiness Report

Date: 2026-12-17
Project: Real Estate Availability Platform (existing Next.js 15 App Router app)
Workspace: `C:\Users\Dell\Documents\Default Project`

## Verdict

| Area | Status |
|---|---|
| Local code, types, lint, unit tests, production build, E2E smoke | **PASS** |
| Migration/storage/auth/DB/cron verification against the real Supabase project | **NOT DONE** |
| Production launch | **NO-GO until the manual launch checklist below is completed** |

The repository is in a safe launch-preparation state. It is **ready for manual migration/storage review**, not ready to be claimed as live or production-stable. No SQL was executed, no migrations were applied, no Storage bucket was created, no production rows were changed, and live flags remain disabled.

---

## 1. What was verified locally

### Automated checks (latest run)
- `npm run typecheck` — PASS
- `npm run lint` — PASS (no warnings/errors)
- `npm run test` — PASS: 8 files, 26 tests
- `npm run build` — PASS (Next.js 15.5.29; 16 static pages, 12 dynamic routes)
- `npx playwright test` / `npm run test:e2e` — PASS: 4 smoke tests in Chromium
  - health endpoint reports live flags disabled
  - expiry cron rejects unauthenticated POST
  - public home/search render
  - signup exposes no privileged role selector

### Read-only Supabase API checks
Performed with values loaded from `.env.local` via `@next/env`; secret values were never printed.

- `.env.local` is loaded from the actual Next.js root.
- `NEXT_PUBLIC_SUPABASE_URL` is present, HTTPS, and a Supabase host.
- Publishable key has the expected `sb_publishable_` prefix.
- Service key has the expected `sb_secret_` prefix.
- `GET /auth/v1/health` with only the publishable key returned HTTP 200.
- `GET /rest/v1/` with only the service key returned HTTP 200.
- Same configured Supabase URL was used for both probes.
- `REALESTATE_LIVE_AUTH_ENABLED=false`, `REALESTATE_LIVE_DB_ENABLED=false`.
- `CRON_SECRET` is not configured locally.
- `SUPABASE_STORAGE_BUCKET_PROPERTY_MEDIA` is unset locally; app default is `property-media`.

### Remote schema signal (read-only)
- PostgREST root reported 0 exposed definitions.
- Probes for `properties`, `property_media`, `profiles`, `leads`, `audit_logs`, and `supabase_migrations` returned HTTP 404.
- This is consistent with a fresh/unmigrated real-estate project, but it is **not** a full schema or migration-history audit because no direct Postgres/SQL session was used.

---

## 2. Safe code/config changes completed

### Security and data integrity
- Signup no longer accepts a client-supplied role. UI role selector removed; `handle_new_user()` forces `customer`.
- Live session role is read from `profiles` when live DB is enabled; auth metadata is never trusted for privilege.
- Leads derive `owner_profile_id`/`organization_id` from the property row; client values are ignored.
- Lead form has a hidden anti-bot field plus the existing 10-minute duplicate throttle.
- Public property visibility requires published + available + non-expired.
- Status-history writes are DB-trigger-owned; app does not duplicate live status transitions.
- Audit log writes are service-role-only.
- Subscriptions remain super-admin-only pending a trusted billing workflow.
- `SECURITY DEFINER` helpers use hardened `search_path`.
- Baseline response headers added: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`; `X-Powered-By` disabled.

### Storage/media
- Uploads store only the private `storage_path`; no long-lived signed URL is stored in `property_media.url`.
- Property reads generate short-lived signed URLs on demand through the service-role client.
- TTL is configurable with `REALESTATE_MEDIA_SIGNED_URL_TTL_SECONDS` (default 3600s).
- Home, property detail, and search pages are forced dynamic so signed URLs are not frozen in cached HTML.

### Security escalation fixes (latest)
Two critical authorization flaws in the SQL layer were fixed in the migration sources and in the regenerated consolidated deployment file:

1. **Profile role escalation** — BEFORE, authenticated clients could attempt `UPDATE profiles SET role='super_admin'` and insert profiles with privileged roles; RLS alone did not protect the `role` column. NOW:
   - `trg_protect_profile_role` / `public.enforce_profile_role_protection()` reject any client INSERT with `role <> 'customer'` and any client UPDATE that changes `role` (trusted server-side roles are exempt).
   - INSERT/UPDATE on `public.profiles` are revoked from `anon`/`authenticated`; only `full_name`, `phone`, `avatar_url`, `city`, `state` are granted back to `authenticated`.
   - `profiles_insert_own` RLS `WITH CHECK` additionally requires `role = 'customer'`.
   - `handle_new_user()` remains SECURITY DEFINER and still forces `customer`.
2. **Organization owner escalation** — BEFORE, the `org_members_insert` policy contained `(profile_id = auth.uid() and role = 'owner')`, letting any user make themselves owner of any organization. NOW:
   - That clause was removed. Self-created owner memberships require `public.is_org_owner(organization_id)` (i.e. `organizations.owner_profile_id = auth.uid()` for that exact org), or an existing owner/admin/manager role in that org, or super admin; manager-level callers cannot grant `owner`.
   - `trg_protect_org_owner_membership` / `public.enforce_org_owner_membership()` enforce the same rule independently of RLS.

3. **Organization ownership transfer (final hardening)** — BEFORE, `orgs_update_admin` let the current owner/admin change `organizations.owner_profile_id`, effectively transferring ownership. NOW:
   - `UPDATE (owner_profile_id)` on `public.organizations` is revoked from `anon`/`authenticated` (other org fields remain grant-updatable); `trg_protect_org_owner_profile` rejects any client-driven change to `owner_profile_id` and any client insert of an org not owned by the caller.
   - Only trusted server-side roles (`service_role`, SQL admin, SECURITY DEFINER bootstrap) can transfer ownership.
   - `on_organization_created` (SECURITY DEFINER) auto-creates the canonical owner membership, so clients never need to self-grant `owner`.
   - `org_members_insert` allows an owner membership only for the canonical owner's own row; `trg_protect_org_owner_membership` fires on every INSERT/UPDATE (not just `UPDATE OF role`) and blocks identity mutation (`profile_id`/`organization_id`), role/status changes on the canonical owner row, and owner rows whose `profile_id` does not match `organizations.owner_profile_id`. `trg_protect_org_owner_membership_delete` blocks deleting that row. Manager/admin paths are limited to non-owner memberships; trusted server-side roles remain exempt for ownership workflows.

Manual regression suite: `supabase/tests/authorization_escalation_security.sql` covers role change, privileged profile insert, cross-org owner join, membership-based ownership transfer, `owner_profile_id` transfer (grant and trigger), legitimate owner membership and org field updates, and normal profile edits — each tested with both the shipped grants/RLS and with the blocking layer temporarily bypassed. It rolls back all changes. **It has not been executed against Supabase.**

### Ops/testability
- Availability-expiry cron accepts both `x-cron-secret` and Vercel's default `Authorization: Bearer <CRON_SECRET>`.
- Playwright config and smoke spec added; Vitest excludes `tests/e2e/**`.
- `@playwright/test` was declared but missing from the lockfile/node_modules; it was installed locally and the lockfile synced. Chromium was installed locally for the smoke run.
- `.gitignore` now ignores Playwright artifacts.

---

## 3. Exact files changed

### Earlier remediation pass
- `supabase/migrations/0004_real_estate_foundation.sql`
- `supabase/migrations/0005_real_estate_rls.sql`
- `supabase/migrations/0006_real_estate_profile_trigger_and_helpers.sql`
- `supabase/tests/rls_real_estate.sql`
- `supabase/tests/storage_property_media_policies.sql`
- `src/lib/data/property-mutations.ts`
- `src/lib/data/properties.ts`
- `src/lib/data/leads.ts`
- `src/app/actions/property.ts`
- `src/app/actions/media.ts`
- `src/app/api/jobs/availability-expiry/route.ts`
- `tests/unit/availability-visibility.test.ts`
- `tests/unit/lead-guards.test.ts`
- `DEVELOPMENT_STATUS.md`

### Latest production-readiness pass
- `next.config.ts`
- `src/app/page.tsx`
- `src/app/properties/[slug]/page.tsx`
- `src/app/(public)/signup/page.tsx`
- `src/app/actions/auth.ts`
- `src/app/actions/property.ts`
- `src/app/api/jobs/availability-expiry/route.ts`
- `src/components/features/enquiry-form.tsx`
- `src/lib/config/env.ts`
- `src/lib/validators/index.ts`
- `src/lib/auth/session.ts`
- `src/lib/data/properties.ts`
- `src/lib/data/property-mutations.ts`
- `src/lib/data/leads.ts`
- `src/app/(app)/dashboard/page.tsx`
- `vitest.config.ts`
- `playwright.config.ts` (new)
- `tests/e2e/smoke.spec.ts` (new)
- `tests/unit/validators.test.ts`
- `supabase/tests/storage_property_media_policies.sql`
- `supabase/tests/authorization_escalation_security.sql` (new)
- `supabase/deployment/real_estate_initial_deployment.sql` (regenerated)
- `.env.example`
- `.gitignore`
- `ENVIRONMENT_VARIABLES.md`
- `TESTING_GUIDE.md`
- `DEVELOPMENT_STATUS.md`
- `package-lock.json`
- `DEPLOYMENT_READINESS_REPORT.md` (new)

There is no Git repository in the workspace, so all changes are local/uncommitted. No commit hash can be provided.

---

## 4. Database migration plan — manual review required

On a fresh real-estate Supabase project, apply **only**, in order:

1. `supabase/migrations/0004_real_estate_foundation.sql`
2. `supabase/migrations/0005_real_estate_rls.sql`
3. `supabase/migrations/0006_real_estate_profile_trigger_and_helpers.sql`

Do **not** apply these legacy CRM migrations to the fresh project:

- `0001_phase1_foundation_schema.sql`
- `0002_phase1_rls_policies.sql`
- `0003_phase1_1_rls_hardening.sql`

Reason: they define conflicting CRM tables/roles (`profiles`, `leads`, `audit_logs`, `tasks`, `tenants`, etc.) and are not the real-estate schema.

A single-file option is also available: `supabase/deployment/real_estate_initial_deployment.sql`. It contains the same three migrations in the same order, preserves their original transaction blocks, and was statically checked for duplicate object keys. Apply that file instead of the three individual files, not in addition to them.

After applying, run `supabase/tests/rls_real_estate.sql` and `supabase/tests/authorization_escalation_security.sql` manually in the SQL editor. Do not weaken RLS to make any test pass. The security regression script rolls itself back and reports PASS notices.

---

## 5. Storage setup — manual

Create a bucket in Supabase Dashboard → Storage:

- Name: `property-media`
- Public: **OFF** (private)

Then review and apply the policies in `supabase/tests/storage_property_media_policies.sql`. The policy template restricts uploads/reads/deletes to the authenticated user's own folder using path convention:

```text
{auth.uid()}/{property_id}/{filename}
```

Do not create a public bucket. Do not grant anon/public select on this bucket. The app signs URLs server-side on read.

---

## 6. Environment variables

### Required for live mode
- `NEXT_PUBLIC_SUPABASE_URL` — public project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — publishable/anon key
- `SUPABASE_SERVICE_ROLE_KEY` — server-only; bypasses RLS; never prefix with `NEXT_PUBLIC_`
- `REALESTATE_LIVE_AUTH_ENABLED` — keep `false` until smoke tests pass
- `REALESTATE_LIVE_DB_ENABLED` — keep `false` until smoke tests pass
- `CRON_SECRET` — currently missing; must be set before enabling cron
- `SUPABASE_STORAGE_BUCKET_PROPERTY_MEDIA` — optional, defaults to `property-media`
- `REALESTATE_MEDIA_SIGNED_URL_TTL_SECONDS` — optional, defaults to `3600`

### Optional / later
- `REALESTATE_ALLOW_LOCAL_DEV_AUTH` — non-production only
- `REALESTATE_AVAILABILITY_CONFIRM_DAYS` — default 7
- `REALESTATE_AVAILABILITY_UNCONFIRMED_DAYS` — default 10
- `REALESTATE_AVAILABILITY_EXPIRE_DAYS` — default 14
- `NEXT_PUBLIC_APP_URL` — must match the deployed origin for auth redirects
- `NEXT_PUBLIC_MAPBOX_TOKEN` or `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` — domain-restricted
- Meta/Instagram and Razorpay variables — future phases; server-only secrets

No secret values are included in this report.

---

## 7. Vercel settings

- Framework preset: Next.js
- Build command: `npm run build`
- Start command: `npm run start`
- Node runtime: 20.x or 22.x
- Add all environment variables above in Vercel project settings (not in source control).
- Supabase Auth redirect allowlist must include `https://<your-domain>/auth/callback`.
- Cron schedule example: daily at midnight UTC.
  - Vercel sends `Authorization: Bearer $CRON_SECRET`; the route now accepts it.
  - `x-cron-secret` is also accepted for manual `curl` checks.
- Do not set live flags until after the smoke checklist passes against the real project.

---

## 8. Manual smoke checklist (not yet executed against live)

### Before enabling flags
- [ ] Apply `0004 → 0005 → 0006` to the fresh real-estate project.
- [ ] Confirm no legacy CRM tables exist from `0001-0003`.
- [ ] Create private `property-media` bucket and apply storage policies.
- [ ] Run `supabase/tests/rls_real_estate.sql` checks.
- [ ] Set `CRON_SECRET`.
- [ ] Confirm service role key works server-side only.

### After enabling flags deliberately
- [ ] `GET /api/health` reports `liveAuth=true`, `liveDatabase=true`, correct mode.
- [ ] New signup creates profile with role `customer`, even if client sends privileged role.
- [ ] Manually promote one test user to `owner` in DB; confirm dashboard access.
- [ ] Unprivileged user cannot access owner dashboard actions.
- [ ] Create/publish property; verify slug detail page renders.
- [ ] Search returns the published available property.
- [ ] Mark property sold/rented/leased/withdrawn/expired; verify it disappears from active search.
- [ ] Upload media; verify bucket has no public URL and page shows a working signed URL.
- [ ] Verify signed URL expires after TTL and is regenerated on next page load.
- [ ] Submit lead; verify owner/org IDs come from the property row, not the client.
- [ ] Submit duplicate lead within 10 minutes; verify throttle.
- [ ] Verify authenticated user cannot insert `audit_logs` or self-create `subscriptions`.
- [ ] `POST /api/jobs/availability-expiry` without secret returns 401.
- [ ] Same POST with `Authorization: Bearer <CRON_SECRET>` returns 200 and expires only eligible rows.
- [ ] Re-run read-only RLS script; no policy was weakened.

---

## 9. Remaining blockers / risks

| Priority | Blocker | Action required |
|---|---|---|
| P0 | Migrations `0004-0006` not applied | Manual review + apply on fresh project |
| P0 | Private `property-media` bucket/policies not created | Dashboard + reviewed SQL policy template |
| P0 | Live auth/DB/storage/cron not end-to-end tested | Run smoke checklist with flags enabled deliberately |
| P0 | SQL security regression script not executed against live Postgres | Run `supabase/tests/authorization_escalation_security.sql` after migrations; confirm all PASS notices |
| P0 | `CRON_SECRET` missing | Set in local/Vercel env |
| P1 | All signups are `customer`; no self-service owner promotion | Decide and implement a trusted approval/admin workflow before public launch |
| P1 | Live membership/organization resolution still empty | Resolve from DB or keep org features disabled |
| P1 | Admin UI/team/billing/Instagram not complete | Keep disabled/hidden or finish before launch |
| P1 | No distributed rate limiting/CAPTCHA | Honeypot + 10-min throttle are minimal; add edge/WAF/CAPTCHA for public traffic |
| P1 | `npm audit`: 9 advisories (2 critical, 5 high, 2 moderate) | Critical are dev tooling (`vitest`/`tinypool`); `zod` and Next/postcss fixes require major upgrades. Review/upgrade in a separate tested pass |
| P2 | No Git repo / no CI | Initialize repo and add typecheck/lint/test/build/E2E to CI before repeated deploys |
| P2 | Full live Playwright workflow not implemented | Add fixtures once live DB/auth is stable |

---

## 10. Final statement

The local application is hardened and all available automated checks pass. The launch is still blocked on manual Supabase migration/storage setup and live smoke verification. Live flags were intentionally left disabled, and no production data or configuration was changed.
