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
ROLLBACK;
