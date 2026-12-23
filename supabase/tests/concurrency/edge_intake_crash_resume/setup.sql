-- A worker received and claimed an Edge intake, then crashed before completing (its
-- lease has expired). Eight sessions then retry the same request concurrently. Exactly
-- one may resume it (attempt 2); the result must not be duplicated.
insert into auth.users (id, email) values ('e5000000-0000-4000-8000-000000000001', 'edge-concurrency-resume@example.invalid');
insert into public.workspaces (id, name, slug, created_by)
values ('e5000000-0000-4000-8000-0000000000a1', 'Edge edge-concurrency-resume', 'edge-concurrency-resume', 'e5000000-0000-4000-8000-000000000001');
insert into public.edge_installations (id, workspace_id, name, allowed_origins, created_by)
values ('e5000000-0000-4000-8000-0000000000b1', 'e5000000-0000-4000-8000-0000000000a1', 'Website',
        array['https://business.example'], 'e5000000-0000-4000-8000-000000000001');
create schema edge_conc_resume;
create table edge_conc_resume.baseline as select (select count(*) from public.customers) as customers;

create table edge_conc_resume.steps (
  worker int primary key,
  interaction_id uuid,
  duplicate boolean,
  claim_token uuid,
  claim_state text,
  completed_state text
);

-- Each helper is one Edge function RPC call, run by the worker as its own transaction.
create function edge_conc_resume.receive(w int) returns void language plpgsql as $$
declare r record;
begin
  select * into r from public.edge_intake_receive('e5000000-0000-4000-8000-0000000000a1', 'concurrency-resume-key-0001', 'edge_installation',
    'Please quote a roof repair this week', 'e5000000-0000-4000-8000-0000000000b1', 'concurrency-session-0001', null);
  insert into edge_conc_resume.steps (worker, interaction_id, duplicate) values (w, r.interaction_id, r.duplicate);
end $$;

create function edge_conc_resume.claim(w int) returns void language plpgsql as $$
declare c record;
begin
  select * into c from public.edge_intake_claim((select interaction_id from edge_conc_resume.steps where worker = w), 'e5000000-0000-4000-8000-0000000000a1', 60);
  update edge_conc_resume.steps set claim_token = c.claim_token, claim_state = c.state where worker = w;
end $$;

create function edge_conc_resume.complete(w int) returns void language plpgsql as $$
declare s edge_conc_resume.steps%rowtype; r record;
begin
  select * into s from edge_conc_resume.steps where worker = w;
  if s.claim_token is null then return; end if;
  -- Hold the claim briefly so racing sessions observe a live lease, as a real worker would.
  perform pg_sleep(0.05);
  select * into r from public.edge_intake_complete(s.interaction_id, s.claim_token, 'escalated',
    jsonb_build_object('execution_version', 'edge-workspace-5', 'intent', jsonb_build_object('primary', 'quote_request'),
      'outcome', jsonb_build_object('status', 'ready_for_review'), 'worker', w),
    '{"priority":"normal","reason":"Quote requires review","proposed_action":{"kind":"human_review"}}'::jsonb);
  update edge_conc_resume.steps set completed_state = r.state where worker = w;
end $$;

grant usage on schema edge_conc_resume to service_role;
grant select, insert, update on edge_conc_resume.steps to service_role;
grant execute on all functions in schema edge_conc_resume to service_role;

create table edge_conc_resume.crashed as
select r.interaction_id, c.claim_token
from public.edge_intake_receive('e5000000-0000-4000-8000-0000000000a1', 'concurrency-resume-key-0001', 'edge_installation',
  'Please quote a roof repair this week', 'e5000000-0000-4000-8000-0000000000b1', 'concurrency-session-0001', null) r
cross join lateral public.edge_intake_claim(r.interaction_id, 'e5000000-0000-4000-8000-0000000000a1', 60) c;
update private.edge_intake_jobs set lease_expires_at = now() - interval '1 second'
where interaction_id = (select interaction_id from edge_conc_resume.crashed);
