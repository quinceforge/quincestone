-- QS-PROD-015.4: SELECT-only catalogue preflight.
-- Run only against an explicitly identified Quincestone environment.
-- No customer rows, function execution, DDL, grants or writes.
-- A pass is necessary, never sufficient, for runtime qualification.
with targets as (
  select c.oid,c.relname,c.relrowsecurity
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname in ('assessment_requests','implementation_applications','contact_messages')
), rpc as (
  select p.oid,p.prosecdef,p.proconfig,p.prorettype
  from pg_catalog.pg_proc p
  where p.oid=pg_catalog.to_regprocedure('public.submit_public_form(text,jsonb)')
), gates as (
  select 'all_three_tables_rls' as gate, count(*)=3 and coalesce(bool_and(relrowsecurity),false) as passed from targets
  union all select 'assessment_anonymous_cannot_insert_authority_fields', not exists (
    select 1 from targets t join pg_catalog.pg_attribute a on a.attrelid=t.oid
    where t.relname='assessment_requests' and a.attnum>0 and not a.attisdropped
      and a.attname in ('id','created_at','assessment_status','review_notes','reviewed_by','reviewed_at','reviewed_report')
      and pg_catalog.has_column_privilege('anon',t.oid,a.attnum,'INSERT')
  )
  union all select 'all_three_tables_no_public_role_direct_write',count(*)=3 and not exists (
    select 1 from targets t cross join (values ('anon'),('authenticated')) as roles(role_name)
    where pg_catalog.has_table_privilege(roles.role_name,t.oid,'INSERT,UPDATE,DELETE,TRUNCATE')
      or exists (select 1 from pg_catalog.pg_attribute a where a.attrelid=t.oid and a.attnum>0 and not a.attisdropped
        and pg_catalog.has_column_privilege(roles.role_name,t.oid,a.attnum,'INSERT,UPDATE'))
  ) from targets
  union all select 'all_three_tables_no_anonymous_read',count(*)=3 and not exists (
    select 1 from targets t where pg_catalog.has_table_privilege('anon',t.oid,'SELECT') or exists (
      select 1 from pg_catalog.pg_attribute a where a.attrelid=t.oid and a.attnum>0 and not a.attisdropped
      and pg_catalog.has_column_privilege('anon',t.oid,a.attnum,'SELECT')
    )
  ) from targets
  union all select 'assessment_operator_read_grant', coalesce((select pg_catalog.has_table_privilege('authenticated',oid,'SELECT') from targets where relname='assessment_requests'),false)
  union all select 'assessment_operator_read_policy_present',exists (
    select 1 from pg_catalog.pg_policies where schemaname='public' and tablename='assessment_requests'
      and policyname='assessment_requests_platform_read' and cmd='SELECT' and 'authenticated'=any(roles)
  )
  union all select 'assessment_structured_columns',count(*)=2 from information_schema.columns
    where table_schema='public' and table_name='assessment_requests'
      and column_name in ('assessment_payload','assessment_report') and data_type='jsonb'
  union all select 'intake_rpc_returns_uuid',exists (select 1 from rpc where prorettype='uuid'::regtype)
  union all select 'intake_rpc_empty_search_path',exists (select 1 from rpc where 'search_path=""'=any(proconfig))
  union all select 'intake_rpc_anon_and_authenticated_execute',exists (
    select 1 from rpc where pg_catalog.has_function_privilege('anon',oid,'EXECUTE')
      and pg_catalog.has_function_privilege('authenticated',oid,'EXECUTE')
  )
)
select gate,passed from gates order by gate;
