-- Email-bound, single-use, expiring workspace invitations.
--
-- The plaintext token (32 random bytes, base64url) is generated in the database,
-- returned once to the inviting admin and never stored; only its SHA-256 digest
-- is kept. Accepting requires:
--   * an authenticated caller whose email Supabase Auth has confirmed,
--   * that email to equal the invited email (case-insensitive),
--   * the invitation to be neither accepted, revoked nor expired.
-- The invitation row is locked FOR UPDATE while it is consumed, so concurrent
-- acceptances of one token produce exactly one membership
-- (supabase/tests/concurrency/workspace_invitation_single_use).
--
-- Authority: admins (and owners) may invite members; only owners may invite
-- admins. Nobody is invited as owner; ownership is granted afterwards by an owner
-- through public.set_workspace_member_role. Email delivery of the link is not part
-- of this migration; Business OS shows the one-time link to the inviting admin.

create table if not exists public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+$' and char_length(email) <= 320),
  role text not null default 'member' check (role in ('admin', 'member')),
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  invited_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  constraint workspace_invitations_expiry_window check (expires_at > created_at and expires_at <= created_at + interval '30 days'),
  constraint workspace_invitations_single_outcome check (accepted_at is null or revoked_at is null)
);

create unique index if not exists workspace_invitations_one_pending_per_email
  on public.workspace_invitations(workspace_id, email)
  where accepted_at is null and revoked_at is null;
create index if not exists workspace_invitations_workspace_idx
  on public.workspace_invitations(workspace_id, created_at desc);
create index if not exists workspace_invitations_invited_by_idx
  on public.workspace_invitations(invited_by);
create index if not exists workspace_invitations_accepted_by_idx
  on public.workspace_invitations(accepted_by);

alter table public.workspace_invitations enable row level security;

revoke all on table public.workspace_invitations from public, anon, authenticated;
-- Admins may list their workspace's invitations. token_hash is never readable.
grant select (id, workspace_id, email, role, invited_by, created_at, expires_at, accepted_at, accepted_by, revoked_at)
  on table public.workspace_invitations to authenticated;

drop policy if exists workspace_invitations_select_admin on public.workspace_invitations;
create policy workspace_invitations_select_admin
  on public.workspace_invitations
  for select
  to authenticated
  using ((select private.is_workspace_admin(workspace_id)));

create or replace function private.invitation_token_hash(invitation_token text)
returns bytea
language sql
immutable
strict
set search_path = ''
as $$
  select pg_catalog.sha256(pg_catalog.convert_to(invitation_token, 'UTF8'));
$$;

revoke all on function private.invitation_token_hash(text) from public, anon, authenticated;

create or replace function public.create_workspace_invitation(
  target_workspace uuid,
  invitee_email text,
  invitee_role text default 'member',
  valid_for interval default interval '7 days'
)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  normalized text := lower(btrim(invitee_email));
  plaintext text;
  new_id uuid;
  new_expiry timestamptz;
begin
  if caller is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if (select private.caller_verified_email()) is null then
    raise exception 'a verified email address is required' using errcode = '42501';
  end if;
  if target_workspace is null or not (select private.is_workspace_admin(target_workspace)) then
    raise exception 'workspace admin authority required' using errcode = '42501';
  end if;
  if invitee_role is null or invitee_role not in ('admin', 'member') then
    raise exception 'invalid invitation role' using errcode = '22023';
  end if;
  if invitee_role = 'admin' and not (select private.is_workspace_owner(target_workspace)) then
    raise exception 'only an owner can invite an admin' using errcode = '42501';
  end if;
  if normalized is null or normalized !~ '^[^@\s]+@[^@\s]+$' or char_length(normalized) > 320 then
    raise exception 'invalid invitation email' using errcode = '22023';
  end if;
  if valid_for is null or valid_for < interval '1 hour' or valid_for > interval '30 days' then
    raise exception 'invitation validity must be between 1 hour and 30 days' using errcode = '22023';
  end if;
  if exists (
    select 1
    from public.workspace_members wm
    join auth.users u on u.id = wm.user_id
    where wm.workspace_id = target_workspace and lower(u.email) = normalized
  ) then
    raise exception 'this person is already a member' using errcode = '23505';
  end if;

  -- A new invitation replaces any pending one for the same address.
  update public.workspace_invitations i
  set revoked_at = now()
  where i.workspace_id = target_workspace and i.email = normalized
    and i.accepted_at is null and i.revoked_at is null;

  plaintext := translate(rtrim(encode(extensions.gen_random_bytes(32), 'base64'), '='), '+/', '-_');
  new_expiry := now() + valid_for;

  insert into public.workspace_invitations (workspace_id, email, role, token_hash, invited_by, expires_at)
  values (target_workspace, normalized, invitee_role, private.invitation_token_hash(plaintext), caller, new_expiry)
  returning id into new_id;

  return query select new_id, plaintext, new_expiry;
end;
$$;

create or replace function public.accept_workspace_invitation(invitation_token text)
returns table (workspace_id uuid, role text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  caller_email text := (select private.caller_verified_email());
  invitation public.workspace_invitations%rowtype;
begin
  if caller is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if caller_email is null then
    raise exception 'a verified email address is required' using errcode = '42501';
  end if;
  if invitation_token is null or char_length(invitation_token) not between 32 and 128 then
    raise exception 'invitation not valid' using errcode = 'P0002';
  end if;

  select * into invitation
  from public.workspace_invitations i
  where i.token_hash = private.invitation_token_hash(invitation_token)
  for update;

  if not found then
    raise exception 'invitation not valid' using errcode = 'P0002';
  end if;
  if invitation.accepted_at is not null then
    raise exception 'invitation already used' using errcode = '55000';
  end if;
  if invitation.revoked_at is not null then
    raise exception 'invitation revoked' using errcode = '55000';
  end if;
  if invitation.expires_at <= now() then
    raise exception 'invitation expired' using errcode = '55000';
  end if;
  if invitation.email <> caller_email then
    raise exception 'invitation is for a different email address' using errcode = '42501';
  end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (invitation.workspace_id, caller, invitation.role)
  on conflict on constraint workspace_members_workspace_id_user_id_key do nothing;

  update public.workspace_invitations i
  set accepted_at = now(), accepted_by = caller
  where i.id = invitation.id;

  return query
    select wm.workspace_id, wm.role
    from public.workspace_members wm
    where wm.workspace_id = invitation.workspace_id and wm.user_id = caller;
end;
$$;

create or replace function public.revoke_workspace_invitation(invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_workspace uuid;
  changed integer;
begin
  if (select auth.uid()) is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select i.workspace_id into target_workspace
  from public.workspace_invitations i
  where i.id = invitation_id
  for update;

  if target_workspace is null or not (select private.is_workspace_admin(target_workspace)) then
    raise exception 'invitation not available' using errcode = '42501';
  end if;

  update public.workspace_invitations i
  set revoked_at = now()
  where i.id = invitation_id and i.accepted_at is null and i.revoked_at is null;
  get diagnostics changed = row_count;

  if changed = 0 then
    raise exception 'invitation is no longer pending' using errcode = '55000';
  end if;
end;
$$;

revoke all on function public.create_workspace_invitation(uuid, text, text, interval) from public, anon;
revoke all on function public.accept_workspace_invitation(text) from public, anon;
revoke all on function public.revoke_workspace_invitation(uuid) from public, anon;
grant execute on function public.create_workspace_invitation(uuid, text, text, interval) to authenticated;
grant execute on function public.accept_workspace_invitation(text) to authenticated;
grant execute on function public.revoke_workspace_invitation(uuid) to authenticated;
