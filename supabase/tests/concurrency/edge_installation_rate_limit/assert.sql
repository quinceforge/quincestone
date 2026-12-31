do $$
declare
  r record;
begin
  if (select count(*) from edge_conc_rate.results) <> 240 then
    raise exception 'expected 240 recorded quota calls, got %', (select count(*) from edge_conc_rate.results);
  end if;
  -- Per window (a run may straddle a window boundary), allowed = least(limit, attempts).
  for r in
    select installation_id, window_started_at, count(*) as attempts, count(*) filter (where allowed) as allowed,
      count(*) filter (where limited_scope = 'installation') as by_installation,
      count(*) filter (where limited_scope = 'client') as by_client
    from edge_conc_rate.results group by 1, 2
  loop
    if r.installation_id = 'e6000000-0000-4000-8000-0000000000b1'
      and (r.allowed <> least(40, r.attempts) or r.by_client <> 0) then
      raise exception 'installation-wide limit broken: % allowed of % attempts (% client-limited)', r.allowed, r.attempts, r.by_client;
    end if;
    if r.installation_id = 'e6000000-0000-4000-8000-0000000000b2'
      and (r.allowed <> least(25, r.attempts) or r.by_installation <> 0) then
      raise exception 'per-client limit broken: % allowed of % attempts', r.allowed, r.attempts;
    end if;
  end loop;
  -- The durable counters saw every attempt exactly once.
  if (select sum(request_count) from private.edge_installation_rate_windows
      where installation_id = 'e6000000-0000-4000-8000-0000000000b1') <> 120 then
    raise exception 'installation counter lost updates';
  end if;
  if (select sum(request_count) from private.edge_intake_rate_limits
      where installation_id = 'e6000000-0000-4000-8000-0000000000b2') <> 120 then
    raise exception 'client counter lost updates';
  end if;
end $$;
