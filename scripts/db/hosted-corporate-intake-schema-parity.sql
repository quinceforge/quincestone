-- QS-MODERNIZATION 009: targeted schema parity for the Corporate intake reconciliation.
-- Read-only PostgreSQL 17 catalogue comparison against migration 20261226154308.
-- Exact deparsed definitions deliberately fail closed on unexpected drift.
-- Not a complete schema diff, migration repair, or authorization to deploy.
set local search_path = pg_catalog;
with expected_columns(relation_name,column_name,type_name,required,default_expr) as (
  values
    ('public.assessment_requests','assessment_status','text',true,'''human_review''::text'),
    ('public.assessment_requests','review_notes','text',false,null),
    ('public.assessment_requests','reviewed_by','uuid',false,null),
    ('public.assessment_requests','reviewed_at','timestamp with time zone',false,null),
    ('public.assessment_requests','reviewed_report','jsonb',true,'''{}''::jsonb'),
    ('public.assessment_requests','assessment_payload','jsonb',true,'''{}''::jsonb'),
    ('public.assessment_requests','assessment_report','jsonb',true,'''{}''::jsonb'),
    ('private.assessment_intake_quota','bucket_start','timestamp with time zone',true,null),
    ('private.assessment_intake_quota','scope','text',true,null),
    ('private.assessment_intake_quota','subject_key','text',true,null),
    ('private.assessment_intake_quota','request_count','integer',true,null),
    ('private.discovery_pilot_invites','id','uuid',true,'gen_random_uuid()'),
    ('private.discovery_pilot_invites','token_hash','text',true,null),
    ('private.discovery_pilot_invites','email_hash','text',true,null),
    ('private.discovery_pilot_invites','issued_by','uuid',false,null),
    ('private.discovery_pilot_invites','issued_at','timestamp with time zone',true,'statement_timestamp()'),
    ('private.discovery_pilot_invites','expires_at','timestamp with time zone',true,null),
    ('private.discovery_pilot_invites','revoked_at','timestamp with time zone',false,null),
    ('private.discovery_pilot_invites','used_at','timestamp with time zone',false,null),
    ('private.discovery_pilot_invites','bound_request_id','uuid',false,null)
), expected_constraints(relation_name,constraint_name,definition) as (
  values
    ('public.assessment_requests','assessment_requests_assessment_payload_check','CHECK ((jsonb_typeof(assessment_payload) = ''object''::text))'),
    ('public.assessment_requests','assessment_requests_assessment_report_check','CHECK ((jsonb_typeof(assessment_report) = ''object''::text))'),
    ('public.assessment_requests','assessment_requests_assessment_status_check','CHECK ((assessment_status = ANY (ARRAY[''human_review''::text, ''in_review''::text, ''approved''::text, ''changes_requested''::text, ''rejected''::text])))'),
    ('public.assessment_requests','assessment_requests_reviewed_by_fkey','FOREIGN KEY (reviewed_by) REFERENCES auth.users(id)'),
    ('private.assessment_intake_quota','assessment_intake_quota_pkey','PRIMARY KEY (bucket_start, scope, subject_key)'),
    ('private.assessment_intake_quota','assessment_intake_quota_request_count_check','CHECK (((request_count >= 1) AND (request_count <= 60)))'),
    ('private.assessment_intake_quota','assessment_intake_quota_scope_check','CHECK ((scope = ANY (ARRAY[''global''::text, ''email''::text])))'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_bound_request_id_key','UNIQUE (bound_request_id)'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_check','CHECK ((expires_at > issued_at))'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_check1','CHECK (((used_at IS NULL) = (bound_request_id IS NULL)))'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_check2','CHECK (((revoked_at IS NULL) OR (used_at IS NULL)))'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_email_hash_check','CHECK ((email_hash ~ ''^[0-9a-f]{64}$''::text))'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_issued_by_fkey','FOREIGN KEY (issued_by) REFERENCES auth.users(id) ON DELETE SET NULL'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_pkey','PRIMARY KEY (id)'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_token_hash_check','CHECK ((token_hash ~ ''^[0-9a-f]{64}$''::text))'),
    ('private.discovery_pilot_invites','discovery_pilot_invites_token_hash_key','UNIQUE (token_hash)')
), expected_indexes(relation_name,index_name,definition) as (
  values
    ('public.assessment_requests','public.assessment_requests_review_queue_idx','CREATE INDEX assessment_requests_review_queue_idx ON public.assessment_requests USING btree (assessment_status, created_at DESC)'),
    ('private.discovery_pilot_invites','private.discovery_pilot_invites_actor_idx','CREATE INDEX discovery_pilot_invites_actor_idx ON private.discovery_pilot_invites USING btree (issued_by, issued_at)'),
    ('private.discovery_pilot_invites','private.discovery_pilot_invites_email_idx','CREATE INDEX discovery_pilot_invites_email_idx ON private.discovery_pilot_invites USING btree (email_hash, expires_at)')
), checks as (
  select 'column: '||e.relation_name||'.'||e.column_name as gate,
    coalesce(format_type(a.atttypid,a.atttypmod)=e.type_name
      and a.attnotnull=e.required
      and pg_get_expr(d.adbin,d.adrelid) is not distinct from e.default_expr,false) as passed
  from expected_columns e
  left join pg_attribute a on a.attrelid=to_regclass(e.relation_name)
    and a.attname=e.column_name and a.attnum>0 and not a.attisdropped
  left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
  union all
  select 'constraint: '||e.relation_name||'.'||e.constraint_name,
    coalesce(c.convalidated and pg_get_constraintdef(c.oid)=e.definition
      and (c.contype not in ('p','u') or (i.indisvalid and i.indisready)),false)
  from expected_constraints e left join pg_constraint c on c.conrelid=to_regclass(e.relation_name)
    and c.conname=e.constraint_name
  left join pg_index i on i.indexrelid=c.conindid
  union all
  select 'index: '||e.index_name,
    coalesce(i.indisvalid and i.indisready and i.indrelid=to_regclass(e.relation_name)
      and pg_get_indexdef(i.indexrelid)=e.definition,false)
  from expected_indexes e left join pg_index i on i.indexrelid=to_regclass(e.index_name)
  union all
  select 'policy: assessment operator read only',
    exists (select 1 from pg_policies where schemaname='public' and tablename='assessment_requests'
      and policyname='assessment_requests_platform_read' and cmd='SELECT'
      and roles=array['authenticated']::name[] and qual='private.is_platform_operator(auth.uid())'
      and with_check is null and permissive='PERMISSIVE')
    and (select count(*) from pg_policies where schemaname='public' and tablename='assessment_requests')=1
  union all
  select 'policy: '||t.name||' no client policies',
    to_regclass('public.'||t.name) is not null and not exists (
      select 1 from pg_policies where schemaname='public' and tablename=t.name)
  from (values ('implementation_applications'),('contact_messages')) t(name)
)
select gate, case when passed then 'PASS' else 'BLOCK' end as status
from checks order by gate;
