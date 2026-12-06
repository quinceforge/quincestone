-- One pending invitation whose token is known to the test. Eight sessions of the
-- invited user race to accept it.
\ir ../../lib/race_helpers.sql

insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('a4000000-0000-4000-8000-000000000001', 'race-invite-owner@example.invalid', now(), 'authenticated', 'authenticated'),
  ('a4000000-0000-4000-8000-000000000002', 'race-invitee@example.invalid', now(), 'authenticated', 'authenticated');

insert into public.workspaces (id, name, slug, created_by)
values ('c4000000-0000-4000-8000-000000000001', 'Race invitation', 'race-invitation', 'a4000000-0000-4000-8000-000000000001');

insert into public.workspace_invitations (workspace_id, email, role, token_hash, invited_by, expires_at)
values (
  'c4000000-0000-4000-8000-000000000001', 'race-invitee@example.invalid', 'member',
  sha256(convert_to('race-invitation-token-0123456789abcdefghijklmnop', 'UTF8')),
  'a4000000-0000-4000-8000-000000000001', now() + interval '1 day'
);
