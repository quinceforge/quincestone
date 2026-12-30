-- Read-only release diagnostic. Textual references are candidates, not a complete
-- dependency graph (dynamic SQL, indirect callers and triggers need review).
-- Run on Dev and production separately before authorizing any grant change.
begin read only;
with helper as (
  select to_regprocedure('private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb)') as oid
), routines as (
  select p.oid,n.nspname,p.proname,p.proowner,p.prosecdef,
    p.oid=(select oid from helper) as is_helper
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','private') and p.prokind='f'
    and (p.oid=(select oid from helper) or p.prosrc ~* '\m(private\s*\.\s*)?emit_event\s*\(')
)
select nspname as schema_name,proname as function_name,
  pg_get_function_identity_arguments(oid) as arguments,prosecdef as security_definer,
  has_function_privilege('anon',oid,'EXECUTE') as anon_execute,
  has_function_privilege('authenticated',oid,'EXECUTE') as authenticated_execute,
  has_function_privilege('service_role',oid,'EXECUTE') as service_execute,
  case
    when is_helper then 'HELPER'
    when not prosecdef and (has_function_privilege('anon',oid,'EXECUTE') or
      has_function_privilege('authenticated',oid,'EXECUTE')) then 'REVIEW_INVOKER_BEFORE_REVOKE'
    when prosecdef and not has_function_privilege(proowner,(select oid from helper),'EXECUTE')
      then 'REVIEW_DEFINER_OWNER_GRANT'
    else 'REVIEW_CALL_PATH'
  end as disposition
from routines
order by schema_name,function_name,arguments;
rollback;
