-- Acceptance races counteroffers on the same open offer.
-- Four deals, each with v1 proposed by the owner. Odd workers (counterparty) accept v1@1;
-- even workers counter v1@1 (a counterparty colleague, or the workspace admin revising).
-- Each deal must end in exactly one outcome: v1 accepted and nothing else, or exactly one
-- counteroffer v2 superseding v1 and no acceptance. Every transition must be audited.
insert into auth.users(id) values
 ('b2000000-0000-4000-8000-000000000001'), ('b2000000-0000-4000-8000-000000000002'),
 ('b2000000-0000-4000-8000-000000000003'), ('b2000000-0000-4000-8000-000000000004');
insert into public.workspaces(id, name, slug, created_by) values
 ('b2000000-0000-4000-8000-0000000000a1', 'QDE race counteroffer', 'qde-race-counteroffer', 'b2000000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id, user_id, role) values
 ('b2000000-0000-4000-8000-0000000000a1', 'b2000000-0000-4000-8000-000000000002', 'admin');
set role authenticated;
do $$
declare i int; d uuid;
begin
  perform set_config('request.jwt.claims', '{"sub":"b2000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
  for i in 1..4 loop
    d := public.create_deal_draft('qde-race-accept-counter-' || i, null, 'USD', 10000, 'Race scope', null, null, 'b2000000-0000-4000-8000-0000000000a1');
    perform public.invite_deal_participant(d, 'b2000000-0000-4000-8000-000000000003', 'Counterparty');
    perform public.invite_deal_participant(d, 'b2000000-0000-4000-8000-000000000004', 'Counterparty colleague');
    perform public.propose_deal(d);
  end loop;
end $$;
reset role;
