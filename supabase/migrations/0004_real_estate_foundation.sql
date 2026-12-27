-- 0004_real_estate_foundation.sql
-- Real Estate Availability Platform - core schema
-- Apply in Supabase SQL editor/CLI. Uses gen_random_uuid() (pgcrypto).

begin;

create extension if not exists pgcrypto;

-- updated_at helper (idempotent)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end; $$;

-- Enums
do $$ begin
  create type public.user_role as enum ('customer','owner','broker','agency_admin','agency_staff','super_admin');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.org_role as enum ('owner','admin','manager','agent');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.property_type as enum ('apartment','independent_house','villa','plot_residential','plot_commercial','land_agricultural','commercial_space','office','shop','warehouse','builder_project');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.listing_type as enum ('sale','rent','lease');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.availability_status as enum ('available','sold','rented','leased','on_hold','expired','withdrawn');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.media_kind as enum ('image','video','instagram_reel','instagram_post','external_embed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.lead_status as enum ('new','contacted','interested','visit_scheduled','converted','not_interested','closed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.sync_status as enum ('pending','running','success','failed','disconnected');
exception when duplicate_object then null; end $$;

-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  avatar_url text,
  role public.user_role not null default 'customer',
  city text,
  state text default 'Tamil Nadu',
  is_verified boolean not null default false,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_role_idx on public.profiles(role);
create index if not exists profiles_phone_idx on public.profiles(phone);

-- SECURITY: profile role is trusted server-side state.
-- Authenticated clients may insert their own profile only as 'customer' and may never change the role.
-- RLS is intentionally not the only protection: column grants and this trigger enforce the same rule.
create or replace function public.enforce_profile_role_protection()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_guc_role text := coalesce(nullif(current_setting('role', true), ''), '');
begin
  -- Trusted server-side writers: service role, direct SQL/admin roles, and the auth bootstrap role.
  if v_guc_role in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or current_user::text in ('service_role','supabase_admin','postgres','supabase_auth_admin') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role is distinct from 'customer'::public.user_role then
      raise exception 'Only trusted server-side processes may assign this profile role'
        using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role then
      raise exception 'Profile role cannot be changed by this client'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before insert or update on public.profiles
  for each row execute function public.enforce_profile_role_protection();

-- Remove broad client write grants; grant back only safe self-service profile fields.
revoke insert on public.profiles from anon, authenticated;
revoke update on public.profiles from anon, authenticated;
revoke insert (role) on public.profiles from anon, authenticated;
revoke update (role) on public.profiles from anon, authenticated;
grant update (full_name, phone, avatar_url, city, state) on public.profiles to authenticated;

-- Organizations (agencies/builders)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  type text not null default 'agency' check (type in ('agency','builder','developer','other')),
  owner_profile_id uuid references public.profiles(id) on delete set null,
  phone text,
  email text,
  city text,
  state text default 'Tamil Nadu',
  address text,
  is_verified boolean not null default false,
  status text not null default 'active' check (status in ('active','suspended','pending')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists organizations_owner_idx on public.organizations(owner_profile_id);

-- SECURITY: organization ownership is trusted server-side state.
-- Clients may not transfer ownership by changing owner_profile_id.
-- Legitimate org field updates (name/slug/type/contact/address/status/verified) remain allowed by column grant.
create or replace function public.enforce_org_owner_profile_protection()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_guc_role text := coalesce(nullif(current_setting('role', true), ''), '');
begin
  if v_guc_role in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or current_user::text in ('service_role','supabase_admin','postgres','supabase_auth_admin') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Defense-in-depth: client-created org must be owned by the caller (RLS also enforces).
    if new.owner_profile_id is distinct from auth.uid() then
      raise exception 'Organization owner_profile_id must match the authenticated user'
        using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.owner_profile_id is distinct from old.owner_profile_id then
      raise exception 'Organization ownership transfer requires a trusted server-side super_admin process'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_org_owner_profile on public.organizations;
create trigger trg_protect_org_owner_profile
  before insert or update on public.organizations
  for each row execute function public.enforce_org_owner_profile_protection();

-- Auto-create the owner membership when an organization is created.
-- This removes any need for clients to self-grant the 'owner' org role.
create or replace function public.handle_new_organization()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if new.owner_profile_id is not null then
    insert into public.organization_members (organization_id, profile_id, role, status)
    values (new.id, new.owner_profile_id, 'owner', 'active')
    on conflict (organization_id, profile_id) do update
      set role = 'owner', status = 'active', updated_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists on_organization_created on public.organizations;
create trigger on_organization_created
  after insert on public.organizations
  for each row execute function public.handle_new_organization();

-- Restrict client updates: block owner_profile_id transfer at the privilege layer too.
revoke update on public.organizations from anon, authenticated;
revoke update (owner_profile_id) on public.organizations from anon, authenticated;
grant update (name, slug, type, phone, email, city, state, address, is_verified, status) on public.organizations to authenticated;

-- Organization members
create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role public.org_role not null default 'agent',
  status text not null default 'active' check (status in ('invited','active','suspended','removed')),
  invited_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, profile_id)
);
create index if not exists org_members_profile_idx on public.organization_members(profile_id);
create index if not exists org_members_org_idx on public.organization_members(organization_id);

