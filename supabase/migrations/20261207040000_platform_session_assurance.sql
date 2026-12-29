-- Platform authority now requires a verified caller AND a multi-factor (aal2) session.
--
-- Supersedes the body of private.is_platform_admin and private.is_platform_operator from
-- 20260906231015_platform_admin_authority_p18.sql (that file is not edited). Every RLS
-- policy and RPC that already calls these helpers with auth.uid() (commerce operations,
-- assessment review, customer persistence, the public wrappers from
-- 20261206030000_platform_authority_rpc_boundary.sql and the open catalogue RPCs) now
-- fails closed for a password-only (aal1) session. Grants on the helpers are unchanged.
--
-- The helpers now answer only for the caller. A role row for another identity is never
-- treated as authority for the current request.
--
-- This migration provisions no administrator and enables nothing in Supabase Auth.

-- Authenticator assurance level of the verified request JWT. Empty when there is none.
create or replace function private.platform_session_aal()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '');
$$;

revoke all on function private.platform_session_aal() from public, anon, authenticated;

-- Active platform role of an identity, without any session requirement. Internal only:
-- used to tell an operator that step-up is required, never as authority by itself.
create or replace function private.active_platform_role(target_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select pa.role from public.platform_admins pa where pa.user_id = target_user and pa.active;
$$;

revoke all on function private.active_platform_role(uuid) from public, anon, authenticated;

create or replace function private.is_platform_admin(target_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_user is not null
    and target_user = auth.uid()
    and private.platform_session_aal() = 'aal2'
    and exists (
      select 1 from public.platform_admins pa
      where pa.user_id = target_user and pa.active and pa.role = 'admin'
    );
$$;

create or replace function private.is_platform_operator(target_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_user is not null
    and target_user = auth.uid()
    and private.platform_session_aal() = 'aal2'
    and exists (
      select 1 from public.platform_admins pa
      where pa.user_id = target_user and pa.active and pa.role in ('admin', 'operator')
    );
$$;

-- Raises unless the caller holds the required platform role in an aal2 session.
-- Returns the caller id. Messages are stable so server code can route to step-up.
create or replace function private.require_platform_session(required_role text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  caller_role text;
begin
  if required_role is null or required_role not in ('admin', 'operator') then
    raise exception using errcode = '22023', message = 'invalid_platform_role';
  end if;
  if actor is null then
    raise exception using errcode = '42501', message = 'platform_authentication_required';
  end if;
  caller_role := private.active_platform_role(actor);
  if caller_role is null or (required_role = 'admin' and caller_role <> 'admin') then
    raise exception using errcode = '42501', message = 'platform_authority_required';
  end if;
  if private.platform_session_aal() <> 'aal2' then
    raise exception using errcode = '42501', message = 'platform_mfa_required';
  end if;
  return actor;
end;
$$;

revoke all on function private.require_platform_session(text) from public, anon, authenticated;

-- Caller-only authority status for the Admin server. Reveals the caller's own role so an
-- aal1 session can be routed to MFA step-up; reveals nothing about other identities.
create or replace function public.platform_session_authority()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    return jsonb_build_object('role', null, 'aal', private.platform_session_aal(), 'admin', false, 'operator', false);
  end if;
  return jsonb_build_object(
    'role', private.active_platform_role(actor),
    'aal', private.platform_session_aal(),
    'admin', private.is_platform_admin(actor),
    'operator', private.is_platform_operator(actor)
  );
end;
$$;

revoke all on function public.platform_session_authority() from public, anon, authenticated;
grant execute on function public.platform_session_authority() to authenticated;

comment on function public.platform_session_authority() is
  'Caller-only platform authority status: active role, session aal and effective admin/operator authority (aal2 required).';
comment on function public.is_platform_admin(uuid) is
  'Caller-bound check; requires an active admin role and an aal2 session. Authentication and workspace membership never confer platform authority.';
comment on function public.is_platform_operator(uuid) is
  'Caller-bound check; requires an active operator or admin role and an aal2 session.';
