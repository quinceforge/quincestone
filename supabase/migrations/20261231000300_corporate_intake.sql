-- QS-UNIFIED-001. Corporate gateway only. Keep operator RLS, invitation
-- checks, the existing insert quotas and the audited review RPC intact.
GRANT INSERT (id,name,email,company,website,message,company_site,assessment_payload) ON public.assessment_requests TO service_role;
GRANT INSERT (id,name,email,company,website,message,company_site,contact_reason) ON public.contact_messages TO service_role;
GRANT INSERT (id,name,email,company,website,message,company_site) ON public.implementation_applications TO service_role;

CREATE FUNCTION public.assessment_review_authority() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN auth.uid() IS NULL THEN NULL
             WHEN private.is_platform_admin(auth.uid()) THEN 'admin'
             WHEN private.is_platform_operator(auth.uid()) THEN 'operator' END
$$;
REVOKE ALL ON FUNCTION public.assessment_review_authority() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.assessment_review_authority() TO authenticated;

CREATE TABLE public.gateway_intake_receipts (
  request_id uuid PRIMARY KEY, kind text NOT NULL, fingerprint bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.gateway_intake_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gateway_intake_receipts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT (request_id,kind,fingerprint), INSERT (request_id,kind,fingerprint) ON public.gateway_intake_receipts TO service_role;
-- Enforce the same reviewer and structured report rules even for direct RPC calls.
CREATE FUNCTION private.validate_insight_decision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE field text;
BEGIN
 IF NOT EXISTS (SELECT FROM public.gateway_intake_receipts WHERE request_id=OLD.id AND kind='assessment_requests') THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL OR private.is_platform_admin(auth.uid()) IS NOT TRUE
    OR NEW.reviewed_by IS DISTINCT FROM auth.uid() THEN
   RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501';
 END IF;
 IF length(btrim(coalesce(NEW.review_notes,''))) NOT BETWEEN 10 AND 4000 THEN
   RAISE EXCEPTION 'Decision notes required' USING ERRCODE='22023';
 END IF;
 IF NEW.assessment_status='approved' THEN
   IF NEW.reviewed_report->'version' IS DISTINCT FROM '1'::jsonb
      OR NEW.reviewed_report->>'status' IS DISTINCT FROM 'reviewed' THEN
     RAISE EXCEPTION 'Invalid report' USING ERRCODE='22023';
   END IF;
   FOREACH field IN ARRAY ARRAY['evidence','recommendation','limitations'] LOOP
     IF jsonb_typeof(NEW.reviewed_report->field) IS DISTINCT FROM 'string'
        OR length(btrim(NEW.reviewed_report->>field)) NOT BETWEEN 10 AND 4000 THEN
       RAISE EXCEPTION 'Incomplete report' USING ERRCODE='22023';
     END IF;
   END LOOP;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.validate_insight_decision() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER validate_insight_decision BEFORE UPDATE OF assessment_status,reviewed_report,review_notes,reviewed_by
 ON public.assessment_requests FOR EACH ROW EXECUTE FUNCTION private.validate_insight_decision();

GRANT USAGE ON SCHEMA private TO service_role;
GRANT EXECUTE ON FUNCTION private.is_reserved_discovery_message(text) TO service_role;
CREATE FUNCTION public.submit_public_intake_v2(request_id uuid, submission_kind text, payload jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  n text; e text; c text; w text; m text; reason text;
  a jsonb; answers jsonb; k text; v jsonb; digest bytea; prior record;
BEGIN
  IF request_id IS NULL OR substr(request_id::text,15,1)<>'4' OR submission_kind IS NULL OR submission_kind NOT IN ('assessment_requests','contact_messages','implementation_applications')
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
  IF private.is_reserved_discovery_message(m) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='reserved discovery request';
  END IF;
  IF submission_kind='assessment_requests' THEN
    a:=payload->'assessment'; answers:=a->'answers';
    IF payload ? 'contact_reason' OR jsonb_typeof(a) IS DISTINCT FROM 'object' OR a->'version' IS DISTINCT FROM '1'::jsonb
      OR jsonb_typeof(answers) IS DISTINCT FROM 'object'
      OR EXISTS (SELECT 1 FROM jsonb_object_keys(a) AS key WHERE key NOT IN ('version','answers'))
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
  INSERT INTO public.gateway_intake_receipts(request_id,kind,fingerprint)
    VALUES (request_id,submission_kind,digest) ON CONFLICT ON CONSTRAINT gateway_intake_receipts_pkey DO NOTHING;
  IF NOT FOUND THEN
    SELECT r.kind,r.fingerprint INTO prior FROM public.gateway_intake_receipts r WHERE r.request_id=submit_public_intake_v2.request_id;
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
CREATE TABLE public.gateway_intake_quota (
  bucket text NOT NULL, window_start timestamptz NOT NULL, used integer NOT NULL CHECK (used BETWEEN 1 AND 60),
  PRIMARY KEY(bucket,window_start)
);
ALTER TABLE public.gateway_intake_quota ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gateway_intake_quota FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT(bucket,window_start,used),INSERT(bucket,window_start,used),UPDATE(used) ON public.gateway_intake_quota TO service_role;
CREATE FUNCTION public.consume_public_intake_quota(target_fingerprint text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE accepted integer;
BEGIN
  IF target_fingerprint IS NULL OR target_fingerprint !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid quota'; END IF;
  INSERT INTO public.gateway_intake_quota AS q(bucket,window_start,used) VALUES ('global',date_trunc('minute',now()),1)
    ON CONFLICT(bucket,window_start) DO UPDATE SET used=q.used+1 WHERE q.used<60 RETURNING used INTO accepted;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.gateway_intake_quota AS q(bucket,window_start,used) VALUES (target_fingerprint,date_trunc('hour',now()),1)
    ON CONFLICT(bucket,window_start) DO UPDATE SET used=q.used+1 WHERE q.used<5 RETURNING used INTO accepted;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.consume_public_intake_quota(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.consume_public_intake_quota(text) TO service_role;
