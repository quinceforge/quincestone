-- Recoverable, idempotent Edge intake processing.
--
-- Supersedes the multi-write, non-transactional completion in
-- supabase/functions/_shared/edge-pipeline.ts (main 6f76e84 and PR #160), where a
-- crash between the trace, review and interaction writes left a partial record that
-- could only be reconciled by hand.
--
-- Model: every Edge intake owns one row in private.edge_intake_jobs that advances
-- through an explicit state machine:
--
--   received ---------> processing ---------> processed
--   failed_retryable -> processing ---------> failed_retryable | failed_terminal
--   processing (lease expired) -> processing (re-claimed, attempt + 1)
--   any non-final state -> failed_terminal (installation revoked or attempts exhausted)
--
-- A worker claims the job (short lease plus random claim token), computes the
-- deterministic decision outside the database, then commits the trace, optional
-- Human Review, interaction outcome, canonical event and job state in ONE transaction
-- that re-verifies the claim token and the installation status. A crash before that
-- commit leaves nothing behind; a retry with the same idempotency key resumes from the
-- job state. Trace ids are derived from the interaction id, so the existing unique
-- constraint on intelligence_traces.trace_id also enforces one trace per intake.
--
-- Rollback: revert the Edge functions first, then drop the five public functions and
-- private.edge_intake_jobs. No existing row is rewritten by this migration.

create table private.edge_intake_jobs (
  interaction_id uuid primary key references public.interactions(id) on delete cascade,
  state text not null default 'received'
    check (state in ('received', 'processing', 'processed', 'failed_retryable', 'failed_terminal')),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 20),
  claim_token uuid,
  lease_expires_at timestamptz,
  last_error_code text check (last_error_code is null or last_error_code ~ '^[a-z0-9_]{1,64}$'),
  trace_record_id uuid references public.intelligence_traces(id) on delete set null,
  received_at timestamptz not null default now(),
  claimed_at timestamptz,
  processed_at timestamptz,
  failed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint edge_intake_jobs_claim_matches_state check (
    (state = 'processing') = (claim_token is not null and lease_expires_at is not null)
  ),
  constraint edge_intake_jobs_processed_matches_state check ((state = 'processed') = (processed_at is not null))
);

create index edge_intake_jobs_reconcile_idx
  on private.edge_intake_jobs (state, lease_expires_at)
  where state in ('received', 'processing', 'failed_retryable');
create index edge_intake_jobs_trace_idx on private.edge_intake_jobs (trace_record_id);

-- Private, server-only. No API role reads or writes it; the functions below are the
-- only interface and run as the owner.
alter table private.edge_intake_jobs enable row level security;
revoke all on private.edge_intake_jobs from public, anon, authenticated, service_role;

comment on table private.edge_intake_jobs is
  'Edge intake processing state machine. Server-only; mutated exclusively by public.edge_intake_* functions.';

-- Backfill interactions written by the previous pipeline (they carry an idempotency key).
-- Completed outcomes are processed. A received row with no trace persisted nothing and
-- can be resumed. Anything failed or partially written is terminal pending human
-- reconciliation; its interaction row is left untouched.
insert into private.edge_intake_jobs (
  interaction_id, state, attempts, last_error_code, received_at, processed_at, failed_at, updated_at
)
select
  i.id,
  s.state,
  1,
  case s.state
    when 'failed_terminal' then case when i.status = 'failed' then 'legacy_failed' else 'legacy_partial_write' end
    when 'failed_retryable' then 'legacy_unfinished'
  end,
  i.created_at,
  case when s.state = 'processed' then i.updated_at end,
  case when s.state like 'failed%' then i.updated_at end,
  now()
from public.interactions i
cross join lateral (
  select case
    when i.status in ('qualified', 'routed', 'in_progress', 'completed', 'escalated') then 'processed'
    when i.status = 'failed' then 'failed_terminal'
    when exists (select 1 from public.intelligence_traces t where t.interaction_id = i.id)
      or exists (select 1 from public.human_reviews r where r.interaction_id = i.id) then 'failed_terminal'
    else 'failed_retryable'
  end as state
) s
where i.idempotency_key is not null;

-- Error contract (SQLSTATE, mapped by supabase/functions/_shared/edge-intake.ts):
--   QE409 idempotency key reused for a different request
--   QE410 installation missing, not active, or not bound to the workspace
--   QE422 invalid argument
--   QE423 claim lost: the caller no longer holds the processing claim

