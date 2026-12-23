-- Eight sessions consume public Edge intake quota in parallel, each call its own
-- transaction (as separate gateway instances would). Installation A: every request has a
-- distinct client fingerprint, so only the installation-wide limit (40) can bind.
-- Installation B: all sessions share one fingerprint, so only the per-client limit (25)
-- can bind. The database counters must hold both limits exactly.
insert into auth.users (id, email) values ('e6000000-0000-4000-8000-000000000001', 'edge-concurrency-rate@example.invalid');
insert into public.workspaces (id, name, slug, created_by)
values ('e6000000-0000-4000-8000-0000000000a1', 'Edge concurrency rate', 'edge-concurrency-rate', 'e6000000-0000-4000-8000-000000000001');
insert into public.edge_installations (id, workspace_id, name, allowed_origins, created_by) values
  ('e6000000-0000-4000-8000-0000000000b1', 'e6000000-0000-4000-8000-0000000000a1', 'Site A', array['https://a.example'], 'e6000000-0000-4000-8000-000000000001'),
  ('e6000000-0000-4000-8000-0000000000b2', 'e6000000-0000-4000-8000-0000000000a1', 'Site B', array['https://b.example'], 'e6000000-0000-4000-8000-000000000001');

create schema edge_conc_rate;
create table edge_conc_rate.results (
  installation_id uuid not null,
  worker int not null,
  n int not null,
  allowed boolean not null,
  limited_scope text,
  window_started_at timestamptz not null
);

create function edge_conc_rate.consume(target uuid, fingerprint text, client_limit int, installation_limit int, w int, n int)
returns void language sql as $$
  insert into edge_conc_rate.results
  select target, w, n, q.allowed, q.limited_scope, q.window_started_at
  from public.consume_edge_installation_quota(target, fingerprint, client_limit, installation_limit, 3600) q;
$$;

grant usage on schema edge_conc_rate to service_role;
grant select, insert on edge_conc_rate.results to service_role;
grant execute on function edge_conc_rate.consume(uuid, text, int, int, int, int) to service_role;
