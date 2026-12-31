-- Installation-wide public Edge rate limits, enforced atomically in the database.
--
-- Supersedes public.consume_edge_intake_quota (20260916032949), which only limited each
-- (installation, client fingerprint, window). A caller rotating fingerprints, or many
-- clients at once, could exceed any per-installation budget. That function is left in
-- place (marked SUPERSEDED) so a gateway deployed from older source keeps working until
-- the new gateway is deployed; no new code calls it.
--
-- Atomicity: each counter is one row per (installation[, fingerprint], window). The
-- upsert takes that row's lock, so concurrent requests on any number of Edge Function
-- instances serialise on it and each observes a distinct count. No per-instance memory
-- is involved. Order: the per-client counter is checked first so a client that is over
-- its own budget does not consume the installation budget.
--
-- Rollback: point the gateway back at consume_edge_intake_quota, then drop the function
-- and table below.

create table private.edge_installation_rate_windows (
  installation_id uuid not null references public.edge_installations(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 1 check (request_count > 0),
  primary key (installation_id, window_started_at)
);
create index edge_installation_rate_windows_cleanup_idx
  on private.edge_installation_rate_windows (window_started_at);

alter table private.edge_installation_rate_windows enable row level security;
revoke all on private.edge_installation_rate_windows from public, anon, authenticated, service_role;

comment on table private.edge_installation_rate_windows is
  'Installation-wide public Edge intake counters per fixed window. Server-only.';

create or replace function public.consume_edge_installation_quota(
  target_installation_id uuid,
  target_fingerprint text,
  target_client_limit integer,
  target_installation_limit integer,
  target_window_seconds integer
) returns table (allowed boolean, limited_scope text, window_started_at timestamptz, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  bucket timestamptz;
  retry_after integer;
  client_count integer;
  installation_count integer;
begin
  if target_client_limit < 1 or target_client_limit > 10000
    or target_installation_limit < 1 or target_installation_limit > 100000
    or target_window_seconds < 10 or target_window_seconds > 3600
    or target_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = 'QE422', message = 'invalid_quota_arguments';
  end if;
  bucket := to_timestamp(floor(extract(epoch from clock_timestamp()) / target_window_seconds) * target_window_seconds);
  retry_after := greatest(1, ceil(extract(epoch from bucket + make_interval(secs => target_window_seconds) - clock_timestamp()))::integer);

  if not exists (
    select 1 from public.edge_installations ei where ei.id = target_installation_id and ei.status = 'active'
  ) then
    return query select false, 'installation_unavailable'::text, bucket, retry_after;
    return;
  end if;

  insert into private.edge_intake_rate_limits as r (installation_id, client_fingerprint, window_started_at)
  values (target_installation_id, target_fingerprint, bucket)
  on conflict (installation_id, client_fingerprint, window_started_at)
  do update set request_count = r.request_count + 1
  returning r.request_count into client_count;
  if client_count > target_client_limit then
    return query select false, 'client'::text, bucket, retry_after;
    return;
  end if;

  insert into private.edge_installation_rate_windows as w (installation_id, window_started_at)
  values (target_installation_id, bucket)
  on conflict (installation_id, window_started_at)
  do update set request_count = w.request_count + 1
  returning w.request_count into installation_count;
  if installation_count > target_installation_limit then
    return query select false, 'installation'::text, bucket, retry_after;
    return;
  end if;

  return query select true, null::text, bucket, 0;
end;
$$;
revoke all on function public.consume_edge_installation_quota(uuid, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_edge_installation_quota(uuid, text, integer, integer, integer) to service_role;

comment on function public.consume_edge_installation_quota(uuid, text, integer, integer, integer) is
  'Service-only. Atomically consumes per-client and installation-wide public Edge intake capacity for the current window.';
comment on function public.consume_edge_intake_quota(uuid, text, integer, integer) is
  'SUPERSEDED by consume_edge_installation_quota (20261207020100). Retained only for gateways deployed from older source.';

-- Expired windows carry no authority. Pruning is owner-only; scheduling it is DEFERRED.
create or replace function private.prune_edge_intake_rate_limits(older_than timestamptz)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
  removed_windows integer;
begin
  delete from private.edge_intake_rate_limits where window_started_at < older_than;
  get diagnostics removed = row_count;
  delete from private.edge_installation_rate_windows where window_started_at < older_than;
  get diagnostics removed_windows = row_count;
  return removed + removed_windows;
end;
$$;
revoke all on function private.prune_edge_intake_rate_limits(timestamptz) from public, anon, authenticated, service_role;

-- The per-client table predates this migration without RLS or explicit revokes.
alter table private.edge_intake_rate_limits enable row level security;
revoke all on private.edge_intake_rate_limits from public, anon, authenticated, service_role;
