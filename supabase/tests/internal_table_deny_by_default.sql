-- The Corporate/Edge candidate deliberately keeps these internal tables
-- inaccessible to customer API roles. No policy is needed for deny-by-default.
-- Fail on missing tables, disabled RLS, or effective table/column privileges.
begin read only;
do $$
declare
  v text;
begin
  select string_agg(t.name, ', ' order by t.name) into v
  from (values
    ('private.assessment_intake_quota'),
    ('private.discovery_pilot_invites'),
    ('private.edge_installation_rate_windows'),
    ('private.edge_intake_jobs'),
    ('private.edge_intake_rate_limits'),
    ('public.contact_messages'),
    ('public.demo_events'),
    ('public.demo_interactions'),
    ('public.implementation_applications'),
    ('public.platform_admins'),
    ('public.platform_audit_events')
  ) t(name)
  left join pg_class c on c.oid = to_regclass(t.name)
  where c.oid is null or not c.relrowsecurity
    or c.relkind not in ('r','p')
    or exists (select 1 from pg_policy p where p.polrelid = c.oid)
    or exists (
      select 1 from (values ('anon'), ('authenticated')) r(name)
      where has_table_privilege(r.name,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         or has_any_column_privilege(r.name,c.oid,'SELECT,INSERT,UPDATE,REFERENCES')
    );
  if v is not null then
    raise exception 'Internal deny-by-default boundary changed: %', v;
  end if;
end $$;
select 'internal_table_deny_by_default: 11 tables passed' as verdict;
rollback;
