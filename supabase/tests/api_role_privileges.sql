-- Catalogue-level authorization invariants for the Data API roles.
-- Runs after the full migration history (scripts/db/replay-migrations.sh). Read-only
-- apart from rolled-back probes. Never point this at production.
\set ON_ERROR_STOP on
begin;
\if :{?corporate_candidate}
\else
\set corporate_candidate true
\endif
select set_config('qs.test.corporate_candidate', :'corporate_candidate', true);

-- 1. Every table in public has row level security enabled.
do $$
declare v text;
begin
  select string_agg(c.relname, ', ' order by c.relname) into v
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity;
  if v is not null then raise exception 'public tables without RLS: %', v; end if;
end $$;

-- 2. API roles hold no privilege that bypasses or sidesteps RLS.
do $$
declare v text;
begin
  select string_agg(format('%s:%s', c.relname, r.rolname), ', ' order by c.relname, r.rolname) into v
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  cross join (values ('anon'), ('authenticated')) r(rolname)
  where n.nspname = 'public' and c.relkind in ('r', 'p')
    and (has_table_privilege(r.rolname, c.oid, 'TRUNCATE')
      or has_table_privilege(r.rolname, c.oid, 'TRIGGER')
      or has_table_privilege(r.rolname, c.oid, 'REFERENCES'));
  if v is not null then raise exception 'API roles hold TRUNCATE/TRIGGER/REFERENCES on: %', v; end if;
end $$;

-- 3. Every SECURITY DEFINER function in public or private pins its search_path.
do $$
declare v text;
begin
  select string_agg(p.oid::regprocedure::text, ', ') into v
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where p.prosecdef and n.nspname in ('public', 'private')
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) s where s like 'search_path=%');
  if v is not null then raise exception 'SECURITY DEFINER without search_path: %', v; end if;
end $$;

-- 4. The tracked Corporate migration permits only two exact anonymous SECURITY
-- DEFINER signatures. Require both, with empty search_path and no PUBLIC EXECUTE.
-- Explicit false mode is retained for pre-migration baseline checks.
-- Trigger functions cannot be called directly.
do $$
declare v text;
  candidate boolean := current_setting('qs.test.corporate_candidate')::boolean;
  intake_oids oid[] := array[
    to_regprocedure('public.submit_public_form(text,jsonb)')::oid,
    to_regprocedure('public.submit_discovery_readiness(uuid,jsonb,text)')::oid
  ];
begin
  select string_agg(p.oid::regprocedure::text, ', ') into v
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where p.prosecdef and n.nspname in ('public', 'private')
    and p.prorettype <> 'trigger'::regtype
    and has_function_privilege('anon', p.oid, 'EXECUTE')
    and not (candidate and coalesce(p.oid = any(intake_oids), false));
  if v is not null then raise exception 'anon can execute unexpected SECURITY DEFINER: %', v; end if;

  if candidate and (select count(*) from pg_proc p
    where p.oid = any(intake_oids) and p.prosecdef
      and exists (select 1 from unnest(p.proconfig) setting
                  where setting in ('search_path=""','search_path='))
      and has_function_privilege('anon', p.oid, 'EXECUTE')
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and not exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f',p.proowner))) a
                      where a.grantee = 0 and a.privilege_type = 'EXECUTE')) <> 2 then
    raise exception 'Corporate intake RPC authorization contract incomplete';
  end if;
end $$;

-- The candidate removes inherited platform authority table access. Check
-- effective privileges, including column-level grants, before role probes.
do $$
declare v text;
begin
  if not current_setting('qs.test.corporate_candidate')::boolean then return; end if;
  select string_agg(format('%s:%s',t.table_name,r.role_name), ', ') into v
  from (values ('public.platform_admins'), ('public.platform_audit_events')) t(table_name)
  cross join (values ('anon'), ('authenticated')) r(role_name)
  where has_any_column_privilege(r.role_name,t.table_name,'SELECT')
     or has_any_column_privilege(r.role_name,t.table_name,'INSERT')
     or has_any_column_privilege(r.role_name,t.table_name,'UPDATE')
     or has_any_column_privilege(r.role_name,t.table_name,'REFERENCES')
     or has_table_privilege(r.role_name,t.table_name,'DELETE,TRUNCATE,TRIGGER');
  if v is not null then raise exception 'direct platform authority privileges: %',v; end if;
end $$;

-- 5. anon has no usage on the private schema.
do $$
begin
  if has_schema_privilege('anon', 'private', 'USAGE') then
    raise exception 'anon has USAGE on schema private';
  end if;
end $$;

-- 6. Behaviour: neither API role can read or write platform authority rows.
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000a1', 'authz-probe@example.invalid', 'authenticated', 'authenticated');
insert into public.platform_admins (user_id, role, active)
values ('00000000-0000-4000-8000-0000000000a1', 'admin', true);

set local role anon;
do $$
declare n int;
begin
  begin
    select count(*) into n from public.platform_admins;
    if n <> 0 then raise exception 'anon can read platform_admins (% rows)', n; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.platform_admins (user_id) values ('00000000-0000-4000-8000-0000000000a1');
    raise exception 'anon inserted into platform_admins';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000a2', 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare n int;
begin
  begin
    select count(*) into n from public.platform_admins;
    if n <> 0 then raise exception 'authenticated non-admin can read platform_admins (% rows)', n; end if;
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.platform_admins (user_id) values ('00000000-0000-4000-8000-0000000000a2');
    raise exception 'authenticated inserted into platform_admins';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.platform_admins set active = false;
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'authenticated updated % platform_admins rows', n; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

rollback;
\echo api_role_privileges: ok
