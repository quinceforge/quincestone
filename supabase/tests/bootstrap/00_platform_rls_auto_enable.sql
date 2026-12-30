-- CI-only bootstrap. NOT a migration and never applied to a hosted project.
--
-- Migrations 20260812170553, 20260812172719 and 20260812172735 revoke and grant on
-- public.rls_auto_enable(), but no tracked migration creates it. On hosted Supabase the
-- function and its event trigger are installed by the platform when automatic RLS is
-- enabled for a project. To replay the history from zero, CI recreates an equivalent:
-- every table created in schema public gets row level security enabled.
--
-- ASSUMPTION: this matches the canonical project's object in behaviour, not byte for byte.
-- Confirm with pg_get_functiondef('public.rls_auto_enable()'::regprocedure) and
-- pg_event_trigger on the canonical quincestone project before relying on it.
create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  cmd record;
begin
  for cmd in
    select * from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
      and schema_name = 'public'
  loop
    execute format('alter table %s enable row level security', cmd.object_identity);
  end loop;
end;
$$;

drop event trigger if exists ensure_rls;
create event trigger ensure_rls on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();
