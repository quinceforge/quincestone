-- Platform role changes: one audited, administrator-only path; last-administrator protection.
--
-- Additive over 20260906231015_platform_admin_authority_p18.sql (not edited):
-- * No API role (anon, authenticated, service_role) may write public.platform_admins.
--   Role rows change only through public.grant_platform_role / public.revoke_platform_role
--   (active admin, aal2, reason required) or by an operator with direct database access
--   following docs/reference-engineering/admin-authority.md (initial bootstrap only).
-- * Every insert, role change, activation change and delete writes a platform audit event
--   from a trigger in the same transaction, whichever path made the change.
-- * The last active administrator cannot be deactivated, demoted or deleted by any path.
--   A transaction-scoped advisory lock serialises concurrent removals, so two admins
--   cannot remove each other at the same time and leave none.
--
-- No administrator is provisioned here.

revoke all on table public.platform_admins from public, anon, authenticated;
revoke insert, update, delete, truncate, references, trigger
  on table public.platform_admins from service_role;

create or replace function private.guard_platform_admin_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  if old.role = 'admin' and old.active
     and (tg_op = 'DELETE' or new.role <> 'admin' or not new.active) then
    perform pg_advisory_xact_lock(hashtextextended('quincestone.platform_admins.last_admin', 0));
    if not exists (
      select 1 from public.platform_admins pa
      where pa.role = 'admin' and pa.active and pa.user_id <> old.user_id
    ) then
      raise exception using
        errcode = '23514',
        message = 'last_active_platform_admin',
        detail = 'The last active platform administrator cannot be removed, deactivated or demoted.';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function private.guard_platform_admin_change() from public, anon, authenticated;

drop trigger if exists platform_admins_guard on public.platform_admins;
create trigger platform_admins_guard
  before update or delete on public.platform_admins
  for each row execute function private.guard_platform_admin_change();

-- Reason and channel are transaction-local settings supplied by the governed RPCs or the
-- bootstrap script. A direct change without them is still audited as channel direct_sql.
create or replace function private.audit_platform_admin_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
  subject uuid;
  event_id uuid;
begin
  if tg_op = 'INSERT' then
    action_name := 'platform.role.grant';
    subject := new.user_id;
  elsif tg_op = 'DELETE' then
    action_name := 'platform.role.delete';
    subject := old.user_id;
  else
    if old.role is not distinct from new.role and old.active is not distinct from new.active then
      return null;
    end if;
    subject := new.user_id;
    action_name := case
      when old.active and not new.active then 'platform.role.deactivate'
      when not old.active and new.active then 'platform.role.reactivate'
      else 'platform.role.change'
    end;
  end if;

  insert into public.platform_audit_events (actor_user_id, action, resource_type, resource_id, metadata)
  values (
    auth.uid(),
    action_name,
    'platform_admin',
    subject::text,
    jsonb_build_object(
      'before', case when tg_op = 'INSERT' then null else jsonb_build_object('role', old.role, 'active', old.active) end,
      'after', case when tg_op = 'DELETE' then null else jsonb_build_object('role', new.role, 'active', new.active) end,
      'reason', nullif(current_setting('quincestone.platform_role_reason', true), ''),
      'channel', coalesce(nullif(current_setting('quincestone.platform_role_channel', true), ''), 'direct_sql')
    )
  )
  returning id into event_id;

  perform set_config('quincestone.platform_role_audit_id', event_id::text, true);
  return null;
end;
$$;

revoke all on function private.audit_platform_admin_change() from public, anon, authenticated;

drop trigger if exists platform_admins_audit on public.platform_admins;
create trigger platform_admins_audit
  after insert or update or delete on public.platform_admins
  for each row execute function private.audit_platform_admin_change();

create or replace function private.platform_role_reason(target_reason text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  reason text := btrim(coalesce(target_reason, ''));
begin
  if char_length(reason) not between 8 and 500 then
    raise exception using errcode = '22023', message = 'platform_role_reason_required',
      detail = 'A reason of 8 to 500 characters is required for every platform role change.';
  end if;
  return reason;
end;
$$;

revoke all on function private.platform_role_reason(text) from public, anon, authenticated;

-- Grant or change a platform role. Active admin in an aal2 session only. Returns the audit
-- event id, or null when the identity already holds that active role (no change, no event).
create or replace function public.grant_platform_role(target_user uuid, target_role text, target_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_platform_session('admin');
  reason text := private.platform_role_reason(target_reason);
  event_id uuid;
begin
  if target_role is null or target_role not in ('admin', 'operator') then
    raise exception using errcode = '22023', message = 'invalid_platform_role';
  end if;
  if target_user is null or not exists (select 1 from auth.users u where u.id = target_user) then
    raise exception using errcode = '22023', message = 'unknown_platform_identity';
  end if;

  perform set_config('quincestone.platform_role_reason', reason, true);
  perform set_config('quincestone.platform_role_channel', 'rpc:grant_platform_role', true);
  perform set_config('quincestone.platform_role_audit_id', '', true);

  insert into public.platform_admins as pa (user_id, role, active)
  values (target_user, target_role, true)
  on conflict (user_id) do update
    set role = excluded.role, active = true
    where pa.role is distinct from excluded.role or not pa.active;

  event_id := nullif(current_setting('quincestone.platform_role_audit_id', true), '')::uuid;
  perform set_config('quincestone.platform_role_reason', '', true);
  perform set_config('quincestone.platform_role_channel', '', true);
  perform set_config('quincestone.platform_role_audit_id', '', true);
  return event_id;
end;
$$;

-- Deactivate a platform role. Active admin in an aal2 session only. The row is kept as
-- history. Returns the audit event id, or null when the identity holds no active role.
create or replace function public.revoke_platform_role(target_user uuid, target_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_platform_session('admin');
  reason text := private.platform_role_reason(target_reason);
  event_id uuid;
begin
  perform set_config('quincestone.platform_role_reason', reason, true);
  perform set_config('quincestone.platform_role_channel', 'rpc:revoke_platform_role', true);
  perform set_config('quincestone.platform_role_audit_id', '', true);

  update public.platform_admins pa set active = false
  where pa.user_id = target_user and pa.active;

  event_id := nullif(current_setting('quincestone.platform_role_audit_id', true), '')::uuid;
  perform set_config('quincestone.platform_role_reason', '', true);
  perform set_config('quincestone.platform_role_channel', '', true);
  perform set_config('quincestone.platform_role_audit_id', '', true);
  return event_id;
end;
$$;

revoke all on function public.grant_platform_role(uuid, text, text) from public, anon, authenticated;
revoke all on function public.revoke_platform_role(uuid, text) from public, anon, authenticated;
grant execute on function public.grant_platform_role(uuid, text, text) to authenticated;
grant execute on function public.revoke_platform_role(uuid, text) to authenticated;

comment on function public.grant_platform_role(uuid, text, text) is
  'Only path for an API caller to grant or change platform authority: active admin, aal2 session, reason required; audited in the same transaction.';
comment on function public.revoke_platform_role(uuid, text) is
  'Deactivates platform authority: active admin, aal2 session, reason required; audited; the last active admin is protected.';
