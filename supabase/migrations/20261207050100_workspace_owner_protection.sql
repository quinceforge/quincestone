-- Workspace owner protection. Supersedes the trigger body from
-- 20261205091000_guard_workspace_owner_role.sql (PR #154); that file is not edited.
--
-- Changes against 20261205091000:
--   * The last-owner invariant now holds for every writer, not only the
--     authenticated role. Security definer RPCs (leave_workspace,
--     accept_workspace_invitation) run as the function owner and previously
--     skipped the trigger entirely. The only exemption is a workspace that no
--     longer exists, which is the ON DELETE CASCADE from public.workspaces.
--   * Membership identity (workspace_id, user_id) is immutable for every writer.
--   * Owner authority checks (granting, changing or removing the owner role)
--     still apply to direct authenticated writes; trusted RPCs perform their own.
--   * The direct admin INSERT policy on workspace_members is dropped. Membership
--     is created only by the workspace-creation trigger
--     (private.create_owner_membership) or by accepting an email-bound
--     invitation (public.accept_workspace_invitation). An admin can no longer add
--     an arbitrary user id without that user's consent.
--
-- Concurrency: private.workspace_has_other_owner (from 20261205091000) locks the
-- remaining owner rows FOR UPDATE. Two owners demoting or removing each other at
-- the same time therefore either deadlock (PostgreSQL aborts one) or the second
-- re-reads the first's committed change and fails. Both cannot commit.
-- supabase/tests/concurrency/workspace_owner_mutual_demotion proves this.

create or replace function private.guard_workspace_member_roles()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.workspace_id <> old.workspace_id or new.user_id <> old.user_id) then
    raise exception 'workspace membership identity cannot be changed' using errcode = '42501';
  end if;

  if current_user = 'authenticated'
    and ((tg_op in ('INSERT', 'UPDATE') and new.role = 'owner')
      or (tg_op in ('UPDATE', 'DELETE') and old.role = 'owner'))
    and not private.is_workspace_owner(coalesce(new.workspace_id, old.workspace_id)) then
    raise exception 'workspace owner authority required' using errcode = '42501';
  end if;

  if tg_op in ('UPDATE', 'DELETE')
    and old.role = 'owner'
    and (tg_op = 'DELETE' or new.role <> 'owner')
    and exists (select 1 from public.workspaces w where w.id = old.workspace_id)
    and not private.workspace_has_other_owner(old.workspace_id, old.id) then
    raise exception 'a workspace must keep at least one owner' using errcode = '23514';
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function private.guard_workspace_member_roles() from public, anon;

drop trigger if exists workspace_members_guard_roles on public.workspace_members;
create trigger workspace_members_guard_roles
before insert or update or delete on public.workspace_members
for each row
execute function private.guard_workspace_member_roles();

drop policy if exists workspace_members_insert_admin on public.workspace_members;

-- Leave a workspace. Any member may leave; the trigger refuses when the caller is
-- the last owner. A stored session selection of the workspace becomes inert
-- because public.current_workspace re-checks membership on every read.
create or replace function public.leave_workspace(target_workspace uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  removed integer;
begin
  if caller is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  delete from public.workspace_members wm
  where wm.workspace_id = target_workspace and wm.user_id = caller;
  get diagnostics removed = row_count;

  if removed = 0 then
    raise exception 'workspace not available' using errcode = '42501';
  end if;
end;
$$;

-- Change a member's role. Runs as the caller, so workspace_members RLS (admin
-- authority) and the guard trigger (owner authority, last owner) both apply.
create or replace function public.set_workspace_member_role(target_workspace uuid, target_user uuid, new_role text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  changed integer;
begin
  if (select auth.uid()) is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if (select private.caller_verified_email()) is null then
    raise exception 'a verified email address is required' using errcode = '42501';
  end if;
  if new_role is null or new_role not in ('owner', 'admin', 'member') then
    raise exception 'invalid workspace role' using errcode = '22023';
  end if;

  update public.workspace_members wm
  set role = new_role
  where wm.workspace_id = target_workspace and wm.user_id = target_user;
  get diagnostics changed = row_count;

  if changed = 0 then
    raise exception 'workspace member not available' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.leave_workspace(uuid) from public, anon;
revoke all on function public.set_workspace_member_role(uuid, uuid, text) from public, anon;
grant execute on function public.leave_workspace(uuid) to authenticated;
grant execute on function public.set_workspace_member_role(uuid, uuid, text) to authenticated;
