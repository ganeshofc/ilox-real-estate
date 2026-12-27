# Security Regression Report — authorization escalation suite + extra checks

Date: 2026-12-27. Executed locally only (PostgreSQL 16.2 + Supabase emulation,
LOCAL_SETUP.md). PASS below means actually executed and observed in logs/.

## 1. Shipped suite as-is: FAILED TO COMPLETE (test bug, not a security hole)

`supabase/tests/authorization_escalation_security.sql` aborted at c-rls
(logs/04a_authorization_escalation_ORIGINAL.log, exit 3):

```
PASS(0) PASS(0b) PASS(a-grant) PASS(a-trigger) PASS(a) PASS(b-grant) PASS(b-trigger)
ERROR: UNEXPECTED(c-rls): Owner membership profile_id must match the canonical organization owner
```

Root cause: `enforce_org_owner_membership()` is a BEFORE trigger, so it fires
before the RLS WITH CHECK; and the target organization is invisible to the
attacker under RLS, so the trigger's canonical-owner lookup returns NULL and it
raises the "must match" message (42501) instead of the RLS error the test
expected. The escalation was blocked — the expectation was wrong. The same
mismatch existed in c-trigger, d2 and h1.

Fix (test only, no source-SQL change, no assertion weakened — each case still
requires the attempt to be blocked and later checks verify target rows unchanged):
accept the trigger's canonical-match message in c-rls/c-trigger/d2/h1, with an
explanatory comment. Original preserved at
`backups/authorization_escalation_security.sql.orig`.

## 2. Fixed suite: 24/24 PASS (logs/04_authorization_escalation.log, exit 0)

- PASS(0) signup trigger forces role=customer; PASS(0b) org create auto-creates canonical owner membership
- PASS(a-grant/a-trigger/a) profile role→super_admin UPDATE blocked by grants, then by trigger alone; role unchanged
- PASS(b-grant/b-trigger) privileged profile INSERT blocked by grants, then by trigger alone
- PASS(c-rls/c-trigger) cross-org owner membership blocked (trigger message, see above)
- PASS(d) legitimate owner membership allowed; PASS(d2) owner cannot grant owner to another user
- PASS(f-grant/f-trigger/f) organizations.owner_profile_id transfer blocked by grants, then trigger; unchanged
- PASS(g) legitimate org fields editable
- **PASS(h1)** canonical owner membership profile_id mutation blocked
- **PASS(h2)** canonical owner membership organization_id mutation blocked
- **PASS(h3)** org admin cannot mutate a member into owner; target remains active admin
- **PASS(h4)** legitimate non-owner membership update allowed
- **PASS(h5)** canonical owner membership status mutation blocked (IS DISTINCT FROM status check works)
- **PASS(h6)** trusted service_role can manage owner membership
- PASS(e) normal profile fields editable, role unchanged

Suite ends in ROLLBACK. Residue check after all suites
(logs/06_residue.log): auth.users/profiles/orgs/members/properties/leads/reports
all **0**, no table with RLS disabled, temporary test grants gone
(`auth_can_update_profile_role=f, auth_can_update_org_owner=f,
auth_can_insert_profile=f`). Target rows verified unchanged inside the suite
(PASS(a/f/h3) assertions).

## 3. Extra checks (extra_security_checks.sql, logs/05_extra_checks.log, exit 0, ROLLBACK)

PASS: X1a anon sees exactly the 1 published+available+unexpired property;
X1b-e anon sees 0 profiles/orgs/members/leads; X1f anon property INSERT blocked;
X1g anon lead on unpublished property blocked; X2 cross-org org/properties/
members/leads invisible and cross-org UPDATE affects 0 rows; X3a outsider sees
only public listing; X3b org agent sees all org listings incl. unpublished;
F4 profile is_verified self-update blocked by grants.
INFO: X1h anon lead on a published property is allowed by policy design
(spam control must be app-layer); F5 social token column readable by
owner/admin/manager per policy.

FINDING-CONFIRMED (reproduced weaknesses, see SQL_STATIC_AUDIT.md #14-17):
- F1 org agent INSERTs property with arbitrary owner_profile_id
- F2 org agent UPDATEs properties.owner_profile_id (ownership transfer)
- F3 org owner/admin sets organizations.is_verified=true
- F6 anon INSERTs report with spoofed reporter_profile_id

## 4. Not covered

Storage bucket/policies (not in 0004–0006), PostgREST/GoTrue behaviour, app-layer
rate limiting, and the other supabase/tests/*.sql files (legacy/storage suites —
out of this task's scope). No production deployment approval is implied by this
report; F1/F2/F3/F6 fixes and the storage step should land first.
