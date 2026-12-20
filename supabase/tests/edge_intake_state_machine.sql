-- Edge intake state machine (20261207020000): replay, claim, crash resume, retryable and
-- terminal failure, and installation revocation while a request is in flight.
-- Every RPC is called as the real service_role; assertions read state as the owner.
-- Fixtures roll back.
\set ON_ERROR_STOP on
begin;

create function pg_temp.check(ok boolean, msg text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'assertion failed: %', msg; end if;
end $$;

insert into auth.users (id, email) values ('e1000000-0000-4000-8000-000000000001', 'edge-owner@example.invalid');
insert into public.workspaces (id, name, slug, created_by)
values ('e1000000-0000-4000-8000-0000000000a1', 'Edge State Test', 'edge-state-test', 'e1000000-0000-4000-8000-000000000001');
insert into public.edge_installations (id, workspace_id, name, allowed_origins, created_by)
values ('e1000000-0000-4000-8000-0000000000b1', 'e1000000-0000-4000-8000-0000000000a1', 'Website',
        array['https://business.example'], 'e1000000-0000-4000-8000-000000000001');

select set_config('t.ws', 'e1000000-0000-4000-8000-0000000000a1', true),
       set_config('t.inst', 'e1000000-0000-4000-8000-0000000000b1', true);

set local role service_role;

-- 1. Receive creates exactly one interaction and job; an identical replay is a duplicate.
select interaction_id as i1, state as s1, duplicate as d1
from public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000001', 'edge_installation',
  'Please send a quote', current_setting('t.inst')::uuid, 'session-0000000000001', null) \gset
select interaction_id as i1b, state as s1b, duplicate as d1b
from public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000001', 'edge_installation',
  'Please send a quote', current_setting('t.inst')::uuid, 'session-0000000000001', null) \gset
select set_config('t.i1', :'i1', true);
reset role;
select pg_temp.check(:'s1' = 'received' and not :'d1'::boolean and :'d1b'::boolean and :'i1' = :'i1b' and :'s1b' = 'received',
  'receive/replay contract');
set local role service_role;

-- 2. Same key with any different binding is a collision (QE409), never a replay.
do $$ begin
  perform public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000001', 'edge_installation',
    'A different message', current_setting('t.inst')::uuid, 'session-0000000000001', null);
  raise exception 'expected QE409 for a different message';
exception when sqlstate 'QE409' then null; end $$;
do $$ begin
  perform public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000001', 'edge_installation',
    'Please send a quote', current_setting('t.inst')::uuid, 'session-0000000000002', null);
  raise exception 'expected QE409 for a different channel session';
exception when sqlstate 'QE409' then null; end $$;

-- 3. Claim leases the job once; a second claim while the lease is live gets no token.
select claim_token as c1, attempt as a1 from public.edge_intake_claim(:'i1', current_setting('t.ws')::uuid, 60) \gset
select coalesce(claim_token::text, 'none') as c1b, state as s_c1b from public.edge_intake_claim(:'i1', current_setting('t.ws')::uuid, 60) \gset
select set_config('t.c1', :'c1', true);

-- 4. Simulated crash: the worker never completes; the lease expires (owner moves it).
reset role;
select pg_temp.check(:'a1'::int = 1 and :'c1b' = 'none' and :'s_c1b' = 'processing', 'claim lease contract');
update private.edge_intake_jobs set lease_expires_at = now() - interval '1 second' where interaction_id = :'i1';
set local role service_role;

-- 5. A retry resumes: same interaction, attempt 2, new token. The stale token is refused.
select interaction_id as i1c, state as s1c, duplicate as d1c
from public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000001', 'edge_installation',
  'Please send a quote', current_setting('t.inst')::uuid, 'session-0000000000001', null) \gset
select claim_token as c2, attempt as a2 from public.edge_intake_claim(:'i1', current_setting('t.ws')::uuid, 60) \gset
select set_config('t.c2', :'c2', true);
reset role;
select pg_temp.check(:'i1c' = :'i1' and :'d1c'::boolean and :'a2'::int = 2 and :'c2' <> :'c1', 'crash resume contract');
set local role service_role;
do $$ begin
  perform public.edge_intake_complete(current_setting('t.i1')::uuid, current_setting('t.c1')::uuid, 'escalated',
    '{"intent":{"primary":"quote_request"}}'::jsonb, '{"priority":"normal","reason":"stale"}'::jsonb);
  raise exception 'expected QE423 for a stale claim';
exception when sqlstate 'QE423' then null; end $$;

-- 6. The current claim commits trace, review, outcome, event and state together.
select state as done_state, trace_id as done_trace, duplicate as done_dup
from public.edge_intake_complete(:'i1', :'c2', 'escalated',
  '{"execution_version":"edge-workspace-5","intent":{"primary":"quote_request"},"outcome":{"status":"ready_for_review"}}'::jsonb,
  '{"priority":"normal","reason":"Quote requires review","proposed_action":{"kind":"human_review"}}'::jsonb) \gset
select state as again_state, duplicate as again_dup
from public.edge_intake_complete(:'i1', :'c2', 'escalated', '{}'::jsonb, '{"reason":"x"}'::jsonb) \gset
select coalesce(claim_token::text, 'none') as c3, state as s3 from public.edge_intake_claim(:'i1', current_setting('t.ws')::uuid, 60) \gset
select state as replay_state, duplicate as replay_dup
from public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000001', 'edge_installation',
  'Please send a quote', current_setting('t.inst')::uuid, 'session-0000000000001', null) \gset
