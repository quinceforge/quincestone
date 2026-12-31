do $$
declare
  iid uuid := (select interaction_id from edge_conc_resume.crashed);
  n_steps int; n_dup int; n_claims int; n_traces int; n_reviews int;
  job private.edge_intake_jobs%rowtype;
begin
  select count(*), count(*) filter (where duplicate), count(*) filter (where claim_token is not null)
  into n_steps, n_dup, n_claims from edge_conc_resume.steps;
  select * into job from private.edge_intake_jobs where interaction_id = iid;
  select count(*) into n_traces from public.intelligence_traces where interaction_id = iid;
  select count(*) into n_reviews from public.human_reviews where interaction_id = iid;
  if n_steps <> 8 or n_dup <> 8 then raise exception 'every retry must replay the crashed intake: % / %', n_steps, n_dup; end if;
  if exists (select 1 from edge_conc_resume.steps where interaction_id <> iid) then raise exception 'a retry created a new interaction'; end if;
  if n_claims <> 1 then raise exception 'expected exactly 1 resumed claim, got %', n_claims; end if;
  if exists (select 1 from edge_conc_resume.steps s join edge_conc_resume.crashed c on s.claim_token = c.claim_token) then
    raise exception 'the crashed claim token was reissued';
  end if;
  if job.state <> 'processed' or job.attempts <> 2 then raise exception 'expected processed on attempt 2, got % %', job.state, job.attempts; end if;
  if n_traces <> 1 or n_reviews <> 1 then raise exception 'expected one trace/review, got %/%', n_traces, n_reviews; end if;
  if (select count(*) from public.interactions where idempotency_key = 'concurrency-resume-key-0001') <> 1 then raise exception 'duplicate interaction'; end if;
end $$;
