-- Cross-deal participant isolation and immediate removal on a disposable database.
-- Real roles, synthetic fixtures, everything rolled back.
--   O owns deal A   Q owns deal B   PA, PA2 participants of A   PB participant of B
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values
 ('e0000000-0000-4000-8000-000000000001'), ('e0000000-0000-4000-8000-000000000002'),
 ('e0000000-0000-4000-8000-000000000003'), ('e0000000-0000-4000-8000-000000000004'),
 ('e0000000-0000-4000-8000-000000000005');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('t.a', public.create_deal_draft('Deal A', null, 'USD', 1000, 'Scope A')::text, true);
select set_config('t.pa', public.invite_deal_participant(current_setting('t.a')::uuid, 'e0000000-0000-4000-8000-000000000003', 'Participant A')::text, true);
select set_config('t.pa2', public.invite_deal_participant(current_setting('t.a')::uuid, 'e0000000-0000-4000-8000-000000000005', 'Participant A2')::text, true);
select public.propose_deal(current_setting('t.a')::uuid);
select set_config('t.a1', (select id::text from public.deal_offers where deal_id = current_setting('t.a')::uuid), true);

-- Invitation is validated and owner-only.
do $$
declare a uuid := current_setting('t.a')::uuid;
begin
  begin perform public.invite_deal_participant(a, 'e0000000-0000-4000-8000-000000000001', 'Self'); raise exception 'Owning team invited as participant';
  exception when invalid_parameter_value then null; end;
  begin perform public.invite_deal_participant(a, 'e0000000-0000-4000-8000-000000000005', 'Duplicate'); raise exception 'Duplicate participant';
  exception when object_not_in_prerequisite_state then null; end;
  begin perform public.invite_deal_participant(a, gen_random_uuid(), 'Ghost'); raise exception 'Unknown identity invited';
  exception when invalid_parameter_value then null; end;
  begin perform public.invite_deal_participant(a, 'e0000000-0000-4000-8000-000000000004', 'Bad role', 'owner'); raise exception 'Invalid role accepted';
  exception when invalid_parameter_value then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select set_config('t.b', public.create_deal_draft('Deal B', 'Other buyer', 'EUR', 2000, 'Scope B', 'Terms B')::text, true);
select set_config('t.pb', public.invite_deal_participant(current_setting('t.b')::uuid, 'e0000000-0000-4000-8000-000000000004', 'Participant B')::text, true);
select public.propose_deal(current_setting('t.b')::uuid);
select set_config('t.b1', (select id::text from public.deal_offers where deal_id = current_setting('t.b')::uuid), true);
select set_config('t.bterm', (select id::text from public.deal_terms where deal_id = current_setting('t.b')::uuid limit 1), true);

-- PA sees only deal A and can act on nothing in deal B.
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
declare a uuid := current_setting('t.a')::uuid; b uuid := current_setting('t.b')::uuid;
begin
  if not exists (select 1 from public.deals where id = a)
     or exists (select 1 from public.deals where id <> a)
     or exists (select 1 from public.deal_offers where deal_id <> a)
     or exists (select 1 from public.deal_terms where deal_id <> a)
     or exists (select 1 from public.deal_events where deal_id <> a)
     or exists (select 1 from public.deal_participants where deal_id <> a)
     or exists (select 1 from public.deal_decisions where deal_id <> a) then
    raise exception 'Participant of A reads outside A';
  end if;
  begin perform public.accept_deal_offer(current_setting('t.b1')::uuid, 1); raise exception 'Accepted another deal offer';
  exception when insufficient_privilege then null; end;
  begin perform public.create_deal_counteroffer(b, current_setting('t.b1')::uuid, 1, 1); raise exception 'Countered another deal';
  exception when insufficient_privilege then null; end;
  begin perform public.create_deal_counteroffer(a, current_setting('t.b1')::uuid, 1, 1); raise exception 'Countered with a foreign offer';
  exception when invalid_parameter_value then null; end;
  begin perform public.propose_deal(b); raise exception 'Proposed another deal';
  exception when insufficient_privilege then null; end;
  begin perform public.request_deal_decision(b, 'Foreign', null, null, 'e0000000-0000-4000-8000-000000000002'); raise exception 'Requested authority on another deal';
  exception when insufficient_privilege then null; end;
  begin perform public.invite_deal_participant(a, 'e0000000-0000-4000-8000-000000000004', 'Friend'); raise exception 'Participant invited';
  exception when insufficient_privilege then null; end;
  begin perform public.remove_deal_participant(current_setting('t.pa2')::uuid); raise exception 'Participant removed a peer';
  exception when insufficient_privilege then null; end;
  begin perform public.remove_deal_participant(current_setting('t.pb')::uuid); raise exception 'Participant removed a foreign participant';
  exception when insufficient_privilege then null; end;
end $$;

-- PB sees only deal B.
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
do $$
declare b uuid := current_setting('t.b')::uuid;
begin
  if not exists (select 1 from public.deals where id = b)
     or exists (select 1 from public.deals where id <> b)
     or exists (select 1 from public.deal_offers where deal_id <> b)
     or exists (select 1 from public.deal_terms where deal_id <> b)
     or exists (select 1 from public.deal_participants where deal_id <> b) then
    raise exception 'Participant of B reads outside B';
  end if;
end $$;

-- Owner of B cannot reach into A either.
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.deals where id = current_setting('t.a')::uuid) then raise exception 'Owner of B reads A'; end if;
  begin perform public.remove_deal_participant(current_setting('t.pa')::uuid); raise exception 'Foreign owner removed participant';
  exception when insufficient_privilege then null; end;
  begin perform public.request_deal_decision(current_setting('t.b')::uuid, 'Unassigned', null, null, null); raise exception 'Unassigned decision accepted';
  exception when invalid_parameter_value then null; end;
end $$;

-- Removal is immediate: same identity, next statement, no access.
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.remove_deal_participant(current_setting('t.pa')::uuid);
do $$ begin
  begin perform public.remove_deal_participant(current_setting('t.pa')::uuid); raise exception 'Removed twice';
  exception when object_not_in_prerequisite_state then null; end;
  if not exists (select 1 from public.deal_participants where id = current_setting('t.pa')::uuid and removed_at is not null)
     or not exists (select 1 from public.deal_events where object_id = current_setting('t.pa')::uuid and event_type = 'participant_removed' and visibility = 'internal') then
    raise exception 'Removal not recorded for the owning team';
  end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
declare a uuid := current_setting('t.a')::uuid;
begin
  if exists (select 1 from public.deals where id = a) or exists (select 1 from public.deal_offers where deal_id = a)
     or exists (select 1 from public.deal_terms where deal_id = a) or exists (select 1 from public.deal_events where deal_id = a)
     or exists (select 1 from public.deal_participants where deal_id = a) then
    raise exception 'Removed participant still reads the deal';
  end if;
  begin perform public.accept_deal_offer(current_setting('t.a1')::uuid, 1); raise exception 'Removed participant accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.create_deal_counteroffer(a, current_setting('t.a1')::uuid, 1, 900); raise exception 'Removed participant countered';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.deal_participants where id = current_setting('t.pa')::uuid) then
    raise exception 'Removed participant still listed to peers';
  end if;
  if not exists (select 1 from public.deals where id = current_setting('t.a')::uuid) then raise exception 'Remaining participant lost access'; end if;
end $$;
rollback;
