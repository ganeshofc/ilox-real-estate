# ILOX Real Estate — Production Deployment Runbook (Phase 10 plan, NOT executed)

> Production SQL and Vercel deployment require separate explicit user approval after reviewing exact SQL, impact, backup/rollback, verification, risks. Nothing here has been run against production.

## Preconditions
1. Fix/accept F1/F2/F3/F6 (recommended migration 0007, reviewed separately).
2. Re-run local validation on Docker machine with real `supabase start`.
3. Make GitHub repo `ganeshofc/ilox-real-estate` private, push code, select repo for Muse.
4. Supabase cloud project (region close to users) — note prior project-limit issue; resolve plan/limits first.

## Steps (after approval)
1. Backup: if existing DB, `pg_dump` + Supabase PITR/backup check; record restore point.
2. Execute exact SQL: `supabase/deployment/real_estate_initial_deployment.sql` (0004–0006 only; NEVER 0001–0003) in Supabase SQL editor / psql, capture output. Impact: creates 18 tables, RLS, 52 policies, triggers, functions, seed plans. Rollback: restore backup / drop created objects in reverse (script to be reviewed before run).
3. Run `supabase/tests/authorization_escalation_security.sql` in transaction (ends ROLLBACK) + extra_security_checks; verify H1–H6.
4. Storage: create private `property-media` bucket, size/MIME limits, policies per storage test script; verify signed URLs.
5. Env checklist (names only): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (server only), CRON_SECRET, site URL; dev-auth flag OFF.
6. Vercel: add `vercel.json` cron for `/api/jobs/availability-expiry` (GET + CRON_SECRET), deploy, smoke test login/signup/property CRUD/search visibility/enquiry/cron 401 without secret.
7. Post-deploy verification: RLS enabled all tables, anon sees only published+available+unexpired, logs free of secrets.

## Risks
Legacy migration conflict, storage policy mismatch, memberships data-layer gap, Instagram not implemented, ephemeral/no backup if PITR off.
