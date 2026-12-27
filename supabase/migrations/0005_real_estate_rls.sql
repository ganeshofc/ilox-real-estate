-- 0005_real_estate_rls.sql
-- RLS policies for Real Estate Availability Platform
begin;

-- Helper functions
create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'super_admin'
  );
$$;

create or replace function public.is_org_member(org_id uuid)
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org_id
      and m.profile_id = auth.uid()
      and m.status = 'active'
  );
$$;

-- SECURITY: explicit owner check used by membership INSERT policy.
-- SECURITY DEFINER avoids recursive RLS evaluation on organization_members.
create or replace function public.is_org_owner(org_id uuid)
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1 from public.organizations o
    where o.id = org_id and o.owner_profile_id = auth.uid()
  );
$$;

create or replace function public.has_org_role(org_id uuid, roles public.org_role[])
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org_id
      and m.profile_id = auth.uid()
      and m.status = 'active'
      and m.role = any(roles)
  );
$$;

create or replace function public.is_property_owner(prop_id uuid)
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (select 1 from public.properties p where p.id = prop_id and p.owner_profile_id = auth.uid());
$$;

create or replace function public.can_manage_property(prop_id uuid)
returns boolean language sql stable security definer set search_path = pg_catalog, public as $$
  select exists (
    select 1 from public.properties p
    where p.id = prop_id and (
      p.owner_profile_id = auth.uid()
      or (p.organization_id is not null and public.has_org_role(p.organization_id, array['owner','admin','manager','agent']::public.org_role[]))
      or public.is_super_admin()
    )
  );
$$;

-- Enable RLS
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.social_accounts enable row level security;
alter table public.social_media enable row level security;
alter table public.properties enable row level security;
alter table public.property_media enable row level security;
alter table public.property_social_media enable row level security;
alter table public.property_status_history enable row level security;
alter table public.availability_checks enable row level security;
alter table public.leads enable row level security;
alter table public.saved_properties enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.reports enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.sync_jobs enable row level security;

-- PROFILES
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select using (id = auth.uid() or public.is_super_admin());
-- SECURITY: a client-created profile may only be 'customer'. Column grants and the
-- trg_protect_profile_role trigger in 0004 enforce this independently of RLS.
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert
  with check ((id = auth.uid() or public.is_super_admin()) and role = 'customer'::public.user_role);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update using (id = auth.uid() or public.is_super_admin()) with check (id = auth.uid() or public.is_super_admin());
-- Public limited profile info is exposed via properties join/views; do not allow broad public select.

-- ORGANIZATIONS
drop policy if exists orgs_select_member_or_owner on public.organizations;
create policy orgs_select_member_or_owner on public.organizations for select
  using (owner_profile_id = auth.uid() or public.is_org_member(id) or public.is_super_admin());
drop policy if exists orgs_insert_auth on public.organizations;
create policy orgs_insert_auth on public.organizations for insert with check (auth.uid() is not null and owner_profile_id = auth.uid());
-- Row-level: owner/org admin/super admin may update org rows. Column-level/trigger:
-- owner_profile_id is NOT grant-updatable by clients and is protected by
-- trg_protect_org_owner_profile; only a trusted server-side super_admin process can transfer ownership.
drop policy if exists orgs_update_admin on public.organizations;
create policy orgs_update_admin on public.organizations for update
  using (owner_profile_id = auth.uid() or public.has_org_role(id, array['owner','admin']::public.org_role[]) or public.is_super_admin())
  with check (owner_profile_id = auth.uid() or public.has_org_role(id, array['owner','admin']::public.org_role[]) or public.is_super_admin());

-- ORGANIZATION MEMBERS
drop policy if exists org_members_select on public.organization_members;
create policy org_members_select on public.organization_members for select
  using (profile_id = auth.uid() or public.is_org_member(organization_id) or public.is_super_admin());
-- SECURITY: removed the unrestricted "self-insert as owner" path.
-- A caller may insert an owner membership only for an organization it canonically owns
-- (organizations.owner_profile_id = auth.uid()) or via trusted server-side process.
-- Existing owner/admin/manager may insert non-owner memberships (manager cannot grant admin/owner).
-- Canonical owner may also establish their own owner row (fallback; trigger on organizations also creates it).
drop policy if exists org_members_insert on public.organization_members;
create policy org_members_insert on public.organization_members for insert
  with check (
    public.is_super_admin()
    or (
      public.has_org_role(organization_id, array['owner','admin']::public.org_role[])
      and role in ('admin','manager','agent')
    )
    or (
      public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[])
      and role in ('manager','agent')
    )
    or (
      profile_id = auth.uid()
      and role = 'owner'
      and public.is_org_owner(organization_id)
    )
  );
