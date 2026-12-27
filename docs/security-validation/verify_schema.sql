\echo == tables + RLS ==
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced,
       (select count(*) from pg_policies p where p.schemaname='public' and p.tablename=c.relname) as policies
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' order by 1;
\echo == counts ==
select (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r') as tables,
       (select count(*) from pg_policies where schemaname='public') as policies,
       (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','auth') and not t.tgisinternal) as triggers,
       (select count(*) from pg_indexes where schemaname='public') as indexes,
       (select count(*) from pg_type t join pg_namespace n on n.oid=t.typnamespace where n.nspname='public' and t.typtype='e') as enums,
       (select count(*) from public.subscription_plans) as seed_plans;
\echo == functions: security definer + search_path ==
select p.proname, p.prosecdef as security_definer, coalesce(array_to_string(p.proconfig,','),'(none)') as config
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' order by 1;
\echo == triggers ==
select c.relname as tbl, t.tgname, pg_get_triggerdef(t.oid) as definition
from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','auth') and not t.tgisinternal order by 1,2;
\echo == client table privileges (anon/authenticated) ==
select grantee, table_name, string_agg(privilege_type, ',' order by privilege_type) as privs
from information_schema.table_privileges
where table_schema='public' and grantee in ('anon','authenticated')
group by 1,2 order by 2,1;
\echo == client column privileges where restricted (profiles/organizations) ==
select grantee, table_name, column_name, privilege_type
from information_schema.column_privileges
where table_schema='public' and grantee in ('anon','authenticated')
  and table_name in ('profiles','organizations') order by 2,1,4,3;
