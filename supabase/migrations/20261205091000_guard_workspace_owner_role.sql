-- workspace_members insert/update/delete policies admit any workspace admin
-- (private.is_workspace_admin covers owner and admin), and the role check
-- allows 'owner'. Through the Data API an admin could therefore promote
-- themselves to owner, demote or remove the owner, or move a membership into
-- another workspace. This trigger keeps owner authority with owners and makes
-- sure every workspace keeps at least one owner.
--
-- It applies only to direct writes made as the authenticated role. Trusted
-- security definer paths (private.create_owner_membership) and referential
-- cascades run as the function or table owner and are unaffected.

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
    where wm.workspace_id = target_workspace
      and wm.user_id = (select auth.uid())
      and wm.role = 'owner'
  );
$$;

-- Locks the remaining owner rows so concurrent removals of different owners
-- serialize: the trigger already holds the row lock on the membership being
-- changed, so two owners removing themselves at once either see each other's
-- committed change (read committed re-check) or fail with a deadlock or
-- serialization error instead of both committing and orphaning the workspace.
create or replace function private.workspace_has_other_owner(target_workspace uuid, excluded_member uuid)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from (
      select wm.id
      from public.workspace_members wm
      where wm.workspace_id = target_workspace
        and wm.role = 'owner'
        and wm.id <> excluded_member
      for update
    ) other_owners
  );
$$;

revoke all on function private.is_workspace_owner(uuid) from public, anon;
revoke all on function private.workspace_has_other_owner(uuid, uuid) from public, anon;
grant execute on function private.is_workspace_owner(uuid) to authenticated;
grant execute on function private.workspace_has_other_owner(uuid, uuid) to authenticated;

create or replace function private.guard_workspace_member_roles()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' and (new.workspace_id <> old.workspace_id or new.user_id <> old.user_id) then
    raise exception 'workspace membership identity cannot be changed' using errcode = '42501';
  end if;

  if (tg_op in ('INSERT', 'UPDATE') and new.role = 'owner')
    or (tg_op in ('UPDATE', 'DELETE') and old.role = 'owner') then
    if not private.is_workspace_owner(coalesce(new.workspace_id, old.workspace_id)) then
      raise exception 'workspace owner authority required' using errcode = '42501';
    end if;
  end if;

  if old.role = 'owner'
    and (tg_op = 'DELETE' or new.role <> 'owner')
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
