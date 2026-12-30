do $$
declare
  revoked_by timestamptz := (select committed_after from edge_conc_revoke.revocation);
  installation constant uuid := 'e7000000-0000-4000-8000-0000000000b1';
  v text;
begin
  if revoked_by is null or (select status from public.edge_installations where id = installation) <> 'revoked' then
    raise exception 'revocation did not happen';
  end if;
  if (select count(*) from edge_conc_revoke.steps) <> 175 then
    raise exception 'expected 175 requests, got %', (select count(*) from edge_conc_revoke.steps);
  end if;
  -- Nothing that started after the revocation committed may succeed.
  select string_agg(format('%s/%s', worker, n), ', ') into v from edge_conc_revoke.steps
  where (receive_started_at > revoked_by and receive_outcome = 'received')
     or (claim_started_at > revoked_by and claim_outcome = 'claimed')
     or (complete_started_at > revoked_by and complete_outcome = 'processed');
  if v is not null then raise exception 'steps succeeded after revocation: %', v; end if;
  -- No intake for this installation is left half-done, and side effects match state.
  select string_agg(j.interaction_id::text || ':' || j.state, ', ') into v
  from private.edge_intake_jobs j join public.interactions i on i.id = j.interaction_id
  where i.installation_id = installation
    and (j.state not in ('processed', 'failed_terminal', 'received')
      or (j.state = 'processed') <> exists (select 1 from public.intelligence_traces t where t.interaction_id = i.id)
      or (j.state = 'processed') <> exists (select 1 from public.human_reviews r where r.interaction_id = i.id)
      or (select count(*) from public.intelligence_traces t where t.interaction_id = i.id) > 1);
  if v is not null then raise exception 'inconsistent intake after revocation: %', v; end if;
  -- A received-but-unclaimed intake can only exist if its claim ran into the revocation;
  -- it must not be claimable any more.
  if exists (select 1 from private.edge_intake_jobs j join public.interactions i on i.id = j.interaction_id
             where i.installation_id = installation and j.state = 'received'
               and exists (select 1 from edge_conc_revoke.steps s where s.interaction_id = i.id and s.claim_outcome = 'claimed')) then
    raise exception 'claimed intake regressed to received';
  end if;
  if not exists (select 1 from edge_conc_revoke.steps where complete_outcome = 'processed') then
    raise exception 'race did not exercise processing before revocation';
  end if;
  if not exists (select 1 from edge_conc_revoke.steps where receive_outcome = 'installation_unavailable') then
    raise exception 'race did not exercise intake after revocation';
  end if;
end $$;
