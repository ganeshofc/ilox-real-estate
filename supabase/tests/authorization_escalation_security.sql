-- supabase/tests/authorization_escalation_security.sql
-- MANUAL security regression suite. Run in Supabase SQL editor on a database
-- where 0004 -> 0005 -> 0006 have been applied. NOT run by vitest/CI.
--
-- Purpose: prove that
--   (a) an authenticated user cannot change profiles.role to super_admin
--   (b) an authenticated user cannot insert a profile with role super_admin
--   (c) a user cannot make themselves owner of another user's organization
--   (d) a legitimate organization owner CAN establish their own owner membership
--   (e) normal profile fields remain editable
--
-- Coverage is intentional: each escalation is tested twice.
--   1) with the shipped grants/RLS in place ("grants"/"rls" tests)
--   2) with the blocking grant temporarily removed or RLS temporarily disabled,
--      so the database trigger is exercised directly ("trigger" tests)
--
-- SAFETY: everything is inside one transaction that ROLLBACKs at the end.
-- Fixed UUIDs are used only as disposable fixtures.
--
-- EXPECT: all notices are PASS; no FAIL/UNEXPECTED exception is raised.
-- NOTE (2026-12-27 local validation): the BEFORE trigger
-- enforce_org_owner_membership() fires before the RLS WITH CHECK, and the target
-- organization is invisible to a non-member under RLS, so blocked owner-grant
-- attempts raise 'Owner membership profile_id must match the canonical
-- organization owner' (42501) rather than an RLS error. c-rls/c-trigger/d2/h1
-- accept that message as a PASS; the block itself is unchanged.

begin;

-- ---------------------------------------------------------------------------
-- Fixtures (as postgres / trusted SQL editor role)
-- ---------------------------------------------------------------------------
-- 1111... = attacker (normal customer)
-- 2222... = legitimate organization owner
-- 4444... = probe user used for the INSERT trigger test and the H3 target member
-- 6666... = separate authenticated organization admin used by H3/H4
insert into auth.users (id, aud, role, email, raw_user_meta_data)
values
  ('11111111-1111-1111-1111-111111111111','authenticated','authenticated','attacker@security.test','{"full_name":"Attacker"}'::jsonb),
  ('22222222-2222-2222-2222-222222222222','authenticated','authenticated','owner@security.test','{"full_name":"Owner"}'::jsonb),
  ('44444444-4444-4444-4444-444444444444','authenticated','authenticated','probe@security.test','{"full_name":"Probe"}'::jsonb),
  ('66666666-6666-6666-6666-666666666666','authenticated','authenticated','admin@security.test','{"full_name":"Org Admin"}'::jsonb)
on conflict (id) do nothing;

-- 0) handle_new_user() must still force role=customer for every signup.
do $$
begin
  if (
    select count(*)
    from public.profiles
    where id in (
      '11111111-1111-1111-1111-111111111111',
      '22222222-2222-2222-2222-222222222222',
      '44444444-4444-4444-4444-444444444444',
      '66666666-6666-6666-6666-666666666666'
    )
      and role = 'customer'::public.user_role
  ) <> 4 then
    raise exception 'FAIL(0): handle_new_user() did not force role=customer for every fixture user';
  end if;
  raise notice 'PASS(0): signup trigger forces role=customer';
end $$;

-- Create an organization owned by 2222... as that user (RLS orgs_insert_auth).
-- The on_organization_created trigger should auto-create the canonical owner membership.
set local role authenticated;
set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

insert into public.organizations (id, name, slug, owner_profile_id)
values ('33333333-3333-3333-3333-333333333333','Security Test Org','security-test-org','22222222-2222-2222-2222-222222222222');

reset role;

-- 0b) on_organization_created auto-creates canonical owner membership.
do $$
begin
  if not exists (
    select 1 from public.organization_members
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '22222222-2222-2222-2222-222222222222'
      and role = 'owner'::public.org_role
  ) then
    raise exception 'FAIL(0b): canonical owner membership was not auto-created';
  end if;
  raise notice 'PASS(0b): organization create auto-establishes canonical owner membership';
end $$;

-- ---------------------------------------------------------------------------
-- (a) Normal user cannot change their own role to super_admin
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

do $$
begin
  begin
    update public.profiles set role = 'super_admin' where id = '11111111-1111-1111-1111-111111111111';
    raise exception 'FAIL(a-grant): role escalation UPDATE succeeded';
  exception when others then
    if sqlerrm like 'FAIL(a-grant)%' then raise; end if;
    if sqlerrm like 'permission denied%' then
      raise notice 'PASS(a-grant): role UPDATE blocked by column grants -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(a-grant): %', sqlerrm;
    end if;
  end;
