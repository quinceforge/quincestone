-- LAB ONLY: preserve existing stricter audit authority, do not expand operator privileges.
DO $$ BEGIN
  IF current_database() <> 'qs_intake_fixture' OR current_setting('qs.intake_lab', true) IS DISTINCT FROM 'synthetic-only' THEN RAISE EXCEPTION 'disposable synthetic qualification database required'; END IF;
END $$;
CREATE TABLE private.fixture_platform_roles(user_id uuid PRIMARY KEY, role text NOT NULL);
CREATE TABLE private.fixture_audit(actor uuid NOT NULL, action text NOT NULL, resource_id uuid NOT NULL);
INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
INSERT INTO private.fixture_platform_roles VALUES ('00000000-0000-4000-8000-000000000001','admin'),('00000000-0000-4000-8000-000000000002','operator');
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('qs.fixture_actor',true),'')::uuid $$;
CREATE OR REPLACE FUNCTION private.is_platform_operator(uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM private.fixture_platform_roles WHERE user_id=$1 AND role IN ('admin','operator')) $$;
CREATE FUNCTION private.is_platform_admin(uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM private.fixture_platform_roles WHERE user_id=$1 AND role='admin') $$;
CREATE FUNCTION private.record_platform_audit(target_actor uuid,target_action text,target_resource_type text,target_resource_id text,target_metadata jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid()<>target_actor OR NOT private.is_platform_admin(target_actor) THEN RAISE EXCEPTION 'administrator required'; END IF;
  INSERT INTO private.fixture_audit VALUES(target_actor,target_action,target_resource_id::uuid);
  RETURN gen_random_uuid();
END $$;
REVOKE ALL ON FUNCTION private.record_platform_audit(uuid,text,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.record_platform_audit(uuid,text,text,text,jsonb) TO authenticated;

CREATE FUNCTION public.decide_assessment_review(target_assessment uuid,target_decision text,target_notes text DEFAULT NULL,target_report jsonb DEFAULT NULL) RETURNS public.assessment_requests LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); row_data public.assessment_requests%ROWTYPE; field text; next_report jsonb:='{}'::jsonb;
BEGIN
  -- Preserve the stricter administrator boundary and lock authority until commit.
  PERFORM 1 FROM private.fixture_platform_roles WHERE user_id=actor AND role='admin' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='administrator required'; END IF;
  IF target_assessment IS NULL OR target_decision IS NULL OR target_decision NOT IN ('approved','changes_requested','rejected') OR char_length(btrim(coalesce(target_notes,''))) NOT BETWEEN 10 AND 4000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='invalid decision'; END IF;
  SELECT * INTO row_data FROM public.assessment_requests WHERE id=target_assessment FOR UPDATE;
  IF NOT FOUND OR row_data.assessment_status IN ('approved','rejected') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='assessment unavailable'; END IF;
  IF target_decision='approved' THEN
    IF jsonb_typeof(target_report) IS DISTINCT FROM 'object' OR octet_length(target_report::text)>50000 OR target_report->'version' IS DISTINCT FROM '1'::jsonb OR target_report->>'status' IS DISTINCT FROM 'reviewed' THEN
      RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='reviewed report required';
    END IF;
    next_report:=jsonb_build_object('version',1,'status','reviewed');
    FOREACH field IN ARRAY ARRAY['evidence','recommendation','limitations'] LOOP
      IF jsonb_typeof(target_report->field) IS DISTINCT FROM 'string' OR char_length(btrim(target_report->>field)) NOT BETWEEN 10 AND 4000 THEN
        RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='substantive report fields required';
      END IF;
      next_report:=next_report||jsonb_build_object(field,btrim(target_report->>field));
    END LOOP;
  ELSIF target_report IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='report allowed only on approval';
  END IF;
  UPDATE public.assessment_requests SET assessment_status=target_decision,review_notes=btrim(target_notes),reviewed_by=actor,reviewed_at=now(),reviewed_report=next_report WHERE id=target_assessment RETURNING * INTO row_data;
  PERFORM private.record_platform_audit(actor,'assessment.review.'||target_decision,'assessment_request',target_assessment::text,jsonb_build_object('assessment_status',target_decision,'has_reviewed_report',target_decision='approved'));
  RETURN row_data;
END $$;
REVOKE ALL ON FUNCTION public.decide_assessment_review(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.decide_assessment_review(uuid,text,text,jsonb) TO authenticated;
-- Public wrapper only reports the current caller's authority; no user parameter.
CREATE FUNCTION public.assessment_review_authority() RETURNS text
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
SELECT CASE WHEN auth.uid() IS NULL THEN NULL WHEN private.is_platform_admin(auth.uid()) THEN 'admin' WHEN private.is_platform_operator(auth.uid()) THEN 'operator' ELSE NULL END
$$;
REVOKE ALL ON FUNCTION public.assessment_review_authority() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.assessment_review_authority() TO authenticated;
SET ROLE anon;
DO $$ BEGIN BEGIN PERFORM public.assessment_review_authority(); RAISE EXCEPTION 'anon authority access'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
RESET ROLE;
-- Test distinct synthetic identities and atomic audit, without using a hosted JWT.
SET ROLE authenticated;
SELECT set_config('qs.fixture_actor','00000000-0000-4000-8000-000000000003',false);
DO $$ BEGIN
  IF public.assessment_review_authority() IS NOT NULL THEN RAISE EXCEPTION 'ordinary role granted'; END IF;
  IF EXISTS(SELECT id FROM public.assessment_requests) THEN RAISE EXCEPTION 'ordinary identity read'; END IF;
  BEGIN PERFORM public.decide_assessment_review(gen_random_uuid(),'approved'); RAISE EXCEPTION 'ordinary identity decision'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('qs.fixture_actor','00000000-0000-4000-8000-000000000002',false);
DO $$ DECLARE ref uuid; BEGIN
  IF public.assessment_review_authority() IS DISTINCT FROM 'operator' THEN RAISE EXCEPTION 'operator authority mismatch'; END IF;
  SELECT id INTO ref FROM public.assessment_requests;
  IF ref IS NULL THEN RAISE EXCEPTION 'operator read failed'; END IF;
  BEGIN PERFORM public.decide_assessment_review(ref,'approved'); RAISE EXCEPTION 'operator decision'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('qs.fixture_actor','00000000-0000-4000-8000-000000000001',false);
DO $$ DECLARE ref uuid; outrow public.assessment_requests%ROWTYPE; BEGIN
  IF public.assessment_review_authority() IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'admin authority mismatch'; END IF;
  SELECT id INTO ref FROM public.assessment_requests;
  BEGIN PERFORM public.decide_assessment_review(ref,'approved','Fixture review'); RAISE EXCEPTION 'approval without report'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.decide_assessment_review(ref,'rejected','short'); RAISE EXCEPTION 'short note accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.decide_assessment_review(ref,'approved','Fixture review','{"version":1,"status":"reviewed","evidence":"short"}'); RAISE EXCEPTION 'incomplete report accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.decide_assessment_review(ref,'changes_requested','Fixture review','{}'); RAISE EXCEPTION 'non-approval report accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  outrow:=public.decide_assessment_review(ref,'approved','Fixture review','{"version":1,"status":"reviewed","evidence":"Synthetic verified evidence","recommendation":"Synthetic recommendation","limitations":"Synthetic limitations","untrusted":"discard"}');
  IF outrow.reviewed_report->>'evidence'<>'Synthetic verified evidence' OR outrow.reviewed_report ? 'untrusted' THEN RAISE EXCEPTION 'report canonicalization failed'; END IF;
  IF outrow.assessment_status<>'approved' OR outrow.reviewed_by<>auth.uid() THEN RAISE EXCEPTION 'admin decision missing'; END IF;
  BEGIN PERFORM public.decide_assessment_review(ref,'rejected','Fixture terminal attempt'); RAISE EXCEPTION 'terminal decision changed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM private.fixture_audit)<>1 OR NOT EXISTS(SELECT 1 FROM private.fixture_audit a JOIN public.assessment_requests r ON a.resource_id=r.id WHERE a.actor=r.reviewed_by AND a.action='assessment.review.approved') THEN RAISE EXCEPTION 'audit missing'; END IF;
END $$;
SELECT 'PASS: isolated operator read, administrator-only decision and audit, ordinary identity denial' AS result;
