-- QS-INSIGHT-001: server-authoritative answers and reviewed report.
-- No checkout, payment, customer delivery or production authorization.
alter table public.assessment_requests add column if not exists insight_answers jsonb;
-- Legacy anonymous insert remains limited to original intake columns.
revoke insert on public.assessment_requests from public, anon, authenticated;
revoke insert (insight_answers, assessment_status, reviewed_report, reviewed_by, reviewed_at, review_notes) on public.assessment_requests from public, anon, authenticated;
grant insert (name,email,company,website,message,company_site) on public.assessment_requests to anon;
grant select on public.assessment_requests to authenticated;

create or replace function public.submit_insight_assessment(target_answers jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  clean jsonb := '{}'::jsonb;
  field text;
  answer text;
  max_size int;
  min_size int;
  result uuid;
begin
  if target_answers is null or jsonb_typeof(target_answers) <> 'object'
      or octet_length(target_answers::text) > 24000 then
    raise exception using errcode='22023', message='Invalid assessment answers';
  end if;
  foreach field in array array['name','email','company','website','digital_state','demand','leak','qualification','knowledge','policy','outcome'] loop
    if field = 'website' and not (target_answers ? field) then
      answer := '';
    else
      if jsonb_typeof(target_answers->field) is distinct from 'string' then
        raise exception using errcode='22023', message='Invalid assessment answer';
      end if;
      answer := btrim(target_answers->>field);
    end if;
    max_size := case field when 'name' then 100 when 'email' then 254 when 'company' then 120 when 'website' then 300 else 1200 end;
    min_size := case field when 'website' then 0 when 'name' then 2 else 1 end;
    if char_length(answer) > max_size or char_length(answer) < min_size then
      raise exception using errcode='22023', message='Invalid assessment answer length';
    end if;
    clean := clean || jsonb_build_object(field,answer);
  end loop;
  if (clean->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception using errcode='22023', message='Invalid email';
  end if;
  insert into public.assessment_requests(name,email,company,website,message,company_site,insight_answers,assessment_status)
  values(clean->>'name',clean->>'email',clean->>'company',clean->>'website','Quincestone Insight assessment submitted.','',clean,'human_review')
  returning id into result;
  return result;
end;
$$;
revoke all on function public.submit_insight_assessment(jsonb) from public,anon,authenticated;
grant execute on function public.submit_insight_assessment(jsonb) to anon,authenticated;

create or replace function public.decide_assessment_review(target_assessment uuid,target_decision text,target_notes text default null,target_report jsonb default null)
returns public.assessment_requests language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  row_data public.assessment_requests%rowtype;
  field text;
  next_report jsonb := '{}'::jsonb;
begin
  -- Lock the active authority row until the decision and audit commit.
  perform 1 from public.platform_admins where user_id=actor and active and role in ('admin','operator') for share;
  if not found then raise exception using errcode='42501',message='Platform operator authority required'; end if;
  if target_decision is null or target_decision not in ('approved','changes_requested','rejected') then
    raise exception using errcode='22023',message='Invalid decision';
  end if;
  select * into row_data from public.assessment_requests where id=target_assessment for update;
  if not found then raise exception using errcode='22023',message='Assessment not found'; end if;
  if row_data.assessment_status in ('approved','rejected') then raise exception using errcode='PT409',message='Assessment is already terminal'; end if;
  if char_length(btrim(coalesce(target_notes,''))) not between 10 and 4000 then
    raise exception using errcode='22023',message='Substantive reviewer note required';
  end if;
  if target_decision='approved' then
    if jsonb_typeof(target_report) is distinct from 'object' or target_report->'version' is distinct from '1'::jsonb or target_report->>'status' is distinct from 'reviewed' then
      raise exception using errcode='22023',message='Reviewed report required';
    end if;
    next_report := jsonb_build_object('version',1,'status','reviewed');
    foreach field in array array['evidence','recommendation','limitations'] loop
      if jsonb_typeof(target_report->field) is distinct from 'string' or char_length(btrim(target_report->>field)) not between 10 and 4000 then
        raise exception using errcode='22023',message='Evidence, recommendations and limitations required';
      end if;
      next_report := next_report || jsonb_build_object(field,btrim(target_report->>field));
    end loop;
  elsif target_report is not null then
    raise exception using errcode='22023',message='Only approved decisions contain a reviewed report';
  end if;
  update public.assessment_requests set assessment_status=target_decision,
    review_notes=btrim(target_notes),reviewed_by=actor,reviewed_at=now(),reviewed_report=next_report
    where id=target_assessment returning * into row_data;
  -- Append audit in the same trusted transaction, never through a caller-supplied actor RPC.
  insert into public.platform_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
    values(actor,'assessment.review.'||target_decision,'assessment_request',target_assessment::text,jsonb_build_object('assessment_status',target_decision,'has_review_notes',true,'has_reviewed_report',target_decision='approved'));
  return row_data;
end;
$$;
revoke all on function public.decide_assessment_review(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.decide_assessment_review(uuid,text,text,jsonb) to authenticated;
