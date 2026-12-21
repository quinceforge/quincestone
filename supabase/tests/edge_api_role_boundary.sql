-- Browser roles cannot read or write Edge intake state, rate-limit counters or
-- installation records they are not authorised for, and cannot drive the intake RPCs.
-- Uses the real anon and authenticated roles with request.jwt.claims; fixtures roll back.
--
-- edge_installations holds no credential: public_installation_key is an identifier and
-- configuration is browser-safe presentation only. The secret-bearing material in this
-- boundary is the processing claim token and client fingerprints, both in private tables.
\set ON_ERROR_STOP on
begin;

create function pg_temp.check(ok boolean, msg text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'assertion failed: %', msg; end if;
end $$;

-- 1. Catalogue: no browser role holds any privilege on the private Edge tables or EXECUTE
--    on the intake and quota functions. service_role reaches the tables only through the
--    functions.
select pg_temp.check(not exists (
  select 1
  from (values ('private.edge_intake_jobs'), ('private.edge_intake_rate_limits'), ('private.edge_installation_rate_windows')) t(rel)
  cross join (values ('anon'), ('authenticated'), ('service_role')) r(rol)
  cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) p(priv)
  where has_table_privilege(r.rol, t.rel, p.priv)
), 'no direct privilege on private Edge tables');

select pg_temp.check(not exists (
  select 1
  from (values
    ('public.edge_intake_receive(uuid,text,text,text,uuid,text,uuid)'),
    ('public.edge_intake_claim(uuid,uuid,integer)'),
    ('public.edge_intake_complete(uuid,uuid,text,jsonb,jsonb)'),
    ('public.edge_intake_fail(uuid,uuid,text,boolean)'),
    ('public.consume_edge_installation_quota(uuid,text,integer,integer,integer)'),
    ('public.consume_edge_intake_quota(uuid,text,integer,integer)'),
    ('private.edge_intake_installation_active(uuid,uuid)'),
    ('private.edge_intake_fail_terminal(uuid,text)'),
    ('private.prune_edge_intake_rate_limits(timestamptz)')) f(sig)
  cross join (values ('anon'), ('authenticated')) r(rol)
  where has_function_privilege(r.rol, f.sig, 'EXECUTE')
), 'browser roles cannot execute Edge intake functions');

select pg_temp.check(
  has_function_privilege('service_role', 'public.edge_intake_receive(uuid,text,text,text,uuid,text,uuid)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.consume_edge_installation_quota(uuid,text,integer,integer,integer)', 'EXECUTE')
  and not has_function_privilege('service_role', 'private.edge_intake_fail_terminal(uuid,text)', 'EXECUTE'),
  'service_role drives intake only through the public functions');

-- 2. Fixtures: two workspaces, one installation and one processed-looking intake each.
insert into auth.users (id, email) values
  ('e3000000-0000-4000-8000-000000000001', 'edge-owner-a@example.invalid'),
  ('e3000000-0000-4000-8000-000000000002', 'edge-owner-b@example.invalid');
insert into public.workspaces (id, name, slug, created_by) values
  ('e3000000-0000-4000-8000-0000000000a1', 'Edge Boundary A', 'edge-boundary-a', 'e3000000-0000-4000-8000-000000000001'),
  ('e3000000-0000-4000-8000-0000000000a2', 'Edge Boundary B', 'edge-boundary-b', 'e3000000-0000-4000-8000-000000000002');
insert into public.edge_installations (id, workspace_id, name, allowed_origins, created_by) values
  ('e3000000-0000-4000-8000-0000000000b1', 'e3000000-0000-4000-8000-0000000000a1', 'Site A', array['https://a.example'], 'e3000000-0000-4000-8000-000000000001'),
  ('e3000000-0000-4000-8000-0000000000b2', 'e3000000-0000-4000-8000-0000000000a2', 'Site B', array['https://b.example'], 'e3000000-0000-4000-8000-000000000002');
set local role service_role;
select public.edge_intake_receive('e3000000-0000-4000-8000-0000000000a1', 'boundary-key-0000000a', 'edge_installation',
  'Workspace A request', 'e3000000-0000-4000-8000-0000000000b1', null, null) is not null as ok_a;
select public.edge_intake_receive('e3000000-0000-4000-8000-0000000000a2', 'boundary-key-0000000b', 'edge_installation',
  'Workspace B request', 'e3000000-0000-4000-8000-0000000000b2', null, null) is not null as ok_b;
select q.allowed from public.consume_edge_installation_quota('e3000000-0000-4000-8000-0000000000b1', repeat('d', 64), 10, 10, 60) q;
reset role;

