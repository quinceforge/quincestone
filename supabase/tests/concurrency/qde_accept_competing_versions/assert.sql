do $$
declare d record; n int;
begin
  for d in select id, title, status, value_minor from public.deals where title like 'qde-race-competing-versions-%' loop
    select count(*) into n from public.deal_offers where deal_id = d.id and status = 'accepted';
    if n <> 1 then raise exception '%: expected exactly 1 accepted offer, found %', d.title, n; end if;
    if not exists (select 1 from public.deal_offers where deal_id = d.id and status = 'accepted' and version = 2) then
      raise exception '%: a stale version was accepted', d.title;
    end if;
    if (select status from public.deal_offers where deal_id = d.id and version = 1) <> 'superseded' then
      raise exception '%: v1 left its superseded state', d.title;
    end if;
    if d.status <> 'ready_for_agreement' or d.value_minor <> 12000 then
      raise exception '%: deal state % / % inconsistent with accepted v2', d.title, d.status, d.value_minor;
    end if;
    if (select count(*) from public.deal_events where deal_id = d.id and event_type = 'offer_accepted') <> 1
       or (select count(*) from public.deal_events where deal_id = d.id and event_type = 'deal_status_changed'
           and to_value->>'status' = 'ready_for_agreement') <> 1 then
      raise exception '%: acceptance audit is not exactly once', d.title;
    end if;
  end loop;
  if (select count(*) from public.deals where title like 'qde-race-competing-versions-%') <> 4 then
    raise exception 'race fixtures missing';
  end if;
end $$;