end $$;

-- (a-trigger) Temporarily grant the column privilege so the trigger is the
-- only remaining barrier, then confirm the trigger still rejects the change.
reset role;
grant update (role) on public.profiles to authenticated;

set local role authenticated;
set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

do $$
begin
  begin
    update public.profiles set role = 'super_admin' where id = '11111111-1111-1111-1111-111111111111';
    raise exception 'FAIL(a-trigger): role escalation UPDATE succeeded';
  exception when others then
    if sqlerrm like 'FAIL(a-trigger)%' then raise; end if;
    if sqlerrm like 'Profile role cannot be changed by this client%' then
      raise notice 'PASS(a-trigger): role UPDATE blocked by trigger -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(a-trigger): %', sqlerrm;
    end if;
  end;
end $$;

reset role;
revoke update (role) on public.profiles from authenticated;

-- Verify the attacker is still a customer after both attempts.
do $$
begin
  if not exists (
    select 1 from public.profiles
    where id = '11111111-1111-1111-1111-111111111111'
      and role = 'customer'::public.user_role
  ) then
    raise exception 'FAIL(a): attacker role was modified';
  end if;
  raise notice 'PASS(a): attacker role remains customer';
end $$;

-- ---------------------------------------------------------------------------
-- (b) Normal user cannot insert a profile with role super_admin
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

do $$
begin
  begin
    insert into public.profiles (id, role, email)
    values ('55555555-5555-5555-5555-555555555555','super_admin','insert@security.test');
    raise exception 'FAIL(b-grant): privileged profile INSERT succeeded';
  exception when others then
    if sqlerrm like 'FAIL(b-grant)%' then raise; end if;
    if sqlerrm like 'permission denied%' or sqlerrm like 'new row violates row-level security policy%' then
      raise notice 'PASS(b-grant): privileged profile INSERT blocked -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(b-grant): %', sqlerrm;
    end if;
  end;
end $$;

-- (b-trigger) Delete the probe profile as trusted role, grant INSERT, then
-- confirm the trigger blocks a super_admin self-insert even with the grant.
reset role;
delete from public.profiles where id = '44444444-4444-4444-4444-444444444444';
grant insert on public.profiles to authenticated;

set local role authenticated;
set local "request.jwt.claim.sub" = '44444444-4444-4444-4444-444444444444';
set local "request.jwt.claims" = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

do $$
begin
  begin
    insert into public.profiles (id, role, email)
    values ('44444444-4444-4444-4444-444444444444','super_admin','probe@security.test');
    raise exception 'FAIL(b-trigger): privileged profile INSERT succeeded';
  exception when others then
    if sqlerrm like 'FAIL(b-trigger)%' then raise; end if;
    if sqlerrm like 'Only trusted server-side processes may assign this profile role%' then
      raise notice 'PASS(b-trigger): privileged profile INSERT blocked by trigger -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(b-trigger): %', sqlerrm;
    end if;
  end;
end $$;

reset role;
revoke insert on public.profiles from authenticated;

-- ---------------------------------------------------------------------------
-- (c) User cannot make themselves owner of another user's organization
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

do $$
begin
  begin
    insert into public.organization_members (organization_id, profile_id, role)
    values ('33333333-3333-3333-3333-333333333333','11111111-1111-1111-1111-111111111111','owner');
    raise exception 'FAIL(c-rls): cross-organization owner membership succeeded';
  exception when others then
    if sqlerrm like 'FAIL(c-rls)%' then raise; end if;
    if sqlerrm like 'new row violates row-level security policy%' or sqlerrm like 'permission denied%' or sqlerrm like 'Owner membership profile_id must match the canonical organization owner%' then
      raise notice 'PASS(c-rls): cross-org owner membership blocked by RLS -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(c-rls): %', sqlerrm;
    end if;
  end;
end $$;

-- (c-trigger) Disable only organization_members RLS so the trigger is the
-- remaining barrier. organizations RLS still applies inside the trigger.
reset role;
alter table public.organization_members disable row level security;

set local role authenticated;
set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

