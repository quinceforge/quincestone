-- Workspace authority: email verification, server-side session selection, MFA
-- policy, invitations and owner protection. Real Supabase roles and JWT claims;
-- every fixture is rolled back.
\set ON_ERROR_STOP on
begin;
\ir lib/test_helpers.sql

insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('a1000000-0000-4000-8000-000000000001', 'owner-a@example.invalid', now(), 'authenticated', 'authenticated'),
  ('a1000000-0000-4000-8000-000000000002', 'admin-a@example.invalid', now(), 'authenticated', 'authenticated'),
  ('a1000000-0000-4000-8000-000000000003', 'member-a@example.invalid', now(), 'authenticated', 'authenticated'),
  ('a1000000-0000-4000-8000-000000000004', 'unverified@example.invalid', null, 'authenticated', 'authenticated'),
  ('a1000000-0000-4000-8000-000000000005', 'Invitee@Example.invalid', now(), 'authenticated', 'authenticated'),
  ('a1000000-0000-4000-8000-000000000006', 'outsider@example.invalid', now(), 'authenticated', 'authenticated');

-- 1. Email verification gates workspace creation.
set local role authenticated;
select qs_test.act_as('a1000000-0000-4000-8000-000000000004');
select qs_test.expect_error(
  $q$insert into public.workspaces (name, slug, created_by) values ('Unverified', 'unverified-ws', 'a1000000-0000-4000-8000-000000000004')$q$,
  '42501', 'unverified email cannot create a workspace');

select qs_test.act_as('a1000000-0000-4000-8000-000000000001');
insert into public.workspaces (id, name, slug, created_by)
values ('c1000000-0000-4000-8000-00000000000a', 'Workspace A', 'authority-a', 'a1000000-0000-4000-8000-000000000001');
select qs_test.check(
  (select role from public.workspace_members where workspace_id = 'c1000000-0000-4000-8000-00000000000a' and user_id = auth.uid()) = 'owner',
  'creator becomes owner');
reset role;

insert into public.workspace_members (workspace_id, user_id, role) values
  ('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000002', 'admin'),
  ('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000003', 'member'),
  ('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000004', 'member');

-- 2. Direct membership inserts are closed; membership comes from creation or invitation.
set local role authenticated;
select qs_test.act_as('a1000000-0000-4000-8000-000000000002');
select qs_test.expect_error(
  $q$insert into public.workspace_members (workspace_id, user_id, role) values ('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000006', 'member')$q$,
  '42501', 'admin cannot add an arbitrary user id');

-- 3. Server-side selection per session.
select qs_test.act_as('a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000001');
select qs_test.check((select count(*) from public.current_workspace()) = 0, 'no selection before select_workspace');
select qs_test.check(
  (select slug from public.select_workspace('c1000000-0000-4000-8000-00000000000a')) = 'authority-a',
  'member selects workspace');
select qs_test.check(
  (select role from public.current_workspace()) = 'member',
  'selection is returned for the same session');
select qs_test.act_as('a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000002');
select qs_test.check((select count(*) from public.current_workspace()) = 0, 'selection does not leak to another session of the same user');
select qs_test.act_as('a1000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000001');
select qs_test.check((select count(*) from public.current_workspace()) = 0, 'selection does not leak to another user presenting the same session id');
select qs_test.expect_error($q$select * from public.select_workspace('c1000000-0000-4000-8000-00000000000a')$q$,
  '42501', 'non-member cannot select a workspace by id');
select qs_test.act_as('a1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000003');
select qs_test.expect_error($q$select * from public.select_workspace('c1000000-0000-4000-8000-00000000000a')$q$,
  '42501', 'unverified member cannot select a workspace');
