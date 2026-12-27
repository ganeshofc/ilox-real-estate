\echo == residue after rollback suites (expect 0 fixtures, RLS on, no temp grants) ==
select (select count(*) from auth.users) as auth_users,
       (select count(*) from public.profiles) as profiles,
       (select count(*) from public.organizations) as orgs,
       (select count(*) from public.organization_members) as members,
       (select count(*) from public.properties) as properties,
       (select count(*) from public.leads) as leads,
       (select count(*) from public.reports) as reports;
select relname, relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' and not relrowsecurity;
select 'temp-grant-check' as chk, has_column_privilege('authenticated','public.profiles','role','UPDATE') as auth_can_update_profile_role,
       has_column_privilege('authenticated','public.organizations','owner_profile_id','UPDATE') as auth_can_update_org_owner,
       has_table_privilege('authenticated','public.profiles','INSERT') as auth_can_insert_profile;
