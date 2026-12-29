-- QS-MODERNIZATION-009: catalogue-only audit of future public relation grants.
-- Global defaults are included because they also affect public-schema relations.
-- A grant is a review finding, not proof of a reachable HTTP operation.
select pg_catalog.pg_get_userbyid(d.defaclrole) as creator_role,
       coalesce(n.nspname, '(global)') as schema_name,
       coalesce(r.rolname, 'PUBLIC') as grantee,
       a.privilege_type,
       a.is_grantable
from pg_catalog.pg_default_acl d
left join pg_catalog.pg_namespace n on n.oid = d.defaclnamespace
cross join lateral pg_catalog.aclexplode(d.defaclacl) a
left join pg_catalog.pg_roles r on r.oid = a.grantee
where d.defaclobjtype = 'r'
  and (d.defaclnamespace = 0 or n.nspname = 'public')
  and (r.rolname in ('anon', 'authenticated') or a.grantee = 0)
  and a.privilege_type in ('TRUNCATE', 'TRIGGER', 'REFERENCES', 'MAINTAIN')
order by 1, 2, 3, 4;
