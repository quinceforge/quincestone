-- Only used on a fresh local instance. Recreate the observed API defaults
-- before loading repository DDL and explicit grants. Never use a hosted URL.
create schema if not exists private;
grant usage on schema private to authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant truncate, references, trigger on tables to service_role;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;
