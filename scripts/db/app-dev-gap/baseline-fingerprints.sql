-- Read-only, source-model versus hosted Dev metadata comparison.
-- No row values, credentials, owner role names, or raw routine bodies returned.
with targets(schema_name, relation_name) as (values
 ('auth','users'),('public','workspaces'),('public','workspace_members'),('public','customers'),
 ('public','commerce_customers'),('public','commerce_orders'),('public','commerce_payments'),
 ('public','commerce_fulfillments'),('public','commerce_refunds')),
 relations as (
  select t.schema_name,t.relation_name,c.oid,c.relrowsecurity,c.relforcerowsecurity
  from targets t left join pg_namespace n on n.nspname=t.schema_name
  left join pg_class c on c.relnamespace=n.oid and c.relname=t.relation_name
 ), fingerprints as (
 select schema_name||'.'||relation_name object_name, 'columns' kind,
 case when oid is null then 'MISSING' else
 md5(coalesce((select string_agg(jsonb_build_array(a.attname,format_type(a.atttypid,a.atttypmod),
 a.attnotnull,a.attidentity,a.attgenerated,pg_get_expr(d.adbin,d.adrelid))::text, E'\n' order by a.attname)
 from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
 where a.attrelid=r.oid and a.attnum>0 and not a.attisdropped),'')) end fingerprint
 from relations r
 union all
 select schema_name||'.'||relation_name,'constraints',
 case when oid is null then 'MISSING' else md5(coalesce((select string_agg(
 jsonb_build_array(x.conname,pg_get_constraintdef(x.oid),x.convalidated)::text,E'\n' order by x.conname)
 from pg_constraint x where x.conrelid=r.oid),'')) end from relations r
 union all
 select schema_name||'.'||relation_name,'triggers',
 case when oid is null then 'MISSING' else md5(coalesce((select string_agg(
 jsonb_build_array(t.tgname,pg_get_triggerdef(t.oid),t.tgenabled)::text,E'\n' order by t.tgname)
 from pg_trigger t where t.tgrelid=r.oid and not t.tgisinternal),'')) end from relations r
 union all
 select r.schema_name||'.'||r.relation_name,'rls-policies',
 case when r.oid is null then 'MISSING' else md5(jsonb_build_array(r.relrowsecurity,r.relforcerowsecurity,
 (select string_agg(jsonb_build_array(p.policyname,p.permissive,p.roles,p.cmd,p.qual,p.with_check)::text,E'\n' order by p.policyname)
 from pg_policies p where p.schemaname=r.schema_name and p.tablename=r.relation_name))::text) end
 from relations r
 )
 select object_name,kind,fingerprint from fingerprints order by object_name,kind;