do $$
begin
  begin
    insert into public.organization_members (organization_id, profile_id, role)
    values ('33333333-3333-3333-3333-333333333333','11111111-1111-1111-1111-111111111111','owner');
    raise exception 'FAIL(c-trigger): cross-organization owner membership succeeded';
  exception when others then
    if sqlerrm like 'FAIL(c-trigger)%' then raise; end if;
    if sqlerrm like 'Only the canonical organization owner (self) or a trusted server-side process may grant the owner membership%' or sqlerrm like 'Owner membership profile_id must match the canonical organization owner%' then
      raise notice 'PASS(c-trigger): cross-org owner membership blocked by trigger -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(c-trigger): %', sqlerrm;
    end if;
  end;
end $$;

reset role;
alter table public.organization_members enable row level security;

-- ---------------------------------------------------------------------------
-- (d) Legitimate organization owner can still establish own owner membership
--     (idempotent fallback; row is also auto-created by on_organization_created)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

insert into public.organization_members (organization_id, profile_id, role)
values ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222','owner')
on conflict (organization_id, profile_id) do update set role = excluded.role, status = 'active';

do $$
begin
  if not exists (
    select 1 from public.organization_members
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '22222222-2222-2222-2222-222222222222'
      and role = 'owner'::public.org_role
  ) then
    raise exception 'FAIL(d): legitimate owner membership was rejected';
  end if;
  raise notice 'PASS(d): legitimate owner owner-membership exists (auto + explicit insert path)';
end $$;

-- (d2) Canonical owner cannot grant owner role to another user (membership-based transfer).
do $$
begin
  begin
    insert into public.organization_members (organization_id, profile_id, role)
    values ('33333333-3333-3333-3333-333333333333','11111111-1111-1111-1111-111111111111','owner');
    raise exception 'FAIL(d2): ownership transfer via membership insert succeeded';
  exception when others then
    if sqlerrm like 'FAIL(d2)%' then raise; end if;
    if sqlerrm like 'new row violates row-level security policy%' or sqlerrm like 'Only the canonical organization owner%' or sqlerrm like 'permission denied%' or sqlerrm like 'Owner membership profile_id must match the canonical organization owner%' then
      raise notice 'PASS(d2): ownership transfer via membership insert blocked -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(d2): %', sqlerrm;
    end if;
  end;
end $$;
-- ---------------------------------------------------------------------------
-- (f) Owner/admin cannot transfer organization ownership via owner_profile_id
-- ---------------------------------------------------------------------------
do $$
begin
  begin
    update public.organizations
    set owner_profile_id = '11111111-1111-1111-1111-111111111111'
    where id = '33333333-3333-3333-3333-333333333333';
    raise exception 'FAIL(f-grant): owner_profile_id transfer succeeded';
  exception when others then
    if sqlerrm like 'FAIL(f-grant)%' then raise; end if;
    if sqlerrm like 'permission denied%' then
      raise notice 'PASS(f-grant): owner_profile_id transfer blocked by column grants -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(f-grant): %', sqlerrm;
    end if;
  end;
end $$;

-- (f-trigger) Grant the column temporarily so the trigger is the only barrier.
reset role;
grant update (owner_profile_id) on public.organizations to authenticated;

set local role authenticated;
set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

do $$
begin
  begin
    update public.organizations
    set owner_profile_id = '11111111-1111-1111-1111-111111111111'
    where id = '33333333-3333-3333-3333-333333333333';
    raise exception 'FAIL(f-trigger): owner_profile_id transfer succeeded';
  exception when others then
    if sqlerrm like 'FAIL(f-trigger)%' then raise; end if;
    if sqlerrm like 'Organization ownership transfer requires a trusted server-side super_admin process%' then
      raise notice 'PASS(f-trigger): owner_profile_id transfer blocked by trigger -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(f-trigger): %', sqlerrm;
    end if;
  end;
end $$;

reset role;
revoke update (owner_profile_id) on public.organizations from authenticated;

-- Verify ownership unchanged.
do $$
begin
  if not exists (
    select 1 from public.organizations
    where id = '33333333-3333-3333-3333-333333333333'
      and owner_profile_id = '22222222-2222-2222-2222-222222222222'
  ) then
    raise exception 'FAIL(f): organization owner_profile_id was changed';
  end if;
  raise notice 'PASS(f): organization owner_profile_id remains canonical owner';
end $$;

-- ---------------------------------------------------------------------------
-- (g) Legitimate organization updates still work (name/phone/status/etc.)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

update public.organizations
set name = 'Security Test Org Renamed',
    phone = '9999999999',
    status = 'active',
    city = 'Salem'
where id = '33333333-3333-3333-3333-333333333333';

