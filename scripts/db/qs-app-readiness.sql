-- QS-APP-014: read-only structural readiness, not migration or release authority.
-- Returns only schema object names and problems, never business or identity rows.
-- Empty output is necessary but not sufficient: run isolation and E2E tests separately.
with
required_public(name) as (
  values ('deals'), ('deal_participants'), ('deal_offers'), ('deal_terms'),
    ('deal_decisions'), ('deal_events'), ('business_opportunities'),
    ('deal_agreement_reviews'), ('deal_agreement_acknowledgements'),
    ('deal_invoice_drafts'), ('deal_delivery_plans'), ('deal_commercial_requests'),
    ('deal_sandbox_invoices'), ('business_projects'), ('business_project_tasks'),
    ('business_project_documents'), ('business_deal_progress'), ('business_deal_progress_ack'),
    ('business_expenses'), ('business_project_budget_versions')
),
required_private(name) as (
  values ('qde_sandbox_admission'), ('qs_execution_requests'), ('qs_finance_requests')
),
dependencies(name) as (
  values ('public.workspaces'), ('public.workspace_members'), ('public.customers'),
    ('public.commerce_stripe_events'), ('auth.users')
),
required_rpc(signature, caller) as (
  values
    ('create_deal_draft(text,text,text,bigint,text,text,timestamptz,uuid)', 'authenticated'),
    ('propose_deal(uuid)', 'authenticated'),
    ('create_deal_counteroffer(uuid,uuid,integer,bigint,text,text,timestamptz)', 'authenticated'),
    ('accept_deal_offer(uuid,integer)', 'authenticated'),
    ('request_deal_decision(uuid,text,uuid,uuid,uuid,text)', 'authenticated'),
    ('decide_deal_decision(uuid,text,text)', 'authenticated'),
    ('invite_deal_participant(uuid,uuid,text,text,text)', 'authenticated'),
    ('remove_deal_participant(uuid)', 'authenticated'),
    ('qs_create_opportunity(uuid,uuid,text,text,integer,uuid)', 'authenticated'),
    ('qs_transition_opportunity(uuid,uuid,integer,text)', 'authenticated'),
    ('qs_prepare_opportunity_proposal(uuid,uuid,integer)', 'authenticated'),
    ('qs_request_deal_decision(uuid,text,uuid,uuid,text,uuid)', 'authenticated'),
    ('qs_commercial_review(uuid,uuid,integer,text,uuid,text,uuid,text,bigint,date)', 'authenticated'),
    ('qs_issue_sandbox_invoice(uuid)', 'authenticated'),
    ('qs_begin_sandbox_checkout(uuid)', 'authenticated'),
    ('qs_bind_sandbox_checkout(uuid,text)', 'service_role'),
    ('qs_reconcile_sandbox_checkout(jsonb)', 'service_role'),
    ('qs_business_execution(uuid,uuid,text,jsonb)', 'authenticated'),
    ('qs_ack_business_progress(uuid)', 'authenticated'),
    ('qs_finance_command(uuid,uuid,text,jsonb)', 'authenticated'),
    ('qs_finance_report(uuid)', 'authenticated')
),
pub as (select name, to_regclass('public.' || name) as oid from required_public),
priv as (select name, to_regclass('private.' || name) as oid from required_private),
rpc as (select signature, caller, to_regprocedure('public.' || signature) as oid from required_rpc),
problems as (
  select 'missing dependency' as issue, name as object_name
    from dependencies where to_regclass(name) is null
  union all
  select 'missing public relation', name from pub where oid is null
  union all
  select 'missing private relation', name from priv where oid is null
  union all
  select 'not a row-secured table', p.name from pub p join pg_class c on c.oid=p.oid
    where c.relkind not in ('r','p') or not c.relrowsecurity
  union all
  select 'missing authenticated read', name from pub where oid is not null
    and not has_any_column_privilege('authenticated',oid,'SELECT')
  union all
  select 'unexpected anonymous read', name from pub where oid is not null
    and has_any_column_privilege('anon',oid,'SELECT')
  union all
  select 'unexpected direct write by ' || r.role_name, p.name
    from pub p cross join (values ('anon'),('authenticated')) r(role_name)
    where p.oid is not null and (
      has_any_column_privilege(r.role_name,p.oid,'INSERT') or
      has_any_column_privilege(r.role_name,p.oid,'UPDATE') or
      has_table_privilege(r.role_name,p.oid,'DELETE,TRUNCATE')
    )
  union all
  select 'unexpected private access by ' || r.role_name, p.name
    from priv p cross join (values ('anon'),('authenticated'),('service_role')) r(role_name)
    where p.oid is not null and (
      has_any_column_privilege(r.role_name,p.oid,'SELECT,INSERT,UPDATE,REFERENCES') or
      has_table_privilege(r.role_name,p.oid,'DELETE,TRUNCATE,TRIGGER')
    )
  union all
  select 'missing RPC', signature from rpc where oid is null
  union all
  select 'missing execute for ' || caller, signature from rpc
    where oid is not null and not has_function_privilege(caller,oid,'EXECUTE')
  union all
  select 'unexpected RPC execution', signature from rpc where oid is not null
    and (has_function_privilege('anon',oid,'EXECUTE') or
      (caller='service_role' and has_function_privilege('authenticated',oid,'EXECUTE')))
)
select issue,object_name from problems order by issue,object_name;
