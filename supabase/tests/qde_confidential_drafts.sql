-- Draft and internal-note confidentiality on a disposable database. Real roles,
-- synthetic fixtures, everything rolled back.
--   O owner (workspace owner)  A workspace admin  M plain workspace member
--   C, C2 counterparties       V observer with an internal participant record
--   X unconnected identity     anon
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values
 ('d0000000-0000-4000-8000-000000000001'), ('d0000000-0000-4000-8000-000000000002'),
 ('d0000000-0000-4000-8000-000000000003'), ('d0000000-0000-4000-8000-000000000004'),
 ('d0000000-0000-4000-8000-000000000005'), ('d0000000-0000-4000-8000-000000000006'),
 ('d0000000-0000-4000-8000-000000000007');
insert into public.workspaces(id, name, slug, created_by) values
 ('d0000000-0000-4000-8000-0000000000a1', 'QDE confidentiality fixture', 'qde-confidentiality-fixture', 'd0000000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id, user_id, role) values
 ('d0000000-0000-4000-8000-0000000000a1', 'd0000000-0000-4000-8000-000000000002', 'admin'),
 ('d0000000-0000-4000-8000-0000000000a1', 'd0000000-0000-4000-8000-000000000003', 'member');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('t.deal', public.create_deal_draft('Confidential fixture', 'Synthetic buyer', 'USD', 50000, 'Shared scope', null, null, 'd0000000-0000-4000-8000-0000000000a1')::text, true);
select set_config('t.pc', public.invite_deal_participant(current_setting('t.deal')::uuid, 'd0000000-0000-4000-8000-000000000004', 'Counterparty one')::text, true);
select set_config('t.pc2', public.invite_deal_participant(current_setting('t.deal')::uuid, 'd0000000-0000-4000-8000-000000000005', 'Counterparty two')::text, true);
select public.invite_deal_participant(current_setting('t.deal')::uuid, 'd0000000-0000-4000-8000-000000000006', 'Internal observer', 'observer', 'internal');

-- Internal note and participant-private terms (trusted-server fixtures).
reset role;
insert into public.deal_terms(deal_id, kind, label, visibility, participant_id, value) values
 (current_setting('t.deal')::uuid, 'price', 'Walk-away price', 'internal', null, '{"text":"internal"}'),
 (current_setting('t.deal')::uuid, 'custom', 'Rebate for one', 'private', current_setting('t.pc')::uuid, '{"text":"one"}'),
 (current_setting('t.deal')::uuid, 'custom', 'Rebate for two', 'private', current_setting('t.pc2')::uuid, '{"text":"two"}');
do $$ begin
  begin
    insert into public.deal_terms(deal_id, kind, label, visibility) values (current_setting('t.deal')::uuid, 'custom', 'Orphan private', 'private');
    raise exception 'Private term without participant accepted';
  exception when check_violation then null; end;
end $$;

-- anon has no path at all.
set local role anon;
do $$ begin
  begin perform 1 from public.deals; raise exception 'anon read deals';
  exception when insufficient_privilege then null; end;
  begin perform public.propose_deal(current_setting('t.deal')::uuid); raise exception 'anon executed a command';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role authenticated;
-- While draft: invited participants, plain members and outsiders see nothing.
do $$
declare d uuid := current_setting('t.deal')::uuid; u text; n bigint;
begin
  foreach u in array array['d0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000006',
                           'd0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000007'] loop
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    select (select count(*) from public.deals where id = d) + (select count(*) from public.deal_offers where deal_id = d)
         + (select count(*) from public.deal_terms where deal_id = d) + (select count(*) from public.deal_events where deal_id = d)
         + (select count(*) from public.deal_participants where deal_id = d) + (select count(*) from public.deal_decisions where deal_id = d)
      into n;
    if n <> 0 then raise exception 'Draft leaked % rows to %', n, u; end if;
  end loop;
  -- The workspace admin sees the full draft, including internal notes.
  perform set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
  if not exists (select 1 from public.deals where id = d and status = 'draft')
     or not exists (select 1 from public.deal_terms where deal_id = d and visibility = 'internal')
     or (select count(*) from public.deal_terms where deal_id = d and visibility = 'private') <> 2
     or not exists (select 1 from public.deal_events where deal_id = d and event_type = 'deal_created')
     or (select count(*) from public.deal_participants where deal_id = d) <> 3 then
    raise exception 'Owning team cannot read its draft';
  end if;
end $$;

-- Internal authority on a draft keeps it a draft and blocks proposal until resolved.
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('t.dec', public.request_deal_decision(current_setting('t.deal')::uuid, 'Approve opening price', null, null, 'd0000000-0000-4000-8000-000000000002', 'Margin check')::text, true);
do $$ begin
  if (select status from public.deals where id = current_setting('t.deal')::uuid) <> 'draft' then raise exception 'Decision request published the draft'; end if;
  begin perform public.propose_deal(current_setting('t.deal')::uuid); raise exception 'Proposed with open authority';
  exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select public.decide_deal_decision(current_setting('t.dec')::uuid, 'approved', 'Margin fine');
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$ begin
  begin perform public.propose_deal(current_setting('t.deal')::uuid); raise exception 'Plain member proposed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.propose_deal(current_setting('t.deal')::uuid);

-- After proposal: counterparties see shared state and their own private terms only.
do $$
declare d uuid := current_setting('t.deal')::uuid;
begin
  perform set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  if not exists (select 1 from public.deals where id = d and status = 'proposed')
     or not exists (select 1 from public.deal_offers where deal_id = d and version = 1 and status = 'proposed')
     or exists (select 1 from public.deal_offers where deal_id = d and status = 'draft')
     or not exists (select 1 from public.deal_terms where deal_id = d and label = 'Scope' and visibility = 'shared')
     or exists (select 1 from public.deal_terms where deal_id = d and visibility = 'internal')
     or not exists (select 1 from public.deal_terms where deal_id = d and label = 'Rebate for one')
     or exists (select 1 from public.deal_terms where deal_id = d and label = 'Rebate for two')
     or exists (select 1 from public.deal_events where deal_id = d and visibility = 'internal')
     or exists (select 1 from public.deal_events where deal_id = d and event_type in ('deal_created','decision_requested','decision_recorded','participant_invited'))
     or not exists (select 1 from public.deal_events where deal_id = d and event_type = 'offer_proposed')
     or exists (select 1 from public.deal_decisions where deal_id = d)
     or (select count(*) from public.deal_participants where deal_id = d) <> 2
     or exists (select 1 from public.deal_participants where deal_id = d and visibility = 'internal') then
    raise exception 'Counterparty one sees confidential state';
  end if;
  perform set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
  if not exists (select 1 from public.deal_terms where deal_id = d and label = 'Rebate for two')
     or exists (select 1 from public.deal_terms where deal_id = d and label = 'Rebate for one') then
    raise exception 'Private terms crossed between participants';
  end if;
  -- The internal observer reads shared state but never the internal note.
  perform set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
  if not exists (select 1 from public.deals where id = d)
     or exists (select 1 from public.deal_terms where deal_id = d and visibility in ('internal','private')) then
    raise exception 'Observer visibility wrong';
  end if;
  -- Plain workspace member and outsider still see nothing.
  perform set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  if exists (select 1 from public.deals where id = d) or exists (select 1 from public.deal_terms where deal_id = d) then
    raise exception 'Plain workspace member sees deal';
  end if;
  perform set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-000000000007","role":"authenticated"}', true);
  if exists (select 1 from public.deals where id = d) then raise exception 'Outsider sees deal'; end if;
end $$;
rollback;
