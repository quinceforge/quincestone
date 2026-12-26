-- QS-MODERNIZATION: hosted Dev-only Corporate intake behavioral regression.
-- All probes run in one transaction and roll back; never run against production.
begin;
select set_config('qs.probe_email','qs-intake-probe-'||gen_random_uuid()::text||'@example.invalid',true);
set local role anon;
do $$
declare
  e text := current_setting('qs.probe_email');
  p jsonb := jsonb_build_object('name','Synthetic QA','email',e,'message','Synthetic rollback-only intake probe');
  receipt uuid;
begin
  begin
    perform public.submit_public_form('unknown',p);
    raise exception 'unknown intake kind accepted';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.submit_public_form('contact_messages',p||'{"company_site":"bot"}'::jsonb);
    raise exception 'honeypot accepted';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.submit_public_form('assessment_requests',p||jsonb_build_object('message','{"kind":"discovery_readiness_v1"}'));
    raise exception 'reserved envelope accepted';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.submit_public_form('contact_messages',p||'{"contact_reason":"unknown"}'::jsonb);
    raise exception 'unknown contact reason accepted';
  exception when sqlstate '22023' then null; end;
  for i in 1..5 loop
    receipt:=public.submit_public_form('contact_messages',p);
    if receipt is null then raise exception 'missing contact receipt'; end if;
  end loop;
  begin
    perform public.submit_public_form('contact_messages',p);
    raise exception 'sixth contact accepted';
  exception when sqlstate 'PT429' then null; end;
  receipt:=public.submit_public_form('implementation_applications',p);
  if receipt is null then raise exception 'missing application receipt'; end if;
  receipt:=public.submit_public_form('assessment_requests',p);
  if receipt is null then raise exception 'missing assessment receipt'; end if;
  begin
    perform public.issue_discovery_pilot_invite(e,true,false);
    raise exception 'anonymous invitation issued';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$
declare e text:=current_setting('qs.probe_email');
begin
  if (select count(*) from public.contact_messages where email=e)<>5 then raise exception 'contact count mismatch'; end if;
  if (select count(*) from public.implementation_applications where email=e)<>1 then raise exception 'application count mismatch'; end if;
  if (select count(*) from public.assessment_requests where email=e and assessment_status='human_review')<>1 then raise exception 'assessment count/status mismatch'; end if;
end $$;
select 'corporate_intake_behavior_passed' as verdict;
rollback;
