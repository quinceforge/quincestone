-- Expose only caller-bound role checks through the public PostgREST schema.
-- The existing private helpers remain the authority for platform roles.
-- This migration provisions no administrator and grants no table privileges.
-- Close inherited Data API grants as well as the existing fail-closed RLS.
revoke all on table public.platform_admins, public.platform_audit_events from public, anon, authenticated;

create or replace function public.is_platform_admin(target_user uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case when auth.uid() is not null and auth.uid() = target_user
    then private.is_platform_admin(auth.uid()) else false end;
$$;

create or replace function public.is_platform_operator(target_user uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case when auth.uid() is not null and auth.uid() = target_user
    then private.is_platform_operator(auth.uid()) else false end;
$$;

-- Preserve the existing caller-binding and admin-only audit authority.
create or replace function public.record_platform_audit(
  target_actor uuid,
  target_action text,
  target_resource_type text,
  target_resource_id text default null,
  target_metadata jsonb default '{}'::jsonb
)
returns uuid language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or target_actor is distinct from auth.uid()
    or not private.is_platform_admin(auth.uid()) then
    raise exception using errcode = '42501', message = 'Platform administrator authority required.';
  end if;
  return private.record_platform_audit(auth.uid(), target_action, target_resource_type, target_resource_id, target_metadata);
end;
$$;

revoke all on function public.is_platform_admin(uuid) from public, anon, authenticated;
revoke all on function public.is_platform_operator(uuid) from public, anon, authenticated;
revoke all on function public.record_platform_audit(uuid,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.is_platform_admin(uuid) to authenticated;
grant execute on function public.is_platform_operator(uuid) to authenticated;
grant execute on function public.record_platform_audit(uuid,text,text,text,jsonb) to authenticated;

comment on function public.is_platform_admin(uuid) is 'Caller-bound check; authentication and workspace membership do not confer platform authority.';
comment on function public.is_platform_operator(uuid) is 'Caller-bound check; only active platform operators or administrators qualify.';
comment on function public.record_platform_audit(uuid,text,text,text,jsonb) is 'Caller-bound administrator audit command; no browser table writes.';
