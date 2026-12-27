-- extra_security_checks.sql (local validation only, 2026-12-27)
-- Cross-org / anon / unpublished-visibility checks + probes for static-audit findings.
-- Everything in one transaction, ROLLBACK at end. PASS = protection holds.
-- FINDING-CONFIRMED = a suspected weakness was reproduced (not a suite failure).
begin;
insert into auth.users (id, aud, role, email, raw_user_meta_data) values
 ('a0000000-0000-0000-0000-000000000001','authenticated','authenticated','a@x.test','{}'),
 ('b0000000-0000-0000-0000-000000000002','authenticated','authenticated','b@x.test','{}'),
 ('c0000000-0000-0000-0000-000000000003','authenticated','authenticated','c@x.test','{}'),
 ('d0000000-0000-0000-0000-000000000004','authenticated','authenticated','d@x.test','{}');
insert into public.organizations (id,name,slug,owner_profile_id) values
 ('e0000000-0000-0000-0000-000000000001','Org One','org-one','a0000000-0000-0000-0000-000000000001'),
 ('e0000000-0000-0000-0000-000000000002','Org Two','org-two','b0000000-0000-0000-0000-000000000002');
insert into public.organization_members (organization_id,profile_id,role) values
 ('e0000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000003','agent');
insert into public.properties (id,owner_profile_id,organization_id,title,slug,property_type,listing_type,status,is_published,expires_at) values
 ('f0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','Pub','pub','villa','sale','available',true,null),
 ('f0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','Unpub','unpub','villa','sale','available',false,null),
 ('f0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','Sold','sold','villa','sale','sold',true,null),
 ('f0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','Expired','expired','villa','sale','available',true,now()-interval '1 day');
insert into public.social_accounts (owner_profile_id,organization_id,username,access_token_encrypted)
values ('a0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','orgone','ENC-TOKEN-PLACEHOLDER');

-- X1 anon visibility
set local role anon;
set local "request.jwt.claims" = '{"role":"anon"}';
do $$ declare n int; begin
  select count(*) into n from public.properties;
  if n=1 then raise notice 'PASS(X1a): anon sees exactly 1 property (published+available+unexpired)'; else raise exception 'FAIL(X1a): anon sees % properties', n; end if;
  select count(*) into n from public.profiles; if n<>0 then raise exception 'FAIL(X1b): anon sees % profiles',n; end if;
  select count(*) into n from public.organizations; if n<>0 then raise exception 'FAIL(X1c): anon sees % orgs',n; end if;
  select count(*) into n from public.organization_members; if n<>0 then raise exception 'FAIL(X1d): anon sees % members',n; end if;
  select count(*) into n from public.leads; if n<>0 then raise exception 'FAIL(X1e): anon sees % leads',n; end if;
  raise notice 'PASS(X1b-e): anon sees 0 profiles/orgs/members/leads';
  begin
    insert into public.properties (owner_profile_id,title,slug,property_type,listing_type)
    values ('a0000000-0000-0000-0000-000000000001','Anon','anon-prop','villa','sale');
    raise exception 'FAIL(X1f): anon inserted property';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(X1f): anon property INSERT blocked -> %', sqlerrm;
  end;
  begin
    insert into public.leads (property_id,owner_profile_id,organization_id,customer_name,customer_phone)
    values ('f0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','Anon','9000000000');
    raise exception 'FAIL(X1g): anon lead on unpublished property succeeded';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(X1g): anon lead on unpublished property blocked -> %', sqlerrm;
  end;
  insert into public.leads (property_id,owner_profile_id,organization_id,customer_name,customer_phone)
  values ('f0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','Anon','9000000000');
  raise notice 'INFO(X1h): anon lead on published property allowed (by policy design; spam/rate-limit is app-layer)';
end $$;
reset role;

-- X2 cross-org: B (org-two owner) vs org-one
set local role authenticated;
set local "request.jwt.claim.sub"='b0000000-0000-0000-0000-000000000002';
set local "request.jwt.claims"='{"sub":"b0000000-0000-0000-0000-000000000002","role":"authenticated"}';
do $$ declare n int; begin
  select count(*) into n from public.organizations where id='e0000000-0000-0000-0000-000000000001';
  if n<>0 then raise exception 'FAIL(X2a): cross-org org visible'; end if;
  select count(*) into n from public.properties where id in ('f0000000-0000-0000-0000-000000000002','f0000000-0000-0000-0000-000000000003','f0000000-0000-0000-0000-000000000004');
  if n<>0 then raise exception 'FAIL(X2b): cross-org non-public properties visible (%)',n; end if;
  select count(*) into n from public.organization_members where organization_id='e0000000-0000-0000-0000-000000000001';
  if n<>0 then raise exception 'FAIL(X2c): cross-org members visible'; end if;
  select count(*) into n from public.leads;
  if n<>0 then raise exception 'FAIL(X2d): cross-org leads visible (%)',n; end if;
  update public.properties set title='Hijacked' where id='f0000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  if n<>0 then raise exception 'FAIL(X2e): cross-org property UPDATE affected % rows',n; end if;
  raise notice 'PASS(X2): cross-org org/properties/members/leads invisible; cross-org UPDATE affects 0 rows';
