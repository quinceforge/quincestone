-- Disposable database only.
begin;
insert into auth.users(id) values ('f2600000-0000-4000-8000-000000000001'),('f2600000-0000-4000-8000-000000000002');
insert into public.platform_admins(user_id,role,active) values ('f2600000-0000-4000-8000-000000000001','operator',true);
set local role anon;
select set_config('qs.test.insight_id',public.submit_insight_assessment('{"name":"Test Customer","email":"customer@example.test","company":"Synthetic","digital_state":"Website","demand":"Search","leak":"Slow follow-up","qualification":"Context","knowledge":"Policies","policy":"Human review","outcome":"Better outcomes","report":{"status":"approved"},"assessment_status":"approved"}'::jsonb)::text,true);
do $$
begin
  begin
    perform public.submit_insight_assessment('{"name":"Missing answers"}'::jsonb);
    raise exception 'Incomplete intake accepted';
  exception when invalid_parameter_value then null; end;
  if has_column_privilege('anon','public.assessment_requests','assessment_status','INSERT') or has_column_privilege('anon','public.assessment_requests','insight_answers','INSERT') then
    raise exception 'Anonymous insert can forge state';
  end if;
  if has_table_privilege('anon','public.assessment_requests','SELECT') then raise exception 'Anonymous read allowed'; end if;
end;
$$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','f2600000-0000-4000-8000-000000000002',true);
do $$
begin
  if exists(select 1 from public.assessment_requests where id=current_setting('qs.test.insight_id')::uuid) then raise exception 'Private assessment leaked'; end if;
  begin
    perform public.decide_assessment_review(current_setting('qs.test.insight_id')::uuid,'approved','Forged decision',null);
    raise exception 'Ordinary identity approved';
  exception when insufficient_privilege then null; end;
end;
$$;
select set_config('request.jwt.claim.sub','f2600000-0000-4000-8000-000000000001',true);
do $$
declare rec public.assessment_requests%rowtype; aid uuid:=current_setting('qs.test.insight_id')::uuid;
begin
  select * into rec from public.assessment_requests where id=aid;
  if not found or rec.assessment_status <> 'human_review' or rec.insight_answers ? 'report' or rec.insight_answers ? 'assessment_status' then raise exception 'Untrusted state persisted'; end if;
  begin
    perform public.decide_assessment_review(aid,'approved','Unreviewed report',null);
    raise exception 'Empty report approved';
  exception when invalid_parameter_value then null; end;
  perform public.decide_assessment_review(aid,'approved','Evidence reviewed with business','{"version":1,"status":"reviewed","evidence":"Reviewed enquiry sample","recommendation":"Measure response times","limitations":"No verified revenue data","paid":true}'::jsonb);
  select * into rec from public.assessment_requests where id=aid;
  if rec.assessment_status <> 'approved' or rec.reviewed_report ? 'paid' or rec.reviewed_report->>'evidence' <> 'Reviewed enquiry sample' then raise exception 'Reviewed report not persisted correctly'; end if;
  begin
    perform public.decide_assessment_review(aid,'rejected','Duplicate terminal decision',null);
    raise exception 'Terminal decision rewritten';
  exception when sqlstate 'PT409' then null; end;
end;
$$;
reset role;
do $$
begin
  if (select count(*) from public.platform_audit_events where resource_id=current_setting('qs.test.insight_id') and action='assessment.review.approved') <> 1 then raise exception 'Missing or duplicate review audit'; end if;
end;
$$;
rollback;
