-- Supersedes public.decide_assessment_review from
-- 20260913131725_assessment_human_review_control_plane.sql (not edited).
--
-- The original called public.record_platform_audit, which did not exist in the tracked
-- schema and, as defined by 20261206030000_platform_authority_rpc_boundary.sql, admits
-- only administrators, so an operator decision could never be recorded. The decision now
-- requires operator authority in an aal2 session and appends its audit event through
-- private.append_platform_audit inside the same transaction: if the audit write fails, the
-- decision is rolled back. Signature, return type and grants are unchanged.
create or replace function public.decide_assessment_review(
  target_assessment uuid,
  target_decision text,
  target_notes text default null,
  target_report jsonb default null
)
returns public.assessment_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := private.require_platform_session('operator');
  notes text := nullif(btrim(coalesce(target_notes, '')), '');
  row_data public.assessment_requests%rowtype;
begin
  if target_decision is null or target_decision not in ('approved', 'changes_requested', 'rejected') then
    raise exception using errcode = '22023', message = 'invalid decision';
  end if;

  select * into row_data from public.assessment_requests where id = target_assessment for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'assessment not found';
  end if;
  if row_data.assessment_status in ('approved', 'rejected') then
    raise exception using errcode = '55000', message = 'assessment is already terminal';
  end if;

  update public.assessment_requests
  set assessment_status = target_decision,
      review_notes = notes,
      reviewed_by = actor,
      reviewed_at = now(),
      reviewed_report = coalesce(target_report, row_data.reviewed_report, '{}'::jsonb)
  where id = target_assessment
  returning * into row_data;

  perform private.append_platform_audit(
    'assessment.review.' || target_decision,
    'assessment_request',
    target_assessment::text,
    jsonb_build_object('assessment_status', target_decision, 'has_review_notes', notes is not null)
  );

  return row_data;
end;
$$;

revoke all on function public.decide_assessment_review(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.decide_assessment_review(uuid, text, text, jsonb) to authenticated;
