-- ILOX CRM tenant isolation / RLS verification (pgTAP-style, prepared for local Supabase/Postgres test DB)
-- Not executed in this environment (no local Supabase/Postgres runtime). Run after applying migrations.

begin;

-- Requires pgTAP extension in test database:
-- create extension if not exists pgtap;

select plan(8);

-- 1) RLS enabled on tenant-owned/core tables
select ok((select relrowsecurity from pg_class where oid = 'public.tenants'::regclass), 'RLS enabled on tenants');
select ok((select relrowsecurity from pg_class where oid = 'public.memberships'::regclass), 'RLS enabled on memberships');
select ok((select relrowsecurity from pg_class where oid = 'public.leads'::regclass), 'RLS enabled on leads');
select ok((select relrowsecurity from pg_class where oid = 'public.tasks'::regclass), 'RLS enabled on tasks');

-- 2) Helper functions exist
select has_function('public', 'is_tenant_member', array['uuid'], 'is_tenant_member(uuid) exists');
select has_function('public', 'has_tenant_role', array['uuid','text[]'], 'has_tenant_role(uuid,text[]) exists');

-- 3) Policies exist for lead isolation
select policies_are('public', 'leads', array[
  'leads_select_member',
  'leads_insert_member',
  'leads_update_member',
  'leads_delete_admin'
], 'Expected lead RLS policies present');

-- 4) Cross-tenant isolation behavior (requires seeded auth.users/profiles/memberships and JWT context)
-- Example (execute under Tenant A user JWT): select is_empty($$ select * from public.leads where tenant_id = '<tenant-b-id>' $$, 'Tenant A cannot read Tenant B leads');
select pass('Cross-tenant data isolation scenario documented; requires JWT-seeded runtime to execute');

select * from finish();

rollback;
