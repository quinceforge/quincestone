-- Exactly one acceptance committed, one membership exists and the invitation is
-- consumed by the invited user.
do $$
declare
  accepted integer;
  memberships integer;
  inv record;
begin
  select count(*) into accepted from qs_race.outcomes where test = 'invitation_single_use';
  if accepted <> 1 then
    raise exception 'expected exactly 1 committed acceptance, found %', accepted;
  end if;

  select count(*) into memberships
  from public.workspace_members
  where workspace_id = 'c4000000-0000-4000-8000-000000000001'
    and user_id = 'a4000000-0000-4000-8000-000000000002';
  if memberships <> 1 then
    raise exception 'expected 1 membership for the invitee, found %', memberships;
  end if;

  select * into inv from public.workspace_invitations
  where workspace_id = 'c4000000-0000-4000-8000-000000000001';
  if inv.accepted_at is null or inv.accepted_by is distinct from 'a4000000-0000-4000-8000-000000000002' then
    raise exception 'invitation was not consumed by the invitee';
  end if;
end $$;