select set_config('request.jwt.claims', json_build_object('sub', 'a1000000-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select qs_test.expect_error($q$select * from public.select_workspace('c1000000-0000-4000-8000-00000000000a')$q$,
  '28000', 'a token without session_id cannot store a selection');

-- 4. Owner protection.
select qs_test.act_as('a1000000-0000-4000-8000-000000000001');
select qs_test.expect_error($q$select public.leave_workspace('c1000000-0000-4000-8000-00000000000a')$q$,
  '23514', 'last owner cannot leave');
select qs_test.expect_error($q$select public.set_workspace_member_role('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000001', 'admin')$q$,
  '23514', 'last owner cannot demote themselves');
select qs_test.expect_error($q$delete from public.workspace_members where user_id = 'a1000000-0000-4000-8000-000000000001'$q$,
  '23514', 'last owner membership cannot be deleted directly');
select qs_test.expect_error($q$update public.workspace_members set user_id = 'a1000000-0000-4000-8000-000000000006' where user_id = 'a1000000-0000-4000-8000-000000000003'$q$,
  '42501', 'membership identity is immutable');

select qs_test.act_as('a1000000-0000-4000-8000-000000000002');
select qs_test.expect_error($q$select public.set_workspace_member_role('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000002', 'owner')$q$,
  '42501', 'admin cannot promote themselves to owner');
select qs_test.expect_error($q$select public.set_workspace_member_role('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000001', 'member')$q$,
  '42501', 'admin cannot demote the owner');
select qs_test.expect_error($q$delete from public.workspace_members where user_id = 'a1000000-0000-4000-8000-000000000001'$q$,
  '42501', 'admin cannot remove the owner');

select qs_test.act_as('a1000000-0000-4000-8000-000000000003');
select qs_test.expect_error($q$select public.set_workspace_member_role('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000003', 'admin')$q$,
  '42501', 'member cannot change roles');

select qs_test.act_as('a1000000-0000-4000-8000-000000000001');
select public.set_workspace_member_role('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000002', 'owner');
select public.set_workspace_member_role('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000001', 'admin');
select qs_test.act_as('a1000000-0000-4000-8000-000000000002');
select qs_test.expect_error($q$select public.leave_workspace('c1000000-0000-4000-8000-00000000000a')$q$,
  '23514', 'the new sole owner cannot leave');
select public.set_workspace_member_role('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000001', 'owner');
select public.set_workspace_member_role('c1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-000000000002', 'admin');
select qs_test.check(
  (select count(*) from public.workspace_members where workspace_id = 'c1000000-0000-4000-8000-00000000000a' and role = 'owner') = 1,
  'ownership handed back with exactly one owner');

-- A member may leave; their stored selection becomes inert.
select qs_test.act_as('a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000001');
select public.leave_workspace('c1000000-0000-4000-8000-00000000000a');
select qs_test.check((select count(*) from public.current_workspace()) = 0, 'selection ends when membership ends');
select qs_test.expect_error($q$select public.leave_workspace('c1000000-0000-4000-8000-00000000000a')$q$,
  '42501', 'leaving twice is refused');

-- 5. Invitations.
select qs_test.act_as('a1000000-0000-4000-8000-000000000004');
select qs_test.expect_error($q$select * from public.create_workspace_invitation('c1000000-0000-4000-8000-00000000000a', 'x@example.invalid')$q$,
  '42501', 'unverified member cannot invite');
select qs_test.act_as('a1000000-0000-4000-8000-000000000002');
select qs_test.expect_error($q$select * from public.create_workspace_invitation('c1000000-0000-4000-8000-00000000000a', 'x@example.invalid', 'admin')$q$,
  '42501', 'admin cannot invite an admin');
select qs_test.expect_error($q$select * from public.create_workspace_invitation('c1000000-0000-4000-8000-00000000000a', 'x@example.invalid', 'owner')$q$,
  '22023', 'nobody is invited as owner');
select qs_test.expect_error($q$select * from public.create_workspace_invitation('c1000000-0000-4000-8000-00000000000a', 'owner-a@example.invalid')$q$,
  '23505', 'existing members cannot be invited');
select qs_test.expect_error($q$select * from public.create_workspace_invitation('c1000000-0000-4000-8000-00000000000a', 'x@example.invalid', 'member', interval '90 days')$q$,
  '22023', 'invitation validity is bounded');

create temporary table invite_tokens (label text primary key, invitation_id uuid, token text) on commit drop;
grant all on invite_tokens to authenticated;
insert into invite_tokens
select 'invitee', invitation_id, token
from public.create_workspace_invitation('c1000000-0000-4000-8000-00000000000a', '  INVITEE@example.invalid ', 'member');

select qs_test.check(
  (select email from public.workspace_invitations where id = (select invitation_id from invite_tokens where label = 'invitee')) = 'invitee@example.invalid',
  'invitation email is normalized');
select qs_test.expect_error($q$select token_hash from public.workspace_invitations$q$,
  '42501', 'token hash is not readable through the Data API role');
reset role;
select qs_test.check(
  (select token_hash from public.workspace_invitations where id = (select invitation_id from invite_tokens where label = 'invitee'))
    = sha256(convert_to((select token from invite_tokens where label = 'invitee'), 'UTF8')),
  'only the SHA-256 of the token is stored');
select qs_test.check(
  not exists (
    select 1 from public.workspace_invitations i, invite_tokens t
    where position(convert_to(t.token, 'UTF8') in i.token_hash) > 0
  ),
  'plaintext token is not stored');
set local role authenticated;

select qs_test.act_as('a1000000-0000-4000-8000-000000000003');
select qs_test.check((select count(*) from public.workspace_invitations) = 0, 'former member cannot list invitations');
select qs_test.act_as('a1000000-0000-4000-8000-000000000006');
select qs_test.expect_error(
  format('select * from public.accept_workspace_invitation(%L)', (select token from invite_tokens where label = 'invitee')),
  '42501', 'invitation is bound to the invited email');
select qs_test.expect_error($q$select * from public.accept_workspace_invitation('not-a-real-token-but-long-enough-0000000000')$q$,
  'P0002', 'unknown token is rejected');

select qs_test.act_as('a1000000-0000-4000-8000-000000000005');
select qs_test.check(
  (select role from public.accept_workspace_invitation((select token from invite_tokens where label = 'invitee'))) = 'member',
  'invited email accepts once');
select qs_test.check(
  exists (select 1 from public.workspace_members where workspace_id = 'c1000000-0000-4000-8000-00000000000a' and user_id = auth.uid()),
  'acceptance creates membership');
select qs_test.expect_error(
  format('select * from public.accept_workspace_invitation(%L)', (select token from invite_tokens where label = 'invitee')),
  '55000', 'invitation is single use');

-- Expired and revoked invitations.
select qs_test.act_as('a1000000-0000-4000-8000-000000000001');
insert into invite_tokens
select 'owner-invites-admin', invitation_id, token
from public.create_workspace_invitation('c1000000-0000-4000-8000-00000000000a', 'outsider@example.invalid', 'admin');
select public.revoke_workspace_invitation((select invitation_id from invite_tokens where label = 'owner-invites-admin'));
select qs_test.act_as('a1000000-0000-4000-8000-000000000006');
select qs_test.expect_error(
  format('select * from public.accept_workspace_invitation(%L)', (select token from invite_tokens where label = 'owner-invites-admin')),
  '55000', 'revoked invitation is rejected');

select qs_test.act_as('a1000000-0000-4000-8000-000000000001');
insert into invite_tokens
select 'expiring', invitation_id, token
from public.create_workspace_invitation('c1000000-0000-4000-8000-00000000000a', 'outsider@example.invalid', 'member', interval '1 hour');
reset role;
update public.workspace_invitations
set created_at = now() - interval '2 hours', expires_at = now() - interval '1 hour'
where id = (select invitation_id from invite_tokens where label = 'expiring');
set local role authenticated;
select qs_test.act_as('a1000000-0000-4000-8000-000000000006');
select qs_test.expect_error(
  format('select * from public.accept_workspace_invitation(%L)', (select token from invite_tokens where label = 'expiring')),
  '55000', 'expired invitation is rejected');
select qs_test.expect_error(
  format('select public.revoke_workspace_invitation(%L)', (select invitation_id from invite_tokens where label = 'expiring')),
  '42501', 'outsider cannot revoke invitations');

-- 6. Workspace MFA policy (aal2).
select qs_test.act_as('a1000000-0000-4000-8000-000000000002', null, 'aal2');
select qs_test.expect_error($q$update public.workspaces set mfa_required = true where id = 'c1000000-0000-4000-8000-00000000000a'$q$,
  '42501', 'admin cannot change the MFA policy');
select qs_test.act_as('a1000000-0000-4000-8000-000000000001', null, 'aal1');
select qs_test.expect_error($q$update public.workspaces set mfa_required = true where id = 'c1000000-0000-4000-8000-00000000000a'$q$,
  '42501', 'owner at aal1 cannot change the MFA policy');
select qs_test.act_as('a1000000-0000-4000-8000-000000000001', null, 'aal2');
update public.workspaces set mfa_required = true where id = 'c1000000-0000-4000-8000-00000000000a';

select qs_test.act_as('a1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000005', 'aal1');
select qs_test.check(not private.is_workspace_member('c1000000-0000-4000-8000-00000000000a'), 'aal1 session is not a member under an MFA policy');
select qs_test.check((select count(*) from public.workspaces where id = 'c1000000-0000-4000-8000-00000000000a') = 0, 'aal1 session cannot read the workspace');
select qs_test.check((select count(*) from public.workspace_members where user_id = auth.uid()) = 1, 'aal1 session still sees its own membership row');
select qs_test.expect_error($q$select * from public.select_workspace('c1000000-0000-4000-8000-00000000000a')$q$,
  '42501', 'aal1 session cannot select an MFA workspace');
select qs_test.act_as('a1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000005', 'aal2');
select qs_test.check((select slug from public.select_workspace('c1000000-0000-4000-8000-00000000000a')) = 'authority-a', 'aal2 session selects the workspace');
select qs_test.act_as('a1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000005', 'aal1');
select qs_test.check((select count(*) from public.current_workspace()) = 0, 'stored selection is withheld when the session is below aal2');

reset role;
rollback;
\echo workspace_authority: ok
