-- Least privilege for the Data API roles. Additive; no data changes.
--
-- Supabase's classic default ACL grants ALL on new public tables to anon and authenticated,
-- which includes TRUNCATE, TRIGGER and REFERENCES. Replaying this repository's migration
-- history on Supabase Postgres 17 leaves 22 public tables (including platform_admins,
-- deals, deal_events, human_reviews and policies) truncatable by anon or authenticated.
-- TRUNCATE is not subject to row level security. PostgREST and pg_graphql never issue
-- TRUNCATE, TRIGGER or REFERENCES, so revoking them changes no API behaviour; it removes
-- privileges that would matter only if another path to SQL as those roles appeared.
--
-- Whether the canonical project carries the same grants is not verified here. Check with:
--   select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
--   where n.nspname = 'public' and has_table_privilege('anon', c.oid, 'TRUNCATE');
do $$
declare
  t regclass;
begin
  for t in
    select c.oid::regclass
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
  loop
    execute format('revoke truncate, trigger, references on table %s from anon, authenticated', t);
  end loop;
end;
$$;

-- Tables created later by the migration role inherit the narrower default.
alter default privileges for role postgres in schema public
  revoke truncate, trigger, references on tables from anon, authenticated;
