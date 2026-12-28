-- Catalogue-level authorization invariants for the Data API roles.
-- Runs after the full migration history (scripts/db/replay-migrations.sh). Read-only
-- apart from rolled-back probes. Never point this at production.
\set ON_ERROR_STOP on
begin;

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

-- Workspace App reads must survive replay without widening the API boundary.
-- Exact column contract from 20261219121751; do not revoke legitimate scoped
-- writes on knowledge_documents or policies as part of this read assertion.
do $workspace_read_contract$
declare
  relation_name text;
  required_columns text[];
  col text;
  api_role text;
  relation_oid regclass;
begin
  for relation_name, required_columns in
    select * from (values
      ('customers', array['id','workspace_id','full_name','email']),
      ('interactions', array['id','workspace_id','source','status','message','created_at','customer_id','trace_id','intent','qualification','outcome']),
      ('human_reviews', array['id','workspace_id','status','priority','reason','proposed_action','decision','decision_reason','actor_user_id','created_at','reviewed_at','customer_id','interaction_id','trace_id']),
      ('intelligence_traces', array['id','workspace_id','trace_id','status','duration_ms','intent','qualification','policy','workflow','escalation','action_proposal','outcome','interaction_id','execution_version','created_at']),
      ('knowledge_documents', array['id','workspace_id','title','version','status','updated_at']),
      ('policies', array['id','workspace_id','name','description','effect','priority','status','updated_at']),
      ('operational_alerts', array['id','workspace_id','severity','status','title','description','source','evidence','correlation_id','first_seen_at','last_seen_at','acknowledged_at','resolved_at'])
    ) as required(name, cols)
  loop
    relation_oid := to_regclass('public.' || relation_name);
    if relation_oid is null or not exists (
      select 1 from pg_class where oid=relation_oid and relrowsecurity
    ) or not exists (
      select 1 from pg_policies p where p.schemaname='public' and p.tablename=relation_name
        and p.cmd='SELECT' and 'authenticated'=any(p.roles)
        and p.qual like '%private.is_workspace_member%'
    ) then
      raise exception 'Workspace read policy missing: %', relation_name;
    end if;
    foreach col in array required_columns loop
      if not has_column_privilege('authenticated',relation_oid,col,'SELECT') then
        raise exception 'Workspace App read grant missing: %.%',relation_name,col;
      end if;
    end loop;
    if has_table_privilege('anon',relation_oid,'SELECT,INSERT,UPDATE,DELETE')
       or has_any_column_privilege('anon',relation_oid,'SELECT,INSERT,UPDATE') then
      raise exception 'Unexpected anonymous workspace access: %',relation_name;
    end if;
    foreach api_role in array array['anon','authenticated'] loop
      if has_table_privilege(api_role,relation_oid,'TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
         or has_any_column_privilege(api_role,relation_oid,'REFERENCES') then
        raise exception 'Unexpected workspace structural privilege: % on %',api_role,relation_name;
      end if;
    end loop;
  end loop;
end $workspace_read_contract$;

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

-- 4. Anonymous SECURITY DEFINER authority is denied everywhere EXCEPT the
-- two reviewed, bounded public intake signatures. This is an exact OID allowlist,
-- not a wildcard, schema or name-only exception. No private-schema USAGE or direct
-- intake-table mutation is delegated; the dedicated discovery suite exercises
-- invitation, quota, retry, spoofing and disclosure boundaries behaviorally.
do $$
declare
  v text;
  f oid;
  t regclass;
  r text;
begin
  foreach f in array array[
    'public.submit_public_form(text,jsonb)'::regprocedure::oid,
    'public.submit_discovery_readiness(uuid,jsonb,text)'::regprocedure::oid
  ] loop
    if not exists (
      select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where p.oid=f and n.nspname='public' and p.prosecdef
        and p.prorettype='uuid'::regtype
        and p.proconfig @> array['search_path=""']
        and has_function_privilege('anon',p.oid,'EXECUTE')
        and has_function_privilege('authenticated',p.oid,'EXECUTE')
        and not exists (
          select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
          where a.grantee=0 and a.privilege_type='EXECUTE'
        )
    ) then
      raise exception 'Expected exact bounded public intake contract missing: %', f::regprocedure;
    end if;
  end loop;
  select string_agg(p.oid::regprocedure::text, ', ') into v
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where p.prosecdef and n.nspname in ('public', 'private')
    and p.prorettype <> 'trigger'::regtype
    and has_function_privilege('anon', p.oid, 'EXECUTE')
    and p.oid not in (
      'public.submit_public_form(text,jsonb)'::regprocedure::oid,
      'public.submit_discovery_readiness(uuid,jsonb,text)'::regprocedure::oid
    );
  if v is not null then raise exception 'anon can execute unexpected SECURITY DEFINER: %', v; end if;
  foreach t in array array[
    'public.assessment_requests'::regclass,
    'public.implementation_applications'::regclass,
    'public.contact_messages'::regclass,
    'private.discovery_pilot_invites'::regclass,
    'private.assessment_intake_quota'::regclass
  ] loop
    foreach r in array array['anon','authenticated'] loop
      if has_table_privilege(r,t,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
        or has_any_column_privilege(r,t,'INSERT,UPDATE,REFERENCES') then
        raise exception 'API role % has direct intake mutation authority on %',r,t;
      end if;
      if (r='anon' or t<>'public.assessment_requests'::regclass)
        and (has_table_privilege(r,t,'SELECT') or has_any_column_privilege(r,t,'SELECT')) then
        raise exception 'API role % has unexpected intake read authority on %',r,t;
      end if;
      if not (select relrowsecurity from pg_class where oid=t) then
        raise exception 'Intake RLS missing on %',t;
      end if;
    end loop;
  end loop;
end $$;

-- 5. anon has no usage on the private schema.
do $$
begin
  if has_schema_privilege('anon', 'private', 'USAGE') then
    raise exception 'anon has USAGE on schema private';
  end if;
end $$;

-- 6. Direct platform authority access is denied at the relation/column ACL
-- and at behavior level. Permission-denied is stronger than empty RLS results.
do $$
declare r text;
begin
  foreach r in array array['anon','authenticated'] loop
    if has_table_privilege(r, 'public.platform_admins', 'SELECT, INSERT, UPDATE, DELETE')
      or has_any_column_privilege(r, 'public.platform_admins', 'SELECT, INSERT, UPDATE') then
      raise exception 'API role % has direct platform authority privileges', r;
    end if;
  end loop;
end $$;

-- Neither API role can read or write platform authority rows.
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