reset role;
do $$
declare traces int; reviews int; events int; job private.edge_intake_jobs%rowtype; i public.interactions%rowtype;
begin
  select count(*) into traces from public.intelligence_traces where interaction_id = current_setting('t.i1')::uuid;
  select count(*) into reviews from public.human_reviews where interaction_id = current_setting('t.i1')::uuid;
  select count(*) into events from public.events where aggregate_id = current_setting('t.i1')::uuid and event_type = 'edge.intake_processed';
  select * into job from private.edge_intake_jobs where interaction_id = current_setting('t.i1')::uuid;
  select * into i from public.interactions where id = current_setting('t.i1')::uuid;
  if traces <> 1 or reviews <> 1 or events <> 1 then
    raise exception 'expected one trace/review/event, got %/%/%', traces, reviews, events;
  end if;
  if job.state <> 'processed' or job.attempts <> 2 or job.claim_token is not null or job.trace_record_id is null then
    raise exception 'job not processed cleanly: %', row_to_json(job);
  end if;
  if i.status <> 'escalated' or i.trace_id <> 'qn_' || i.id::text then
    raise exception 'interaction outcome not committed: % %', i.status, i.trace_id;
  end if;
end $$;
select pg_temp.check(:'done_state' = 'processed' and not :'done_dup'::boolean and :'again_state' = 'processed'
  and :'again_dup'::boolean and :'c3' = 'none' and :'s3' = 'processed' and :'replay_state' = 'processed'
  and :'replay_dup'::boolean, 'processed intake is idempotent');

-- 7. Retryable failure stays resumable; exhausting the attempt budget is terminal and
--    marks the interaction failed (which raises the existing operational alert).
set local role service_role;
select interaction_id as i2 from public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000002',
  'edge_installation', 'Need help with support', current_setting('t.inst')::uuid, null, null) \gset
reset role;
update private.edge_intake_jobs set max_attempts = 2 where interaction_id = :'i2';
set local role service_role;
select claim_token as f1 from public.edge_intake_claim(:'i2', current_setting('t.ws')::uuid, 60) \gset
select public.edge_intake_fail(:'i2', :'f1', 'context_read_failed', true) as fs1 \gset
select claim_token as f2, attempt as fa2 from public.edge_intake_claim(:'i2', current_setting('t.ws')::uuid, 60) \gset
select public.edge_intake_fail(:'i2', :'f2', 'context_read_failed', true) as fs2 \gset
select coalesce(claim_token::text, 'none') as f3, state as fs3 from public.edge_intake_claim(:'i2', current_setting('t.ws')::uuid, 60) \gset
reset role;
select pg_temp.check(:'fs1' = 'failed_retryable' and :'fa2'::int = 2 and :'fs2' = 'failed_terminal' and :'f3' = 'none'
  and :'fs3' = 'failed_terminal'
  and (select status from public.interactions where id = :'i2') = 'failed'
  and (select count(*) from public.intelligence_traces where interaction_id = :'i2') = 0,
  'retryable then terminal failure transitions');

-- 8. Revocation race, deterministic interleaving: the request is received and claimed
--    while the installation is active, the installation is revoked, then the in-flight
--    worker tries to complete. Nothing may be written for the revoked channel.
set local role service_role;
select interaction_id as i3 from public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000003',
  'edge_installation', 'Book an appointment', current_setting('t.inst')::uuid, null, null) \gset
select claim_token as r1 from public.edge_intake_claim(:'i3', current_setting('t.ws')::uuid, 60) \gset
select interaction_id as i4 from public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000004',
  'edge_installation', 'Book another appointment', current_setting('t.inst')::uuid, null, null) \gset
reset role;
update public.edge_installations set status = 'revoked' where id = current_setting('t.inst')::uuid;
set local role service_role;
select state as rv_state from public.edge_intake_complete(:'i3', :'r1', 'escalated',
  '{"intent":{"primary":"booking_request"}}'::jsonb, '{"reason":"booking"}'::jsonb) \gset
select coalesce(claim_token::text, 'none') as r4, state as rv4 from public.edge_intake_claim(:'i4', current_setting('t.ws')::uuid, 60) \gset
do $$ begin
  perform public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000005', 'edge_installation',
    'Too late', current_setting('t.inst')::uuid, null, null);
  raise exception 'expected QE410 after revocation';
exception when sqlstate 'QE410' then null; end $$;
reset role;
select pg_temp.check(:'rv_state' = 'failed_terminal' and :'r4' = 'none' and :'rv4' = 'failed_terminal'
  and (select state from private.edge_intake_jobs where interaction_id = :'i3') = 'failed_terminal'
  and (select state from private.edge_intake_jobs where interaction_id = :'i4') = 'failed_terminal'
  and (select count(*) from public.intelligence_traces where interaction_id in (:'i3', :'i4')) = 0
  and (select count(*) from public.human_reviews where interaction_id in (:'i3', :'i4')) = 0,
  'revocation stops in-flight intake');

-- 9. Argument guards: authenticated intake cannot impersonate an installation and
--    public intake cannot attach a customer.
set local role service_role;
do $$ begin
  perform public.edge_intake_receive(current_setting('t.ws')::uuid, 'state-test-key-000006', 'app',
    'Member request', current_setting('t.inst')::uuid, null, null);
  raise exception 'expected QE422 for app source with installation';
exception when sqlstate 'QE422' then null; end $$;
do $$ begin
  perform public.edge_intake_complete(current_setting('t.i1')::uuid, gen_random_uuid(), 'qualified', '{}'::jsonb,
    '{"reason":"a review on a qualified outcome"}'::jsonb);
  raise exception 'expected QE422 for inconsistent completion';
exception when sqlstate 'QE422' then null; end $$;

rollback;
