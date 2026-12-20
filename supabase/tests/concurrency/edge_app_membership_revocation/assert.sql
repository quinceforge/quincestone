do $$
begin
 if (select count(*) from edge_app_race.proofs) <> 3
 or exists(select 1 from public.workspace_members where workspace_id='e6200000-0000-4000-8000-0000000000a1'
 and user_id in ('e6200000-0000-4000-8000-000000000002','e6200000-0000-4000-8000-000000000003'))
 or (select count(*) from public.interactions where workspace_id='e6200000-0000-4000-8000-0000000000a1') <> 1
 or not exists(select 1 from public.interactions i join private.edge_intake_jobs j on j.interaction_id=i.id
 where i.workspace_id='e6200000-0000-4000-8000-0000000000a1' and i.idempotency_key='actor-race-first-key' and j.state='received') then
 raise exception 'actor receipt/revocation ordering proof failed';
 end if;
end $$;