-- 3. Statements that every browser role must be refused (SQLSTATE 42501).
create temp table refused (stmt text);
insert into refused values
  ('select 1 from private.edge_intake_jobs'),
  ('select 1 from private.edge_intake_rate_limits'),
  ('select 1 from private.edge_installation_rate_windows'),
  ($q$update private.edge_intake_jobs set state = 'processed'$q$),
  ($q$insert into private.edge_intake_rate_limits values ('e3000000-0000-4000-8000-0000000000b1', repeat('e', 64), now(), 1)$q$),
  ($q$delete from private.edge_installation_rate_windows$q$),
  ($q$select public.edge_intake_receive('e3000000-0000-4000-8000-0000000000a1', 'browser-key-00000001', 'edge_installation', 'Forged intake', 'e3000000-0000-4000-8000-0000000000b1', null, null)$q$),
  ($q$select public.edge_intake_claim(gen_random_uuid(), 'e3000000-0000-4000-8000-0000000000a1', 60)$q$),
  ($q$select public.edge_intake_complete(gen_random_uuid(), gen_random_uuid(), 'qualified', '{}'::jsonb, null)$q$),
  ($q$select public.edge_intake_fail(gen_random_uuid(), gen_random_uuid(), 'x', true)$q$),
  ($q$select public.consume_edge_installation_quota('e3000000-0000-4000-8000-0000000000b1', repeat('f', 64), 10, 10, 60)$q$),
  ($q$select public.consume_edge_intake_quota('e3000000-0000-4000-8000-0000000000b1', repeat('f', 64), 10, 60)$q$),
  ($q$insert into public.interactions (workspace_id, source, message) values ('e3000000-0000-4000-8000-0000000000a2', 'edge_installation', 'Forged row')$q$),
  ($q$insert into public.edge_installations (workspace_id, name, allowed_origins, created_by) values ('e3000000-0000-4000-8000-0000000000a2', 'Forged', array['https://evil.example'], 'e3000000-0000-4000-8000-000000000001')$q$);
select set_config('t.refused', (select jsonb_agg(stmt) from refused)::text, true);

-- 3a. anon
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
do $$
declare s text;
begin
  for s in select jsonb_array_elements_text(current_setting('t.refused')::jsonb) loop
    begin
      execute s;
      raise exception 'expected 42501 as % for: %', current_user, s;
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;
do $$ begin
  begin
    perform 1 from public.edge_installations;
    raise exception 'anon read edge_installations';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.intelligence_traces;
    raise exception 'anon read intelligence_traces';
  exception when insufficient_privilege then null;
  end;
  -- Workspace API hardening now removes anonymous grants entirely. Each relation
  -- must independently reject SELECT, even if RLS would return no rows.
  begin
    perform 1 from public.interactions;
    raise exception 'anon read interactions';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.human_reviews;
    raise exception 'anon read human_reviews';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- 3b. authenticated member of workspace A only
select public_installation_key as orig_key from public.edge_installations where id = 'e3000000-0000-4000-8000-0000000000b1' \gset
select set_config('request.jwt.claims', '{"sub":"e3000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
do $$
declare s text;
begin
  for s in select jsonb_array_elements_text(current_setting('t.refused')::jsonb) loop
    begin
      execute s;
      raise exception 'expected 42501 as % for: %', current_user, s;
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;
do $$ begin
  if (select count(*) from public.interactions where workspace_id = 'e3000000-0000-4000-8000-0000000000a1') <> 1 then
    raise exception 'member cannot read own workspace intake (positive control)';
  end if;
  if exists (select 1 from public.interactions where workspace_id = 'e3000000-0000-4000-8000-0000000000a2') then
    raise exception 'member read another workspace intake';
  end if;
  if exists (select 1 from public.edge_installations where workspace_id = 'e3000000-0000-4000-8000-0000000000a2') then
    raise exception 'member read another workspace installation';
  end if;
  -- An owner may revoke but may not rotate the public identifier, move the installation
  -- to another workspace or un-revoke it.
  update public.edge_installations
  set public_installation_key = gen_random_uuid(), workspace_id = 'e3000000-0000-4000-8000-0000000000a2', status = 'revoked'
  where id = 'e3000000-0000-4000-8000-0000000000b1';
  update public.edge_installations set status = 'active' where id = 'e3000000-0000-4000-8000-0000000000b1';
end $$;
reset role;
select pg_temp.check((select status = 'revoked' and workspace_id = 'e3000000-0000-4000-8000-0000000000a1'
    and public_installation_key = :'orig_key'
  from public.edge_installations where id = 'e3000000-0000-4000-8000-0000000000b1'), 'installation immutables and revocation hold');

-- 3c. authenticated with no membership at all
select set_config('request.jwt.claims', '{"sub":"e3000000-0000-4000-8000-0000000000ff","role":"authenticated"}', true);
set local role authenticated;
do $$
declare s text;
begin
  for s in select jsonb_array_elements_text(current_setting('t.refused')::jsonb) loop
    begin
      execute s;
      raise exception 'expected 42501 as % for: %', current_user, s;
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;
do $$ begin
  if exists (select 1 from public.interactions) or exists (select 1 from public.edge_installations)
    or exists (select 1 from public.human_reviews) then
    raise exception 'authenticated non-member can read Edge records';
  end if;
  -- Traces carry no authenticated table grant on this history; either refusal or no rows is safe.
  begin
    if exists (select 1 from public.intelligence_traces) then raise exception 'non-member read traces'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

rollback;
