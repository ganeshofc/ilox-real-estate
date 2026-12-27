# Local Database Deployment — consolidated SQL execution

Date: 2026-12-27. Target: disposable local PostgreSQL 16.2 (pgserver) with
Supabase emulation (see LOCAL_SETUP.md). **No remote/production SQL was run.**

## Execution

`supabase/deployment/real_estate_initial_deployment.sql` applied with
`psql -v ON_ERROR_STOP=1`: **exit 0** (logs/02_deployment.log). Only notices were
expected `drop policy/trigger if exists ... does not exist, skipping` on a fresh DB.
First attempt before the pgcrypto stub failed at line 66
(`extension "pgcrypto" is not available`) — a local-harness gap, not a source-SQL
defect: the only pgcrypto function used is `gen_random_uuid()` (core PG13+), and
Supabase provides pgcrypto. Source SQL was not changed for this.

## Verified state after deployment (logs/03_verify.log)

- **18 tables**, all with RLS enabled (`relrowsecurity=t`), none FORCE.
- **52 policies** (per-table: profiles 3, organizations 3, organization_members 4,
  properties 4, property_media 4, social_accounts 4, social_media 4, leads 3,
  subscriptions 3, reports 3, saved_properties 3, property_social_media 3,
  audit_logs 2, availability_checks 2, notifications 2, property_status_history 2,
  sync_jobs 2, subscription_plans 1) — matches deployment header claims.
- **15 triggers** incl. `trg_protect_profile_role`,
  `trg_protect_org_owner_profile`, `trg_protect_org_owner_membership`
  (BEFORE INSERT OR UPDATE), `trg_protect_org_owner_membership_delete`,
  `on_organization_created`, `on_auth_user_created`,
  `trg_log_property_status_change`, 8× `set_*_updated_at`.
- **14 functions**: 9 SECURITY DEFINER, all with `search_path=pg_catalog, public`;
  4 enforce/prevent trigger functions also pinned; `set_updated_at` unpinned.
- **8 enums**, **53 indexes** in catalog (27 explicit `create index` + PK/unique),
  **4 seed subscription plans**.
- Client privileges: anon/authenticated hold ALL table privileges from default
  privileges except revoked profile/org insert/update (column grants verified:
  profiles update = full_name/phone/avatar_url/city/state only). See audit #11.

## Idempotency probe

Applying the consolidated file a second time to the same database also exits 0
(logs/07_deployment_second_run.log). It is still a fresh-project file:
`create table if not exists` will not reconcile schema drift on an existing project.
