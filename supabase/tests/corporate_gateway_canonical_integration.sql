-- QS-MODERNIZATION 009: executable integration prototype, NOT a migration.
-- Corporate #230 cc16ff87 laboratory gateway adapted to the full #203 canonical
-- schema. Run only through the disposable loopback CI replay runner. All DDL,
-- synthetic receipts and grants are transaction-local and rolled back.
-- Preserve invitation intake, existing canonical quota triggers and review
-- authority. Do not promote this test SQL or apply it to a hosted database.
BEGIN;
-- Existing canonical columns and RLS must be present, not recreated by a fixture.
DO $$ BEGIN
  IF to_regprocedure('private.guard_assessment_intake()') IS NULL
    OR to_regprocedure('public.submit_discovery_readiness(uuid,jsonb,text)') IS NULL
    OR to_regprocedure('public.submit_public_form(text,jsonb)') IS NULL
    OR NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid='public.assessment_requests'::regclass AND attname='assessment_payload' AND NOT attisdropped) THEN
    RAISE EXCEPTION 'canonical intake reconciliation required';
  END IF;
END $$;
-- Close only the obsolete general browser endpoint, not the invitation RPC.
REVOKE EXECUTE ON FUNCTION public.submit_public_form(text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT INSERT (id,name,email,company,website,message,company_site,assessment_payload) ON public.assessment_requests TO service_role;
GRANT INSERT (id,name,email,company,website,message,company_site,contact_reason) ON public.contact_messages TO service_role;
GRANT INSERT (id,name,email,company,website,message,company_site) ON public.implementation_applications TO service_role;
CREATE TABLE public.public_intake_candidate_receipts (
  request_id uuid PRIMARY KEY, kind text NOT NULL, fingerprint bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.public_intake_candidate_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_intake_candidate_receipts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT (request_id,kind,fingerprint), INSERT (request_id,kind,fingerprint) ON public.public_intake_candidate_receipts TO service_role;
CREATE FUNCTION public.submit_public_intake_v2(request_id uuid, submission_kind text, payload jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  n text; e text; c text; w text; m text; reason text;
  a jsonb; answers jsonb; k text; v jsonb; digest bytea; prior record; reserved boolean := false;
BEGIN
  IF request_id IS NULL OR submission_kind IS NULL OR submission_kind NOT IN ('assessment_requests','contact_messages','implementation_applications')
    OR payload IS NULL OR jsonb_typeof(payload) <> 'object' OR octet_length(payload::text)>20000 THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid intake';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(payload) AS key WHERE key NOT IN ('name','email','company','website','message','company_site','contact_reason','assessment'))
    OR EXISTS (SELECT 1 FROM jsonb_each(payload) AS x(key,value) WHERE key <> 'assessment' AND jsonb_typeof(value)<>'string') THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid intake';
  END IF;
  n:=trim(coalesce(payload->>'name','')); e:=lower(trim(coalesce(payload->>'email','')));
  c:=trim(coalesce(payload->>'company','')); w:=trim(coalesce(payload->>'website','')); m:=trim(coalesce(payload->>'message',''));
  IF char_length(n) NOT BETWEEN 2 AND 100 OR char_length(e)>254 OR e !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    OR char_length(c)>120 OR char_length(w)>300 OR (w<>'' AND w !~* '^https?://[^/@[:space:]]+(/[^[:space:]]*)?$')
    OR char_length(m) NOT BETWEEN 10 AND 2000 OR coalesce(payload->>'company_site','')<>'' THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid intake';
  END IF;
  -- Preserve the canonical invitation-only discovery envelope boundary.
  BEGIN
    reserved := coalesce((m::jsonb)->>'kind' = 'discovery_readiness_v1',false);
  EXCEPTION WHEN invalid_text_representation THEN reserved := false;
  END;
  IF reserved THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid intake'; END IF;
  IF submission_kind='assessment_requests' THEN
    a:=payload->'assessment'; answers:=a->'answers';
    IF payload ? 'contact_reason' OR jsonb_typeof(a) IS DISTINCT FROM 'object' OR a->'version' IS DISTINCT FROM '1'::jsonb
      OR jsonb_typeof(answers) IS DISTINCT FROM 'object'
      OR EXISTS (SELECT 1 FROM jsonb_object_keys(a) AS key WHERE key NOT IN ('version','answers','report'))
      OR EXISTS (SELECT 1 FROM jsonb_object_keys(answers) AS key WHERE key NOT IN ('name','email','company','website','digital_state','demand','leak','qualification','knowledge','policy','outcome'))
      OR NOT (answers ?& ARRAY['name','email','company','website','digital_state','demand','leak','qualification','knowledge','policy','outcome']) THEN
      RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid assessment';
    END IF;
    FOR k,v IN SELECT key,value FROM jsonb_each(answers) LOOP
      IF jsonb_typeof(v)<>'string' OR char_length(v #>> '{}')>1200 OR (k<>'website' AND trim(v #>> '{}')='') THEN
        RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid assessment answer';
      END IF;
    END LOOP;
    IF trim(answers->>'name')<>n OR lower(trim(answers->>'email'))<>e OR trim(answers->>'company')<>c OR trim(answers->>'website')<>w THEN
      RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='inconsistent assessment';
    END IF;
    -- Canonical identity remains in the main row, not duplicated in answers.
    a:=jsonb_build_object('version',1,'answers',answers - ARRAY['name','email','company','website']);
  ELSIF payload ? 'assessment' OR (submission_kind<>'contact_messages' AND payload ? 'contact_reason') THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid intake';
  END IF;
  reason:=coalesce(payload->>'contact_reason','general');
  IF reason NOT IN ('request-assessment','discuss-implementation','platform-integration','media','general','technical','legal-privacy') THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid reason';
  END IF;
  digest:=sha256(convert_to(jsonb_build_object('name',n,'email',e,'company',c,'website',w,'message',m,'reason',reason,'assessment',a)::text,'UTF8'));
  INSERT INTO public.public_intake_candidate_receipts(request_id,kind,fingerprint)
    VALUES (request_id,submission_kind,digest) ON CONFLICT ON CONSTRAINT public_intake_candidate_receipts_pkey DO NOTHING;
  IF NOT FOUND THEN
    SELECT r.kind,r.fingerprint INTO prior FROM public.public_intake_candidate_receipts r WHERE r.request_id=submit_public_intake_v2.request_id;
    IF prior.kind IS DISTINCT FROM submission_kind OR prior.fingerprint IS DISTINCT FROM digest THEN
      RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='request conflict';
    END IF;
    RETURN request_id;
  END IF;
  IF submission_kind='assessment_requests' THEN
    INSERT INTO public.assessment_requests(id,name,email,company,website,message,company_site,assessment_payload) VALUES(request_id,n,e,c,w,m,'',a);
  ELSIF submission_kind='contact_messages' THEN
    INSERT INTO public.contact_messages(id,name,email,company,website,message,company_site,contact_reason) VALUES(request_id,n,e,c,w,m,'',reason);
  ELSE
    INSERT INTO public.implementation_applications(id,name,email,company,website,message,company_site) VALUES(request_id,n,e,c,w,m,'');
  END IF;
  RETURN request_id;
END $$;
REVOKE ALL ON FUNCTION public.submit_public_intake_v2(uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.submit_public_intake_v2(uuid,text,jsonb) TO service_role;
CREATE TABLE public.public_intake_candidate_quota (
  bucket text NOT NULL, window_start timestamptz NOT NULL, used integer NOT NULL CHECK (used BETWEEN 1 AND 60),
  PRIMARY KEY(bucket,window_start)
);
ALTER TABLE public.public_intake_candidate_quota ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_intake_candidate_quota FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT(bucket,window_start,used),INSERT(bucket,window_start,used),UPDATE(used) ON public.public_intake_candidate_quota TO service_role;
CREATE FUNCTION public.consume_public_intake_quota(target_fingerprint text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE accepted integer;
BEGIN
  IF target_fingerprint IS NULL OR target_fingerprint !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid quota'; END IF;
  INSERT INTO public.public_intake_candidate_quota AS q(bucket,window_start,used) VALUES ('global',date_trunc('minute',now()),1)
    ON CONFLICT(bucket,window_start) DO UPDATE SET used=q.used+1 WHERE q.used<60 RETURNING used INTO accepted;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.public_intake_candidate_quota AS q(bucket,window_start,used) VALUES (target_fingerprint,date_trunc('hour',now()),1)
    ON CONFLICT(bucket,window_start) DO UPDATE SET used=q.used+1 WHERE q.used<5 RETURNING used INTO accepted;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.consume_public_intake_quota(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.consume_public_intake_quota(text) TO service_role;

-- Actual canonical replay, not the laboratory fixture schema.
DO $$ BEGIN
  IF has_function_privilege('anon','public.submit_public_form(text,jsonb)','EXECUTE')
    OR has_function_privilege('authenticated','public.submit_public_form(text,jsonb)','EXECUTE')
    OR NOT has_function_privilege('anon','public.submit_discovery_readiness(uuid,jsonb,text)','EXECUTE')
    OR has_function_privilege('anon','public.submit_public_intake_v2(uuid,text,jsonb)','EXECUTE')
    OR has_function_privilege('authenticated','public.submit_public_intake_v2(uuid,text,jsonb)','EXECUTE')
    OR has_function_privilege('anon','public.consume_public_intake_quota(text)','EXECUTE')
    OR has_function_privilege('authenticated','public.consume_public_intake_quota(text)','EXECUTE') THEN
    RAISE EXCEPTION 'gateway / invitation authority mismatch';
  END IF;
END $$;
SELECT set_config('qs.gateway_contact',gen_random_uuid()::text,true);
SELECT set_config('qs.gateway_assessment',gen_random_uuid()::text,true);
SELECT set_config('qs.gateway_reserved',gen_random_uuid()::text,true);
SELECT set_config('qs.gateway_collision',gen_random_uuid()::text,true);
-- Represent a pre-existing canonical assessment. The candidate must not claim it.
INSERT INTO public.assessment_requests(id,name,email,company,website,message,company_site,assessment_status)
VALUES(current_setting('qs.gateway_collision')::uuid,'Synthetic existing','existing-'||current_setting('qs.gateway_collision')||'@example.invalid','Synthetic','','Existing canonical assessment','','human_review');
SET LOCAL ROLE service_role;
DO $$
DECLARE
  c uuid:=current_setting('qs.gateway_contact')::uuid;
  a uuid:=current_setting('qs.gateway_assessment')::uuid;
  reserved uuid:=current_setting('qs.gateway_reserved')::uuid;
  collision uuid:=current_setting('qs.gateway_collision')::uuid;
  e text:='gateway-'||c::text||'@example.invalid';
  payload jsonb; assessment jsonb;
BEGIN
  payload:=jsonb_build_object('name','Synthetic QA','email',e,'company','Synthetic','website','','message','Synthetic gateway contact');
  IF public.submit_public_intake_v2(c,'contact_messages',payload) IS DISTINCT FROM c
    OR public.submit_public_intake_v2(c,'contact_messages',payload) IS DISTINCT FROM c THEN
    RAISE EXCEPTION 'contact replay receipt mismatch';
  END IF;
  BEGIN
    PERFORM public.submit_public_intake_v2(c,'contact_messages',payload||jsonb_build_object('message','Changed gateway contact'));
    RAISE EXCEPTION 'changed replay accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  assessment:=payload||jsonb_build_object('assessment',jsonb_build_object('version',1,'answers',jsonb_build_object(
    'name','Synthetic QA','email',e,'company','Synthetic','website','','digital_state','Synthetic website',
    'demand','Synthetic demand','leak','Synthetic concern','qualification','Synthetic context','knowledge','Synthetic knowledge',
    'policy','Synthetic policy','outcome','Synthetic outcome'),'report',jsonb_build_object('status','approved')));
  BEGIN
    PERFORM public.submit_public_intake_v2(reserved,'assessment_requests',assessment||jsonb_build_object('message','{"kind":"discovery_readiness_v1"}'));
    RAISE EXCEPTION 'invitation-only envelope accepted through general gateway';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.submit_public_intake_v2(collision,'assessment_requests',assessment);
    RAISE EXCEPTION 'existing canonical ID claimed';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  IF public.submit_public_intake_v2(a,'assessment_requests',assessment) IS DISTINCT FROM a
    OR public.submit_public_intake_v2(a,'assessment_requests',assessment) IS DISTINCT FROM a THEN
    RAISE EXCEPTION 'assessment replay receipt mismatch';
  END IF;
  FOR i IN 1..5 LOOP
    IF public.consume_public_intake_quota(repeat('a',64)) IS DISTINCT FROM true THEN RAISE EXCEPTION 'quota rejected valid request'; END IF;
  END LOOP;
  IF public.consume_public_intake_quota(repeat('a',64)) IS DISTINCT FROM false THEN RAISE EXCEPTION 'quota accepted sixth request'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.public_intake_candidate_receipts)<>2
    OR (SELECT count(*) FROM public.contact_messages WHERE id=current_setting('qs.gateway_contact')::uuid)<>1
    OR NOT EXISTS (SELECT 1 FROM public.assessment_requests WHERE id=current_setting('qs.gateway_assessment')::uuid
      AND assessment_status='human_review' AND reviewed_report='{}'::jsonb AND assessment_report='{}'::jsonb
      AND assessment_payload->'answers'->>'outcome'='Synthetic outcome'
      AND NOT (assessment_payload->'answers' ?| ARRAY['name','email','company','website'])
      AND NOT (assessment_payload ? 'report'))
    OR NOT EXISTS (SELECT 1 FROM public.assessment_requests WHERE id=current_setting('qs.gateway_collision')::uuid AND message='Existing canonical assessment')
    OR EXISTS (SELECT 1 FROM public.assessment_requests WHERE id=current_setting('qs.gateway_reserved')::uuid) THEN
    RAISE EXCEPTION 'canonical gateway persistence / rollback boundary mismatch';
  END IF;
END $$;
-- Qualify the Corporate Admin role-discovery RPC on the real canonical schema.
-- This reports current caller authority only. It deliberately does not replace
-- decide_assessment_review or choose the administrator/operator decision policy.
CREATE FUNCTION public.assessment_review_authority() RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT CASE WHEN auth.uid() IS NULL THEN NULL
   WHEN public.is_platform_admin(auth.uid()) THEN 'admin'
   WHEN public.is_platform_operator(auth.uid()) THEN 'operator'
   ELSE NULL END
$$;
REVOKE ALL ON FUNCTION public.assessment_review_authority() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.assessment_review_authority() TO authenticated;

INSERT INTO auth.users(id,email) VALUES
 ('e7390000-0000-4000-8000-000000000001','gateway-admin@example.invalid'),
 ('e7390000-0000-4000-8000-000000000002','gateway-operator@example.invalid'),
 ('e7390000-0000-4000-8000-000000000003','gateway-outsider@example.invalid');
INSERT INTO public.platform_admins(user_id,role,active) VALUES
 ('e7390000-0000-4000-8000-000000000001','admin',true),
 ('e7390000-0000-4000-8000-000000000002','operator',true);
DO $$ BEGIN
 IF has_function_privilege('anon','public.assessment_review_authority()','EXECUTE')
 OR has_function_privilege('service_role','public.assessment_review_authority()','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.assessment_review_authority()','EXECUTE')
 THEN RAISE EXCEPTION 'role-discovery execution boundary mismatch'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000003","role":"authenticated"}',true);
DO $$ BEGIN
 IF public.assessment_review_authority() IS NOT NULL THEN RAISE EXCEPTION 'ordinary identity reported platform authority'; END IF;
 IF EXISTS (SELECT 1 FROM public.assessment_requests WHERE id=current_setting('qs.gateway_assessment')::uuid) THEN RAISE EXCEPTION 'ordinary identity read gateway assessment'; END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000002","role":"authenticated"}',true);
DO $$ BEGIN
 IF public.assessment_review_authority() IS DISTINCT FROM 'operator' THEN RAISE EXCEPTION 'operator role discovery failed'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.assessment_requests WHERE id=current_setting('qs.gateway_assessment')::uuid) THEN RAISE EXCEPTION 'operator cannot read gateway assessment'; END IF;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000001","role":"authenticated"}',true);
DO $$ BEGIN
 IF public.assessment_review_authority() IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'administrator role discovery failed'; END IF;
END $$;
RESET ROLE;
UPDATE public.platform_admins SET active=false WHERE user_id='e7390000-0000-4000-8000-000000000002';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000002","role":"authenticated"}',true);
DO $$ BEGIN
 IF public.assessment_review_authority() IS NOT NULL THEN RAISE EXCEPTION 'revoked authority still reported'; END IF;
 IF EXISTS (SELECT 1 FROM public.assessment_requests WHERE id=current_setting('qs.gateway_assessment')::uuid) THEN RAISE EXCEPTION 'revoked operator retained queue access'; END IF;
END $$;
RESET ROLE;

-- Rehearse the stricter Corporate decision policy as an OPTION only, without
-- altering the tracked migration or the workspace human-review policy.
-- Keep canonical exact-retry semantics and atomic audit; require an active
-- administrator for decisions while operators retain queue visibility.
-- This candidate policy requires explicit acceptance before promotion.
-- Preserve the canonical invited-discovery/legacy decision path. The stricter
-- option must not silently change its operator authorization or report format.
ALTER FUNCTION public.decide_assessment_review(uuid,text,text,jsonb) SET SCHEMA private;
ALTER FUNCTION private.decide_assessment_review(uuid,text,text,jsonb) RENAME TO decide_legacy_candidate_review;
REVOKE ALL ON FUNCTION private.decide_legacy_candidate_review(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.decide_corporate_candidate_review(
 target_assessment uuid,target_decision text,target_notes text DEFAULT NULL,
 target_report jsonb DEFAULT NULL
) RETURNS public.assessment_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); row_data public.assessment_requests%ROWTYPE;
 notes text:=btrim(coalesce(target_notes,'')); field text; next_report jsonb:='{}'::jsonb;
BEGIN
 PERFORM 1 FROM public.platform_admins WHERE user_id=actor AND active AND role='admin' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='administrator required'; END IF;
 IF target_assessment IS NULL OR target_decision IS NULL OR target_decision NOT IN ('approved','changes_requested','rejected')
   OR char_length(notes) NOT BETWEEN 10 AND 4000 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid assessment decision';
 END IF;
 IF target_decision='approved' THEN
   IF jsonb_typeof(target_report) IS DISTINCT FROM 'object'
     OR octet_length(target_report::text)>50000
     OR target_report->'version' IS DISTINCT FROM '1'::jsonb
     OR target_report->>'status' IS DISTINCT FROM 'reviewed' THEN
     RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='reviewed report required';
   END IF;
   next_report:=jsonb_build_object('version',1,'status','reviewed');
   FOREACH field IN ARRAY ARRAY['evidence','recommendation','limitations'] LOOP
     IF jsonb_typeof(target_report->field) IS DISTINCT FROM 'string'
       OR char_length(btrim(target_report->>field)) NOT BETWEEN 10 AND 4000 THEN
       RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='substantive report fields required';
     END IF;
     next_report:=next_report||jsonb_build_object(field,btrim(target_report->>field));
   END LOOP;
 ELSIF target_report IS NOT NULL THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='report allowed only on approval';
 END IF;
 SELECT * INTO row_data FROM public.assessment_requests WHERE id=target_assessment FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='assessment not found'; END IF;
 IF row_data.assessment_status=target_decision AND row_data.reviewed_by=actor
   AND row_data.review_notes IS NOT DISTINCT FROM notes AND row_data.reviewed_report=next_report THEN
   RETURN row_data;
 END IF;
 IF row_data.assessment_status IN ('approved','rejected') THEN
   RAISE EXCEPTION USING ERRCODE='55000',MESSAGE='assessment is already terminal';
 END IF;
 UPDATE public.assessment_requests SET assessment_status=target_decision,review_notes=notes,
   reviewed_by=actor,reviewed_at=now(),reviewed_report=next_report
 WHERE id=target_assessment RETURNING * INTO row_data;
 INSERT INTO public.platform_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
 VALUES(actor,'assessment.review.'||target_decision,'assessment_request',target_assessment::text,
   jsonb_build_object('assessment_status',target_decision,'has_review_notes',true,'has_reviewed_report',target_decision='approved'));
 RETURN row_data;
END $$;
REVOKE ALL ON FUNCTION private.decide_corporate_candidate_review(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
-- One public decision entry point, routing only on trusted persisted receipt
-- provenance, never on a caller-provided kind or a customer-controlled report.
CREATE FUNCTION public.decide_assessment_review(
 target_assessment uuid,target_decision text,target_notes text DEFAULT NULL,
 target_report jsonb DEFAULT NULL
) RETURNS public.assessment_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid();
BEGIN
 PERFORM 1 FROM public.platform_admins WHERE user_id=actor AND active AND role IN ('admin','operator') FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='platform operator required'; END IF;
 -- Acquire the target row before looking up provenance so concurrent creation
 -- cannot route a newly committed Corporate assessment to the legacy path.
 PERFORM 1 FROM public.assessment_requests WHERE id=target_assessment FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='assessment not found'; END IF;
 IF EXISTS (SELECT 1 FROM public.public_intake_candidate_receipts
            WHERE request_id=target_assessment AND kind='assessment_requests') THEN
   RETURN private.decide_corporate_candidate_review(target_assessment,target_decision,target_notes,target_report);
 END IF;
 RETURN private.decide_legacy_candidate_review(target_assessment,target_decision,target_notes,target_report);
END $$;
REVOKE ALL ON FUNCTION public.decide_assessment_review(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.decide_assessment_review(uuid,text,text,jsonb) TO authenticated;
DO $$ BEGIN
 IF has_function_privilege('anon','public.decide_assessment_review(uuid,text,text,jsonb)','EXECUTE')
 OR has_function_privilege('service_role','public.decide_assessment_review(uuid,text,text,jsonb)','EXECUTE')
 OR NOT has_function_privilege('authenticated','public.decide_assessment_review(uuid,text,text,jsonb)','EXECUTE')
 THEN RAISE EXCEPTION 'candidate decision grants incorrect'; END IF;
END $$;
UPDATE public.platform_admins SET active=true WHERE user_id='e7390000-0000-4000-8000-000000000002';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000003","role":"authenticated"}',true);
DO $$ BEGIN
 BEGIN PERFORM public.decide_assessment_review(current_setting('qs.gateway_assessment')::uuid,'rejected','Synthetic outsider decision');
 RAISE EXCEPTION 'ordinary identity decided'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000002","role":"authenticated"}',true);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.assessment_requests WHERE id=current_setting('qs.gateway_assessment')::uuid)
 THEN RAISE EXCEPTION 'active operator queue access lost'; END IF;
 BEGIN PERFORM public.decide_assessment_review(current_setting('qs.gateway_assessment')::uuid,'rejected','Synthetic operator decision');
 RAISE EXCEPTION 'operator decided under stricter option'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000001","role":"authenticated"}',true);
DO $$
DECLARE aid uuid:=current_setting('qs.gateway_assessment')::uuid;
 first_result public.assessment_requests%ROWTYPE; retry_result public.assessment_requests%ROWTYPE;
 report jsonb:='{"version":1,"status":"reviewed","evidence":"Synthetic verified evidence","recommendation":"Synthetic recommendation","limitations":"Synthetic limitations","paid":true}'::jsonb;
BEGIN
 BEGIN PERFORM public.decide_assessment_review(aid,'approved','Synthetic reviewer note',NULL);
 RAISE EXCEPTION 'approval without evidence accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.decide_assessment_review(aid,'approved','Synthetic reviewer note','{"version":1,"status":"reviewed","evidence":"Incomplete report"}');
 RAISE EXCEPTION 'incomplete report accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.decide_assessment_review(aid,'rejected','short');
 RAISE EXCEPTION 'short note accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN PERFORM public.decide_assessment_review(aid,'changes_requested','Synthetic reviewer note',report);
 RAISE EXCEPTION 'nonapproval report accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 first_result:=public.decide_assessment_review(aid,'approved','Synthetic reviewer note',report);
 retry_result:=public.decide_assessment_review(aid,'approved','Synthetic reviewer note',report);
 IF first_result.assessment_status IS DISTINCT FROM 'approved'
   OR first_result.reviewed_by IS DISTINCT FROM auth.uid()
   OR first_result.reviewed_report ? 'paid'
   OR first_result.reviewed_report->>'evidence' IS DISTINCT FROM 'Synthetic verified evidence'
   OR to_jsonb(first_result) IS DISTINCT FROM to_jsonb(retry_result)
 THEN RAISE EXCEPTION 'canonical report or exact decision retry mismatch'; END IF;
 BEGIN PERFORM public.decide_assessment_review(aid,'rejected','Synthetic changed decision');
 RAISE EXCEPTION 'terminal decision changed'; EXCEPTION WHEN sqlstate '55000' THEN NULL; END;
END $$;
RESET ROLE;
UPDATE public.platform_admins SET active=false WHERE user_id='e7390000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
DO $$ BEGIN
 BEGIN PERFORM public.decide_assessment_review(current_setting('qs.gateway_assessment')::uuid,'rejected','Synthetic revoked administrator');
 RAISE EXCEPTION 'revoked administrator retained decision authority'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.platform_audit_events WHERE resource_type='assessment_request'
  AND resource_id=current_setting('qs.gateway_assessment'))<>1
 OR NOT EXISTS(SELECT 1 FROM public.platform_audit_events WHERE resource_type='assessment_request'
  AND resource_id=current_setting('qs.gateway_assessment') AND action='assessment.review.approved'
  AND actor_user_id='e7390000-0000-4000-8000-000000000001')
 THEN RAISE EXCEPTION 'candidate atomic audit or retry boundary mismatch'; END IF;
END $$;
-- Real invitation journey after installing the candidate wrapper: the
-- existing operator contract must still work, without a Corporate report.
DO $$ BEGIN
 IF has_function_privilege('anon','private.decide_legacy_candidate_review(uuid,text,text,jsonb)','EXECUTE')
 OR has_function_privilege('authenticated','private.decide_legacy_candidate_review(uuid,text,text,jsonb)','EXECUTE')
 OR has_function_privilege('service_role','private.decide_legacy_candidate_review(uuid,text,text,jsonb)','EXECUTE')
 OR has_function_privilege('anon','private.decide_corporate_candidate_review(uuid,text,text,jsonb)','EXECUTE')
 OR has_function_privilege('authenticated','private.decide_corporate_candidate_review(uuid,text,text,jsonb)','EXECUTE')
 OR has_function_privilege('service_role','private.decide_corporate_candidate_review(uuid,text,text,jsonb)','EXECUTE')
 THEN RAISE EXCEPTION 'candidate private review helper exposed'; END IF;
END $$;
SELECT set_config('qs.gateway_invited',gen_random_uuid()::text,true);
SELECT set_config('qs.gateway_invited_email','invite-'||current_setting('qs.gateway_invited')||'@example.invalid',true);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000002","role":"authenticated"}',true);
SELECT set_config('qs.gateway_invite_token',public.issue_discovery_pilot_invite(current_setting('qs.gateway_invited_email'),true,false),true) IS NOT NULL AS invite_issued;
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claims','{"role":"anon"}',true);
DO $$ DECLARE
 r uuid:=current_setting('qs.gateway_invited')::uuid;
 p jsonb:=jsonb_build_object('name','Synthetic Merchant','email',current_setting('qs.gateway_invited_email'),'company','Synthetic Company','website','','consent',true,'review',jsonb_build_object('kind','discovery_readiness_v1','observations',(SELECT jsonb_agg(jsonb_build_object('key',k,'state','not_assessed','evidence','')) FROM unnest(ARRAY['identity','products','policies','offers','access','market','visibility']) k),'feed',jsonb_build_object('status','not_assessed','rows',0,'validRows',0)));
BEGIN
 IF public.submit_discovery_readiness(r,p,current_setting('qs.gateway_invite_token')) IS DISTINCT FROM r
 OR public.submit_discovery_readiness(r,p,current_setting('qs.gateway_invite_token')) IS DISTINCT FROM r
 THEN RAISE EXCEPTION 'candidate broke invitation intake or replay'; END IF;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"e7390000-0000-4000-8000-000000000002","role":"authenticated"}',true);
DO $$ DECLARE
 r uuid:=current_setting('qs.gateway_invited')::uuid;
 first_result public.assessment_requests%ROWTYPE; retry_result public.assessment_requests%ROWTYPE;
BEGIN
 first_result:=public.decide_assessment_review(r,'approved','Synthetic invited review',NULL);
 retry_result:=public.decide_assessment_review(r,'approved','Synthetic invited review',NULL);
 IF first_result.assessment_status IS DISTINCT FROM 'approved'
 OR first_result.reviewed_by IS DISTINCT FROM auth.uid()
 OR to_jsonb(first_result) IS DISTINCT FROM to_jsonb(retry_result)
 THEN RAISE EXCEPTION 'candidate broke canonical invited operator decision or exact retry'; END IF;
 BEGIN PERFORM public.decide_assessment_review(r,'rejected','Conflicting invited review',NULL);
 RAISE EXCEPTION 'candidate allowed invited terminal rewrite'; EXCEPTION WHEN sqlstate '55000' THEN NULL; END;
 -- The same operator cannot use this public wrapper to decide a Corporate row.
 BEGIN PERFORM public.decide_assessment_review(current_setting('qs.gateway_assessment')::uuid,'approved','Synthetic operator decision',NULL);
 RAISE EXCEPTION 'candidate let operator cross Corporate boundary'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.public_intake_candidate_receipts WHERE request_id=current_setting('qs.gateway_invited')::uuid)
 OR (SELECT count(*) FROM public.platform_audit_events WHERE resource_type='assessment_request'
 AND resource_id=current_setting('qs.gateway_invited') AND action='assessment.review.approved'
 AND actor_user_id='e7390000-0000-4000-8000-000000000002')<>1
 THEN RAISE EXCEPTION 'candidate invited provenance or audit mismatch'; END IF;
END $$;
ROLLBACK;
