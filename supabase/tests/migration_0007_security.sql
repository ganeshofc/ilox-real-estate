-- migration_0007_security.sql — regression tests for 0007 (F1/F2/F3/F6 + storage).
-- One transaction, ROLLBACK at end, no permanent data. Run AFTER 0004-0007.
begin;
insert into auth.users (id, aud, role, email, raw_user_meta_data) values
 ('a1000000-0000-0000-0000-000000000001','authenticated','authenticated','a7@x.test','{}'),
 ('b1000000-0000-0000-0000-000000000002','authenticated','authenticated','b7@x.test','{}'),
 ('c1000000-0000-0000-0000-000000000003','authenticated','authenticated','c7@x.test','{}'),
 ('d1000000-0000-0000-0000-000000000004','authenticated','authenticated','d7@x.test','{}');
insert into public.organizations (id,name,slug,owner_profile_id) values
 ('e1000000-0000-0000-0000-000000000001','Org Seven','org-seven','a1000000-0000-0000-0000-000000000001');
insert into public.organization_members (organization_id,profile_id,role) values
 ('e1000000-0000-0000-0000-000000000001','c1000000-0000-0000-0000-000000000003','agent'),
 ('e1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000002','admin');
insert into public.properties (id,owner_profile_id,organization_id,title,slug,property_type,listing_type,status,is_published) values
 ('f1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001','e1000000-0000-0000-0000-000000000001','Pub7','pub7','villa','sale','available',true);

-- Agent C context
set local role authenticated;
set local "request.jwt.claim.sub"='c1000000-0000-0000-0000-000000000003';
set local "request.jwt.claims"='{"sub":"c1000000-0000-0000-0000-000000000003","role":"authenticated"}';
do $$ begin
  -- F1: agent insert property owned by arbitrary D -> REJECTED
  begin
    insert into public.properties (owner_profile_id,organization_id,title,slug,property_type,listing_type)
    values ('d1000000-0000-0000-0000-000000000004','e1000000-0000-0000-0000-000000000001','Bad','bad7','villa','sale');
    raise exception 'FAIL(F1): agent inserted property with arbitrary owner';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(F1): arbitrary-owner property INSERT rejected -> %', sqlerrm;
  end;
  -- F1 positive: agent insert own property in org -> ALLOWED
  insert into public.properties (owner_profile_id,organization_id,title,slug,property_type,listing_type)
  values ('c1000000-0000-0000-0000-000000000003','e1000000-0000-0000-0000-000000000001','Own','own7','villa','sale');
  raise notice 'PASS(F1+): agent own-owner org property INSERT allowed';
  -- F1 social: agent insert social_account owned by D -> REJECTED
  begin
    insert into public.social_accounts (owner_profile_id,organization_id,username)
    values ('d1000000-0000-0000-0000-000000000004','e1000000-0000-0000-0000-000000000001','bad7');
    raise exception 'FAIL(F1s): agent inserted social_account with arbitrary owner';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(F1s): arbitrary-owner social_account INSERT rejected -> %', sqlerrm;
  end;
  -- F2: agent transfer property ownership to self -> REJECTED (trigger/grant)
  begin
    update public.properties set owner_profile_id='c1000000-0000-0000-0000-000000000003'
     where id='f1000000-0000-0000-0000-000000000001';
    raise exception 'FAIL(F2): agent transferred property ownership';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(F2): property ownership transfer rejected -> %', sqlerrm;
  end;
  -- F2 positive: agent can still edit org property title
  update public.properties set title='Pub7 edited' where id='f1000000-0000-0000-0000-000000000001';
  raise notice 'PASS(F2+): agent normal org property UPDATE allowed';
end $$;
reset role;

-- Org admin B: F3 self-verify org -> REJECTED; normal update allowed
set local role authenticated;
set local "request.jwt.claim.sub"='b1000000-0000-0000-0000-000000000002';
set local "request.jwt.claims"='{"sub":"b1000000-0000-0000-0000-000000000002","role":"authenticated"}';
do $$ begin
  begin
    update public.organizations set is_verified=true where id='e1000000-0000-0000-0000-000000000001';
    raise exception 'FAIL(F3): org admin self-verified organization';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(F3): org is_verified self-grant rejected -> %', sqlerrm;
  end;
  update public.organizations set city='Salem' where id='e1000000-0000-0000-0000-000000000001';
  raise notice 'PASS(F3+): org admin normal UPDATE allowed';
  -- F6 authenticated spoof
  begin
    insert into public.reports (property_id,reporter_profile_id,reason)
    values ('f1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001','spam');
    raise exception 'FAIL(F6a): authenticated spoofed reporter';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(F6a): spoofed reporter rejected -> %', sqlerrm;
  end;
  insert into public.reports (property_id,reporter_profile_id,reason)
  values ('f1000000-0000-0000-0000-000000000001','b1000000-0000-0000-0000-000000000002','spam');
  raise notice 'PASS(F6+): own reporter INSERT allowed';
end $$;
reset role;

-- Anon: F6 spoof rejected, null reporter allowed
set local role anon;
set local "request.jwt.claim.sub"='';
set local "request.jwt.claims"='{"role":"anon"}';
do $$ begin
  begin
    insert into public.reports (property_id,reporter_profile_id,reason)
    values ('f1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001','spam');
    raise exception 'FAIL(F6): anon spoofed reporter_profile_id';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(F6): anon spoofed reporter rejected -> %', sqlerrm;
  end;
  insert into public.reports (property_id,reporter_profile_id,reason)
  values ('f1000000-0000-0000-0000-000000000001',null,'spam');
  raise notice 'PASS(F6+): anon null-reporter report allowed';
end $$;
reset role;

-- Storage bucket + policies (as owner A)
do $$ declare b record; n int; begin
  select * into b from storage.buckets where id='property-media';
  if b.id is null then raise exception 'FAIL(S1): property-media bucket missing'; end if;
  if b.public then raise exception 'FAIL(S1): bucket is public'; end if;
  select count(*) into n from pg_policies
   where schemaname='storage' and tablename='objects' and policyname like 'property_media_objects_%';
  if n<>4 then raise exception 'FAIL(S2): expected 4 storage policies, got %', n; end if;
  raise notice 'PASS(S1/S2): private property-media bucket + 4 object policies';
end $$;
set local role authenticated;
set local "request.jwt.claim.sub"='a1000000-0000-0000-0000-000000000001';
set local "request.jwt.claims"='{"sub":"a1000000-0000-0000-0000-000000000001","role":"authenticated"}';
do $$ begin
  insert into storage.objects (bucket_id,name,owner)
  values ('property-media','a1000000-0000-0000-0000-000000000001/f1000000-0000-0000-0000-000000000001/a.jpg','a1000000-0000-0000-0000-000000000001');
  raise notice 'PASS(S3+): owner-folder storage INSERT allowed';
  begin
    insert into storage.objects (bucket_id,name,owner)
    values ('property-media','b1000000-0000-0000-0000-000000000002/x/b.jpg','a1000000-0000-0000-0000-000000000001');
    raise exception 'FAIL(S3): insert into another user folder succeeded';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS(S3): other-folder storage INSERT rejected -> %', sqlerrm;
  end;
end $$;
reset role;
rollback;
