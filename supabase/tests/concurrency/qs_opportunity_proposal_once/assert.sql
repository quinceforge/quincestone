do $$
begin
 if (select count(*) from public.deals where workspace_id='af610000-0000-4000-8000-0000000000a1')<>1 or
 (select count(*) from public.events where aggregate_id='af610000-0000-4000-8000-0000000000d1' and event_type='opportunity_proposal_prepared')<>1 or
 not exists(select 1 from public.business_opportunities o join public.deals d on d.id=o.deal_id and d.workspace_id=o.workspace_id where o.id='af610000-0000-4000-8000-0000000000d1' and o.stage='proposal' and o.version=3 and d.status='draft') then
  raise exception 'Concurrent proposal transaction failed';
 end if;
end;
$$;
