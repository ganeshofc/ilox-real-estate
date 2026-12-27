# DEVELOPMENT STATUS

## Project
Real Estate Availability Platform (brand configurable) - Salem, Tamil Nadu, India initial launch.

## Current Phase
Phase 2/7 - Hardened local code and launch prep complete; live Supabase NOT connected/migrated/tested

## Status Summary
- Local-dev vertical slice: functional.
- Supabase API connectivity (env keys): verified read-only earlier (publishable+secret accepted by appropriate endpoints). **DB schema NOT applied/verified.**
- Live Supabase auth/DB/storage/cron: **NOT ENABLED, NOT TESTED**. `REALESTATE_LIVE_AUTH_ENABLED=false`, `REALESTATE_LIVE_DB_ENABLED=false`.

## Phase Status
| Phase | Status | Notes |
|---|---|---|
| Phase 0 - Inspection & Plan | Completed | Existing Next.js/Supabase scaffold inspected; pivoted from legacy CRM. |
| Phase 1 - Foundation | Completed (local) | Real-estate domain/auth/RBAC/pages/schema docs created. |
| Phase 2 - Property Engine | In progress (remediated, un-live-tested) | Data layer/actions wired for Supabase+local fallback; schema/RLS/code mismatches remediated in repo; migrations NOT applied. |
| Phase 3 - Public Website | Partial | Search/detail/home use data layer and availability rules. |
| Phase 4 - Owner Dashboard | Partial | CRUD/status/confirm/withdraw/edit/media URL/upload UI added; live leads/history rendering wired; team/billing pending. |
| Phase 5 - Instagram Integration | Not started | Blocked until Phase 2 live-stable and Meta credentials provided. |
| Phase 6 - Admin Dashboard | Not started | |
| Phase 7 - Testing & Deployment | Not started | |

## Remediation Pass (this session) - code/SQL/docs only
### Schema mismatches fixed
- `property_media`: canonical column aligned to `url` (+ `embed_url` retained; `public_url` removed from schema). App reads/writes `url` and `media_kind` consistently.
- `properties`: added `next_confirmation_due_at timestamptz` (used by app/cron/trigger).
- `audit_logs`: added `details jsonb` (and app cron now writes `old_data/new_data/details` consistently).
- Status history duplication: DB trigger is source of truth for status-change history; app no longer inserts duplicate status-history rows on live update/status/confirm paths. Initial create still records one "Listing created" history row (insert does not fire update trigger).

### Security fixes applied (SQL/app)
- Public property visibility tightened: RLS/public select now requires `is_published=true AND status='available' AND (expires_at is null OR expires_at > now())` for anon/public; owner/org member/super_admin retain authorized access.
- Leads: server action now derives owner/org from property row and only accepts leads for public available non-expired properties; RLS insert policy now enforces property match (owner/org must match property), status must be `new`, customer_profile_id must be self/null.
- Audit logs: RLS insert restricted to `service_role` only (authenticated users cannot insert arbitrary audit logs). App no longer attempts client-side audit log insert.
- Subscriptions: self-insert removed; insert/update restricted to `super_admin` (trusted billing/admin workflow placeholder).
- Signup roles: `handle_new_user()` now forces `customer` role; ignores user-supplied privileged role metadata.
- Property media: insert policy allows authorized managers via `can_manage_property(property_id)` while requiring `owner_profile_id` to match the property's owner; app derives owner_profile_id from property row.
- SECURITY DEFINER functions: `search_path` hardened to `pg_catalog, public`.
- `getPropertyBySlug`/search now require public-available-non-expired visibility.

### Remaining security/product gaps (must be reviewed)
- Lead insert still allowed by RLS for anon (intended for public enquiry) but relies on policy checks; add server-side rate limiting/CAPTCHA before production.
- `subscriptions` insert/update currently super_admin-only (no billing webhook/service policy yet). Trusted server billing flow must be designed before enabling payments.
- Storage bucket/policies are NOT created by migration; manual setup required (see `supabase/tests/storage_property_media_policies.sql`).
- Public media URL handling: on-demand signed URLs are implemented; still requires the live private bucket + service role to verify.
- `properties_public_select` now hides non-available published properties from anon reads; direct detail pages for sold/expired listings will return not-found unless product chooses a separate "unavailable" policy.
- Super admin is powerful by design; no separate admin UI/audit workflow yet.

