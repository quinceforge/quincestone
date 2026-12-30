-- QS-MODERNIZATION-009: read-only effective Data API role privilege audit.
-- Run on PostgreSQL 17+; returns catalog metadata only. No application rows,
-- privileged function calls, role changes or DDL. Positive results are review
-- findings, not proof that an HTTP endpoint can exercise the SQL privilege.
with api_roles(role_name) as (
  values ('anon'::text), ('authenticated'::text)
), relations as (
  select c.oid, n.nspname, c.relname
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p','v','m','f')
), privileges(privilege_name) as (
  values ('TRUNCATE'::text), ('TRIGGER'::text), ('REFERENCES'::text), ('MAINTAIN'::text)
)
select r.role_name, p.privilege_name,
       count(t.oid) as relation_count,
       coalesce(array_agg(t.nspname || '.' || t.relname order by t.nspname,t.relname)
         filter (where t.oid is not null), array[]::text[]) as relations
from api_roles r cross join privileges p
left join relations t on pg_catalog.has_table_privilege(r.role_name,t.oid,p.privilege_name)
group by r.role_name,p.privilege_name
order by r.role_name,p.privilege_name;
