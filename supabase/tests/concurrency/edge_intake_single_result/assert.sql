do $$
declare
  ws constant uuid := 'e4000000-0000-4000-8000-0000000000a1';
  iid uuid;
  n_interactions int; n_steps int; n_new int; n_claims int; n_traces int; n_reviews int; n_events int;
  job private.edge_intake_jobs%rowtype;
begin
  select count(*), min(id::text)::uuid into n_interactions, iid
  from public.interactions where workspace_id = ws and idempotency_key = 'concurrency-single-key-0001';
  select count(*), count(*) filter (where not duplicate), count(*) filter (where claim_token is not null)
  into n_steps, n_new, n_claims from edge_conc_single.steps;
  select * into job from private.edge_intake_jobs where interaction_id = iid;
  select count(*) into n_traces from public.intelligence_traces where interaction_id = iid;
  select count(*) into n_reviews from public.human_reviews where interaction_id = iid;
  select count(*) into n_events from public.events where aggregate_id = iid and event_type = 'edge.intake_processed';
  if n_steps <> 8 then raise exception 'expected 8 workers to receive, got %', n_steps; end if;
  if n_interactions <> 1 or n_new <> 1 then raise exception 'expected 1 interaction / 1 new receipt, got % / %', n_interactions, n_new; end if;
  if n_claims <> 1 then raise exception 'expected exactly 1 claim, got %', n_claims; end if;
  if job.state <> 'processed' or job.attempts <> 1 then raise exception 'job not processed once: % %', job.state, job.attempts; end if;
  if n_traces <> 1 or n_reviews <> 1 or n_events <> 1 then
    raise exception 'expected one trace/review/event, got %/%/%', n_traces, n_reviews, n_events;
  end if;
  if (select count(*) from public.customers) <> (select customers from edge_conc_single.baseline) then
    raise exception 'intake processing created customer records';
  end if;
end $$;
