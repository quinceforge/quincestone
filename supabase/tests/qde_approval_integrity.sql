-- Acceptance and approval integrity on a disposable database. Real roles, synthetic
-- fixtures, everything rolled back.
--   O owner (workspace owner)  A, B workspace admins  M plain workspace member
--   C counterparty             X unconnected identity
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values
 ('a0000000-0000-4000-8000-000000000001'), ('a0000000-0000-4000-8000-000000000002'),
 ('a0000000-0000-4000-8000-000000000003'), ('a0000000-0000-4000-8000-000000000004'),
 ('a0000000-0000-4000-8000-000000000005'), ('a0000000-0000-4000-8000-000000000006');
insert into public.workspaces(id, name, slug, created_by) values
 ('a0000000-0000-4000-8000-0000000000a1', 'QDE approval fixture', 'qde-approval-fixture', 'a0000000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id, user_id, role) values
 ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-000000000002', 'admin'),
 ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-000000000003', 'admin'),
 ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-000000000004', 'member');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('t.deal', public.create_deal_draft('Approval fixture', 'Synthetic buyer', 'USD', 10000, 'Scope', null, null, 'a0000000-0000-4000-8000-0000000000a1')::text, true);
select public.invite_deal_participant(current_setting('t.deal')::uuid, 'a0000000-0000-4000-8000-000000000005', 'Synthetic counterparty');
select set_config('t.v1', (select id::text from public.deal_offers where deal_id = current_setting('t.deal')::uuid and version = 1), true);

-- A draft cannot be accepted, even by an invited counterparty.
do $$
begin
  perform set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
  begin perform public.accept_deal_offer(current_setting('t.v1')::uuid, 1); raise exception 'Draft offer accepted';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.propose_deal(current_setting('t.deal')::uuid);

-- Acceptance requires the other side, the exact version, and an authorized identity.
do $$
declare v1 uuid := current_setting('t.v1')::uuid;
begin
  begin perform public.accept_deal_offer(v1, 1); raise exception 'Offer author accepted own offer';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
  begin perform public.accept_deal_offer(v1, 1); raise exception 'Same side accepted offer';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
  begin perform public.accept_deal_offer(v1, 1); raise exception 'Plain workspace member accepted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
  begin perform public.accept_deal_offer(v1, 1); raise exception 'Outsider accepted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
  begin perform public.accept_deal_offer(v1, 2); raise exception 'Wrong version accepted';
  exception when serialization_failure then null; end;
  begin perform public.accept_deal_offer(gen_random_uuid(), 1); raise exception 'Unknown offer accepted';
  exception when insufficient_privilege then null; end;
end $$;

-- Decision assignment: never self, never outside the owning team.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
declare d uuid := current_setting('t.deal')::uuid; v1 uuid := current_setting('t.v1')::uuid;
begin
  begin perform public.request_deal_decision(d, 'Self', v1, null, 'a0000000-0000-4000-8000-000000000001'); raise exception 'Self-assigned decision accepted';
  exception when insufficient_privilege then null; end;
  begin perform public.request_deal_decision(d, 'Counterparty', v1, null, 'a0000000-0000-4000-8000-000000000005'); raise exception 'Counterparty assigned internal authority';
  exception when insufficient_privilege then null; end;
  begin perform public.request_deal_decision(d, 'Member', v1, null, 'a0000000-0000-4000-8000-000000000004'); raise exception 'Plain member assigned authority';
  exception when insufficient_privilege then null; end;
  begin perform public.request_deal_decision(d, 'Nobody', v1, null, null); raise exception 'Unassigned decision accepted';
  exception when invalid_parameter_value then null; end;
end $$;
select set_config('t.dec1', public.request_deal_decision(current_setting('t.deal')::uuid, 'Approve v1', current_setting('t.v1')::uuid, null, 'a0000000-0000-4000-8000-000000000002')::text, true);

-- While authority is pending the deal is not acceptable, but the counterparty may counter;
-- that supersedes v1 and cancels the decision attached to it.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
do $$
begin
  begin perform public.accept_deal_offer(current_setting('t.v1')::uuid, 1); raise exception 'Accepted while awaiting approval';
  exception when object_not_in_prerequisite_state then null; end;
end $$;
select set_config('t.v2', public.create_deal_counteroffer(current_setting('t.deal')::uuid, current_setting('t.v1')::uuid, 1, 9000)::text, true);

reset role;
do $$
begin
  if (select status from public.deal_decisions where id = current_setting('t.dec1')::uuid) <> 'cancelled'
     or not exists (select 1 from public.deal_events where object_id = current_setting('t.dec1')::uuid and event_type = 'decision_cancelled' and visibility = 'internal')
     or (select status from public.deals where id = current_setting('t.deal')::uuid) <> 'negotiating' then
    raise exception 'Superseded offer kept its pending authority';
  end if;
end $$;
set local role authenticated;

-- A declined decision blocks acceptance of that offer.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('t.dec2', public.request_deal_decision(current_setting('t.deal')::uuid, 'Accept v2?', current_setting('t.v2')::uuid, null, 'a0000000-0000-4000-8000-000000000002')::text, true);
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select public.decide_deal_decision(current_setting('t.dec2')::uuid, 'declined', 'Price too low');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
begin
  if (select status from public.deals where id = current_setting('t.deal')::uuid) <> 'negotiating' then raise exception 'Resolved authority did not reopen negotiation'; end if;
  begin perform public.accept_deal_offer(current_setting('t.v2')::uuid, 2); raise exception 'Declined offer accepted';
  exception when object_not_in_prerequisite_state then null; end;
end $$;

-- The offer author can never approve their own offer.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select set_config('t.v3', public.create_deal_counteroffer(current_setting('t.deal')::uuid, current_setting('t.v2')::uuid, 2, 9500, null, 'Admin revision')::text, true);
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
begin
  begin perform public.request_deal_decision(current_setting('t.deal')::uuid, 'Approve own', current_setting('t.v3')::uuid, null, 'a0000000-0000-4000-8000-000000000002'); raise exception 'Offer author assigned to approve own offer';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('t.dec3', public.request_deal_decision(current_setting('t.deal')::uuid, 'Approve v3', current_setting('t.v3')::uuid, null, 'a0000000-0000-4000-8000-000000000003')::text, true);
do $$
begin
  perform set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
  begin perform public.decide_deal_decision(current_setting('t.dec3')::uuid, 'approved'); raise exception 'Unassigned admin decided';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select public.decide_deal_decision(current_setting('t.dec3')::uuid, 'approved');

-- Legacy rows assigned to their own requester remain undecidable.
reset role;
select set_config('t.legacy', 'a0000000-0000-4000-8000-0000000000c1', true);
insert into public.deal_decisions(id, deal_id, title, requested_by, decision_maker)
values (current_setting('t.legacy')::uuid, current_setting('t.deal')::uuid, 'Legacy self assignment',
        'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003');
set local role authenticated;
do $$
begin
  begin perform public.decide_deal_decision(current_setting('t.legacy')::uuid, 'approved'); raise exception 'Self-approval accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.deal_decisions set status = 'cancelled' where id = current_setting('t.legacy')::uuid;
set local role authenticated;

-- Counterparty accepts exactly the version it reviewed.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
do $$
begin
  begin perform public.accept_deal_offer(current_setting('t.v3')::uuid, 2); raise exception 'Stale version accepted';
  exception when serialization_failure then null; end;
  begin perform public.accept_deal_offer(current_setting('t.v2')::uuid, 2); raise exception 'Superseded offer accepted';
  exception when serialization_failure then null; end;
end $$;
select public.accept_deal_offer(current_setting('t.v3')::uuid, 3);
do $$
declare d uuid := current_setting('t.deal')::uuid;
begin
  if (select status from public.deal_offers where id = current_setting('t.v3')::uuid) <> 'accepted'
     or (select status from public.deals where id = d) <> 'ready_for_agreement'
     or (select value_minor from public.deals where id = d) <> 9500
     or (select count(*) from public.deal_events where deal_id = d and event_type = 'offer_accepted'
         and actor_id = 'a0000000-0000-4000-8000-000000000005' and visibility = 'shared') <> 1
     or not exists (select 1 from public.deal_events where deal_id = d and event_type = 'deal_status_changed' and to_value->>'status' = 'ready_for_agreement') then
    raise exception 'Acceptance not recorded consistently';
  end if;
  begin perform public.accept_deal_offer(current_setting('t.v3')::uuid, 3); raise exception 'Double acceptance';
  exception when object_not_in_prerequisite_state or serialization_failure then null; end;
  begin perform public.create_deal_counteroffer(d, current_setting('t.v3')::uuid, 3, 1); raise exception 'Counteroffer after acceptance';
  exception when object_not_in_prerequisite_state then null; end;
end $$;

-- Expired offers and expired deals cannot be accepted (trusted-server fixtures).
reset role;
insert into public.deals(id, title, status, creator_id, owner_id, currency, expires_at) values
 ('a0000000-0000-4000-8000-0000000000d1', 'Expired offer fixture', 'negotiating', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'USD', null),
 ('a0000000-0000-4000-8000-0000000000d2', 'Expired deal fixture', 'negotiating', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'USD', now() - interval '1 day');
insert into public.deal_offers(id, deal_id, version, status, proposed_by, proposer_side, value_minor, currency, expires_at) values
 ('a0000000-0000-4000-8000-0000000000e1', 'a0000000-0000-4000-8000-0000000000d1', 1, 'proposed', 'a0000000-0000-4000-8000-000000000001', 'owner', 100, 'USD', now() - interval '1 hour'),
 ('a0000000-0000-4000-8000-0000000000e2', 'a0000000-0000-4000-8000-0000000000d2', 1, 'proposed', 'a0000000-0000-4000-8000-000000000001', 'owner', 100, 'USD', null);
insert into public.deal_participants(deal_id, user_id, display_name, role) values
 ('a0000000-0000-4000-8000-0000000000d1', 'a0000000-0000-4000-8000-000000000005', 'Synthetic counterparty', 'counterparty'),
 ('a0000000-0000-4000-8000-0000000000d2', 'a0000000-0000-4000-8000-000000000005', 'Synthetic counterparty', 'counterparty');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
do $$
begin
  begin perform public.accept_deal_offer('a0000000-0000-4000-8000-0000000000e1', 1); raise exception 'Expired offer accepted';
  exception when object_not_in_prerequisite_state then null; end;
  begin perform public.accept_deal_offer('a0000000-0000-4000-8000-0000000000e2', 1); raise exception 'Offer on expired deal accepted';
  exception when object_not_in_prerequisite_state then null; end;
end $$;
rollback;
