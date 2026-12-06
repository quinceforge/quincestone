-- Revocation race. Worker 1 waits until some intakes have been processed, then revokes
-- the installation. Workers 2-8 keep submitting new requests, each request as three
-- transactions (receive, claim, complete) exactly like the gateway. Any step that starts
-- after the revocation committed must not produce a receipt, claim or processed result,
-- and no partially processed intake may remain.
insert into auth.users (id, email) values ('e7000000-0000-4000-8000-000000000001', 'edge-concurrency-revoke@example.invalid');
insert into public.workspaces (id, name, slug, created_by)
values ('e7000000-0000-4000-8000-0000000000a1', 'Edge concurrency revoke', 'edge-concurrency-revoke', 'e7000000-0000-4000-8000-000000000001');
insert into public.edge_installations (id, workspace_id, name, allowed_origins, created_by)
values ('e7000000-0000-4000-8000-0000000000b1', 'e7000000-0000-4000-8000-0000000000a1', 'Website',
        array['https://business.example'], 'e7000000-0000-4000-8000-000000000001');

create schema edge_conc_revoke;
create table edge_conc_revoke.steps (
  worker int not null,
  n int not null,
  interaction_id uuid,
  receive_started_at timestamptz,
  receive_outcome text,
  claim_token uuid,
  claim_started_at timestamptz,
  claim_outcome text,
  complete_started_at timestamptz,
  complete_outcome text,
  primary key (worker, n)
);
create table edge_conc_revoke.revocation (committed_after timestamptz not null);

create function edge_conc_revoke.receive(w int, n int) returns void language plpgsql as $$
declare r record; started timestamptz := clock_timestamp();
begin
  begin
    select * into r from public.edge_intake_receive('e7000000-0000-4000-8000-0000000000a1',
      format('revocation-race-%s-%s-key', w, n), 'edge_installation', 'Please book an inspection',
      'e7000000-0000-4000-8000-0000000000b1', null, null);
    insert into edge_conc_revoke.steps (worker, n, interaction_id, receive_started_at, receive_outcome)
    values (w, n, r.interaction_id, started, 'received');
  exception when sqlstate 'QE410' then
    insert into edge_conc_revoke.steps (worker, n, receive_started_at, receive_outcome) values (w, n, started, 'installation_unavailable');
  end;
end $$;

create function edge_conc_revoke.claim(w int, n int) returns void language plpgsql as $$
declare s edge_conc_revoke.steps%rowtype; c record; started timestamptz := clock_timestamp();
begin
  select * into s from edge_conc_revoke.steps where worker = w and steps.n = claim.n;
  if s.interaction_id is null then return; end if;
  select * into c from public.edge_intake_claim(s.interaction_id, 'e7000000-0000-4000-8000-0000000000a1', 60);
  update edge_conc_revoke.steps set claim_token = c.claim_token, claim_started_at = started,
    claim_outcome = case when c.claim_token is null then c.state else 'claimed' end
  where worker = w and steps.n = claim.n;
end $$;

create function edge_conc_revoke.complete(w int, n int) returns void language plpgsql as $$
declare s edge_conc_revoke.steps%rowtype; r record; started timestamptz := clock_timestamp();
begin
  select * into s from edge_conc_revoke.steps where worker = w and steps.n = complete.n;
  if s.claim_token is null then return; end if;
  select * into r from public.edge_intake_complete(s.interaction_id, s.claim_token, 'escalated',
    '{"execution_version":"edge-workspace-5","intent":{"primary":"booking_request"}}'::jsonb,
    '{"priority":"normal","reason":"Booking requires review"}'::jsonb);
  update edge_conc_revoke.steps set complete_started_at = started, complete_outcome = r.state
  where worker = w and steps.n = complete.n;
end $$;

grant usage on schema edge_conc_revoke to service_role;
grant select, insert, update on edge_conc_revoke.steps to service_role;
grant execute on all functions in schema edge_conc_revoke to service_role;
