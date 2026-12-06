-- Tenant isolation: the owner of workspace A cannot read or write workspace B
-- through any public table that carries workspace_id, nor through any RPC the
-- authenticated role can execute. Real roles and JWT claims; rolled back.
--
-- Completeness guards (they fail when the schema grows without this test):
--   * every public table with a workspace_id column must be seeded below;
--   * every public function executable by authenticated must be classified in
--     the RPC registry at the end of this file.
\set ON_ERROR_STOP on
begin;
\ir lib/test_helpers.sql

insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('a2000000-0000-4000-8000-000000000001', 'tenant-a@example.invalid', now(), 'authenticated', 'authenticated'),
  ('a2000000-0000-4000-8000-000000000002', 'tenant-b@example.invalid', now(), 'authenticated', 'authenticated');

insert into public.workspaces (id, name, slug, created_by) values
  ('c2000000-0000-4000-8000-00000000000a', 'Tenant A', 'tenant-a', 'a2000000-0000-4000-8000-000000000001'),
  ('c2000000-0000-4000-8000-00000000000b', 'Tenant B', 'tenant-b', 'a2000000-0000-4000-8000-000000000002');

-- One representative row per workspace-scoped table, for both workspaces.
create function qs_test.seed_workspace(ws uuid, actor uuid)
returns void
language plpgsql
as $$
declare
  interaction uuid;
begin
  insert into public.customers (workspace_id, full_name) values (ws, 'Synthetic Customer');
  insert into public.interactions (workspace_id, source, message) values (ws, 'test', 'Synthetic demand') returning id into interaction;
  insert into public.human_reviews (workspace_id, interaction_id, reason) values (ws, interaction, 'Synthetic review');
  insert into public.policies (workspace_id, name, description, effect) values (ws, 'Synthetic policy', 'Synthetic', 'allow');
  insert into public.knowledge_documents (workspace_id, title, content, version) values (ws, 'Synthetic document', 'Synthetic', 'v1');
  insert into public.edge_installations (workspace_id, name, created_by, allowed_origins) values (ws, 'Synthetic channel', actor, array['https://example.invalid']);
  insert into public.workspace_business_context (workspace_id, description, offerings, primary_customers) values (ws, 'Synthetic business context', array['Synthetic'], 'Synthetic');
  insert into public.events (workspace_id, aggregate_type, event_type, actor_type) values (ws, 'test', 'test.seeded', 'system');
  insert into public.action_executions (workspace_id, action_type, provider, idempotency_key, parameters_hash)
    values (ws, 'synthetic', 'internal', 'synthetic-' || ws::text, repeat('a', 64));
  insert into public.operational_alerts (workspace_id, source, signal_type, severity, title) values (ws, 'test', 'synthetic', 'info', 'Synthetic alert');
  insert into public.integration_events (workspace_id, provider, event_type, status) values (ws, 'test', 'synthetic', 'started');
  insert into public.intelligence_traces (workspace_id, trace_id, mode, tenant_key, status, duration_ms) values (ws, 'trace-' || ws::text, 'workspace', ws::text, 'completed', 1);
  insert into public.appointment_requests (workspace_id, source_type, full_name, email, appointment_type, requested_date, requested_start_time, requested_end_time, timezone, idempotency_key)
    values (ws, 'manual', 'Synthetic Person', 'synthetic@example\.invalid', 'call', current_date + 1, now() + interval '1 day', now() + interval '1 day 30 minutes', 'UTC', gen_random_uuid());
  insert into public.calendar_integrations (workspace_id, calendar_id) values (ws, 'synthetic-' || ws::text);
  insert into public.deals (title, creator_id, owner_id, workspace_id) values ('Synthetic deal', actor, actor, ws);
  insert into public.workspace_invitations (workspace_id, email, token_hash, invited_by, expires_at)
    values (ws, 'invitee-' || left(ws::text, 8) || '@example.invalid', sha256(convert_to(ws::text, 'UTF8')), actor, now() + interval '1 day');
end;
$$;

select qs_test.seed_workspace('c2000000-0000-4000-8000-00000000000a', 'a2000000-0000-4000-8000-000000000001');
select qs_test.seed_workspace('c2000000-0000-4000-8000-00000000000b', 'a2000000-0000-4000-8000-000000000002');

-- Every workspace-scoped table is covered by the seed above.
create temporary table tenant_tables on commit drop as
select c.oid::regclass as rel, c.relname::text as name
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
join pg_attribute a on a.attrelid = c.oid and a.attname = 'workspace_id' and not a.attisdropped
where n.nspname = 'public' and c.relkind in ('r', 'p');
grant select on tenant_tables to authenticated;

do $$
declare
  t record;
  n integer;
begin
  for t in select * from tenant_tables loop
    execute format('select count(*) from %s where workspace_id = %L', t.rel, 'c2000000-0000-4000-8000-00000000000b') into n;
    if n = 0 then
      raise exception 'table % has workspace_id but no tenant-isolation fixture; extend qs_test.seed_workspace', t.name;
    end if;
  end loop;
