-- Platform audit evidence is append-only and written in the same transaction as the
-- privileged mutation it records.
--
-- Additive over 20260906232657_platform_audit_p18.sql (not edited):
-- * No API role (anon, authenticated, service_role) may insert, update, delete or truncate
--   audit rows directly. Rows are written only by governed SECURITY DEFINER functions and
--   triggers owned by the migration role. service_role keeps SELECT for server-side review.
-- * UPDATE, DELETE and TRUNCATE are rejected by triggers for every role, including the
--   table owner. Removing that protection requires an explicit, reviewable DDL change.
-- * The actor foreign key used ON DELETE SET NULL, which rewrote evidence whenever an
--   identity was deleted. It is dropped so evidence keeps the original actor id and
--   identity deletion is not blocked by the append-only trigger.
-- * actor_aal and db_session_user are recorded from the verified request and the database
--   session, never from caller-supplied input.

alter table public.platform_audit_events
  drop constraint if exists platform_audit_events_actor_user_id_fkey;

-- Rows written before this migration keep null (unknown) rather than a misleading value.
alter table public.platform_audit_events
  add column if not exists actor_aal text,
  add column if not exists db_session_user text;
alter table public.platform_audit_events
  alter column actor_aal set default nullif(auth.jwt() ->> 'aal', ''),
  alter column db_session_user set default session_user;

revoke all on table public.platform_audit_events from public, anon, authenticated;
revoke insert, update, delete, truncate, references, trigger
  on table public.platform_audit_events from service_role;

create or replace function private.reject_platform_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = '42501',
    message = 'platform_audit_events is append-only',
    detail = format('%s rejected', tg_op);
end;
$$;

revoke all on function private.reject_platform_audit_mutation() from public, anon, authenticated;

drop trigger if exists platform_audit_events_append_only on public.platform_audit_events;
create trigger platform_audit_events_append_only
  before update or delete on public.platform_audit_events
  for each row execute function private.reject_platform_audit_mutation();

drop trigger if exists platform_audit_events_no_truncate on public.platform_audit_events;
create trigger platform_audit_events_no_truncate
  before truncate on public.platform_audit_events
  for each statement execute function private.reject_platform_audit_mutation();

-- Internal audit append for privileged RPCs. Requires the caller to hold at least operator
-- authority in an aal2 session and records the verified caller as actor. Not executable by
-- API roles; governed SECURITY DEFINER commands call it inside their own transaction, so a
-- failed append aborts the command.
create or replace function private.append_platform_audit(
  target_action text,
  target_resource_type text,
  target_resource_id text default null,
  target_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_platform_session('operator');
  event_id uuid;
begin
  insert into public.platform_audit_events (actor_user_id, action, resource_type, resource_id, metadata)
  values (actor, target_action, target_resource_type, target_resource_id, coalesce(target_metadata, '{}'::jsonb))
  returning id into event_id;
  return event_id;
end;
$$;

revoke all on function private.append_platform_audit(text, text, text, jsonb) from public, anon, authenticated;

comment on table public.platform_audit_events is
  'Append-only platform audit evidence. Written only by governed functions and triggers in the same transaction as the audited change.';
