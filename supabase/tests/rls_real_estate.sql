-- supabase/tests/rls_real_estate.sql
-- Run manually in Supabase SQL editor as part of verification. Not executed by vitest.
-- Purpose: verify RLS/tenant isolation for real-estate schema after remediation.

-- 1) Anonymous: can read only published + available + non-expired properties
-- (use Supabase SQL editor "Run as anonymous"/anon role)
-- select id, status, is_published, expires_at from public.properties;
-- EXPECT: only rows where is_published=true AND status='available' AND (expires_at is null OR expires_at > now())

-- 2) Anonymous: cannot read published but sold/expired property
-- insert/select fixture with status='sold' or expires_at in past (as admin), then anon select should return 0 rows.

-- 3) Authenticated user A cannot update property owned by B
-- set local "request.jwt.claim.sub" = '<user-a-uuid>';
-- update public.properties set title='hack' where owner_profile_id = '<user-b-uuid>';
-- EXPECT: 0 rows updated / denied.

-- 4) Owner can update own property
-- set local "request.jwt.claim.sub" = '<owner-uuid>';
-- update public.properties set title='ok' where owner_profile_id = '<owner-uuid>' and id='<owned-property-id>';
-- EXPECT: allowed.

-- 5) Lead insert: valid public enquiry for published+available+non-expired property
-- insert into public.leads (property_id, owner_profile_id, organization_id, customer_name, customer_phone, source, status)
-- select p.id, p.owner_profile_id, p.organization_id, 'Test', '9999999999', 'website', 'new'
-- from public.properties p where p.id = '<published-available-property-id>';
-- EXPECT: allowed.

-- 6) Lead spoofing blocked: mismatched owner_profile_id / organization_id / non-public property / forced status
-- insert into public.leads (property_id, owner_profile_id, organization_id, customer_name, customer_phone, source, status)
-- values ('<property-id>', '<wrong-owner>', '<wrong-org>', 'Bad', '9999999999', 'website', 'contacted');
-- EXPECT: denied by RLS/check.

-- 7) Authenticated user cannot insert arbitrary audit log
-- insert into public.audit_logs (actor_profile_id, action, entity_type) values (auth.uid(), 'fake', 'property');
-- EXPECT: denied (service_role only).

-- 8) Authenticated user cannot self-create subscription as active billing state
-- insert into public.subscriptions (profile_id, status) values (auth.uid(), 'active');
-- EXPECT: denied.

-- 9) Social accounts not publicly readable; only owner/org admin-manager/super_admin.
-- select * from public.social_accounts; -- as anon => 0/denied; as unrelated user => 0.

-- 10) property_status_history select/insert restricted to property managers (owner/org role/super_admin).
-- select * from public.property_status_history where property_id = '<not-authorized-property>'; -- EXPECT: 0.

-- 11) Org manager can insert property_media for property they can manage (owner_profile_id must match property owner).
-- EXPECT: allowed when can_manage_property(property_id) is true.

-- 12) Signup/profile bootstrap should force role=customer regardless of metadata.
-- Verify handle_new_user() assigns 'customer' only.

-- NOTE: Adapt to Supabase SQL editor JWT/role simulation. Use service role only for fixture setup.