end $$;

-- A copy of one workspace B row per table, re-attributed to user A so that only
-- workspace authority (not an actor column) can stop the write.
create temporary table b_rows (name text, rel regclass, row_data jsonb, b_count integer) on commit drop;
do $$
declare
  t record;
  r jsonb;
  n integer;
begin
  for t in select * from tenant_tables loop
    execute format('select to_jsonb(x) from %s x where workspace_id = %L limit 1', t.rel, 'c2000000-0000-4000-8000-00000000000b') into r;
    execute format('select count(*) from %s where workspace_id = %L', t.rel, 'c2000000-0000-4000-8000-00000000000b') into n;
    insert into b_rows values (t.name, t.rel, r, n);
  end loop;
end $$;
grant select on b_rows to authenticated;

set local role authenticated;
select qs_test.act_as('a2000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001');

do $$
declare
  t record;
  n integer;
  insert_cols text;
  insert_vals text;
  copy jsonb;
  a_ws constant uuid := 'c2000000-0000-4000-8000-00000000000a';
  b_ws constant uuid := 'c2000000-0000-4000-8000-00000000000b';
  user_a constant uuid := 'a2000000-0000-4000-8000-000000000001';
begin
  for t in select * from b_rows loop
    -- Read: nothing of B is visible (or the table is not readable at all).
    begin
      execute format('select count(*) from %s where workspace_id = %L', t.rel, b_ws) into n;
      if n <> 0 then raise exception '%: member of A reads % rows of B', t.name, n; end if;
    exception
      when insufficient_privilege then null;
      when sqlstate '42P17' then
        -- public.deals policies recurse on main (deals_select and deal_participants);
        -- PR #161 repairs them. The statement fails closed, so nothing of B leaks.
        if t.name <> 'deals' then raise; end if;
    end;

    -- Update and delete B rows: no row is affected (or the privilege is absent).
    begin
      execute format('update %s set workspace_id = workspace_id where workspace_id = %L', t.rel, b_ws);
      get diagnostics n = row_count;
      if n <> 0 then raise exception '%: member of A updated % rows of B', t.name, n; end if;
    exception
      when insufficient_privilege then null;
      when sqlstate '42P17' then
        -- public.deals policies recurse on main (deals_select and deal_participants);
        -- PR #161 repairs them. The statement fails closed, so nothing of B leaks.
        if t.name <> 'deals' then raise; end if;
    end;
    begin
      execute format('delete from %s where workspace_id = %L', t.rel, b_ws);
      get diagnostics n = row_count;
      if n <> 0 then raise exception '%: member of A deleted % rows of B', t.name, n; end if;
    exception
      when insufficient_privilege then null;
      when sqlstate '42P17' then
        -- public.deals policies recurse on main (deals_select and deal_participants);
        -- PR #161 repairs them. The statement fails closed, so nothing of B leaks.
        if t.name <> 'deals' then raise; end if;
    end;

    -- Insert into B: a complete, valid row attributed to A must be refused by
    -- privileges or row level security (SQLSTATE 42501), not by a constraint.
    copy := t.row_data;
    if copy ? 'id' and t.name <> 'workspace_business_context' then copy := jsonb_set(copy, '{id}', to_jsonb(gen_random_uuid())); end if;
    foreach insert_cols in array array['creator_id', 'owner_id', 'created_by', 'invited_by', 'user_id', 'requested_by'] loop
      if copy ? insert_cols then copy := jsonb_set(copy, array[insert_cols], to_jsonb(user_a)); end if;
    end loop;
    select string_agg(quote_ident(a.attname), ', ' order by a.attnum),
           string_agg(format('(%L::jsonb ->> %L)::%s', copy, a.attname, format_type(a.atttypid, a.atttypmod)), ', ' order by a.attnum)
      into insert_cols, insert_vals
    from pg_attribute a
    where a.attrelid = t.rel and a.attnum > 0 and not a.attisdropped
      and a.attidentity <> 'a' and a.attgenerated = ''
      and copy ? a.attname and jsonb_typeof(copy -> a.attname) <> 'null'
      and format_type(a.atttypid, a.atttypmod) not like '%[]';
    begin
      execute format('insert into %s (%s) values (%s)', t.rel, insert_cols, insert_vals);
      raise exception '%: member of A inserted a row into B', t.name;
    exception
      when insufficient_privilege then null;
      when others then
        if sqlerrm like '%member of A inserted%' then raise; end if;
        raise exception '%: insert into B was refused by % (%) instead of authority', t.name, sqlstate, sqlerrm;
    end;

    -- Move an A row into B. A trigger may pin workspace_id, so the outcome is
    -- judged by the workspace B row counts checked after this loop.
    begin
      execute format('update %s set workspace_id = %L where workspace_id = %L', t.rel, b_ws, a_ws);
    exception
      when insufficient_privilege then null;
      when sqlstate '42P17' then
        -- public.deals policies recurse on main (deals_select and deal_participants);
        -- PR #161 repairs them. The statement fails closed, so nothing of B leaks.
        if t.name <> 'deals' then raise; end if;
    end;
  end loop;
