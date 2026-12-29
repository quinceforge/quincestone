-- LAB ONLY. Not a migration. An untrusted browser must never have execute access.
-- Guard protects against accidental use against a linked or hosted database.
DO $$ BEGIN
  IF current_database() <> 'qs_intake_fixture' OR current_setting('qs.intake_lab', true) IS DISTINCT FROM 'synthetic-only' THEN
    RAISE EXCEPTION 'disposable synthetic qualification database required';
  END IF;
END $$;
BEGIN;
ALTER TABLE public.assessment_requests
  ADD COLUMN assessment_payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(assessment_payload)='object');
-- Preliminary browser scoring is not accepted into any reviewed-report column.
REVOKE ALL ON public.assessment_requests, public.contact_messages, public.implementation_applications FROM PUBLIC, anon, authenticated, service_role;
DROP POLICY "anonymous assessment insert" ON public.assessment_requests;
DROP POLICY "anonymous contact insert" ON public.contact_messages;
DROP POLICY "anonymous application insert" ON public.implementation_applications;
GRANT SELECT (id,name,email,company,website,message,assessment_status,review_notes,reviewed_at,created_at,assessment_payload) ON public.assessment_requests TO authenticated;
GRANT INSERT (id,name,email,company,website,message,company_site,assessment_payload) ON public.assessment_requests TO service_role;
GRANT INSERT (id,name,email,company,website,message,company_site,contact_reason) ON public.contact_messages TO service_role;
GRANT INSERT (id,name,email,company,website,message,company_site) ON public.implementation_applications TO service_role;
CREATE TABLE public.public_intake_lab_receipts (
  request_id uuid PRIMARY KEY, kind text NOT NULL, fingerprint bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.public_intake_lab_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_intake_lab_receipts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT (request_id,kind,fingerprint), INSERT (request_id,kind,fingerprint) ON public.public_intake_lab_receipts TO service_role;
CREATE FUNCTION public.submit_public_intake_v2(request_id uuid, submission_kind text, payload jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  n text; e text; c text; w text; m text; reason text;
  a jsonb; answers jsonb; k text; v jsonb; digest bytea; prior record;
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
    a:=jsonb_build_object('version',1,'answers',answers);
  ELSIF payload ? 'assessment' OR (submission_kind<>'contact_messages' AND payload ? 'contact_reason') THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid intake';
  END IF;
  reason:=coalesce(payload->>'contact_reason','general');
  IF reason NOT IN ('request-assessment','discuss-implementation','platform-integration','media','general','technical','legal-privacy') THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid reason';
  END IF;
  digest:=sha256(convert_to(jsonb_build_object('name',n,'email',e,'company',c,'website',w,'message',m,'reason',reason,'assessment',a)::text,'UTF8'));
  INSERT INTO public.public_intake_lab_receipts(request_id,kind,fingerprint)
    VALUES (request_id,submission_kind,digest) ON CONFLICT ON CONSTRAINT public_intake_lab_receipts_pkey DO NOTHING;
  IF NOT FOUND THEN
    SELECT r.kind,r.fingerprint INTO prior FROM public.public_intake_lab_receipts r WHERE r.request_id=submit_public_intake_v2.request_id;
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
CREATE TABLE public.public_intake_lab_quota (
  bucket text NOT NULL, window_start timestamptz NOT NULL, used integer NOT NULL CHECK (used BETWEEN 1 AND 60),
  PRIMARY KEY(bucket,window_start)
);
ALTER TABLE public.public_intake_lab_quota ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_intake_lab_quota FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT(bucket,window_start,used),INSERT(bucket,window_start,used),UPDATE(used) ON public.public_intake_lab_quota TO service_role;
CREATE FUNCTION public.consume_public_intake_quota(target_fingerprint text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE accepted integer;
BEGIN
  IF target_fingerprint IS NULL OR target_fingerprint !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid quota'; END IF;
  INSERT INTO public.public_intake_lab_quota AS q(bucket,window_start,used) VALUES ('global',date_trunc('minute',now()),1)
    ON CONFLICT(bucket,window_start) DO UPDATE SET used=q.used+1 WHERE q.used<60 RETURNING used INTO accepted;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.public_intake_lab_quota AS q(bucket,window_start,used) VALUES (target_fingerprint,date_trunc('hour',now()),1)
    ON CONFLICT(bucket,window_start) DO UPDATE SET used=q.used+1 WHERE q.used<5 RETURNING used INTO accepted;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.consume_public_intake_quota(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.consume_public_intake_quota(text) TO service_role;
COMMIT;
