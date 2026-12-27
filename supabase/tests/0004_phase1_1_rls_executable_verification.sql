-- ILOX CRM Phase 1.1 executable RLS/tenant-isolation verification (pgTAP)
-- PREPARED FOR LOCAL EXECUTION. NOT EXECUTED in this environment (no local Supabase/Postgres runtime).
-- Uses real PostgreSQL roles/JWT claim contexts and actual DML/SELECT operations.
-- Run after applying migrations 0001-0003 against a Postgres instance with pgTAP and auth schema helpers.
-- Example: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/0004_phase1_1_rls_executable_verification.sql

begin;
create extension if not exists pgtap;

-- Helper: set authenticated JWT context (Supabase-compatible auth.uid() resolution)
create or replace function pg_temp.set_auth(uid uuid)
returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid::text, 'role', 'authenticated')::text, true);
end;
$$;

create or replace function pg_temp.clear_auth()
returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

select plan(10);

-- Seed (as privileged role)
select pg_temp.clear_auth();

insert into public.tenants (id, name, slug, industry)
values
  ('11111111-1111-1111-1111-111111111111', 'Tenant A', 'tenant-a', 'Real Estate'),
  ('22222222-2222-2222-2222-222222222222', 'Tenant B', 'tenant-b', 'Retail Businesses')
on conflict (id) do nothing;

insert into public.profiles (id, email, full_name, status)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner.a@example.test', 'Owner A', 'active'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'member.a@example.test', 'Member A', 'active'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'owner.b@example.test', 'Owner B', 'active'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'outsider@example.test', 'Outsider', 'active')
on conflict (id) do nothing;

insert into public.memberships (id, tenant_id, user_id, role, status)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'owner', 'active'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'sales_executive', 'active'),
  ('aaaaaaaa-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'owner', 'active')
on conflict (id) do nothing;

insert into public.leads (id, tenant_id, first_name, source, status)
values
  ('aaaaaaaa-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Lead A1', 'Website', 'New'),
  ('bbbbbbbb-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Lead B1', 'Website', 'New')
on conflict (id) do nothing;

insert into public.tasks (id, tenant_id, title, due_date, priority, status)
values
  ('aaaaaaaa-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Task A1', current_date, 'medium', 'pending'),
  ('bbbbbbbb-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', 'Task B1', current_date, 'medium', 'pending')
on conflict (id) do nothing;

insert into public.audit_logs (id, tenant_id, actor_user_id, action, entity_type)
values
  ('aaaaaaaa-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'seed', 'lead')
on conflict (id) do nothing;

-- 1) Tenant A member accessing its own leads
select pg_temp.set_auth('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select results_eq(
  $$ select id from public.leads where tenant_id = '11111111-1111-1111-1111-111111111111'::uuid $$,
  $$ values ('aaaaaaaa-1111-1111-1111-111111111111'::uuid) $$,
  '1. Tenant A member can read own-tenant leads'
);

-- 2) Tenant A attempting to read Tenant B leads
select is_empty(
  $$ select * from public.leads where tenant_id = '22222222-2222-2222-2222-222222222222'::uuid $$,
  '2. Tenant A member cannot read Tenant B leads'
);

-- 3) Tenant A attempting to update Tenant B leads
select is_empty(
  $$ update public.leads set status = 'Contacted' where id = 'bbbbbbbb-2222-2222-2222-222222222222'::uuid returning id $$,
  '3. Tenant A member cannot update Tenant B leads'
);

-- 4) Tenant A attempting to delete Tenant B leads
select is_empty(
  $$ delete from public.leads where id = 'bbbbbbbb-2222-2222-2222-222222222222'::uuid returning id $$,
  '4. Tenant A member cannot delete Tenant B leads'
);

-- 5) Unauthorized/outsider attempting to access tenant records
select pg_temp.set_auth('dddddddd-dddd-dddd-dddd-dddddddddddd');
select is_empty(
  $$ select * from public.leads where tenant_id = '11111111-1111-1111-1111-111111111111'::uuid $$,
  '5. User without membership cannot read tenant leads'
);

-- 6) Employee (sales_executive) attempting admin-only operation (delete lead)
select pg_temp.set_auth('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select is_empty(
  $$ delete from public.leads where id = 'aaaaaaaa-1111-1111-1111-111111111111'::uuid returning id $$,
  '6. Non-admin/manager employee cannot perform admin-restricted lead delete'
);

-- 7) Unauthorized membership modification
select throws_ok(
  $$ insert into public.memberships (id, tenant_id, user_id, role, status)
     values ('aaaaaaaa-0000-0000-0000-000000000099', '11111111-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'admin', 'active') $$,
  null,
  '7. Non-admin member cannot create/modify memberships (RLS/trigger enforcement)'
);

-- 8) Forged tenant ID attempts on insert
select throws_ok(
  $$ insert into public.leads (id, tenant_id, first_name, source, status)
     values ('aaaaaaaa-9999-9999-9999-999999999999', '22222222-2222-2222-2222-222222222222', 'Forged', 'Website', 'New') $$,
  null,
  '8. Insert with forged/non-member tenant_id is rejected'
);

-- 9) Audit log access restrictions (immutable)
select pg_temp.set_auth('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select throws_ok(
  $$ update public.audit_logs set action = 'tampered' where id = 'aaaaaaaa-5555-5555-5555-555555555555' $$,
  null,
  '9. Audit logs cannot be updated by tenant users (immutable)'
);

-- 10) Cross-tenant task access
select is_empty(
  $$ select * from public.tasks where tenant_id = '22222222-2222-2222-2222-222222222222'::uuid $$,
  '10. Tenant A member cannot read Tenant B tasks'
);

select * from finish();
rollback;
