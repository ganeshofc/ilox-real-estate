-- ILOX CRM Phase 1.1 RLS hardening (prepared locally; not applied remotely)
-- Non-destructive, reviewable hardening for confirmed issues found in 0001/0002.
-- Does not weaken existing RLS.

begin;

-- 1) Harden SECURITY DEFINER helper functions: fixed search_path and explicit execute privileges
create or replace function public.is_tenant_member(p_tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.tenant_id = p_tenant_id
      and m.user_id = auth.uid()
      and m.status = 'active'
  );
$$;

create or replace function public.has_tenant_role(p_tenant_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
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

revoke all on function public.is_tenant_member(uuid) from public;
revoke all on function public.has_tenant_role(uuid, text[]) from public;
grant execute on function public.is_tenant_member(uuid) to authenticated, service_role;
grant execute on function public.has_tenant_role(uuid, text[]) to authenticated, service_role;

-- 2) Constrain role values at DB layer to prevent forged/invalid privilege values
alter table public.memberships
  drop constraint if exists memberships_role_check;
alter table public.memberships
  add constraint memberships_role_check
  check (role in ('owner','admin','sales_manager','team_leader','sales_executive','marketing_executive','support_executive'));

alter table public.user_invitations
  drop constraint if exists user_invitations_role_check;
alter table public.user_invitations
  add constraint user_invitations_role_check
  check (role in ('owner','admin','sales_manager','team_leader','sales_executive','marketing_executive','support_executive'));

-- 3) Prevent membership privilege escalation at DB layer (defense in depth; RLS still applies)
create or replace function public.enforce_membership_role_rules()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  actor_is_owner boolean;
  actor_is_admin boolean;
begin
  -- service_role / background contexts without auth.uid() are allowed (controlled server use)
  if auth.uid() is null then
    return new;
  end if;

  select public.has_tenant_role(coalesce(new.tenant_id, old.tenant_id), array['owner']) into actor_is_owner;
  select public.has_tenant_role(coalesce(new.tenant_id, old.tenant_id), array['admin']) into actor_is_admin;

  if tg_op = 'INSERT' then
    if new.role = 'owner' and not actor_is_owner then
      raise exception 'Only owners can grant owner role';
    end if;
    if actor_is_admin and not actor_is_owner and new.role = 'owner' then
      raise exception 'Admins cannot grant owner role';
    end if;
  elsif tg_op = 'UPDATE' then
    if old.role = 'owner' and not actor_is_owner then
      raise exception 'Only owners can modify owner memberships';
    end if;
    if new.role = 'owner' and not actor_is_owner then
      raise exception 'Only owners can grant owner role';
    end if;
    if new.tenant_id <> old.tenant_id or new.user_id <> old.user_id then
      raise exception 'Membership tenant/user reassignment is not allowed';
    end if;
  elsif tg_op = 'DELETE' then
    if old.role = 'owner' and not actor_is_owner then
      raise exception 'Only owners can remove owner memberships';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_enforce_membership_role_rules on public.memberships;
create trigger trg_enforce_membership_role_rules
before insert or update or delete on public.memberships
for each row execute function public.enforce_membership_role_rules();

revoke all on function public.enforce_membership_role_rules() from public;

-- 4) Restrict invitation role granting: only owners can invite/create owner invitations
create or replace function public.enforce_invitation_role_rules()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  actor_is_owner boolean;
begin
  if auth.uid() is null then
    return new;
  end if;
  select public.has_tenant_role(new.tenant_id, array['owner']) into actor_is_owner;
  if new.role = 'owner' and not actor_is_owner then
    raise exception 'Only owners can create owner invitations';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_invitation_role_rules on public.user_invitations;
create trigger trg_enforce_invitation_role_rules
before insert or update on public.user_invitations
for each row execute function public.enforce_invitation_role_rules();

revoke all on function public.enforce_invitation_role_rules() from public;

-- 5) Audit log immutability (defense in depth)
create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  raise exception 'audit_logs are immutable';
end;
$$;

drop trigger if exists trg_prevent_audit_log_update on public.audit_logs;
create trigger trg_prevent_audit_log_update
before update or delete on public.audit_logs
for each row execute function public.prevent_audit_log_mutation();

revoke all on function public.prevent_audit_log_mutation() from public;

-- 6) Harden leads/tasks update policies to keep writes tenant-consistent
drop policy if exists leads_update_member on public.leads;
create policy leads_update_member on public.leads
for update
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id) and tenant_id = (select l.tenant_id from public.leads l where l.id = leads.id));

drop policy if exists tasks_update_member on public.tasks;
create policy tasks_update_member on public.tasks
for update
using (public.is_tenant_member(tenant_id))
with check (public.is_tenant_member(tenant_id) and tenant_id = (select t.tenant_id from public.tasks t where t.id = tasks.id));

-- Profiles remain own-row only via existing RLS policies (no cross-tenant visibility added).

commit;
