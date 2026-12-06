-- Identity assurance for workspace authority.
--
-- Authentication alone never grants workspace authority. This migration adds the
-- caller facts every workspace decision needs, all derived from the Supabase Auth
-- JWT or auth.users and never from browser input:
--   private.current_session_id()     the signed session_id claim
--   private.current_aal()            the signed aal claim (aal1 when absent)
--   private.caller_verified_email()  the caller's email once Supabase Auth confirmed it
--
-- It adds a per-workspace MFA policy (workspaces.mfa_required). When it is set,
-- private.is_workspace_member and private.is_workspace_admin only admit sessions at
-- aal2, so every RLS policy and RPC that already calls those helpers enforces the
-- policy without being rewritten. A member below aal2 can still read their own
-- membership row (workspace_members_select_member keeps user_id = auth.uid()), so
-- Business OS can explain that MFA is required instead of failing silently.
--
-- Additive. Redefines the two helpers from 20260821155413 with the same signature,
-- owner and grants; the membership logic is unchanged apart from the MFA policy.

create or replace function private.current_session_id()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  raw text := nullif(auth.jwt() ->> 'session_id', '');
begin
  if raw is null or raw !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return raw::uuid;
end;
$$;

create or replace function private.current_aal()
returns text
language sql
stable
set search_path = ''
as $$
  select case when auth.jwt() ->> 'aal' = 'aal2' then 'aal2' else 'aal1' end;
$$;

-- Supabase Auth records confirmation in auth.users; the JWT does not carry it.
create or replace function private.caller_verified_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(u.email)
  from auth.users u
  where u.id = (select auth.uid())
    and u.email is not null
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now());
$$;

alter table public.workspaces
  add column if not exists mfa_required boolean not null default false;

comment on column public.workspaces.mfa_required is
  'Workspace policy: when true, membership and admin helpers only admit sessions whose JWT aal claim is aal2.';

create or replace function private.is_workspace_member(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    join public.workspaces w on w.id = wm.workspace_id
    where wm.workspace_id = target_workspace
      and wm.user_id = (select auth.uid())
      and (not w.mfa_required or (select private.current_aal()) = 'aal2')
  );
$$;

create or replace function private.is_workspace_admin(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    join public.workspaces w on w.id = wm.workspace_id
    where wm.workspace_id = target_workspace
      and wm.user_id = (select auth.uid())
      and wm.role in ('owner', 'admin')
      and (not w.mfa_required or (select private.current_aal()) = 'aal2')
  );
$$;

-- Same rule for the owner helper introduced by 20261205091000.
create or replace function private.is_workspace_owner(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members wm
    join public.workspaces w on w.id = wm.workspace_id
    where wm.workspace_id = target_workspace
      and wm.user_id = (select auth.uid())
      and wm.role = 'owner'
      and (not w.mfa_required or (select private.current_aal()) = 'aal2')
  );
$$;

-- Only an owner holding an aal2 session may change the MFA policy, so an admin
-- cannot switch it off and an owner cannot enable it from a session that would
-- immediately lose access.
create or replace function private.guard_workspace_mfa_policy()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and new.mfa_required is distinct from old.mfa_required then
    if (select private.current_aal()) <> 'aal2' or not (select private.is_workspace_owner(old.id)) then
      raise exception 'changing the workspace MFA policy requires an owner session at aal2' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists workspaces_guard_mfa_policy on public.workspaces;
create trigger workspaces_guard_mfa_policy
before update on public.workspaces
for each row execute function private.guard_workspace_mfa_policy();

revoke all on function private.current_session_id() from public, anon;
revoke all on function private.current_aal() from public, anon;
revoke all on function private.caller_verified_email() from public, anon;
revoke all on function private.guard_workspace_mfa_policy() from public, anon;
grant execute on function private.current_session_id() to authenticated;
grant execute on function private.current_aal() to authenticated;
grant execute on function private.caller_verified_email() to authenticated;
revoke all on function private.is_workspace_member(uuid) from public, anon;
revoke all on function private.is_workspace_admin(uuid) from public, anon;
revoke all on function private.is_workspace_owner(uuid) from public, anon;
grant execute on function private.is_workspace_member(uuid) to authenticated;
grant execute on function private.is_workspace_admin(uuid) to authenticated;
grant execute on function private.is_workspace_owner(uuid) to authenticated;

-- Creating a workspace requires a confirmed email address.
drop policy if exists workspaces_insert_creator on public.workspaces;
create policy workspaces_insert_creator
  on public.workspaces
  for insert
  to authenticated
  with check (
    (select auth.uid()) is not null
    and created_by = (select auth.uid())
    and (select private.caller_verified_email()) is not null
    and not (select private.has_workspace_for_user((select auth.uid())))
  );