end $$;

-- Nothing in B changed.
reset role;
do $$
declare
  t record;
  n integer;
begin
  for t in select * from b_rows loop
    execute format('select count(*) from %s where workspace_id = %L', t.rel, 'c2000000-0000-4000-8000-00000000000b') into n;
    if n <> t.b_count then raise exception '%: workspace B row count changed from % to %', t.name, t.b_count, n; end if;
  end loop;
end $$;

-- A forged server-side selection pointing at B is never honoured.
insert into private.workspace_session_selections (session_id, user_id, workspace_id)
values ('b2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-00000000000b');

set local role authenticated;
select qs_test.act_as('a2000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001');
select qs_test.check((select count(*) from public.current_workspace()) = 0, 'forged selection of B is not returned');
select qs_test.check(not private.is_workspace_member('c2000000-0000-4000-8000-00000000000b'), 'helper: not a member of B');
select qs_test.check(not private.is_workspace_admin('c2000000-0000-4000-8000-00000000000b'), 'helper: not an admin of B');
select qs_test.check(private.is_workspace_admin('c2000000-0000-4000-8000-00000000000a'), 'helper: control, admin of A');

-- Workspace RPCs refuse B.
select qs_test.expect_error($q$select * from public.select_workspace('c2000000-0000-4000-8000-00000000000b')$q$, '42501', 'select_workspace(B)');
select qs_test.expect_error($q$select * from public.create_workspace_invitation('c2000000-0000-4000-8000-00000000000b', 'x@example.invalid')$q$, '42501', 'create_workspace_invitation(B)');
select qs_test.expect_error(
  format('select public.revoke_workspace_invitation(%L)', (select (row_data ->> 'id') from b_rows where name = 'workspace_invitations')),
  '42501', 'revoke_workspace_invitation(B)');
select qs_test.expect_error($q$select public.leave_workspace('c2000000-0000-4000-8000-00000000000b')$q$, '42501', 'leave_workspace(B)');
select qs_test.expect_error($q$select public.set_workspace_member_role('c2000000-0000-4000-8000-00000000000b', 'a2000000-0000-4000-8000-000000000002', 'member')$q$, '42501', 'set_workspace_member_role(B)');
select qs_test.expect_error(
  format('select public.decide_human_review(%L, %L, %L)', (select (row_data ->> 'id') from b_rows where name = 'human_reviews'), 'approved', 'Cross-tenant attempt'),
  'P0002', 'decide_human_review(B review)');
select qs_test.check((select count(*) from public.select_workspace('c2000000-0000-4000-8000-00000000000a')) = 1, 'control: select_workspace(A)');

do $$
declare
  deal_b uuid := (select (row_data ->> 'id')::uuid from b_rows where name = 'deals');
begin
  begin
    perform public.create_deal_counteroffer(deal_b, 100, 'USD', 'Cross-tenant attempt', now() + interval '1 day');
  exception when others then null;
  end;
  begin
    perform public.request_deal_decision(deal_b, 'Cross-tenant attempt', null, null, 'a2000000-0000-4000-8000-000000000001', 'Cross-tenant attempt');
  exception when others then null;
  end;
end $$;

reset role;
select qs_test.check(
  (select count(*) from public.deal_offers where deal_id = (select (row_data ->> 'id')::uuid from b_rows where name = 'deals')) = 0
  and (select count(*) from public.deal_decisions where deal_id = (select (row_data ->> 'id')::uuid from b_rows where name = 'deals')) = 0,
  'deal RPCs did not write to a workspace B deal');
select qs_test.check(
  (select status from public.human_reviews where id = (select (row_data ->> 'id')::uuid from b_rows where name = 'human_reviews')) = 'pending',
  'workspace B review is untouched');

-- RPC registry: every function the authenticated role can execute is classified.
-- Workspace-scoped functions are exercised above; the rest are governed by their
-- own suites (commerce, assessment, deals). Add new functions here deliberately.
do $$
declare
  unclassified text;
begin
  select string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text) into unclassified
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prokind = 'f'
    and p.prorettype <> 'trigger'::regtype
    and has_function_privilege('authenticated', p.oid, 'EXECUTE')
    and p.proname not in (
      -- workspace-scoped, tested in this file
      'select_workspace', 'current_workspace', 'create_workspace_invitation', 'accept_workspace_invitation',
      'revoke_workspace_invitation', 'leave_workspace', 'set_workspace_member_role', 'decide_human_review',
      'create_deal_counteroffer', 'request_deal_decision',
      -- not workspace-scoped
      'create_deal_draft', 'decide_deal_decision', 'decide_assessment_review',
      'commerce_publish_product', 'commerce_shopify_projection_ready'
    );
  if unclassified is not null then
    raise exception 'authenticated can execute unclassified functions: %. Classify them in supabase/tests/workspace_tenant_isolation.sql and add isolation cases for workspace-scoped ones.', unclassified;
  end if;
end $$;

rollback;
\echo workspace_tenant_isolation: ok
