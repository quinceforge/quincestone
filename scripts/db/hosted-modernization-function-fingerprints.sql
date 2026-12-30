-- QS-MODERNIZATION 009: read-only fingerprint of the final function definitions
-- from the two historically non-identical migrations, at source commit 2f2ad91736b7f4749366f4fcc524e1c0937a935e.
-- SHA-256 covers pg_proc.prosrc exactly (including whitespace); it is not a
-- complete function-definition, owner, schema, data or migration-ledger proof.
-- Effective customer-role EXECUTE and direct PUBLIC EXECUTE are checked separately.
-- Service-role EXECUTE is asserted only for the two governed decision signatures,
-- whose migration explicitly revokes it; other service grants are diagnostic.
-- Re-derive fingerprints from reviewed migration source if that source changes.
-- A missing function on a pre-migration target is not evidence of failed deployment.
-- Never repair migration history solely because this diagnostic matches.
with expected(signature,security_definer,body_sha256) as (
  values
    ('private.decide_human_review(uuid,text,text)',true,'ac28a43c6bc312a0b1fb24f89c3913a4577aefa65068cae964af9b6f41e138eb'),
    ('private.guard_assessment_intake()',true,'59a067b823b5145cf4d23ba8c0325523dafcfeb87412a4acd11ff02a65cd2a15'),
    ('private.is_reserved_discovery_message(text)',false,'ca77cb823d481971eada52fb896981f12cab0d002cede0c3edef049855493a0f'),
    ('public.decide_assessment_review(uuid,text,text,jsonb)',true,'06ea0f01dd5c018627175181bb02c094d34e009ee36d92d44d94cc2597cc7d05'),
    ('public.decide_human_review(uuid,text,text)',false,'df3250f29d2eef642b33da9ce5ff0dda51419135725a0fae7cb110109b351a80'),
    ('public.is_platform_admin(uuid)',false,'2c4bc4813a6328d47fa773b3c3411bb4baf0564b9c24af0e7bdd1e3df0737271'),
    ('public.is_platform_operator(uuid)',false,'f5cca3dd7840ae8eeb5b5506823f4ab4dd99ca8b99f5c2ba120824e2a3c717f2'),
    ('public.issue_discovery_pilot_invite(text,boolean,boolean)',true,'5ebe4deba94682aa915375bed1f48ea5d14327ef0e6231cef73c9dc387342a26'),
    ('public.record_platform_audit(uuid,text,text,text,jsonb)',false,'9a64e18840b49665afd6bc83ab8244eeb3f3becc95f94752eb5e03eeffee4b04'),
    ('public.submit_discovery_readiness(uuid,jsonb,text)',true,'2e3afa683fbcfc135493fb846a8d45664f23ccf6af704675a743f07410a2c5e1'),
    ('public.submit_public_form(text,jsonb)',true,'a70c8ad7a047e71b2e3f31054907cd23e42a8f38a92ef575b724ed5b2a2019c5')
), observed as (
  select e.*, p.oid,
         encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') as actual_sha256,
         p.prosecdef as actual_security_definer,
         p.proconfig as actual_config,
         (e.signature in ('public.submit_public_form(text,jsonb)', 'public.submit_discovery_readiness(uuid,jsonb,text)')) as expected_anon,
         (e.signature not in ('private.guard_assessment_intake()', 'private.is_reserved_discovery_message(text)')) as expected_authenticated,
         case when e.signature in ('private.decide_human_review(uuid,text,text)', 'public.decide_human_review(uuid,text,text)') then false end as expected_service_role,
         has_function_privilege('anon',p.oid,'EXECUTE') as actual_anon,
         has_function_privilege('authenticated',p.oid,'EXECUTE') as actual_authenticated,
         has_function_privilege('service_role',p.oid,'EXECUTE') as actual_service_role,
         case when p.oid is not null then exists (
           select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
           where a.grantee=0 and a.privilege_type='EXECUTE'
         ) end as actual_public_execute
  from expected e
  left join pg_proc p on p.oid=to_regprocedure(e.signature)
)
select signature, body_sha256, actual_sha256, security_definer,
       actual_security_definer, actual_config,
       expected_anon, actual_anon, expected_authenticated, actual_authenticated,
       expected_service_role, actual_service_role, actual_public_execute,
       case when oid is null then 'NOT_PRESENT'
            when actual_sha256 is distinct from body_sha256 then 'BODY_MISMATCH'
            when actual_security_definer is distinct from security_definer then 'SECURITY_MODE_MISMATCH'
            when actual_config is distinct from array['search_path=""']::text[] then 'CONFIG_MISMATCH'
            else 'BODY_AND_MODE_MATCH'
       end as status,
       case when oid is null then 'NOT_PRESENT'
            when actual_anon is distinct from expected_anon
              or actual_authenticated is distinct from expected_authenticated
              or actual_public_execute is distinct from false
              or (expected_service_role is not null and actual_service_role is distinct from expected_service_role)
              then 'EXECUTE_PRIVILEGE_MISMATCH'
            else 'EXECUTE_PRIVILEGE_MATCH'
       end as privilege_status
from observed order by signature;
