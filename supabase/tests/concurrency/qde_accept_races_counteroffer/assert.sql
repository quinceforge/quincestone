do $$
declare d record; n_offers int; n_acc int; v1 record; v2 record; accepted int := 0; countered int := 0;
begin
  for d in select id, title, status from public.deals where title like 'qde-race-accept-counter-%' loop
    select count(*) into n_offers from public.deal_offers where deal_id = d.id;
    select count(*) into n_acc from public.deal_offers where deal_id = d.id and status = 'accepted';
    select * into v1 from public.deal_offers where deal_id = d.id and version = 1;
    if n_acc = 1 then
      accepted := accepted + 1;
      if n_offers <> 1 or v1.status <> 'accepted' or d.status <> 'ready_for_agreement' then
        raise exception '%: acceptance coexists with another outcome (offers %, v1 %, deal %)', d.title, n_offers, v1.status, d.status;
      end if;
      if exists (select 1 from public.deal_events where deal_id = d.id and event_type = 'offer_superseded')
         or (select count(*) from public.deal_events where deal_id = d.id and event_type = 'offer_accepted') <> 1 then
        raise exception '%: audit disagrees with acceptance outcome', d.title;
      end if;
    elsif n_acc = 0 then
      countered := countered + 1;
      select * into v2 from public.deal_offers where deal_id = d.id and version = 2;
      if n_offers <> 2 or v2.id is null or v1.status <> 'superseded' or v1.superseded_by <> v2.id
         or v2.status <> 'counteroffer' or v2.counters_offer_id <> v1.id or d.status <> 'negotiating' then
        raise exception '%: counteroffer outcome inconsistent (offers %, v1 %, deal %)', d.title, n_offers, v1.status, d.status;
      end if;
      if (select count(*) from public.deal_events where deal_id = d.id and event_type = 'offer_superseded') <> 1
         or exists (select 1 from public.deal_events where deal_id = d.id and event_type = 'offer_accepted') then
        raise exception '%: audit disagrees with counteroffer outcome', d.title;
      end if;
    else
      raise exception '%: % accepted offers', d.title, n_acc;
    end if;
    if (select count(*) from public.deal_events where deal_id = d.id and event_type = 'offer_created') <> n_offers then
      raise exception '%: an offer exists without its creation event', d.title;
    end if;
  end loop;
  if accepted + countered <> 4 then raise exception 'race fixtures missing'; end if;
  raise notice 'accept-vs-counteroffer outcomes: % accepted, % countered', accepted, countered;
end $$;
