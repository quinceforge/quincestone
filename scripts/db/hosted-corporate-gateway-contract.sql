-- QS-MODERNIZATION 009: cross-candidate Corporate gateway compatibility.
-- App #203 (5cc1d73f) and Corporate #230 (cc16ff87) have distinct intake
-- contracts. Run in an explicitly selected READ ONLY transaction before
-- attempting a combined release. This is a catalogue gate only, not
-- behavioral proof, approval of administrator-only policy, or migration SQL.
-- A missing or inaccessible endpoint must BLOCK; never fall back to the
-- legacy browser RPC to bypass the trusted gateway or its challenge.
with expected(signature, service_exec, authenticated_exec) as (
  values ('public.consume_public_intake_quota(text)',true,false),
         ('public.submit_public_intake_v2(uuid,text,jsonb)',true,false),
         ('public.assessment_review_authority()',false,true)
), checks as (
  select 'gateway endpoint: '||e.signature as gate,
    coalesce(
      has_function_privilege('anon',p.oid,'EXECUTE')=false and
      has_function_privilege('authenticated',p.oid,'EXECUTE')=e.authenticated_exec and
      has_function_privilege('service_role',p.oid,'EXECUTE')=e.service_exec and
      not exists (
        select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
        where a.grantee=0 and a.privilege_type='EXECUTE'
      ) and (not e.service_exec or not p.prosecdef),false) as passed
  from expected e left join pg_proc p on p.oid=to_regprocedure(e.signature)
  union all
  select 'legacy broad intake RPC cannot bypass trusted gateway',
    coalesce(not has_function_privilege('anon',p.oid,'EXECUTE') and
             not has_function_privilege('authenticated',p.oid,'EXECUTE'),true)
  from (values ('public.submit_public_form(text,jsonb)')) e(signature)
  left join pg_proc p on p.oid=to_regprocedure(e.signature)
)
select gate, case when passed then 'PASS' else 'BLOCK' end as status
from checks order by gate;
-- Separately verify reviewed decision semantics and explicit owner role-policy
-- acceptance, invitation flow compatibility, service table privileges/RLS,
-- provider and receipt replay behavior, and the full restoration-backed rehearsal.