## Production-readiness pass (latest)
- Uploads now store only the private `storage_path`; property reads generate short-lived signed URLs via the service-role client (`REALESTATE_MEDIA_SIGNED_URL_TTL_SECONDS`, default 3600s).
- Signup no longer accepts a client-supplied role. UI has no privileged role selector; `handle_new_user()` forces `customer`.
- Live session role is read from `profiles` when live DB is enabled; auth metadata is never trusted for privilege.
- Enquiry form includes a hidden anti-bot field; the existing 10-minute duplicate-throttle remains.
- Home, property detail, and search pages are forced dynamic so signed URLs are not stale in cached HTML.
- Baseline HTTP security headers added (`nosniff`, frame options, referrer policy, permissions policy) and `X-Powered-By` disabled.
- Availability-expiry cron accepts both `x-cron-secret` and Vercel's default `Authorization: Bearer <CRON_SECRET>`.
- Playwright smoke suite added (`tests/e2e/smoke.spec.ts`); Vitest excludes E2E files.
- SQL security hardening: profile `role` is immutable to clients; org-owner self-insert removed; `organizations.owner_profile_id` is no longer client-updatable; `on_organization_created` auto-creates canonical owner membership; `trg_protect_org_owner_membership` now fires on every INSERT/UPDATE and blocks canonical owner identity (`profile_id`/`organization_id`) mutation, cross-user owner rows, and canonical owner demotion/deletion; trusted server-side roles remain exempt. Regenerated `supabase/deployment/real_estate_initial_deployment.sql`. Manual rollback-only regression script: `supabase/tests/authorization_escalation_security.sql` (not run against Supabase).

## Migration Safety (IMPORTANT)
- Fresh real-estate Supabase project: apply ONLY:
  1. `supabase/migrations/0004_real_estate_foundation.sql`
  2. `supabase/migrations/0005_real_estate_rls.sql`
  3. `supabase/migrations/0006_real_estate_profile_trigger_and_helpers.sql`
- Do NOT apply legacy CRM migrations `0001`-`0003` to a fresh real-estate DB (table-name/schema conflicts: profiles/leads/audit_logs/tasks/tenants etc.).
- Consolidated single-file option: `supabase/deployment/real_estate_initial_deployment.sql` (same three migrations, original transaction blocks preserved).
- Migrations NOT applied in this environment. No DB changes executed.

## Tests Executed (local)
- `npm run typecheck` - PASS
- `npm run lint` - PASS
- `npm run test` - PASS (8 files, 26 tests)
- `npm run build` - PASS
- `npm run test:e2e` - PASS (4 Playwright smoke tests, Chromium)

## Not Tested / Blocked
- Live Supabase migration apply: NOT DONE.
- Live RLS/SQL verification in Supabase: NOT DONE (manual SQL provided in `supabase/tests/rls_real_estate.sql`).
- Live Auth/DB CRUD/storage/cron end-to-end: NOT TESTED.
- Playwright E2E: smoke suite implemented and passing locally; full live auth/property workflow still not implemented.
- Dependency audit: 9 advisories (2 critical, 5 high, 2 moderate). Critical issues are in dev tooling (`vitest`/`tinypool`); runtime fixes for `zod` and Next/postcss require major upgrades. Not auto-fixed.

## Required Manual Actions (user/admin)
1. Review migrations 0004-0006 and code changes.
2. Apply 0004-0006 in order on a fresh real-estate Supabase project only.
3. Create private `property-media` Storage bucket and apply policies (manual SQL template: `supabase/tests/storage_property_media_policies.sql`).
4. Run `supabase/tests/rls_real_estate.sql` checks in SQL editor.
5. Configure env in `.env.local` (already configured locally for API keys; do not expose secrets) and keep live flags false until smoke-tested.
6. After smoke test passes, set `REALESTATE_LIVE_AUTH_ENABLED=true` and `REALESTATE_LIVE_DB_ENABLED=true` deliberately.
7. Configure `CRON_SECRET` and schedule POST `/api/jobs/availability-expiry` (Vercel sends `Authorization: Bearer <CRON_SECRET>`; `x-cron-secret` is also accepted).

## Final Verdict
READY FOR MANUAL MIGRATION REVIEW (NOT ready for production/live claim until migrations applied + RLS/storage/cron smoke-tested on real Supabase).
