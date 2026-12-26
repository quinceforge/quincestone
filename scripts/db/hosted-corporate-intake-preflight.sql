-- QS-MODERNIZATION 009: hosted Corporate intake release preflight.
-- Read-only catalogue inspection; safe before authorization for production mutation.
-- Run on the explicit target database. Every row must report PASS before
-- enabling Corporate intake. This does not replace behavioral or migration replay tests.
with rpc(signature, public_intake) as (
  values ('public.submit_public_form(text,jsonb)',true),
         ('public.submit_discovery_readiness(uuid,jsonb,text)',true),
         ('public.decide_assessment_review(uuid,text,text,jsonb)',false),
         ('public.issue_discovery_pilot_invite(text,boolean,boolean)',false)
), intake(table_name, trigger_name) as (
  values ('assessment_requests','assessment_intake_quota_guard'),
         ('implementation_applications','application_intake_quota_guard'),
         ('contact_messages','contact_intake_quota_guard')
), checks as (
  select 'rpc: '||r.signature as gate,
    coalesce(p.prosecdef and
      exists (select 1 from unnest(p.proconfig) setting where setting in ('search_path=""','search_path=')) and
      has_function_privilege('anon',p.oid,'EXECUTE')=r.public_intake and
      has_function_privilege('authenticated',p.oid,'EXECUTE') and
      not exists (select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE'),false) as passed
  from rpc r left join pg_proc p on p.oid=to_regprocedure(r.signature)
  union all
  select 'quota trigger: '||i.table_name,
    exists (select 1 from pg_trigger t where t.tgrelid=to_regclass('public.'||i.table_name)
      and t.tgname=i.trigger_name and not t.tgisinternal and t.tgenabled in ('O','A')
      and t.tgfoid=to_regprocedure('private.guard_assessment_intake()')
      and (t.tgtype & 7)=7)
  from intake i
  union all
  select 'table boundary: '||i.table_name, coalesce(c.relrowsecurity and
    not exists (select 1 from (values ('anon'),('authenticated')) r(role_name)
      where has_any_column_privilege(r.role_name,c.oid,'INSERT') or
            has_any_column_privilege(r.role_name,c.oid,'UPDATE') or
            has_table_privilege(r.role_name,c.oid,'DELETE') or
            has_table_privilege(r.role_name,c.oid,'TRUNCATE')) and
    not has_any_column_privilege('anon',c.oid,'SELECT'),false)
  from intake i left join pg_class c on c.oid=to_regclass('public.'||i.table_name)
  union all
  select 'private table: '||n.name, coalesce(c.relrowsecurity and
    not has_schema_privilege('anon','private','USAGE') and
    not exists (select 1 from (values ('anon'),('authenticated')) r(role_name)
      where has_any_column_privilege(r.role_name,c.oid,'SELECT') or
            has_any_column_privilege(r.role_name,c.oid,'INSERT') or
            has_any_column_privilege(r.role_name,c.oid,'UPDATE') or
            has_table_privilege(r.role_name,c.oid,'DELETE')),false)
  from (values ('assessment_intake_quota'),('discovery_pilot_invites')) n(name)
  left join pg_class c on c.oid=to_regclass('private.'||n.name)
  union all
  select 'assessment column: '||n.name, exists (select 1 from pg_attribute a
    where a.attrelid=to_regclass('public.assessment_requests') and a.attname=n.name and a.attnum>0 and not a.attisdropped)
  from (values ('assessment_payload'),('assessment_report'),('reviewed_report')) n(name)
)
select gate, case when passed then 'PASS' else 'BLOCK' end as status
from checks order by gate;