-- SECURITY: the 'owner' org-role is trusted server-side state.
-- A client may only assign/keep an owner membership when the caller is the
-- canonical organization owner (organizations.owner_profile_id = auth.uid()).
-- Admins/managers may manage non-owner memberships but must NOT grant owner.
-- This trigger is deliberate defense-in-depth alongside the RLS policies.
create or replace function public.enforce_org_owner_membership()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_guc_role text := coalesce(nullif(current_setting('role', true), ''), '');
  v_old_is_canonical boolean := false;
  v_new_org_owner uuid;
begin
  -- Trusted server-side writers (service_role / SQL admin / SECURITY DEFINER bootstrap) may manage all roles.
  if v_guc_role in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or current_user::text in ('service_role','supabase_admin','postgres','supabase_auth_admin') then
    return new;
  end if;

  -- For any owner row, the membership identity must match the canonical organization owner.
  if new.role = 'owner' then
    select o.owner_profile_id into v_new_org_owner
    from public.organizations o
    where o.id = new.organization_id;

    if v_new_org_owner is null or new.profile_id is distinct from v_new_org_owner then
      raise exception 'Owner membership profile_id must match the canonical organization owner'
        using errcode = '42501';
    end if;

    -- Only the canonical owner acting as themselves may create/keep their owner membership row.
    if auth.uid() is distinct from v_new_org_owner or new.profile_id is distinct from auth.uid() then
      raise exception 'Only the canonical organization owner (self) or a trusted server-side process may grant the owner membership'
        using errcode = '42501';
    end if;
  end if;

  -- Prevent any client mutation of the canonical owner membership row identity/role/status.
  if tg_op = 'UPDATE' then
    select exists (
      select 1
      from public.organizations o
      where o.id = old.organization_id
        and o.owner_profile_id = old.profile_id
    ) into v_old_is_canonical;

    if old.role = 'owner' and v_old_is_canonical then
      if new.role is distinct from old.role
         or new.profile_id is distinct from old.profile_id
         or new.organization_id is distinct from old.organization_id
         or new.status is distinct from old.status then
        raise exception 'Canonical organization owner membership cannot be changed by this client'
          using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_org_owner_membership on public.organization_members;
create trigger trg_protect_org_owner_membership
  before insert or update on public.organization_members
  for each row execute function public.enforce_org_owner_membership();

-- Prevent deletion of the canonical owner membership row by clients.
create or replace function public.prevent_canonical_owner_membership_delete()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_guc_role text := coalesce(nullif(current_setting('role', true), ''), '');
begin
  if v_guc_role in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or current_user::text in ('service_role','supabase_admin','postgres','supabase_auth_admin') then
    return old;
  end if;
  if old.role = 'owner' and exists (
    select 1 from public.organizations o
    where o.id = old.organization_id and o.owner_profile_id = old.profile_id
  ) then
    raise exception 'Canonical organization owner membership cannot be removed by this client'
      using errcode = '42501';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_protect_org_owner_membership_delete on public.organization_members;
