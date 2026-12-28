-- Installation-wide and per-client public Edge quotas (20261207020100), called as the
-- real service_role. The parallel proof is supabase/tests/concurrency/edge_installation_rate_limit.
\set ON_ERROR_STOP on
begin;

create function pg_temp.check(ok boolean, msg text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'assertion failed: %', msg; end if;
end $$;

insert into auth.users (id, email) values ('e2000000-0000-4000-8000-000000000001', 'edge-rate@example.invalid');
insert into public.workspaces (id, name, slug, created_by)
values ('e2000000-0000-4000-8000-0000000000a1', 'Edge Rate Test', 'edge-rate-test', 'e2000000-0000-4000-8000-000000000001');
insert into public.edge_installations (id, workspace_id, name, allowed_origins, created_by) values
  ('e2000000-0000-4000-8000-0000000000b1', 'e2000000-0000-4000-8000-0000000000a1', 'Site A', array['https://a.example'], 'e2000000-0000-4000-8000-000000000001'),
  ('e2000000-0000-4000-8000-0000000000b2', 'e2000000-0000-4000-8000-0000000000a1', 'Site B', array['https://b.example'], 'e2000000-0000-4000-8000-000000000001');

set local role service_role;

create temp table r1 (n int, allowed boolean, limited_scope text, window_started_at timestamptz, retry_after_seconds int);
create temp table r2 (like r1);
do $$
begin
  -- One client over its own budget is limited as 'client' and does not spend installation capacity.
  for n in 1..5 loop
    insert into r1 select n, q.* from public.consume_edge_installation_quota(
      'e2000000-0000-4000-8000-0000000000b1', repeat('a', 64), 3, 100, 3600) q;
  end loop;
  -- Rotating fingerprints cannot exceed the installation-wide budget.
  for n in 1..12 loop
    insert into r2 select n, q.* from public.consume_edge_installation_quota(
      'e2000000-0000-4000-8000-0000000000b2', encode(sha256(n::text::bytea), 'hex'), 3, 7, 3600) q;
  end loop;
end $$;

reset role;
-- A run that straddles a window boundary splits the counts; only a single window is asserted.
select pg_temp.check((select count(distinct window_started_at) from r1) > 1
  or ((select count(*) filter (where allowed) from r1) = 3
  and (select count(*) filter (where limited_scope = 'client') from r1) = 2), 'per-client limit');
select pg_temp.check((select count(distinct window_started_at) from r2) > 1
  or ((select count(*) filter (where allowed) from r2) = 7
  and (select count(*) filter (where limited_scope = 'installation') from r2) = 5), 'installation-wide limit');
select pg_temp.check((select min(retry_after_seconds) from r2 where not allowed) >= 1, 'retry-after on rejection');
select pg_temp.check((select count(distinct window_started_at) from r1) > 1
  or (select request_count from private.edge_installation_rate_windows
  where installation_id = 'e2000000-0000-4000-8000-0000000000b1' order by window_started_at desc limit 1) = 3,
  'client-limited requests do not spend installation capacity');

-- A revoked installation has no capacity at all.
update public.edge_installations set status = 'revoked' where id = 'e2000000-0000-4000-8000-0000000000b1';
set local role service_role;
select allowed as rv_allowed, limited_scope as rv_scope
from public.consume_edge_installation_quota('e2000000-0000-4000-8000-0000000000b1', repeat('b', 64), 3, 100, 60) \gset
reset role;
select pg_temp.check(not :'rv_allowed'::boolean and :'rv_scope' = 'installation_unavailable', 'revoked installation');

-- Argument guards.
set local role service_role;
do $$ begin
  perform public.consume_edge_installation_quota('e2000000-0000-4000-8000-0000000000b2', 'not-a-hash', 3, 7, 60);
  raise exception 'expected QE422 for a malformed fingerprint';
exception when sqlstate 'QE422' then null; end $$;
do $$ begin
  perform public.consume_edge_installation_quota('e2000000-0000-4000-8000-0000000000b2', repeat('c', 64), 3, 7, 5);
  raise exception 'expected QE422 for a too-short window';
exception when sqlstate 'QE422' then null; end $$;

rollback;