drop policy if exists org_members_update on public.organization_members;
create policy org_members_update on public.organization_members for update
  using (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]) or public.is_super_admin())
  with check (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]) or public.is_super_admin());
drop policy if exists org_members_delete on public.organization_members;
create policy org_members_delete on public.organization_members for delete
  using (public.has_org_role(organization_id, array['owner','admin']::public.org_role[]) or public.is_super_admin());

-- SOCIAL ACCOUNTS (sensitive tokens) - owner/org managers only
drop policy if exists social_accounts_select on public.social_accounts;
create policy social_accounts_select on public.social_accounts for select
  using (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[])) or public.is_super_admin());
drop policy if exists social_accounts_insert on public.social_accounts;
create policy social_accounts_insert on public.social_accounts for insert
  with check (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[])));
drop policy if exists social_accounts_update on public.social_accounts;
create policy social_accounts_update on public.social_accounts for update
  using (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[])) or public.is_super_admin());
drop policy if exists social_accounts_delete on public.social_accounts;
create policy social_accounts_delete on public.social_accounts for delete
  using (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin']::public.org_role[])) or public.is_super_admin());

-- SOCIAL MEDIA
drop policy if exists social_media_select on public.social_media;
create policy social_media_select on public.social_media for select
  using (owner_profile_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)) or public.is_super_admin());
drop policy if exists social_media_insert on public.social_media;
create policy social_media_insert on public.social_media for insert
  with check (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin','manager','agent']::public.org_role[])));
drop policy if exists social_media_update on public.social_media;
create policy social_media_update on public.social_media for update
  using (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[])) or public.is_super_admin());
drop policy if exists social_media_delete on public.social_media;
create policy social_media_delete on public.social_media for delete
  using (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin']::public.org_role[])) or public.is_super_admin());

-- PROPERTIES
-- Public can read only published + available + non-expired properties.
-- Owners/org members/super admin can read their authorized properties regardless of public status.
drop policy if exists properties_public_select on public.properties;
create policy properties_public_select on public.properties for select
  using (
    (
      is_published = true
      and status = 'available'
      and (expires_at is null or expires_at > now())
    )
    or owner_profile_id = auth.uid()
    or (organization_id is not null and public.is_org_member(organization_id))
    or public.is_super_admin()
  );
drop policy if exists properties_insert_owner on public.properties;
create policy properties_insert_owner on public.properties for insert
  with check (
    owner_profile_id = auth.uid()
    or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin','manager','agent']::public.org_role[]))
  );
drop policy if exists properties_update_owner on public.properties;
create policy properties_update_owner on public.properties for update
  using (public.can_manage_property(id))
  with check (public.can_manage_property(id));
drop policy if exists properties_delete_owner on public.properties;
create policy properties_delete_owner on public.properties for delete
  using (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin']::public.org_role[])) or public.is_super_admin());

-- PROPERTY MEDIA
drop policy if exists property_media_select on public.property_media;
create policy property_media_select on public.property_media for select
  using (
    exists (
      select 1 from public.properties p
      where p.id = property_id
        and (
          (p.is_published = true and p.status = 'available' and (p.expires_at is null or p.expires_at > now()))
          or public.can_manage_property(p.id)
        )
    )
  );
drop policy if exists property_media_insert on public.property_media;
create policy property_media_insert on public.property_media for insert
  with check (
    public.can_manage_property(property_id)
    and exists (select 1 from public.properties p where p.id = property_id and p.owner_profile_id = owner_profile_id)
  );
drop policy if exists property_media_update on public.property_media;
create policy property_media_update on public.property_media for update
  using (public.can_manage_property(property_id))
  with check (public.can_manage_property(property_id));
drop policy if exists property_media_delete on public.property_media;
create policy property_media_delete on public.property_media for delete
  using (public.can_manage_property(property_id));

-- PROPERTY SOCIAL MEDIA junction
drop policy if exists psm_select on public.property_social_media;
create policy psm_select on public.property_social_media for select
  using (exists (select 1 from public.properties p where p.id = property_id and (p.is_published = true or public.can_manage_property(p.id))));
drop policy if exists psm_insert on public.property_social_media;
create policy psm_insert on public.property_social_media for insert
  with check (public.can_manage_property(property_id));
drop policy if exists psm_delete on public.property_social_media;
create policy psm_delete on public.property_social_media for delete
  using (public.can_manage_property(property_id));

-- STATUS HISTORY
drop policy if exists status_history_select on public.property_status_history;
create policy status_history_select on public.property_status_history for select
  using (public.can_manage_property(property_id) or public.is_super_admin());
drop policy if exists status_history_insert on public.property_status_history;
create policy status_history_insert on public.property_status_history for insert
  with check (public.can_manage_property(property_id) or public.is_super_admin());

-- AVAILABILITY CHECKS
drop policy if exists availability_checks_select on public.availability_checks;
create policy availability_checks_select on public.availability_checks for select
  using (owner_profile_id = auth.uid() or public.can_manage_property(property_id) or public.is_super_admin());
drop policy if exists availability_checks_insert on public.availability_checks;
create policy availability_checks_insert on public.availability_checks for insert
  with check (owner_profile_id = auth.uid() or public.is_super_admin());

-- LEADS
drop policy if exists leads_select on public.leads;
create policy leads_select on public.leads for select
  using (owner_profile_id = auth.uid() or customer_profile_id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)) or public.is_super_admin());
drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads for insert
  with check (
    status = 'new'
    and property_id is not null
    and exists (
      select 1 from public.properties p
      where p.id = property_id
        and p.is_published = true
        and p.status = 'available'
        and (p.expires_at is null or p.expires_at > now())
        and owner_profile_id = p.owner_profile_id
        and (organization_id is not distinct from p.organization_id)
    )
    and (customer_profile_id is null or customer_profile_id = auth.uid())
  );
drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads for update
  using (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin','manager','agent']::public.org_role[])) or public.is_super_admin())
  with check (owner_profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin','manager','agent']::public.org_role[])) or public.is_super_admin());

-- SAVED PROPERTIES
drop policy if exists saved_select on public.saved_properties;
create policy saved_select on public.saved_properties for select using (profile_id = auth.uid());
drop policy if exists saved_insert on public.saved_properties;
create policy saved_insert on public.saved_properties for insert with check (profile_id = auth.uid());
drop policy if exists saved_delete on public.saved_properties;
create policy saved_delete on public.saved_properties for delete using (profile_id = auth.uid());

-- SUBSCRIPTION PLANS (public read)
drop policy if exists plans_select on public.subscription_plans;
create policy plans_select on public.subscription_plans for select using (is_active = true or public.is_super_admin());

-- SUBSCRIPTIONS
drop policy if exists subs_select on public.subscriptions;
create policy subs_select on public.subscriptions for select
  using (profile_id = auth.uid() or (organization_id is not null and public.has_org_role(organization_id, array['owner','admin']::public.org_role[])) or public.is_super_admin());
drop policy if exists subs_insert on public.subscriptions;
create policy subs_insert on public.subscriptions for insert with check (public.is_super_admin());
drop policy if exists subs_update on public.subscriptions;
create policy subs_update on public.subscriptions for update using (public.is_super_admin()) with check (public.is_super_admin());

-- REPORTS
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert with check (true); -- public can report
drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports for select using (reporter_profile_id = auth.uid() or public.is_super_admin());
drop policy if exists reports_update on public.reports;
create policy reports_update on public.reports for update using (public.is_super_admin());

-- AUDIT LOGS
drop policy if exists audit_select on public.audit_logs;
create policy audit_select on public.audit_logs for select using (public.is_super_admin() or actor_profile_id = auth.uid());
drop policy if exists audit_insert on public.audit_logs;
create policy audit_insert on public.audit_logs for insert
  with check (current_setting('role', true) = 'service_role');

-- NOTIFICATIONS
drop policy if exists notif_select on public.notifications;
create policy notif_select on public.notifications for select using (profile_id = auth.uid());
drop policy if exists notif_update on public.notifications;
create policy notif_update on public.notifications for update using (profile_id = auth.uid());

-- SYNC JOBS
drop policy if exists sync_jobs_select on public.sync_jobs;
create policy sync_jobs_select on public.sync_jobs for select
  using (exists (select 1 from public.social_accounts sa where sa.id = social_account_id and (sa.owner_profile_id = auth.uid() or public.is_super_admin())));
drop policy if exists sync_jobs_insert on public.sync_jobs;
create policy sync_jobs_insert on public.sync_jobs for insert with check (public.is_super_admin() or exists (select 1 from public.social_accounts sa where sa.id = social_account_id and sa.owner_profile_id = auth.uid()));

commit;

