-- 0007_security_hardening_storage.sql
-- Fixes F1/F2 (arbitrary owner_profile_id insert / ownership transfer on
-- properties + social tables), F3 (org self-verification), F6 (anon reporter
-- spoofing), and adds the private property-media storage bucket + policies.
-- Trusted server roles (service_role / postgres / supabase_admin) and
-- super_admin profiles retain full functionality. Idempotent / re-runnable.
begin;

-- ---------------------------------------------------------------------------
-- F1/F2: owner_profile_id must be the caller on INSERT and immutable on UPDATE
-- for client roles. Applies to every client-writable table carrying an owner.
-- (leads/availability_checks are excluded: their owner is the property owner,
--  legitimately different from the anon/authenticated inserter, and their RLS
--  policies already pin owner to the property's owner / caller respectively.)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_owner_profile_integrity()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_guc_role text := coalesce(nullif(current_setting('role', true), ''), '');
begin
  if v_guc_role in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or current_user::text in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or public.is_super_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.owner_profile_id is distinct from auth.uid() then
      raise exception 'owner_profile_id must match the authenticated user'
        using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.owner_profile_id is distinct from old.owner_profile_id then
      raise exception 'owner_profile_id transfer requires a trusted server-side process'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_owner_integrity_properties on public.properties;
create trigger trg_owner_integrity_properties
  before insert or update on public.properties
  for each row execute function public.enforce_owner_profile_integrity();

drop trigger if exists trg_owner_integrity_social_accounts on public.social_accounts;
create trigger trg_owner_integrity_social_accounts
  before insert or update on public.social_accounts
  for each row execute function public.enforce_owner_profile_integrity();

drop trigger if exists trg_owner_integrity_social_media on public.social_media;
create trigger trg_owner_integrity_social_media
  before insert or update on public.social_media
  for each row execute function public.enforce_owner_profile_integrity();

-- property_media: owner is derived from the property (org managers upload for
-- properties they manage), so INSERT must match the property's owner, and the
-- owner is immutable on UPDATE for clients.
create or replace function public.enforce_property_media_owner()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_guc_role text := coalesce(nullif(current_setting('role', true), ''), '');
  v_prop_owner uuid;
begin
  if v_guc_role in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or current_user::text in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or public.is_super_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select p.owner_profile_id into v_prop_owner
      from public.properties p where p.id = new.property_id;
    if v_prop_owner is null or new.owner_profile_id is distinct from v_prop_owner then
      raise exception 'property_media owner_profile_id must match the property owner'
        using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.owner_profile_id is distinct from old.owner_profile_id then
      raise exception 'property_media owner_profile_id is immutable for clients'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_owner_integrity_property_media on public.property_media;
create trigger trg_owner_integrity_property_media
  before insert or update on public.property_media
  for each row execute function public.enforce_property_media_owner();

-- Tighten the RLS insert policies too (defense in depth, no OR-branch bypass).
drop policy if exists properties_insert_owner on public.properties;
create policy properties_insert_owner on public.properties for insert
  with check (
    owner_profile_id = auth.uid()
    and (
      organization_id is null
      or public.has_org_role(organization_id, array['owner','admin','manager','agent']::public.org_role[])
    )
  );

drop policy if exists social_accounts_insert on public.social_accounts;
create policy social_accounts_insert on public.social_accounts for insert
  with check (
    owner_profile_id = auth.uid()
    and (
      organization_id is null
      or public.has_org_role(organization_id, array['owner','admin','manager']::public.org_role[])
    )
  );

drop policy if exists social_media_insert on public.social_media;
create policy social_media_insert on public.social_media for insert
  with check (
    owner_profile_id = auth.uid()
    and (
      organization_id is null
      or public.has_org_role(organization_id, array['owner','admin','manager','agent']::public.org_role[])
    )
  );

-- Column-privilege layer: clients can never UPDATE owner_profile_id directly.
revoke update (owner_profile_id) on public.properties from anon, authenticated;
revoke update (owner_profile_id) on public.social_accounts from anon, authenticated;
revoke update (owner_profile_id) on public.social_media from anon, authenticated;
revoke update (owner_profile_id) on public.property_media from anon, authenticated;

-- ---------------------------------------------------------------------------
-- F3: organizations.is_verified is platform-granted, never self-granted.
-- Remove it from the client update grant (0004 granted it) and guard with a
-- trigger so even a future grant cannot reopen self-verification. Same for
-- properties.is_verified / verified_at.
-- ---------------------------------------------------------------------------
revoke update (is_verified) on public.organizations from anon, authenticated;
grant update (name, slug, type, phone, email, city, state, address, status)
  on public.organizations to authenticated;
revoke update (is_verified, verified_at) on public.properties from anon, authenticated;

create or replace function public.enforce_verified_flag_protection()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_guc_role text := coalesce(nullif(current_setting('role', true), ''), '');
begin
  if v_guc_role in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or current_user::text in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or public.is_super_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if coalesce(new.is_verified, false) then
      raise exception 'is_verified can only be granted by the platform'
        using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.is_verified is distinct from old.is_verified then
      raise exception 'is_verified can only be changed by the platform'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_org_is_verified on public.organizations;
create trigger trg_protect_org_is_verified
  before insert or update on public.organizations
  for each row execute function public.enforce_verified_flag_protection();

drop trigger if exists trg_protect_property_is_verified on public.properties;
create trigger trg_protect_property_is_verified
  before insert or update on public.properties
  for each row execute function public.enforce_verified_flag_protection();

-- ---------------------------------------------------------------------------
-- F6: reports — reporter_profile_id must be null (anon) or the caller.
-- ---------------------------------------------------------------------------
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert
  with check (reporter_profile_id is null or reporter_profile_id = auth.uid());

create or replace function public.enforce_reporter_identity()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  v_guc_role text := coalesce(nullif(current_setting('role', true), ''), '');
begin
  if v_guc_role in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or current_user::text in ('service_role','supabase_admin','postgres','supabase_auth_admin')
     or public.is_super_admin() then
    return new;
  end if;
  if new.reporter_profile_id is not null
     and new.reporter_profile_id is distinct from auth.uid() then
    raise exception 'reporter_profile_id must be null or match the authenticated user'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_reporter_identity on public.reports;
create trigger trg_reporter_identity
  before insert or update on public.reports
  for each row execute function public.enforce_reporter_identity();

-- ---------------------------------------------------------------------------
-- Storage: private property-media bucket + object policies.
-- Path convention: <auth.uid()>/<property_id>/<filename>
-- (first folder = uploader profile id; app uploads under the owner id).
-- Public read is via short-lived signed URLs minted server-side only.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'property-media', 'property-media', false, 26214400,
  array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/quicktime','video/webm']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

alter table storage.objects enable row level security;

drop policy if exists property_media_objects_select on storage.objects;
create policy property_media_objects_select on storage.objects for select
  to authenticated
  using (
    bucket_id = 'property-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists property_media_objects_insert on storage.objects;
create policy property_media_objects_insert on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'property-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists property_media_objects_update on storage.objects;
create policy property_media_objects_update on storage.objects for update
  to authenticated
  using (
    bucket_id = 'property-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'property-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists property_media_objects_delete on storage.objects;
create policy property_media_objects_delete on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'property-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

commit;
