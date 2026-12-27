-- 0006_real_estate_profile_trigger_and_helpers.sql
begin;

-- Create profile row automatically when auth user is created.
-- SECURITY: never trust user-supplied metadata for privileged role assignment.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  insert into public.profiles (id, full_name, email, phone, role, city, terms_accepted_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.email,
    new.raw_user_meta_data ->> 'phone',
    'customer'::public.user_role,
    new.raw_user_meta_data ->> 'city',
    case when (new.raw_user_meta_data ->> 'terms_accepted') = 'true' then now() else null end
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: record status transition exactly once (DB trigger source of truth for history).
create or replace function public.log_property_status_change()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  actor uuid;
  source text;
begin
  if (old.status is distinct from new.status) then
    actor := auth.uid();
    source := case when actor is null then 'system' else 'owner' end;
    insert into public.property_status_history (property_id, old_status, new_status, changed_by, change_source, note)
    values (new.id, old.status, new.status, actor, source, null);
    if new.status = 'available' then
      new.last_confirmed_at = coalesce(new.last_confirmed_at, now());
      if new.expires_at is null then
        new.expires_at := now() + interval '30 days';
      end if;
      if new.next_confirmation_due_at is null then
        new.next_confirmation_due_at := now() + interval '7 days';
      end if;
    else
      new.next_confirmation_due_at := null;
      new.expires_at := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_log_property_status_change on public.properties;
create trigger trg_log_property_status_change
  before update on public.properties
  for each row execute function public.log_property_status_change();

commit;