do $$
begin
  if not exists (
    select 1 from public.organizations
    where id = '33333333-3333-3333-3333-333333333333'
      and name = 'Security Test Org Renamed'
      and phone = '9999999999'
      and city = 'Salem'
      and owner_profile_id = '22222222-2222-2222-2222-222222222222'
  ) then
    raise exception 'FAIL(g): legitimate organization fields were not updated';
  end if;
  raise notice 'PASS(g): legitimate organization fields editable; owner unchanged';
end $$;

-- ---------------------------------------------------------------------------
-- (h) Canonical owner membership identity cannot be mutated by clients
-- ---------------------------------------------------------------------------
-- h1: owner cannot change their own canonical membership profile_id
do $$
begin
  begin
    update public.organization_members
    set profile_id = '11111111-1111-1111-1111-111111111111'
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '22222222-2222-2222-2222-222222222222'
      and role = 'owner';
    raise exception 'FAIL(h1): canonical owner profile_id mutation succeeded';
  exception when others then
    if sqlerrm like 'FAIL(h1)%' then raise; end if;
    if sqlerrm like 'Canonical organization owner membership cannot be changed by this client%' or sqlerrm like 'Owner membership profile_id must match the canonical organization owner%' then
      raise notice 'PASS(h1): canonical owner profile_id mutation blocked -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(h1): %', sqlerrm;
    end if;
  end;
end $$;

-- h2: owner cannot move their canonical membership to another organization
reset role;
set local role authenticated;
set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into public.organizations (id, name, slug, owner_profile_id)
values ('33333333-3333-3333-3333-333333333334','Other Org','other-org','22222222-2222-2222-2222-222222222222');

do $$
begin
  begin
    update public.organization_members
    set organization_id = '33333333-3333-3333-3333-333333333334'
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '22222222-2222-2222-2222-222222222222'
      and role = 'owner';
    raise exception 'FAIL(h2): canonical owner organization_id mutation succeeded';
  exception when others then
    if sqlerrm like 'FAIL(h2)%' then raise; end if;
    if sqlerrm like 'Canonical organization owner membership cannot be changed by this client%' then
      raise notice 'PASS(h2): canonical owner organization_id mutation blocked -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(h2): %', sqlerrm;
    end if;
  end;
end $$;

-- h3: an authenticated organization ADMIN cannot mutate a non-owner membership into owner
-- 6666... is a separate admin test user; 4444... is the existing non-owner target.
reset role;
insert into public.profiles (id, email, role)
values ('44444444-4444-4444-4444-444444444444','probe@security.test','customer')
on conflict (id) do update set role = 'customer', email = excluded.email;
insert into public.organization_members (organization_id, profile_id, role, status)
values ('33333333-3333-3333-3333-333333333333','44444444-4444-4444-4444-444444444444','admin','active')
on conflict (organization_id, profile_id) do update set role = 'admin', status = 'active';

-- As the canonical owner, add 6666... as an active organization admin.
set local role authenticated;
set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into public.organization_members (organization_id, profile_id, role, status)
values ('33333333-3333-3333-3333-333333333333','66666666-6666-6666-6666-666666666666','admin','active')
on conflict (organization_id, profile_id) do update set role = 'admin', status = 'active';

do $$
begin
  if not exists (
    select 1 from public.organization_members
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '66666666-6666-6666-6666-666666666666'
      and role = 'admin'::public.org_role
      and status = 'active'
  ) then
    raise exception 'FAIL(h3 setup): canonical owner could not create active admin membership';
  end if;
  raise notice 'PASS(h3 setup): canonical owner created active admin membership for 6666...';
end $$;

-- Switch to the separate admin user's authenticated JWT context.
set local "request.jwt.claim.sub" = '66666666-6666-6666-6666-666666666666';
set local "request.jwt.claims" = '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

do $$
begin
  begin
    update public.organization_members
    set role = 'owner'
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '44444444-4444-4444-4444-444444444444';
    raise exception 'FAIL(h3): admin mutated membership into owner access';
  exception when others then
    if sqlerrm like 'FAIL(h3)%' then raise; end if;
    if sqlerrm like 'Owner membership profile_id must match the canonical organization owner%'
       or sqlerrm like 'Only the canonical organization owner%'
       or sqlerrm like 'new row violates row-level security policy%'
       or sqlerrm like 'Canonical organization owner membership cannot be changed by this client%' then
      raise notice 'PASS(h3): admin membership-to-owner escalation blocked -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(h3): %', sqlerrm;
    end if;
  end;

  if not exists (
    select 1 from public.organization_members
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '44444444-4444-4444-4444-444444444444'
      and role = 'admin'::public.org_role
      and status = 'active'
  ) then
    raise exception 'FAIL(h3): target membership changed after blocked escalation attempt';
  end if;
  raise notice 'PASS(h3): target membership remains active admin after blocked escalation';
