-- Counteroffer integrity on a disposable database. Real roles, synthetic fixtures,
-- everything rolled back.
--   O owner (workspace owner)  A workspace admin  M plain workspace member
--   C counterparty             V observer         X unconnected identity
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values
 ('c0000000-0000-4000-8000-000000000001'), ('c0000000-0000-4000-8000-000000000002'),
 ('c0000000-0000-4000-8000-000000000003'), ('c0000000-0000-4000-8000-000000000004'),
 ('c0000000-0000-4000-8000-000000000005'), ('c0000000-0000-4000-8000-000000000006');
insert into public.workspaces(id, name, slug, created_by) values
 ('c0000000-0000-4000-8000-0000000000a1', 'QDE counteroffer fixture', 'qde-counteroffer-fixture', 'c0000000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id, user_id, role) values
 ('c0000000-0000-4000-8000-0000000000a1', 'c0000000-0000-4000-8000-000000000002', 'admin'),
 ('c0000000-0000-4000-8000-0000000000a1', 'c0000000-0000-4000-8000-000000000003', 'member');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('t.deal', public.create_deal_draft('Counteroffer fixture', 'Synthetic buyer', 'USD', 10000, 'Scope', null, null, 'c0000000-0000-4000-8000-0000000000a1')::text, true);
select set_config('t.other', public.create_deal_draft('Other fixture', null, 'USD', 5000, null, null, null, 'c0000000-0000-4000-8000-0000000000a1')::text, true);
select public.invite_deal_participant(current_setting('t.deal')::uuid, 'c0000000-0000-4000-8000-000000000004', 'Synthetic counterparty');
select public.invite_deal_participant(current_setting('t.deal')::uuid, 'c0000000-0000-4000-8000-000000000005', 'Synthetic observer', 'observer');

-- A draft is not negotiable, even by its owner.
do $$
declare d uuid := current_setting('t.deal')::uuid; v1 uuid;
begin
  select id into v1 from public.deal_offers where deal_id = d and version = 1;
  begin
    perform public.create_deal_counteroffer(d, v1, 1, 11000);
    raise exception 'Counteroffer on a draft accepted';
  exception when object_not_in_prerequisite_state then null;
  end;
end $$;

select public.propose_deal(current_setting('t.deal')::uuid);
select public.propose_deal(current_setting('t.other')::uuid);
select set_config('t.v1', (select id::text from public.deal_offers where deal_id = current_setting('t.deal')::uuid and version = 1), true);
select set_config('t.other_offer', (select id::text from public.deal_offers where deal_id = current_setting('t.other')::uuid), true);

-- Counterparty: every malformed or stale counteroffer is refused.
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
do $$
declare d uuid := current_setting('t.deal')::uuid; v1 uuid := current_setting('t.v1')::uuid;
begin
  if (select status from public.deal_offers where id = v1) <> 'proposed' then raise exception 'Proposed offer not visible to counterparty'; end if;
  begin perform public.create_deal_counteroffer(d, null, null, 12000); raise exception 'Unanchored counteroffer accepted';
  exception when serialization_failure then null; end;
  begin perform public.create_deal_counteroffer(d, v1, 2, 12000); raise exception 'Wrong version accepted';
  exception when serialization_failure then null; end;
  begin perform public.create_deal_counteroffer(d, current_setting('t.other_offer')::uuid, 1, 12000); raise exception 'Cross-deal counteroffer accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.create_deal_counteroffer(d, v1, 1, 12000, 'EUR'); raise exception 'Currency switch accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.create_deal_counteroffer(d, v1, 1, 12000, 'US'); raise exception 'Malformed currency accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.create_deal_counteroffer(d, v1, 1, -1); raise exception 'Negative amount accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.create_deal_counteroffer(d, v1, 1, 1000000000000000); raise exception 'Out-of-range amount accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.create_deal_counteroffer(d, v1, 1, 12000, null, null, now() - interval '1 minute'); raise exception 'Past expiry accepted';
  exception when invalid_parameter_value then null; end;
  if (select count(*) from public.deal_offers where deal_id = d) <> 1 then raise exception 'Refused counteroffer left a row'; end if;
end $$;

-- Valid counteroffer supersedes v1 atomically, with lineage and audit.
select set_config('t.v2', public.create_deal_counteroffer(current_setting('t.deal')::uuid, current_setting('t.v1')::uuid, 1, 12000, 'usd', 'Counter A')::text, true);
do $$
declare d uuid := current_setting('t.deal')::uuid; v1 uuid := current_setting('t.v1')::uuid; v2 uuid := current_setting('t.v2')::uuid;
begin
  if not exists (select 1 from public.deal_offers where id = v1 and status = 'superseded' and superseded_by = v2)
     or not exists (select 1 from public.deal_offers where id = v2 and version = 2 and status = 'counteroffer'
                    and counters_offer_id = v1 and proposer_side = 'counterparty' and currency = 'USD' and value_minor = 12000)
     or (select status from public.deals where id = d) <> 'negotiating' then
    raise exception 'Counteroffer did not supersede atomically';
  end if;
end $$;

-- Observer, plain workspace member and outsider cannot negotiate.
do $$
declare d uuid := current_setting('t.deal')::uuid; v2 uuid := current_setting('t.v2')::uuid;
begin
  perform set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
  begin perform public.create_deal_counteroffer(d, v2, 2, 1); raise exception 'Observer countered';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  begin perform public.create_deal_counteroffer(d, v2, 2, 1); raise exception 'Plain workspace member countered';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-000000000006","role":"authenticated"}', true);
  begin perform public.create_deal_counteroffer(d, v2, 2, 1); raise exception 'Outsider countered';
  exception when insufficient_privilege then null; end;
end $$;

-- Owner side: stale view refused; current view accepted; amount inherits when omitted.
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
do $$
declare d uuid := current_setting('t.deal')::uuid;
begin
  begin perform public.create_deal_counteroffer(d, current_setting('t.v1')::uuid, 1, 11000); raise exception 'Stale owner counteroffer accepted';
  exception when serialization_failure then null; end;
end $$;
select set_config('t.v3', public.create_deal_counteroffer(current_setting('t.deal')::uuid, current_setting('t.v2')::uuid, 2, null, null, 'Same price, revised scope')::text, true);
do $$
declare d uuid := current_setting('t.deal')::uuid; v3 uuid := current_setting('t.v3')::uuid;
begin
  if not exists (select 1 from public.deal_offers where id = v3 and version = 3 and value_minor = 12000 and proposer_side = 'owner')
     or (select count(*) from public.deal_offers where deal_id = d and status in ('draft','proposed','counteroffer','acceptable_pending_approval')) <> 1
     or (select array_agg(version order by version) from public.deal_offers where deal_id = d) <> array[1,2,3]
     or (select counters_offer_id from public.deal_offers where id = v3) <> current_setting('t.v2')::uuid then
    raise exception 'Version monotonicity or single open offer violated';
  end if;
  -- Every transition was audited.
  if (select count(*) from public.deal_events where deal_id = d and event_type = 'offer_created') <> 3
     or (select count(*) from public.deal_events where deal_id = d and event_type = 'offer_superseded') <> 2
     or not exists (select 1 from public.deal_events where deal_id = d and event_type = 'offer_superseded'
                    and object_id = current_setting('t.v1')::uuid and metadata->>'replacement_offer_id' = current_setting('t.v2')
                    and actor_id = 'c0000000-0000-4000-8000-000000000004')
     or not exists (select 1 from public.deal_events where deal_id = d and event_type = 'offer_proposed' and visibility = 'shared')
     or not exists (select 1 from public.deal_events where deal_id = d and event_type = 'deal_status_changed'
                    and from_value->>'status' = 'proposed' and to_value->>'status' = 'negotiating') then
    raise exception 'Offer transition audit incomplete';
  end if;
end $$;

-- Database guards hold even for trusted server writes.
reset role;
do $$
declare d uuid := current_setting('t.deal')::uuid; v2 uuid := current_setting('t.v2')::uuid; v3 uuid := current_setting('t.v3')::uuid;
begin
  begin update public.deal_offers set value_minor = 1 where id = v3; raise exception 'Offer amount mutated in place';
  exception when check_violation then null; end;
  begin update public.deal_offers set status = 'counteroffer' where id = v2; raise exception 'Superseded offer reopened';
  exception when check_violation then null; end;
  begin insert into public.deal_offers(deal_id, version, status, proposer_side) values (d, 2, 'counteroffer', 'owner'); raise exception 'Non-monotonic version accepted';
  exception when check_violation then null; end;
  begin insert into public.deal_offers(deal_id, version, status, proposer_side) values (d, 9, 'counteroffer', 'owner'); raise exception 'Second open offer accepted';
  exception when unique_violation then null; end;
  begin insert into public.deal_offers(deal_id, version, status, proposer_side, counters_offer_id) values (d, 9, 'counteroffer', 'owner', v3); raise exception 'Counteroffer without supersession accepted';
  exception when check_violation then null; end;
  begin insert into public.deal_offers(deal_id, version, status, proposer_side, counters_offer_id) values (current_setting('t.other')::uuid, 9, 'counteroffer', 'owner', v3); raise exception 'Cross-deal lineage accepted';
  exception when foreign_key_violation or check_violation then null; end;
  begin update public.deal_events set event_type = 'forged' where deal_id = d; raise exception 'Audit row updated';
  exception when check_violation then null; end;
  begin delete from public.deal_events where deal_id = d; raise exception 'Audit row deleted';
  exception when check_violation then null; end;
  begin update public.deals set status = 'agreed' where id = d; raise exception 'Agreement without accepted offer';
  exception when check_violation then null; end;
  begin update public.deals set status = 'draft' where id = d; raise exception 'Deal returned to draft';
  exception when check_violation then null; end;
end $$;

-- Deleting a deal (trusted path only) still cascades through the append-only audit.
delete from public.deals where id = current_setting('t.other')::uuid;
do $$ begin
  if exists (select 1 from public.deal_events where deal_id = current_setting('t.other')::uuid) then raise exception 'Cascade left audit rows'; end if;
end $$;
rollback;
