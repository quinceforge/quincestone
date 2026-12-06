-- Server-side workspace selection per authenticated session.
--
-- Business OS previously resolved "the current workspace" as the caller's oldest
-- membership, and the browser chose a workspace by slug. A selection is now stored
-- in the database, keyed by the session_id claim that Supabase Auth signs into
-- every access token. The browser may only name a workspace it wants to select;
-- public.select_workspace verifies membership, the workspace MFA policy and the
-- caller's verified email before storing it. public.current_workspace re-checks
-- all three on every read, so removing a member, raising the MFA policy or
-- revoking the session (a new session has a new session_id) takes effect
-- immediately without trusting anything the browser kept.
--
-- The table lives in the private schema: it is not exposed through the Data API
-- and no API role holds a privilege on it.

create table if not exists private.workspace_session_selections (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  selected_at timestamptz not null default now()
);

create index if not exists workspace_session_selections_user_idx
  on private.workspace_session_selections(user_id);
create index if not exists workspace_session_selections_workspace_idx
  on private.workspace_session_selections(workspace_id);

alter table private.workspace_session_selections enable row level security;
revoke all on table private.workspace_session_selections from public, anon, authenticated;

comment on table private.workspace_session_selections is
  'Selected Business OS workspace per Supabase Auth session_id. Written only by public.select_workspace; read only by public.current_workspace.';

create or replace function public.select_workspace(target_workspace uuid)
returns table (workspace_id uuid, name text, slug text, role text, mfa_required boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  session uuid := (select private.current_session_id());
begin
  if caller is null or session is null then
    raise exception 'an authenticated session is required' using errcode = '28000';
  end if;
  if (select private.caller_verified_email()) is null then
    raise exception 'a verified email address is required' using errcode = '42501';
  end if;
  if target_workspace is null or not (select private.is_workspace_member(target_workspace)) then
    raise exception 'workspace not available' using errcode = '42501';
  end if;

  insert into private.workspace_session_selections as s (session_id, user_id, workspace_id, selected_at)
  values (session, caller, target_workspace, now())
  on conflict (session_id) do update
    set workspace_id = excluded.workspace_id, selected_at = excluded.selected_at
    where s.user_id = excluded.user_id;

  return query
    select w.id, w.name, w.slug, wm.role, w.mfa_required
    from public.workspaces w
    join public.workspace_members wm on wm.workspace_id = w.id and wm.user_id = caller
    where w.id = target_workspace;
end;
$$;

create or replace function public.current_workspace()
returns table (workspace_id uuid, name text, slug text, role text, mfa_required boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.name, w.slug, wm.role, w.mfa_required
  from private.workspace_session_selections s
  join public.workspaces w on w.id = s.workspace_id
  join public.workspace_members wm on wm.workspace_id = s.workspace_id and wm.user_id = s.user_id
  where s.session_id = (select private.current_session_id())
    and s.user_id = (select auth.uid())
    and (select private.caller_verified_email()) is not null
    and (not w.mfa_required or (select private.current_aal()) = 'aal2');
$$;

revoke all on function public.select_workspace(uuid) from public, anon;
revoke all on function public.current_workspace() from public, anon;
grant execute on function public.select_workspace(uuid) to authenticated;
grant execute on function public.current_workspace() to authenticated;
