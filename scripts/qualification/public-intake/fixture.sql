-- Synthetic disposable PostgreSQL fixture: never use on a hosted database.
DO $$ BEGIN
  IF current_database() <> 'qs_intake_fixture' OR current_setting('qs.intake_lab', true) IS DISTINCT FROM 'synthetic-only' THEN
    RAISE EXCEPTION 'disposable synthetic qualification database required';
  END IF;
END $$;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE SCHEMA private;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
CREATE FUNCTION private.is_platform_operator(uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
GRANT USAGE ON SCHEMA private, auth TO authenticated;
\ir ../../../supabase/migrations/20260812143117_create_public_submission_tables.sql
ALTER TABLE public.contact_messages ADD COLUMN contact_reason text CHECK (contact_reason IN ('request-assessment','discuss-implementation','platform-integration','media','general','technical','legal-privacy'));
ALTER TABLE public.assessment_requests ADD COLUMN assessment_status text NOT NULL DEFAULT 'human_review' CHECK (assessment_status IN ('human_review','in_review','approved','changes_requested','rejected')), ADD COLUMN review_notes text, ADD COLUMN reviewed_by uuid REFERENCES auth.users(id), ADD COLUMN reviewed_at timestamptz, ADD COLUMN reviewed_report jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE POLICY assessment_requests_platform_read ON public.assessment_requests FOR SELECT TO authenticated USING (private.is_platform_operator(auth.uid()));
-- Verify actual role capability, on fictitious records only.
SET ROLE anon;
INSERT INTO public.assessment_requests(name,email,message,assessment_status) VALUES ('Fixture tester','fixture@example.invalid','Synthetic qualification only','approved');
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.assessment_requests WHERE assessment_status='approved') THEN RAISE EXCEPTION 'legacy privilege observation not reproduced'; END IF;
END $$;
TRUNCATE public.assessment_requests;