create trigger trg_protect_org_owner_membership_delete
  before delete on public.organization_members
  for each row execute function public.prevent_canonical_owner_membership_delete();

-- Social accounts (Instagram)
create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  platform text not null default 'instagram' check (platform in ('instagram')),
  provider_account_id text,
  username text,
  account_type text, -- business/creator
  access_token_encrypted text, -- server-side encrypted token
  token_expires_at timestamptz,
  scopes text[],
  status text not null default 'pending' check (status in ('pending','connected','expired','revoked','error','disconnected')),
  last_sync_at timestamptz,
  next_sync_at timestamptz,
  last_sync_error text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, provider_account_id)
);
create index if not exists social_accounts_owner_idx on public.social_accounts(owner_profile_id);

-- Social media items (imported/linked)
create table if not exists public.social_media (
  id uuid primary key default gen_random_uuid(),
  social_account_id uuid references public.social_accounts(id) on delete set null,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  platform text not null default 'instagram',
  media_type text, -- image/video/carousel/reel
  external_media_id text,
  permalink text,
  caption text,
  thumbnail_url text,
  media_url text, -- only if permitted/authorized; prefer embed/permalink
  posted_at timestamptz,
  import_status text not null default 'imported' check (import_status in ('imported','ignored','linked','error')),
  is_eligible boolean not null default true,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, external_media_id)
);
create index if not exists social_media_owner_idx on public.social_media(owner_profile_id);
create index if not exists social_media_account_idx on public.social_media(social_account_id);

