-- QS-BUILD-007: restore existing workspace-member read paths, not mutation authority.
-- The existing RLS policies and auth.uid()-bound membership helper remain the authority.
-- No anonymous read, provider activation, row modification or consequential mutation grant.
do $guard$
declare relation_name text;
begin
  foreach relation_name in array array['customers','interactions','human_reviews','intelligence_traces','knowledge_documents','policies','operational_alerts'] loop
    if not exists (
      select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname=relation_name and c.relkind='r' and c.relrowsecurity
    ) then raise exception 'Required RLS missing on %', relation_name; end if;
    if not exists (
      select 1 from pg_policies p where p.schemaname='public' and p.tablename=relation_name
      and p.cmd='SELECT' and 'authenticated'=any(p.roles)
      and p.qual like '%private.is_workspace_member%'
    ) then raise exception 'Required workspace-member read policy missing on %', relation_name; end if;
  end loop;
end $guard$;

grant select (id, workspace_id, full_name, email) on public.customers to authenticated;
grant select (id, workspace_id, source, status, message, created_at, customer_id, trace_id, intent, qualification, outcome) on public.interactions to authenticated;
grant select (id, workspace_id, status, priority, reason, proposed_action, decision, decision_reason, actor_user_id, created_at, reviewed_at, customer_id, interaction_id, trace_id) on public.human_reviews to authenticated;
grant select (id, workspace_id, trace_id, status, duration_ms, intent, qualification, policy, workflow, escalation, action_proposal, outcome, interaction_id, execution_version, created_at) on public.intelligence_traces to authenticated;
grant select (id, workspace_id, title, version, status, updated_at) on public.knowledge_documents to authenticated;
grant select (id, workspace_id, name, description, effect, priority, status, updated_at) on public.policies to authenticated;
grant select (id, workspace_id, severity, status, title, description, source, evidence, correlation_id, first_seen_at, last_seen_at, acknowledged_at, resolved_at) on public.operational_alerts to authenticated;

-- Structural privileges are not part of an App read contract; RLS does not protect TRUNCATE.
revoke truncate, references, trigger, maintain on table public.customers, public.interactions, public.human_reviews, public.intelligence_traces, public.knowledge_documents, public.policies, public.operational_alerts from anon, authenticated;
