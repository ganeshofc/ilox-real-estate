-- ILOX CRM Phase 1 RLS policies and helper functions (prepared locally; not applied remotely)

begin;

-- Helper: active membership check for current auth user in a tenant
create or replace function public.is_tenant_member(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.tenant_id = p_tenant_id
      and m.user_id = auth.uid()
      and m.status = 'active'
  );
$$;

-- Helper: role-based permission baseline (expand in later phases)
create or replace function public.has_tenant_role(p_tenant_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.tenant_id = p_tenant_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role = any(p_roles)
  );
$$;

-- Enable RLS
alter table public.tenants enable row level security;
alter table public.tenant_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.user_invitations enable row level security;
alter table public.audit_logs enable row level security;
alter table public.leads enable row level security;
alter table public.tasks enable row level security;

-- Profiles: user can see/update own profile
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
for select using (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
for update using (id = auth.uid()) with check (id = auth.uid());

-- Tenants: members can read tenant they belong to; create restricted to authenticated (service/app logic should control)
drop policy if exists tenants_select_member on public.tenants;
create policy tenants_select_member on public.tenants
for select using (public.is_tenant_member(id));

-- Tenant settings: members can read; admins/owners can modify
drop policy if exists tenant_settings_select_member on public.tenant_settings;
create policy tenant_settings_select_member on public.tenant_settings
for select using (public.is_tenant_member(tenant_id));

drop policy if exists tenant_settings_write_admin on public.tenant_settings;
create policy tenant_settings_write_admin on public.tenant_settings
for all using (public.has_tenant_role(tenant_id, array['owner','admin']))
with check (public.has_tenant_role(tenant_id, array['owner','admin']));

-- Memberships: members can read memberships in their tenant; admins/owners manage
drop policy if exists memberships_select_member on public.memberships;
create policy memberships_select_member on public.memberships
for select using (public.is_tenant_member(tenant_id) or user_id = auth.uid());

drop policy if exists memberships_write_admin on public.memberships;
create policy memberships_write_admin on public.memberships
for all using (public.has_tenant_role(tenant_id, array['owner','admin']))
with check (public.has_tenant_role(tenant_id, array['owner','admin']));

-- Invitations: tenant members with manage roles can read/write
drop policy if exists invitations_select_manager on public.user_invitations;
create policy invitations_select_manager on public.user_invitations
for select using (public.has_tenant_role(tenant_id, array['owner','admin','sales_manager']));

drop policy if exists invitations_write_manager on public.user_invitations;
create policy invitations_write_manager on public.user_invitations
for all using (public.has_tenant_role(tenant_id, array['owner','admin','sales_manager']))
with check (public.has_tenant_role(tenant_id, array['owner','admin','sales_manager']));

-- Audit logs: members can read tenant logs; inserts typically via trusted server context
drop policy if exists audit_logs_select_member on public.audit_logs;
create policy audit_logs_select_member on public.audit_logs
for select using (tenant_id is not null and public.is_tenant_member(tenant_id));

-- Leads: tenant members can read/write within tenant (finer permissions enforced server-side in app; extend later)
drop policy if exists leads_select_member on public.leads;
create policy leads_select_member on public.leads
for select using (public.is_tenant_member(tenant_id));

drop policy if exists leads_insert_member on public.leads;
create policy leads_insert_member on public.leads
for insert with check (public.is_tenant_member(tenant_id));

drop policy if exists leads_update_member on public.leads;
create policy leads_update_member on public.leads
for update using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists leads_delete_admin on public.leads;
create policy leads_delete_admin on public.leads
for delete using (public.has_tenant_role(tenant_id, array['owner','admin','sales_manager']));

-- Tasks: tenant members can read/write within tenant
drop policy if exists tasks_select_member on public.tasks;
create policy tasks_select_member on public.tasks
for select using (public.is_tenant_member(tenant_id));

drop policy if exists tasks_insert_member on public.tasks;
create policy tasks_insert_member on public.tasks
for insert with check (public.is_tenant_member(tenant_id));

drop policy if exists tasks_update_member on public.tasks;
create policy tasks_update_member on public.tasks
for update using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

drop policy if exists tasks_delete_admin on public.tasks;
create policy tasks_delete_admin on public.tasks
for delete using (public.has_tenant_role(tenant_id, array['owner','admin','sales_manager','team_leader']));

commit;