end $$;
reset role;

-- X3 outsider D visibility = anon-equivalent for listings; agent C sees org listings
set local role authenticated;
set local "request.jwt.claim.sub"='d0000000-0000-0000-0000-000000000004';
set local "request.jwt.claims"='{"sub":"d0000000-0000-0000-0000-000000000004","role":"authenticated"}';
do $$ declare n int; begin
  select count(*) into n from public.properties;
  if n=1 then raise notice 'PASS(X3a): outsider sees only published+available+unexpired'; else raise exception 'FAIL(X3a): outsider sees %',n; end if;
end $$;
reset role;
set local role authenticated;
set local "request.jwt.claim.sub"='c0000000-0000-0000-0000-000000000003';
set local "request.jwt.claims"='{"sub":"c0000000-0000-0000-0000-000000000003","role":"authenticated"}';
do $$ declare n int; begin
  select count(*) into n from public.properties;
  if n=4 then raise notice 'PASS(X3b): org agent sees all 4 org properties incl unpublished'; else raise exception 'FAIL(X3b): agent sees %',n; end if;
end $$;

-- F1 probe: agent inserts property owned by arbitrary other user D
do $$ begin
  begin
    insert into public.properties (owner_profile_id,organization_id,title,slug,property_type,listing_type)
    values ('d0000000-0000-0000-0000-000000000004','e0000000-0000-0000-0000-000000000001','AgentMade','agent-made','villa','sale');
    raise notice 'FINDING-CONFIRMED(F1): org agent can INSERT property with arbitrary owner_profile_id (properties_insert_owner OR-branch)';
  exception when others then raise notice 'NOT-REPRODUCED(F1): %', sqlerrm; end;
end $$;
-- F2 probe: agent transfers property ownership to self
do $$ declare n int; begin
  update public.properties set owner_profile_id='c0000000-0000-0000-0000-000000000003'
   where id='f0000000-0000-0000-0000-000000000002';
  get diagnostics n = row_count;
  if n=1 then raise notice 'FINDING-CONFIRMED(F2): org agent can UPDATE properties.owner_profile_id (ownership transfer, no column grant/trigger)';
  else raise notice 'NOT-REPRODUCED(F2): rows=%',n; end if;
end $$;
reset role;

-- F3 probe: org owner self-verifies organization; F4 profile is_verified blocked
set local role authenticated;
set local "request.jwt.claim.sub"='a0000000-0000-0000-0000-000000000001';
set local "request.jwt.claims"='{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';
do $$ declare n int; begin
  update public.organizations set is_verified=true where id='e0000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  if n=1 then raise notice 'FINDING-CONFIRMED(F3): org owner/admin can set organizations.is_verified=true (column granted in 0004:190)';
  else raise notice 'NOT-REPRODUCED(F3)'; end if;
  begin
    update public.profiles set is_verified=true where id='a0000000-0000-0000-0000-000000000001';
    raise notice 'FINDING-CONFIRMED(F4): profile self-verify succeeded';
  exception when others then raise notice 'PASS(F4): profile is_verified UPDATE blocked -> %', sqlerrm; end;
  -- F5: owner reads social token column (expected for owner; manager read checked via policy text)
  select count(*) into n from public.social_accounts where access_token_encrypted is not null;
  raise notice 'INFO(F5): owner can SELECT access_token_encrypted rows=% (org owner/admin/manager also allowed by social_accounts_select)', n;
end $$;
reset role;

-- F6 probe: anon report with spoofed reporter_profile_id
set local role anon;
set local "request.jwt.claims"='{"role":"anon"}';
do $$ begin
  begin
    insert into public.reports (property_id,reporter_profile_id,reason)
    values ('f0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','spam');
    raise notice 'FINDING-CONFIRMED(F6): anon can INSERT report with spoofed reporter_profile_id (reports_insert WITH CHECK true)';
  exception when others then raise notice 'NOT-REPRODUCED(F6): %', sqlerrm; end;
end $$;
reset role;
rollback;
