-- supabase_emulation.sql  (LOCAL TEST HARNESS ONLY - never run on Supabase/production)
-- Minimal emulation of the Supabase platform pieces that migrations 0004-0006 rely on,
-- so the consolidated SQL can execute on vanilla PostgreSQL 16 (pgserver).
-- Emulated: anon/authenticated/service_role (+ supabase_admin/supabase_auth_admin names
-- referenced by trigger allow-lists), auth schema + auth.users, auth.uid()/role()/jwt()
-- reading the request.jwt.claims / request.jwt.claim.sub GUCs (same contract PostgREST
-- uses), storage schema stubs (0004-0006 do not reference storage; stubbed for parity),
-- and Supabase's default privileges: tables/sequences/functions created in public by
-- postgres are granted to anon/authenticated/service_role. That last point matters:
-- 0004-0006 contain almost no GRANTs and rely on these defaults, then REVOKE selectively.
-- NOT emulated: GoTrue, PostgREST, Storage API, realtime, pgjwt, vault, extensions
-- beyond pgcrypto. service_role has BYPASSRLS exactly as on Supabase.

do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
do $$ begin create role supabase_admin nologin; exception when duplicate_object then null; end $$;
do $$ begin create role supabase_auth_admin nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticator login noinherit; exception when duplicate_object then null; end $$;
grant anon, authenticated, service_role to authenticator;

create schema if not exists auth;
create schema if not exists storage;
grant usage on schema public, auth, storage to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key,
  aud text, role text, email text,
  encrypted_password text,
  raw_app_meta_data jsonb not null default '{}'::jsonb,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;
create or replace function auth.role() returns text language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;
grant execute on function auth.uid(), auth.role(), auth.jwt() to anon, authenticated, service_role;

-- storage stubs (not referenced by 0004-0006; present only so absence is explicit)
create table if not exists storage.buckets (id text primary key, name text, public boolean not null default false, file_size_limit bigint, allowed_mime_types text[]);
alter table storage.buckets add column if not exists file_size_limit bigint;
alter table storage.buckets add column if not exists allowed_mime_types text[];
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid);
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:greatest(array_length(string_to_array(name,'/'),1)-1,0)]
$$;
grant all on storage.buckets, storage.objects to anon, authenticated, service_role;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;

-- Supabase default privileges for objects created by postgres in public
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
