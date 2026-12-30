-- Hosted Dev only: synthetic discovery invitation and assessment review lifecycle.
-- Run with stop-on-error and a single connection; all writes roll back.
begin;
insert into auth.users(id,email) values
 ('e7350000-0000-4000-8000-000000000001','qs-035-operator@example.invalid'),
 ('e7350000-0000-4000-8000-000000000002','qs-035-outsider@example.invalid');
insert into public.platform_admins(user_id,role,active) values
 ('e7350000-0000-4000-8000-000000000001','operator',true);
select set_config('qs.probe_email','qs-035-merchant@example.invalid',true);
select set_config('qs.probe_payload',jsonb_build_object('name','Synthetic Merchant','email',current_setting('qs.probe_email'),'company','Synthetic Company','website','','consent',true,'review',jsonb_build_object('kind','discovery_readiness_v1','observations',(select jsonb_agg(jsonb_build_object('key',k,'state','not_assessed','evidence','')) from unnest(array['identity','products','policies','offers','access','market','visibility']) k),'feed',jsonb_build_object('status','not_assessed','rows',0,'validRows',0)))::text,true);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7350000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ begin
 begin
  perform public.issue_discovery_pilot_invite(current_setting('qs.probe_email'),true,false);
  raise exception 'non-operator issued invitation';
 exception when insufficient_privilege then null; end;
 begin
  perform public.decide_assessment_review('e7350000-0000-4000-8000-000000000011','approved',null,null);
  raise exception 'non-operator decided assessment';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"e7350000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare token text; begin
 begin
  perform public.issue_discovery_pilot_invite(current_setting('qs.probe_email'),false,false);
  raise exception 'invitation without consent accepted';
 exception when invalid_parameter_value then null; end;
 token:=public.issue_discovery_pilot_invite(current_setting('qs.probe_email'),true,false);
 if token is null or token !~ '^[0-9a-f]{64}$' then raise exception 'invalid token receipt'; end if;
 perform set_config('qs.old_token',token,true);
 begin
  perform public.issue_discovery_pilot_invite(current_setting('qs.probe_email'),true,false);
  raise exception 'duplicate active invitation accepted';
 exception when sqlstate 'PT409' then null; end;
 token:=public.issue_discovery_pilot_invite(current_setting('qs.probe_email'),true,true);
 if token is null or token=current_setting('qs.old_token') then raise exception 'replacement token failed'; end if;
 perform set_config('qs.new_token',token,true);
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ declare
 p jsonb:=current_setting('qs.probe_payload')::jsonb;
 r uuid:='e7350000-0000-4000-8000-000000000011';
 token text:=current_setting('qs.new_token');
begin
 begin
  perform public.submit_discovery_readiness(r,p,null);
  raise exception 'missing token accepted';
 exception when sqlstate 'PT403' then null; end;
 begin
  perform public.submit_discovery_readiness(r,p,current_setting('qs.old_token'));
  raise exception 'revoked token accepted';
 exception when sqlstate 'PT403' then null; end;
 begin
  perform public.submit_discovery_readiness(r,p||'{"email":"wrong-merchant@example.invalid"}'::jsonb,token);
  raise exception 'wrong merchant accepted';
 exception when sqlstate 'PT403' then null; end;
 if public.submit_discovery_readiness(r,p,token) is distinct from r then raise exception 'missing intake receipt'; end if;
 if public.submit_discovery_readiness(r,p,token) is distinct from r then raise exception 'idempotent replay failed'; end if;
 begin
  perform public.submit_discovery_readiness(r,p||'{"company":"Changed Company"}'::jsonb,token);
  raise exception 'changed payload accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform public.submit_discovery_readiness('e7350000-0000-4000-8000-000000000012',p,token);
  raise exception 'second request accepted';
 exception when sqlstate 'PT403' then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7350000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare r uuid:='e7350000-0000-4000-8000-000000000011'; begin
 perform public.decide_assessment_review(r,'approved','Synthetic review',null);
 perform public.decide_assessment_review(r,'approved','Synthetic review',null);
 begin
  perform public.decide_assessment_review(r,'rejected','Conflicting review',null);
  raise exception 'terminal decision changed';
 exception when sqlstate '55000' then null; end;
end $$;
reset role;
do $$ declare
 r uuid:='e7350000-0000-4000-8000-000000000011';
 actor uuid:='e7350000-0000-4000-8000-000000000001';
begin
 if (select count(*) from public.assessment_requests where id=r and assessment_status='approved' and reviewed_by=actor)<>1
 or (select count(*) from private.discovery_pilot_invites where issued_by=actor and revoked_at is not null)<>1
 or (select count(*) from private.discovery_pilot_invites where issued_by=actor and bound_request_id=r and used_at is not null and revoked_at is null)<>1
 or (select count(*) from public.platform_audit_events where actor_user_id=actor and action='assessment.review.approved' and resource_id=r::text)<>1
 or (select count(*) from public.platform_audit_events where actor_user_id=actor and action='discovery.invite.issued')<>2
 or (select count(*) from public.platform_audit_events where actor_user_id=actor and action='discovery.invite.revoked')<>1
 then raise exception 'persisted lifecycle or audit mismatch'; end if;
end $$;
select 'discovery_invite_and_assessment_review_passed' as verdict;
rollback;
