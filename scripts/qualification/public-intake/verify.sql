DO $$ BEGIN
  IF current_database() <> 'qs_intake_fixture' OR current_setting('qs.intake_lab',true) IS DISTINCT FROM 'synthetic-only' THEN RAISE EXCEPTION 'disposable database required'; END IF;
END $$;
SET ROLE anon;
DO $$ BEGIN
  BEGIN PERFORM public.consume_public_intake_quota(repeat('a',64)); RAISE EXCEPTION 'anonymous quota access'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.assessment_requests(name,email,message,assessment_status) VALUES ('Fixture tester','fixture@example.invalid','Synthetic qualification only','approved');
    RAISE EXCEPTION 'anonymous direct write allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.submit_public_intake_v2(gen_random_uuid(),'contact_messages','{}');
    RAISE EXCEPTION 'anonymous RPC allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT id FROM public.assessment_requests) THEN RAISE EXCEPTION 'unauthorized read'; END IF;
  BEGIN
    PERFORM public.submit_public_intake_v2(gen_random_uuid(),'contact_messages','{}');
    RAISE EXCEPTION 'authenticated browser RPC allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.assessment_requests SET assessment_status='approved';
    RAISE EXCEPTION 'authenticated browser update allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE service_role;
DO $$ BEGIN
  FOR i IN 1..5 LOOP IF NOT public.consume_public_intake_quota(repeat('a',64)) THEN RAISE EXCEPTION 'quota prematurely exhausted'; END IF; END LOOP;
  IF public.consume_public_intake_quota(repeat('a',64)) THEN RAISE EXCEPTION 'per-email quota exceeded'; END IF;
  FOR i IN 1..54 LOOP IF NOT public.consume_public_intake_quota(lpad(to_hex(i),64,'0')) THEN RAISE EXCEPTION 'global quota prematurely exhausted'; END IF; END LOOP;
  IF public.consume_public_intake_quota(repeat('b',64)) THEN RAISE EXCEPTION 'global quota exceeded'; END IF;
END $$;
DO $$
DECLARE
  contact_id uuid:=gen_random_uuid(); application_id uuid:=gen_random_uuid(); assessment_id uuid:=gen_random_uuid();
  data jsonb:='{"name":"Fixture Person","email":"Fixture@example.invalid","company":"Fixture Org","website":"https://example.invalid","message":"Synthetic qualification only","company_site":""}';
  assessment jsonb:='{"version":1,"answers":{"name":"Fixture Person","email":"Fixture@example.invalid","company":"Fixture Org","website":"https://example.invalid","digital_state":"fixture","demand":"fixture","leak":"fixture","qualification":"fixture","knowledge":"fixture","policy":"fixture","outcome":"fixture"},"report":{"status":"approved","score":100}}';
BEGIN
  IF public.submit_public_intake_v2(contact_id,'contact_messages',data) IS DISTINCT FROM contact_id THEN RAISE EXCEPTION 'contact receipt'; END IF;
  IF public.submit_public_intake_v2(contact_id,'contact_messages',data) IS DISTINCT FROM contact_id THEN RAISE EXCEPTION 'idempotent receipt'; END IF;
  IF public.submit_public_intake_v2(application_id,'implementation_applications',data) IS DISTINCT FROM application_id THEN RAISE EXCEPTION 'application receipt'; END IF;
  IF public.submit_public_intake_v2(assessment_id,'assessment_requests',data || jsonb_build_object('assessment',assessment)) IS DISTINCT FROM assessment_id THEN RAISE EXCEPTION 'assessment receipt'; END IF;
  BEGIN
    PERFORM public.submit_public_intake_v2(contact_id,'implementation_applications',data);
    RAISE EXCEPTION 'cross-kind key replay';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.submit_public_intake_v2(contact_id,'contact_messages',data || '{"message":"Different synthetic request"}');
    RAISE EXCEPTION 'changed payload replay';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.submit_public_intake_v2(gen_random_uuid(),'contact_messages',data || '{"company_site":"bot"}');
    RAISE EXCEPTION 'honeypot accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.submit_public_intake_v2(gen_random_uuid(),'contact_messages',data || '{"email":"not-an-email"}');
    RAISE EXCEPTION 'invalid email accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.submit_public_intake_v2(gen_random_uuid(),'assessment_requests',data || '{"assessment_status":"approved"}');
    RAISE EXCEPTION 'unexpected authority field accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.submit_public_intake_v2(gen_random_uuid(),'assessment_requests',data || '{"assessment":"not-an-object"}');
    RAISE EXCEPTION 'malformed assessment accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.submit_public_intake_v2(gen_random_uuid(),'contact_messages',data || jsonb_build_object('message',repeat('x',21000)));
    RAISE EXCEPTION 'oversize payload accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    INSERT INTO public.assessment_requests(name,email,message,assessment_status) VALUES ('Fixture Person','fixture@example.invalid','Synthetic qualification only','approved');
    RAISE EXCEPTION 'service role granted review authority';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.contact_messages)<>1 OR (SELECT count(*) FROM public.implementation_applications)<>1 OR (SELECT count(*) FROM public.assessment_requests)<>1 OR (SELECT count(*) FROM public.public_intake_lab_receipts)<>3 THEN RAISE EXCEPTION 'unexpected record count'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.assessment_requests WHERE assessment_status='human_review' AND reviewed_report='{}'::jsonb AND assessment_payload ? 'answers' AND NOT assessment_payload ? 'report') THEN RAISE EXCEPTION 'assessment review boundary violated'; END IF;
END $$;
-- Recheck unauthorized read against an actually populated queue.
SET ROLE authenticated;
DO $$ BEGIN
  IF EXISTS (SELECT id FROM public.assessment_requests) THEN RAISE EXCEPTION 'unauthorized read'; END IF;
END $$;
RESET ROLE;
SELECT 'PASS: synthetic legacy ACL reproduction, three service-only intakes, replay/validation, review separation and RLS denial' AS result;
