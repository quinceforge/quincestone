-- Certify the exact workspace-member read contract recovered in
-- 20261219121751_qs_build_007_workspace_member_read_contract.sql.
-- Read-only catalogue assertions; tenant isolation is tested separately.
begin read only;
do $contract$
declare
  failures text;
begin
  with expected(table_name, columns) as (values
    ('customers', array['id', 'workspace_id', 'full_name', 'email']),
    ('interactions', array['id', 'workspace_id', 'source', 'status', 'message', 'created_at', 'customer_id', 'trace_id', 'intent', 'qualification', 'outcome']),
    ('human_reviews', array['id', 'workspace_id', 'status', 'priority', 'reason', 'proposed_action', 'decision', 'decision_reason', 'actor_user_id', 'created_at', 'reviewed_at', 'customer_id', 'interaction_id', 'trace_id']),
    ('intelligence_traces', array['id', 'workspace_id', 'trace_id', 'status', 'duration_ms', 'intent', 'qualification', 'policy', 'workflow', 'escalation', 'action_proposal', 'outcome', 'interaction_id', 'execution_version', 'created_at']),
    ('knowledge_documents', array['id', 'workspace_id', 'title', 'version', 'status', 'updated_at']),
    ('policies', array['id', 'workspace_id', 'name', 'description', 'effect', 'priority', 'status', 'updated_at']),
    ('operational_alerts', array['id', 'workspace_id', 'severity', 'status', 'title', 'description', 'source', 'evidence', 'correlation_id', 'first_seen_at', 'last_seen_at', 'acknowledged_at', 'resolved_at'])
  ), checks as (
    select e.table_name, col.column_name,
      c.oid is not null and c.relrowsecurity
      and a.attnum is not null
      and has_column_privilege('authenticated', c.oid, a.attnum, 'SELECT')
      as readable
    from expected e
    cross join lateral unnest(e.columns) col(column_name)
    left join pg_class c on c.oid = to_regclass('public.' || e.table_name)
    left join pg_attribute a on a.attrelid = c.oid
      and a.attname = col.column_name and a.attnum > 0 and not a.attisdropped
  )
  select string_agg(table_name || '.' || column_name, ', ' order by table_name, column_name)
    into failures from checks where readable is not true;
  if failures is not null then
    raise exception 'workspace read contract missing: %', failures;
  end if;

  select string_agg(t.table_name, ', ' order by t.table_name) into failures
  from (values ('customers'), ('interactions'), ('human_reviews'), ('intelligence_traces'), ('knowledge_documents'), ('policies'), ('operational_alerts')) t(table_name)
  where not exists (
    select 1 from pg_policies p
    where p.schemaname = 'public' and p.tablename = t.table_name
      and p.cmd = 'SELECT' and 'authenticated' = any(p.roles)
      and p.qual like '%private.is_workspace_member%'
  ) or exists (
    select 1 from (values ('anon'), ('authenticated')) r(role_name)
    where has_table_privilege(r.role_name, to_regclass('public.' || t.table_name),
      'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
  );
  if failures is not null then
    raise exception 'workspace read policy or structural privilege boundary changed: %', failures;
  end if;
end $contract$;
select 'workspace_member_read_contract: 71 columns, 7 tables passed' as verdict;
rollback;
