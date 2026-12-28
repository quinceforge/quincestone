-- Schema only. Compare the Dev commerce, Account and platform boundary without reading application rows.
with rel as (
  select * from pg_class where relnamespace = 'public'::regnamespace
    and relkind in ('r','v') and relname ~ '^(commerce_|platform_|account_)'
), api(r) as (values ('anon'::name),('authenticated'::name),('service_role'::name)),
objects(kind, obj, definition) as (
  select 'relation', relname::text, jsonb_build_array(relkind,relrowsecurity,relforcerowsecurity,reloptions,
    case when relkind='v' then pg_get_viewdef(oid,false) end)
    from rel
  union all
  select 'columns', c.relname, jsonb_agg(jsonb_build_array(a.attname,format_type(a.atttypid,a.atttypmod),
    a.attnotnull,a.attidentity,a.attgenerated,pg_get_expr(d.adbin,d.adrelid)) order by a.attnum)
    from rel c join pg_attribute a on a.attrelid=c.oid
    left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
    where a.attnum>0 and not a.attisdropped group by c.relname
  union all
  select 'constraints', c.relname, jsonb_agg(jsonb_build_array(k.conname,pg_get_constraintdef(k.oid)) order by k.conname collate "C")
    from rel c join pg_constraint k on k.conrelid=c.oid group by c.relname
  union all
  select 'indexes', c.relname, jsonb_agg(pg_get_indexdef(i.indexrelid) order by pg_get_indexdef(i.indexrelid) collate "C")
    from rel c join pg_index i on i.indrelid=c.oid group by c.relname
  union all
  select 'policies', c.relname, jsonb_agg(jsonb_build_array(p.policyname,p.permissive,p.cmd,
    array(select role_name from unnest(p.roles) role_name order by role_name collate "C"),p.qual,p.with_check)
    order by p.policyname collate "C")
    from rel c join pg_policies p on p.schemaname='public' and p.tablename=c.relname group by c.relname
  union all
  select 'triggers', c.relname, jsonb_agg(jsonb_build_array(t.tgenabled,pg_get_triggerdef(t.oid)) order by t.tgname collate "C")
    from rel c join pg_trigger t on t.tgrelid=c.oid where not t.tgisinternal group by c.relname
  union all
  select 'privileges', c.relname, jsonb_agg(jsonb_build_array(r,perm,has_table_privilege(r,c.oid,perm))
    order by r collate "C",perm collate "C")
    from rel c cross join api cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) perm
    group by c.relname
  union all
  select 'routine', n.nspname||'.'||p.proname||'('||oidvectortypes(p.proargtypes)||')',
    jsonb_build_array(pg_get_functiondef(p.oid),
      array(select has_function_privilege(r,p.oid,'EXECUTE') from api order by r collate "C"))
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')
      and (p.proname ~ '^(commerce_|account_|is_platform_|record_platform_)' or p.proname='process_stripe_webhook_event')
)
select kind || '/' || obj as object_key, encode(sha256(convert_to(definition::text,'UTF8')),'hex') as fingerprint
from objects order by 1;