create or replace function private.edge_intake_installation_active(target_installation_id uuid, target_workspace_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  -- FOR SHARE conflicts with the row lock taken by any UPDATE of the installation, so a
  -- concurrent revocation either commits first (and is seen here) or waits until the
  -- caller's transaction commits.
  select coalesce((
    select ei.status = 'active' and ei.workspace_id = target_workspace_id
    from public.edge_installations ei
    where ei.id = target_installation_id
    for share
  ), false);
$$;
revoke all on function private.edge_intake_installation_active(uuid, uuid) from public, anon, authenticated, service_role;

create or replace function private.edge_intake_fail_terminal(target_interaction_id uuid, target_error_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  interaction public.interactions%rowtype;
begin
  update private.edge_intake_jobs
  set state = 'failed_terminal', claim_token = null, lease_expires_at = null,
      last_error_code = target_error_code, failed_at = now(), updated_at = now()
  where interaction_id = target_interaction_id;

  update public.interactions
  set status = 'failed',
      outcome = jsonb_build_object('status', 'failed', 'summary', 'Processing did not complete and requires review.'),
      updated_at = now()
  where id = target_interaction_id
  returning * into interaction;

  insert into public.events (workspace_id, aggregate_type, aggregate_id, event_type, actor_type, idempotency_key, payload)
  values (interaction.workspace_id, 'interaction', interaction.id, 'edge.intake_failed', 'system',
          'edge.intake_failed:' || interaction.id::text, jsonb_build_object('reason', target_error_code))
  on conflict (workspace_id, idempotency_key) where idempotency_key is not null do nothing;
end;
$$;
revoke all on function private.edge_intake_fail_terminal(uuid, text) from public, anon, authenticated, service_role;

-- 1. Receive: create the interaction and its job once per (workspace, idempotency key).
create or replace function public.edge_intake_receive(
  target_workspace_id uuid,
  target_idempotency_key text,
  target_source text,
  target_message text,
  target_installation_id uuid default null,
  target_channel_session_id text default null,
  target_customer_id uuid default null
) returns table (interaction_id uuid, state text, duplicate boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  existing public.interactions%rowtype;
  job_state text;
begin
  if target_source not in ('app', 'edge_installation')
    or (target_source = 'edge_installation') <> (target_installation_id is not null)
    or (target_source = 'edge_installation' and target_customer_id is not null) then
    raise exception using errcode = 'QE422', message = 'invalid_intake_source';
  end if;
  if target_installation_id is not null
    and not private.edge_intake_installation_active(target_installation_id, target_workspace_id) then
    raise exception using errcode = 'QE410', message = 'installation_unavailable';
  end if;
  if target_customer_id is not null and not exists (
    select 1 from public.customers c where c.id = target_customer_id and c.workspace_id = target_workspace_id
  ) then
    raise exception using errcode = 'QE422', message = 'customer_not_in_workspace';
  end if;

  insert into public.interactions (
    workspace_id, customer_id, installation_id, channel_session_id, source, status, message, idempotency_key
  ) values (
    target_workspace_id, target_customer_id, target_installation_id, target_channel_session_id,
    target_source, 'received', target_message, target_idempotency_key
  )
  on conflict (workspace_id, idempotency_key) where idempotency_key is not null do nothing
  returning id into new_id;

  if new_id is not null then
    insert into private.edge_intake_jobs (interaction_id) values (new_id);
    return query select new_id, 'received'::text, false;
    return;
  end if;

  -- The key exists (possibly committed by a racing session that we waited on). It is
  -- only a replay when every binding matches; otherwise it is a collision and nothing
  -- about the stored record is disclosed.
  select * into existing from public.interactions i
  where i.workspace_id = target_workspace_id and i.idempotency_key = target_idempotency_key;
  select j.state into job_state from private.edge_intake_jobs j where j.interaction_id = existing.id;
  if job_state is null
    or existing.source is distinct from target_source
    or existing.installation_id is distinct from target_installation_id
    or existing.channel_session_id is distinct from target_channel_session_id
    or existing.customer_id is distinct from target_customer_id
    or existing.message is distinct from target_message then
    raise exception using errcode = 'QE409', message = 'idempotency_conflict';
  end if;
  return query select existing.id, job_state, true;
end;
$$;

-- 2. Claim: take a lease on a resumable job. Returns a null token when the job is not
--    claimable (already processed, terminal, or leased to another worker).
create or replace function public.edge_intake_claim(
  target_interaction_id uuid,
  target_workspace_id uuid,
  lease_seconds integer default 60
) returns table (claim_token uuid, attempt integer, state text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  job private.edge_intake_jobs%rowtype;
  interaction public.interactions%rowtype;
begin
  if lease_seconds < 10 or lease_seconds > 300 then
    raise exception using errcode = 'QE422', message = 'invalid_lease';
  end if;
  select * into interaction from public.interactions i
  where i.id = target_interaction_id and i.workspace_id = target_workspace_id;
  if interaction.id is null then
    raise exception using errcode = 'QE422', message = 'intake_not_found';
  end if;
  select * into job from private.edge_intake_jobs j where j.interaction_id = target_interaction_id for update;
  if job.interaction_id is null then
    raise exception using errcode = 'QE422', message = 'intake_not_found';
  end if;

  if job.state in ('processed', 'failed_terminal')
    or (job.state = 'processing' and job.lease_expires_at > now()) then
    return query select null::uuid, job.attempts, job.state;
    return;
  end if;
  if interaction.installation_id is not null
    and not private.edge_intake_installation_active(interaction.installation_id, interaction.workspace_id) then
    perform private.edge_intake_fail_terminal(job.interaction_id, 'installation_unavailable');
    return query select null::uuid, job.attempts, 'failed_terminal'::text;
    return;
  end if;
  if job.attempts >= job.max_attempts then
    perform private.edge_intake_fail_terminal(job.interaction_id, 'attempts_exhausted');
    return query select null::uuid, job.attempts, 'failed_terminal'::text;
    return;
  end if;

  update private.edge_intake_jobs j
  set state = 'processing', attempts = j.attempts + 1, claim_token = gen_random_uuid(),
      lease_expires_at = now() + make_interval(secs => lease_seconds), claimed_at = now(), updated_at = now()
  where j.interaction_id = job.interaction_id
  returning * into job;
  return query select job.claim_token, job.attempts, job.state;
end;
$$;

-- 3. Complete: commit every side effect of one processing attempt atomically.
create or replace function public.edge_intake_complete(
  target_interaction_id uuid,
  target_claim_token uuid,
  target_interaction_status text,
  target_trace jsonb,
  target_review jsonb default null
) returns table (state text, trace_id text, duplicate boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  job private.edge_intake_jobs%rowtype;
  interaction public.interactions%rowtype;
  derived_trace_id text := 'qn_' || target_interaction_id::text;
  trace_record uuid;
begin
  if target_interaction_status not in ('qualified', 'escalated')
    or jsonb_typeof(target_trace) is distinct from 'object'
    or (target_review is not null and jsonb_typeof(target_review) <> 'object')
    or (target_review is null) <> (target_interaction_status = 'qualified') then
    raise exception using errcode = 'QE422', message = 'invalid_completion';
  end if;

  select * into job from private.edge_intake_jobs j where j.interaction_id = target_interaction_id for update;
  if job.interaction_id is null then
    raise exception using errcode = 'QE422', message = 'intake_not_found';
  end if;
  select * into interaction from public.interactions i where i.id = target_interaction_id;
  if job.state = 'processed' then
    return query select job.state, interaction.trace_id, true;
    return;
  end if;
  if job.state <> 'processing' or job.claim_token is distinct from target_claim_token then
    raise exception using errcode = 'QE423', message = 'claim_lost';
  end if;
  if interaction.installation_id is not null
    and not private.edge_intake_installation_active(interaction.installation_id, interaction.workspace_id) then
    perform private.edge_intake_fail_terminal(job.interaction_id, 'installation_unavailable');
    return query select 'failed_terminal'::text, null::text, false;
    return;
  end if;

  insert into public.intelligence_traces (
    trace_id, mode, tenant_key, workspace_id, interaction_id, customer_id, execution_version,
    observed_facts, intent, qualification, policy, workflow, escalation, action_proposal, outcome,
    status, duration_ms
  ) values (
    derived_trace_id, 'workspace', 'workspace:' || interaction.workspace_id::text, interaction.workspace_id,
    interaction.id, interaction.customer_id, coalesce(target_trace->>'execution_version', 'edge-workspace'),
    coalesce(target_trace->'observed_facts', '{}'), coalesce(target_trace->'intent', '{}'),
    coalesce(target_trace->'qualification', '{}'), coalesce(target_trace->'policy', '{}'),
    coalesce(target_trace->'workflow', '{}'), coalesce(target_trace->'escalation', '{}'),
    coalesce(target_trace->'action_proposal', '{}'), coalesce(target_trace->'outcome', '{}'),
    'completed', greatest(coalesce((target_trace->>'duration_ms')::integer, 0), 0)
  ) returning id into trace_record;

  if target_review is not null then
    insert into public.human_reviews (
      workspace_id, interaction_id, customer_id, trace_id, status, priority, reason, proposed_action
    ) values (
      interaction.workspace_id, interaction.id, interaction.customer_id, trace_record, 'pending',
      coalesce(target_review->>'priority', 'normal'),
      coalesce(target_review->>'reason', 'Human review is required by the governed action boundary.'),
      coalesce(target_review->'proposed_action', '{}')
    );
  end if;

  update public.interactions i
  set status = target_interaction_status,
      intent = coalesce(target_trace->'intent', '{}'),
      qualification = coalesce(target_trace->'qualification', '{}'),
      outcome = coalesce(target_trace->'outcome', '{}'),
      trace_id = derived_trace_id,
      updated_at = now()
  where i.id = interaction.id;

  insert into public.events (workspace_id, aggregate_type, aggregate_id, event_type, actor_type, correlation_id, idempotency_key, payload)
  values (interaction.workspace_id, 'interaction', interaction.id, 'edge.intake_processed', 'system', derived_trace_id,
          'edge.intake_processed:' || interaction.id::text,
          jsonb_build_object('status', target_interaction_status, 'attempt', job.attempts, 'human_review', target_review is not null));

  update private.edge_intake_jobs j
  set state = 'processed', claim_token = null, lease_expires_at = null, last_error_code = null,
      trace_record_id = trace_record, processed_at = now(), updated_at = now()
  where j.interaction_id = job.interaction_id;

  return query select 'processed'::text, derived_trace_id, false;
end;
$$;

-- 4. Fail: release a claim after an error. Retryable failures stay resumable until the
--    attempt budget is spent. A stale claim is a no-op that reports the current state.
create or replace function public.edge_intake_fail(
  target_interaction_id uuid,
  target_claim_token uuid,
  target_error_code text,
  target_retryable boolean default true
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  job private.edge_intake_jobs%rowtype;
begin
  if target_error_code !~ '^[a-z0-9_]{1,64}$' then
    raise exception using errcode = 'QE422', message = 'invalid_error_code';
  end if;
  select * into job from private.edge_intake_jobs j where j.interaction_id = target_interaction_id for update;
  if job.interaction_id is null then
    raise exception using errcode = 'QE422', message = 'intake_not_found';
  end if;
  if job.state <> 'processing' or job.claim_token is distinct from target_claim_token then
    return job.state;
  end if;
  if target_retryable and job.attempts < job.max_attempts then
    update private.edge_intake_jobs j
    set state = 'failed_retryable', claim_token = null, lease_expires_at = null,
        last_error_code = target_error_code, failed_at = now(), updated_at = now()
    where j.interaction_id = job.interaction_id;
    return 'failed_retryable';
  end if;
  perform private.edge_intake_fail_terminal(job.interaction_id, target_error_code);
  return 'failed_terminal';
end;
$$;

-- Only the Edge functions (service role) may drive intake. Supabase grants EXECUTE on
-- new public functions to anon and authenticated by default; revoke it explicitly.
revoke all on function public.edge_intake_receive(uuid, text, text, text, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.edge_intake_claim(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.edge_intake_complete(uuid, uuid, text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.edge_intake_fail(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.edge_intake_receive(uuid, text, text, text, uuid, text, uuid) to service_role;
grant execute on function public.edge_intake_claim(uuid, uuid, integer) to service_role;
grant execute on function public.edge_intake_complete(uuid, uuid, text, jsonb, jsonb) to service_role;
grant execute on function public.edge_intake_fail(uuid, uuid, text, boolean) to service_role;

comment on function public.edge_intake_receive(uuid, text, text, text, uuid, text, uuid) is
  'Service-only. Creates or replays an Edge intake; QE409 on idempotency collision, QE410 when the installation is not active.';
comment on function public.edge_intake_claim(uuid, uuid, integer) is
  'Service-only. Leases a received, failed_retryable or expired processing intake; null token when not claimable.';
comment on function public.edge_intake_complete(uuid, uuid, text, jsonb, jsonb) is
  'Service-only. Atomically writes trace, review, interaction outcome, event and processed state for the current claim.';
comment on function public.edge_intake_fail(uuid, uuid, text, boolean) is
  'Service-only. Releases the current claim as failed_retryable or failed_terminal.';
