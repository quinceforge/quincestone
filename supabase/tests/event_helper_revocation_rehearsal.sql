-- Rehearse least-privilege tightening without altering the canonical migrations.
-- The included suite starts a transaction and rolls back grants and fixtures.
\set ON_ERROR_STOP on
-- Fail closed before rehearsing event-helper privilege tightening.
-- This is a structural precondition, not a replacement for the behavioral suite.
begin read only;
do $gate$
declare
  helper oid := to_regprocedure('private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb)');
  wrapper oid := to_regprocedure('public.decide_human_review(uuid,text,text)');
  governed oid := to_regprocedure('private.decide_human_review(uuid,text,text)');
begin
  if helper is null or wrapper is null or governed is null then
    raise exception 'event-helper release gate: required governed signatures missing';
  end if;
  if not exists (
    select 1 from pg_proc p where p.oid=wrapper and not p.prosecdef
      and p.proconfig @> array['search_path=""']
      and regexp_replace(p.prosrc,'[[:space:]]+','','g') =
        'selectprivate.decide_human_review(target_review,target_decision,target_reason);'
  ) then
    raise exception 'event-helper release gate: public decision is not the canonical invoker wrapper';
  end if;
  if not exists (
    select 1 from pg_proc p where p.oid=governed and p.prosecdef
      and p.proconfig @> array['search_path=""']
      and has_function_privilege(p.proowner,helper,'EXECUTE')
  ) then
    raise exception 'event-helper release gate: governed definer owner or search path invalid';
  end if;
  if not has_function_privilege('authenticated',wrapper,'EXECUTE')
     or not has_function_privilege('authenticated',governed,'EXECUTE')
     or has_function_privilege('anon',wrapper,'EXECUTE')
     or has_function_privilege('anon',governed,'EXECUTE')
     or has_function_privilege('anon',helper,'EXECUTE')
     or not has_function_privilege('service_role',helper,'EXECUTE') then
    raise exception 'event-helper release gate: role execution contract invalid';
  end if;
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private') and p.prokind='f'
      and p.oid<>helper and not p.prosecdef
      and p.prosrc ~* '\m(private\s*\.\s*)?emit_event\s*\('
      and (has_function_privilege('anon',p.oid,'EXECUTE')
        or has_function_privilege('authenticated',p.oid,'EXECUTE'))
  ) then
    raise exception 'event-helper release gate: customer-executable direct invoker caller remains';
  end if;
end
$gate$;
select 'event_helper_revocation_precondition_passed' as result;
rollback;
\set rehearse_event_helper_revoke true
\ir governed_human_review_decision.sql