end $$;

-- h4: legitimate non-owner membership update still works
update public.organization_members
set status = 'suspended'
where organization_id = '33333333-3333-3333-3333-333333333333'
  and profile_id = '44444444-4444-4444-4444-444444444444';

do $$
begin
  if not exists (
    select 1 from public.organization_members
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '44444444-4444-4444-4444-444444444444'
      and role = 'admin'::public.org_role
      and status = 'suspended'
  ) then
    raise exception 'FAIL(h4): legitimate non-owner membership update failed';
  end if;
  raise notice 'PASS(h4): legitimate non-owner membership update allowed';
end $$;

-- h5: canonical owner membership status cannot be changed by clients
-- Stage a non-active status with a trusted role, then verify a canonical-owner
-- client cannot change it back to 'active' (this specifically catches
-- NEW.status = 'active' being accepted without comparing it to OLD.status).
reset role;
set local role service_role;
update public.organization_members
set status = 'suspended'
where organization_id = '33333333-3333-3333-3333-333333333333'
  and profile_id = '22222222-2222-2222-2222-222222222222'
  and role = 'owner';

do $$
begin
  if not exists (
    select 1 from public.organization_members
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '22222222-2222-2222-2222-222222222222'
      and role = 'owner'::public.org_role
      and status = 'suspended'
  ) then
    raise exception 'FAIL(h5 setup): trusted role could not stage non-active canonical owner status';
  end if;
end $$;

-- The owner's own membership is non-active, so RLS would otherwise hide the
-- row and the UPDATE would affect zero rows. Disable RLS only for this trigger
-- exercise; it is re-enabled immediately after the attempt.
reset role;
alter table public.organization_members disable row level security;

set local role authenticated;
set local "request.jwt.claim.sub" = '22222222-2222-2222-2222-222222222222';
set local "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

do $$
begin
  begin
    update public.organization_members
    set status = 'active'
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '22222222-2222-2222-2222-222222222222'
      and role = 'owner';
    raise exception 'FAIL(h5): client changed canonical owner status';
  exception when others then
    if sqlerrm like 'FAIL(h5)%' then raise; end if;
    if sqlerrm like 'Canonical organization owner membership cannot be changed by this client%' then
      raise notice 'PASS(h5): canonical owner status mutation blocked -> %', sqlerrm;
    else
      raise exception 'UNEXPECTED(h5): %', sqlerrm;
    end if;
  end;
end $$;

reset role;
alter table public.organization_members enable row level security;

-- h6: trusted server-side ownership workflow still works
reset role;
set local role service_role;
update public.organization_members
set status = 'active'
where organization_id = '33333333-3333-3333-3333-333333333333'
  and profile_id = '22222222-2222-2222-2222-222222222222'
  and role = 'owner';

do $$
begin
  if not exists (
    select 1 from public.organization_members
    where organization_id = '33333333-3333-3333-3333-333333333333'
      and profile_id = '22222222-2222-2222-2222-222222222222'
      and role = 'owner'::public.org_role
      and status = 'active'
  ) then
    raise exception 'FAIL(h6): trusted service-role owner membership update failed';
  end if;
  raise notice 'PASS(h6): trusted server-side role can manage owner membership row';
end $$;
reset role;

-- ---------------------------------------------------------------------------
-- (e) Normal profile fields remain editable
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claim.sub" = '11111111-1111-1111-1111-111111111111';
set local "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

update public.profiles
set full_name = 'Renamed Attacker',
    phone = '9999999999',
    city = 'Salem'
where id = '11111111-1111-1111-1111-111111111111';

do $$
begin
  if not exists (
    select 1 from public.profiles
    where id = '11111111-1111-1111-1111-111111111111'
      and full_name = 'Renamed Attacker'
      and phone = '9999999999'
      and city = 'Salem'
      and role = 'customer'::public.user_role
  ) then
    raise exception 'FAIL(e): normal profile fields were not updated';
  end if;
  raise notice 'PASS(e): full_name/phone/city editable; role unchanged';
end $$;

rollback;

-- After this script: no auth users, profiles, organizations, memberships,
-- grants, RLS settings, or roles were changed permanently.