-- Properties
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete restrict,
  organization_id uuid references public.organizations(id) on delete set null,
  title text not null,
  slug text not null unique,
  description text,
  property_type public.property_type not null,
  listing_type public.listing_type not null,
  status public.availability_status not null default 'available',
  price numeric(14,2),
  price_period text, -- month/year/total/sqft etc
  currency text not null default 'INR',
  bedrooms int,
  bathrooms int,
  balconies int,
  furnishing_status text,
  area_value numeric(12,2),
  area_unit text, -- sqft/sqmt/cent/acre
  plot_area numeric(12,2),
  built_up_area numeric(12,2),
  floor_number int,
  total_floors int,
  parking_count int,
  facing text,
  age_years int,
  address text,
  locality text,
  city text not null default 'Salem',
  district text not null default 'Salem',
  state text not null default 'Tamil Nadu',
  pincode text,
  latitude numeric(10,7),
  longitude numeric(10,7),
  is_published boolean not null default false,
  is_verified boolean not null default false,
  verified_at timestamptz,
  published_at timestamptz,
  last_confirmed_at timestamptz,
  next_confirmation_due_at timestamptz,
  expires_at timestamptz,
  contact_name text,
  contact_phone text,
  contact_whatsapp text,
  source text not null default 'manual' check (source in ('manual','instagram','import','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists properties_public_search_idx on public.properties (is_published, status, city, district, property_type, listing_type, price);
create index if not exists properties_owner_idx on public.properties(owner_profile_id);
create index if not exists properties_org_idx on public.properties(organization_id);
create index if not exists properties_updated_idx on public.properties(updated_at desc);
create index if not exists properties_confirm_idx on public.properties(last_confirmed_at desc);

-- Property media (uploads/embeds/links)
create table if not exists public.property_media (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  media_kind public.media_kind not null,
  storage_path text, -- Supabase storage path for uploads
  url text, -- canonical accessible URL (signed URL for private bucket, or external/embed URL)
  embed_url text,
  thumbnail_url text,
  title text,
  sort_order int not null default 0,
  is_primary boolean not null default false,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists property_media_property_idx on public.property_media(property_id, sort_order);

-- Junction: property <-> social_media (many-to-many)
create table if not exists public.property_social_media (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  social_media_id uuid not null references public.social_media(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(property_id, social_media_id)
);
create index if not exists property_social_media_property_idx on public.property_social_media(property_id);
create index if not exists property_social_media_media_idx on public.property_social_media(social_media_id);

-- Property status history
create table if not exists public.property_status_history (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  old_status public.availability_status,
  new_status public.availability_status not null,
  changed_by uuid references public.profiles(id),
  change_source text not null default 'owner' check (change_source in ('owner','admin','system','cron')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists property_status_history_property_idx on public.property_status_history(property_id, created_at desc);

-- Availability checks / confirmations
create table if not exists public.availability_checks (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  check_type text not null check (check_type in ('reminder_sent','confirmed','expired','unconfirmed')),
  channel text, -- in_app/email/whatsapp/system
  status text not null default 'completed',
  note text,
  created_at timestamptz not null default now()
);
create index if not exists availability_checks_property_idx on public.availability_checks(property_id, created_at desc);

-- Leads / enquiries
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  customer_profile_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  message text,
  source text not null default 'property_detail',
  status public.lead_status not null default 'new',
  assigned_to uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_owner_idx on public.leads(owner_profile_id, created_at desc);
create index if not exists leads_property_idx on public.leads(property_id);
create index if not exists leads_org_idx on public.leads(organization_id);

-- Saved properties
create table if not exists public.saved_properties (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(profile_id, property_id)
);

-- Subscription plans
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  price_inr numeric(10,2) not null default 0,
  interval text not null default 'month',
  max_active_properties int not null default 5,
  max_staff int not null default 1,
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Subscriptions
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  plan_id uuid references public.subscription_plans(id),
  status text not null default 'inactive' check (status in ('inactive','trialing','active','past_due','canceled','expired')),
  provider text default 'razorpay',
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reports / moderation
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties(id) on delete cascade,
  reporter_profile_id uuid references public.profiles(id) on delete set null,
  reporter_name text,
  reporter_phone text,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists reports_property_idx on public.reports(property_id);
create index if not exists reports_status_idx on public.reports(status);

-- Audit logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references public.profiles(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  details jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_entity_idx on public.audit_logs(entity_type, entity_id);
create index if not exists audit_logs_actor_idx on public.audit_logs(actor_profile_id, created_at desc);

-- Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_profile_idx on public.notifications(profile_id, created_at desc);

-- Sync jobs
create table if not exists public.sync_jobs (
  id uuid primary key default gen_random_uuid(),
  social_account_id uuid references public.social_accounts(id) on delete cascade,
  job_type text not null default 'instagram_media_sync',
  status public.sync_status not null default 'pending',
  started_at timestamptz,
  finished_at timestamptz,
  media_imported_count int not null default 0,
  error_message text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists sync_jobs_account_idx on public.sync_jobs(social_account_id, created_at desc);

-- updated_at triggers
do $$ begin
  create trigger set_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger set_organizations_updated_at before update on public.organizations for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger set_org_members_updated_at before update on public.organization_members for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger set_social_accounts_updated_at before update on public.social_accounts for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger set_social_media_updated_at before update on public.social_media for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger set_properties_updated_at before update on public.properties for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger set_leads_updated_at before update on public.leads for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger set_subscriptions_updated_at before update on public.subscriptions for each row execute function public.set_updated_at();
exception when duplicate_object then null; end $$;

-- Seed plans (idempotent)
insert into public.subscription_plans (code, name, price_inr, interval, max_active_properties, max_staff, features)
values
  ('free','Free',0,'month',5,1,'{"instagram_sync":false,"analytics":"basic"}'::jsonb),
  ('starter','Starter',999,'month',25,2,'{"instagram_sync":true,"analytics":"basic"}'::jsonb),
  ('professional','Professional',2499,'month',100,10,'{"instagram_sync":true,"analytics":"advanced","lead_management":"advanced"}'::jsonb),
  ('agency','Agency',5999,'month',500,50,'{"instagram_sync":true,"analytics":"advanced","team":true}'::jsonb)
on conflict (code) do nothing;

commit;

