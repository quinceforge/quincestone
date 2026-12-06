-- Eight sessions accept different versions of the same negotiation at once.
-- Four deals, each: v1 proposed by the owner, superseded by counterparty counteroffer v2.
-- Odd workers (a second counterparty who still sees v1) accept v1@1; even workers
-- (owner and workspace admin) accept v2@2. Exactly one acceptance, of v2, may survive.
insert into auth.users(id) values
 ('b1000000-0000-4000-8000-000000000001'), ('b1000000-0000-4000-8000-000000000002'),
 ('b1000000-0000-4000-8000-000000000003'), ('b1000000-0000-4000-8000-000000000004');
insert into public.workspaces(id, name, slug, created_by) values
 ('b1000000-0000-4000-8000-0000000000a1', 'QDE race versions', 'qde-race-versions', 'b1000000-0000-4000-8000-000000000001');
insert into public.workspace_members(workspace_id, user_id, role) values
 ('b1000000-0000-4000-8000-0000000000a1', 'b1000000-0000-4000-8000-000000000002', 'admin');
set role authenticated;
do $$
declare i int; d uuid; v1 uuid;
begin
  for i in 1..4 loop
    perform set_config('request.jwt.claims', '{"sub":"b1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
    d := public.create_deal_draft('qde-race-competing-versions-' || i, null, 'USD', 10000, 'Race scope', null, null, 'b1000000-0000-4000-8000-0000000000a1');
    perform public.invite_deal_participant(d, 'b1000000-0000-4000-8000-000000000003', 'Counterparty');
    perform public.invite_deal_participant(d, 'b1000000-0000-4000-8000-000000000004', 'Counterparty colleague');
    perform public.propose_deal(d);
    select id into v1 from public.deal_offers where deal_id = d and version = 1;
    perform set_config('request.jwt.claims', '{"sub":"b1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
    perform public.create_deal_counteroffer(d, v1, 1, 12000);
  end loop;
end $$;
reset role;
