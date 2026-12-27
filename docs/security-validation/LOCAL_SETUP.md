# Local Setup — disposable PostgreSQL validation (no Docker/Supabase CLI)

Date: 2026-12-27. Environment found in this VM: **no Docker, no Supabase CLI, no
psql/postgres**; Python 3.12, Node present. Local DB was therefore a user-space
PostgreSQL via the `pgserver` pip package (bundles PostgreSQL 16.2 binaries),
installed to `/tmp/pylibs`, data directory `/tmp/ilox-pg/data` (throwaway, outside
the repo). Nothing was run against any remote/production database.

## Reproduce

```bash
pip3 install --target /tmp/pylibs pgserver
# pgserver ships no contrib modules; migrations only use gen_random_uuid()
# (core since PG13), so stub an empty pgcrypto extension in the local cluster:
EXT=/tmp/pylibs/pgserver/pginstall/share/postgresql/extension
printf "comment='local stub'\ndefault_version='1.3'\nrelocatable=true\n" > $EXT/pgcrypto.control
echo "-- empty: gen_random_uuid() is core" > $EXT/pgcrypto--1.3.sql

cd docs/security-validation
PYTHONPATH=/tmp/pylibs python3 run_local_validation.py fresh emulation deploy verify auth-test extra residue
```

Steps: `fresh` (wipe cluster) → `emulation` → `deploy` (consolidated SQL) →
`verify` → `auth-test` (authorization_escalation_security.sql) → `extra`
(extra_security_checks.sql) → `residue`. Each step logs to `logs/NN_*.log` and
uses `psql -v ON_ERROR_STOP=1`. `auth-test-orig` runs the pre-fix backup.

## Supabase emulation (supabase_emulation.sql) — what is/isn't faithful

Emulated, because 0004–0006 depend on them:
- Roles `anon`, `authenticated` (nologin), `service_role` (nologin, **BYPASSRLS**,
  as on Supabase), plus `supabase_admin`/`supabase_auth_admin` names used in
  trigger allow-lists, and `authenticator`.
- `auth` schema, minimal `auth.users` (id/aud/role/email/raw_*_meta_data),
  `auth.uid()/auth.role()/auth.jwt()` reading `request.jwt.claim.sub` /
  `request.jwt.claims` GUCs — the same contract PostgREST sets per request.
- `storage` schema with stub `buckets`/`objects` (0004–0006 never reference
  storage; stubbed so the absence is explicit, not silently assumed).
- **Supabase default privileges**: tables/sequences/functions created in `public`
  by `postgres` are granted to anon/authenticated/service_role. This is essential
  for fidelity — the migrations rely on it and only REVOKE selectively.

Not emulated: GoTrue signup flows, PostgREST HTTP layer, Storage API/policies,
realtime, vault/pgjwt, Supabase's exact `auth.users` columns/constraints.
Conclusions therefore cover SQL/RLS/trigger/grant behaviour, not API-layer
behaviour. On a machine with Docker, `supabase start` + `supabase db reset`
remains the higher-fidelity check before production.
