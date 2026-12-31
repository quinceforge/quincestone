-- Canonical disposable PostgreSQL regression. All synthetic records in these cases roll back.
begin;
do $$ begin
  if not has_table_privilege('authenticated','public.assessment_requests','SELECT')
    or has_any_column_privilege('anon','public.assessment_requests','SELECT')
    or has_any_column_privilege('authenticated','public.assessment_requests','UPDATE')
    or has_table_privilege('authenticated','public.assessment_requests','DELETE')
    or not (select relrowsecurity from pg_class where oid='public.assessment_requests'::regclass) then
    raise exception 'queue read privilege boundary incorrect';
  end if;
end $$;
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.platform_admins(user_id,role,active) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','operator',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
do $$ begin
  begin
    perform public.issue_discovery_pilot_invite('pilot@example.com',true);
    raise exception 'ordinary user issued invite';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ declare code text;
begin
  begin
    perform public.issue_discovery_pilot_invite('pilot@example.com',false);
    raise exception 'missing consent attestation accepted';
  exception when invalid_parameter_value then null; end;
  code:=public.issue_discovery_pilot_invite('PILOT@example.com',true);
  if code !~ '^[0-9a-f]{64}$' then raise exception 'bad invitation format'; end if;
  perform set_config('fixture.old_code',code,true);
  begin
    perform public.issue_discovery_pilot_invite('pilot@example.com',true);
    raise exception 'duplicate active invitation allowed';
  exception when sqlstate 'PT409' then null; end;
  code:=public.issue_discovery_pilot_invite('pilot@example.com',true,true);
  if code=current_setting('fixture.old_code') then raise exception 'replacement retained secret'; end if;
  perform set_config('fixture.pilot_code',code,true);
  perform set_config('fixture.second_code',public.issue_discovery_pilot_invite('second@example.com',true),true);
  perform set_config('fixture.expired_code',public.issue_discovery_pilot_invite('expired@example.com',true),true);
end $$;
reset role;
-- Privileged fixture setup only: set an invitation's expiry in the past.
update private.discovery_pilot_invites set issued_at=statement_timestamp()-interval '8 days',
  expires_at=statement_timestamp()-interval '1 day'
  where token_hash=encode(sha256(convert_to(current_setting('fixture.expired_code'),'UTF8')),'hex');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
declare
  request uuid := 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  token text := current_setting('fixture.pilot_code');
  body jsonb := jsonb_build_object('name','Synthetic tester','email','pilot@example.com','company','Example only','website','https://example.com','company_site','','consent',true,
    'review',jsonb_build_object('kind','discovery_readiness_v1','observations',
      (select jsonb_agg(jsonb_build_object('key',item.key,'state','not_assessed','evidence','')) from unnest(array['identity','products','policies','offers','access','market','visibility']) as item(key)),
      'feed',jsonb_build_object('status','not_assessed','rows',0,'validRows',0)));
  legacy jsonb := jsonb_build_object('name','Synthetic legacy','email','PILOT@example.com','company','Example only','website','','message','Legacy assessment text','company_site','');
begin
  begin
    perform public.issue_discovery_pilot_invite('pilot@example.com',true);
    raise exception 'anonymous caller issued invite';
  exception when insufficient_privilege then null; end;
  begin
    perform public.submit_discovery_readiness(request,body);
    raise exception 'old unsigned RPC remained callable';
  exception when undefined_function then null; end;
  begin
    perform public.submit_discovery_readiness(request,body,null);
    raise exception 'missing invite accepted';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.submit_discovery_readiness(request,body,repeat('0',64));
    raise exception 'unknown invite accepted';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.submit_discovery_readiness(request,body,current_setting('fixture.old_code'));
    raise exception 'revoked invite accepted';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.submit_discovery_readiness(request,jsonb_set(body,'{email}','"expired@example.com"'),current_setting('fixture.expired_code'));
    raise exception 'expired invite accepted';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.submit_discovery_readiness(request,jsonb_set(body,'{email}','"wrong@example.com"'),token);
    raise exception 'wrong email accepted';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.submit_discovery_readiness(request,jsonb_set(body,'{consent}','false'),token);
    raise exception 'no-consent request accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_discovery_readiness(request,jsonb_set(body,'{review,feed,validRows}','1'),token);
    raise exception 'inconsistent data accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_discovery_readiness(request,jsonb_set(body,'{review,observations}',
      (select jsonb_agg(jsonb_build_object('key',item.key,'state','observed','evidence',repeat('"',160))) from unnest(array['identity','products','policies','offers','access','market','visibility']) as item(key))),token);
    raise exception 'oversize serialized evidence accepted';
  exception when sqlstate 'PT422' then null; end;
  -- No direct browser insert can spoof discovery or consume its quota.
  begin
    insert into public.assessment_requests(name,email,company,website,message,company_site,assessment_status)
    values('Synthetic tester','pilot@example.com','Example only','','Synthetic request','','approved');
    raise exception 'direct insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.assessment_requests(name,email,company,website,message,company_site)
    values('Synthetic tester','pilot@example.com','Example only','','Legacy assessment text','');
    raise exception 'direct legacy insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.implementation_applications(name,email,message) values('Synthetic tester','pilot@example.com','Legacy application text');
    raise exception 'direct application insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.contact_messages(name,email,message) values('Synthetic tester','pilot@example.com','Legacy contact text');
    raise exception 'direct contact insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform id from public.assessment_requests;
    raise exception 'anon read allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform token_hash from private.discovery_pilot_invites;
    raise exception 'anon read private invitations';
  exception when insufficient_privilege then null; end;
  begin
    perform request_count from private.assessment_intake_quota;
    raise exception 'anon read private quota counters';
  exception when insufficient_privilege then null; end;
  begin
    perform public.submit_public_form('assessment_requests',jsonb_set(legacy,'{message}',to_jsonb('{"kind":"discovery\u005freadiness_v1"}'::text)));
    raise exception 'legacy RPC spoofed reserved discovery envelope';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_public_form('assessment_requests',legacy||jsonb_build_object('assessment','not-json'));
    raise exception 'malformed structured legacy assessment accepted';
  exception when invalid_parameter_value then null; end;
  for i in 1..4 loop
    if public.submit_public_form('assessment_requests',legacy) is null then raise exception 'legacy reference missing'; end if;
  end loop;
  if public.submit_public_form('assessment_requests',legacy||jsonb_build_object('assessment',
      jsonb_build_object('version',1,'answers',jsonb_build_object('name','Synthetic legacy','email','PILOT@example.com','company','Example only','qualification',repeat('a',1000),'outcome','Improve routing'),
        'report',jsonb_build_object('status','human_review','score',42,'priority','medium','flags',jsonb_build_array('Qualification gap'),'recommendation','Review the routing'))::text)) is null then
    raise exception 'actual structured legacy assessment did not persist';
  end if;
  begin
    perform public.submit_public_form('assessment_requests',legacy);
    raise exception 'legacy email quota not enforced';
  exception when sqlstate 'PT429' then null; end;
  if public.submit_public_form('implementation_applications',legacy) is null
    or public.submit_public_form('contact_messages',legacy||'{"contact_reason":"technical"}'::jsonb) is null then
    raise exception 'other legacy forms not compatible';
  end if;
  -- The same normalized email can still use its separately admitted discovery invitation.
  if public.submit_discovery_readiness(request,body,token) is distinct from request then raise exception 'unexpected reference'; end if;
  if public.submit_discovery_readiness(request,body,token) is distinct from request then raise exception 'retry failed'; end if;
  begin
    perform public.submit_discovery_readiness(request,jsonb_set(body,'{company}','"Other company"'),token);
    raise exception 'different input accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_discovery_readiness(gen_random_uuid(),body,token);
    raise exception 'used code created another request';
  exception when sqlstate 'PT403' then null; end;
  if public.submit_discovery_readiness('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',jsonb_set(body,'{email}','"second@example.com"'),current_setting('fixture.second_code')) is distinct from 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid then raise exception 'second invite request failed'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
do $$ begin
  if exists(select 1 from public.assessment_requests where email='pilot@example.com') then raise exception 'ordinary authenticated user saw merchant data'; end if;
  begin
    insert into public.assessment_requests(name,email,message) values('Synthetic tester','pilot@example.com','Legacy assessment text');
    raise exception 'authenticated direct assessment insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.implementation_applications(name,email,message) values('Synthetic tester','pilot@example.com','Legacy application text');
    raise exception 'authenticated direct application insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.contact_messages(name,email,message) values('Synthetic tester','pilot@example.com','Legacy contact text');
    raise exception 'authenticated direct contact insert allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform public.decide_assessment_review('dddddddd-dddd-4ddd-8ddd-dddddddddddd','approved');
    raise exception 'ordinary caller decided assessment';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ begin
  if (select count(*) from public.assessment_requests where email='pilot@example.com')<>6 then raise exception 'operator cannot read submitted assessment'; end if;
  if not public.is_platform_operator('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    or public.is_platform_admin('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then raise exception 'operator role check is incorrect'; end if;
  begin
    perform public.record_platform_audit('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','arbitrary.action','unrelated');
    raise exception 'operator obtained generic audit authority';
  exception when insufficient_privilege then null; end;
  begin
    perform public.decide_assessment_review('dddddddd-dddd-4ddd-8ddd-dddddddddddd',null);
    raise exception 'null decision accepted';
  exception when invalid_parameter_value then null; end;
  if (public.decide_assessment_review('dddddddd-dddd-4ddd-8ddd-dddddddddddd','approved','Verified public sample','{"sample":"fixture"}')).assessment_status is distinct from 'approved' then
    raise exception 'operator review did not complete';
  end if;
  perform public.decide_assessment_review('dddddddd-dddd-4ddd-8ddd-dddddddddddd','approved','Verified public sample','{"sample":"fixture"}');
  begin
    perform public.decide_assessment_review('dddddddd-dddd-4ddd-8ddd-dddddddddddd','rejected');
    raise exception 'terminal assessment changed';
  exception when sqlstate '55000' then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from private.discovery_pilot_invites where bound_request_id in ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') and used_at is not null)<>2 then
    raise exception 'invitation consumption not atomic';
  end if;
  if (select count(*) from public.platform_audit_events where actor_user_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    and action='assessment.review.approved' and resource_type='assessment_request'
    and resource_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and metadata->>'assessment_status'='approved')<>1 then
    raise exception 'expected one caller-bound assessment audit event for decision and retry';
  end if;
  if (select count(*) from public.platform_audit_events where action='discovery.invite.issued')<>4
    or (select count(*) from public.platform_audit_events where action='discovery.invite.revoked')<>1 then
    raise exception 'expected audited issuance and revocation';
  end if;
  if exists(select 1 from public.platform_audit_events where metadata::text like '%'||current_setting('fixture.pilot_code')||'%') then raise exception 'raw invite in audit metadata'; end if;
  if (select request_count from private.assessment_intake_quota where scope='global' and subject_key='discovery') is distinct from 2
    or (select request_count from private.assessment_intake_quota where scope='global' and subject_key='legacy_assessment') is distinct from 5
    or (select request_count from private.assessment_intake_quota where scope='global' and subject_key='legacy_application') is distinct from 1
    or (select request_count from private.assessment_intake_quota where scope='global' and subject_key='legacy_contact') is distinct from 1 then
    raise exception 'rejected/retried request consumed quota or intake scopes mixed';
  end if;
  if not exists(select 1 from public.contact_messages where email='pilot@example.com' and contact_reason='technical') then raise exception 'contact reason lost'; end if;
  if not exists(select 1 from public.assessment_requests where email='pilot@example.com'
    and char_length(assessment_payload->'answers'->>'qualification')=1000
    and assessment_payload->'answers'->>'outcome'='Improve routing'
    and not (assessment_payload->'answers' ? 'email')
    and assessment_report->>'source'='merchant_supplied_unverified' and assessment_report->>'score'='42') then
    raise exception 'structured legacy assessment evidence or preliminary report lost';
  end if;
end $$;
create function private.fixture_reject_audit() returns trigger language plpgsql as $$
begin raise exception 'fixture audit unavailable' using errcode='P0001'; end $$;
create trigger fixture_reject_audit before insert on public.platform_audit_events
for each row execute function private.fixture_reject_audit();
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ begin
  begin
    perform public.decide_assessment_review('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','rejected');
    raise exception 'audit failure was not propagated' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  if (select assessment_status from public.assessment_requests where id='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') is distinct from 'human_review' then
    raise exception 'review persisted despite audit failure';
  end if;
  begin
    perform public.issue_discovery_pilot_invite('audit-failure@example.com',true);
    raise exception 'issuance audit failure was not propagated' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
end $$;
reset role;
do $$ begin
  if exists(select 1 from private.discovery_pilot_invites where email_hash=encode(sha256(convert_to('audit-failure@example.com','UTF8')),'hex')) then raise exception 'invitation persisted despite audit failure'; end if;
end $$;
rollback;

-- Global legacy quota saturation cannot affect an allowed pilot.
begin;
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.platform_admins(user_id,role,active) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','operator',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ begin
  perform set_config('fixture.global_code',public.issue_discovery_pilot_invite('global@example.com',true),true);
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare body jsonb; request uuid := 'ffffffff-ffff-4fff-8fff-ffffffffffff';
begin
  for i in 1..60 loop
    perform public.submit_public_form('assessment_requests',jsonb_build_object('name','Synthetic legacy request','email','scope-'||i||'@example.com','message','Legacy assessment text','company_site',''));
  end loop;
  begin
    perform public.submit_public_form('assessment_requests',jsonb_build_object('name','Synthetic legacy request','email','overflow@example.com','message','Legacy assessment text','company_site',''));
    raise exception 'global legacy quota did not reject request';
  exception when sqlstate 'PT429' then null; end;
  body:=jsonb_build_object('name','Synthetic tester','email','global@example.com','company','Example only','website','','company_site','','consent',true,
    'review',jsonb_build_object('kind','discovery_readiness_v1','observations',
      (select jsonb_agg(jsonb_build_object('key',item.key,'state','not_assessed','evidence','')) from unnest(array['identity','products','policies','offers','access','market','visibility']) as item(key)),
      'feed',jsonb_build_object('status','not_assessed','rows',0,'validRows',0)));
  if public.submit_discovery_readiness(request,body,current_setting('fixture.global_code')) is distinct from request then raise exception 'legacy saturation blocked valid pilot'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.assessment_requests where email like 'scope-%@example.com')<>60
    or (select request_count from private.assessment_intake_quota where scope='global' and subject_key='discovery') is distinct from 1 then
    raise exception 'global quota segregation failed';
  end if;
end $$;
rollback;


-- Separate rollback transaction: enforce operator issuance cap and revoke authority
-- when the issuing operator is no longer active.
begin;
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.platform_admins(user_id,role,active) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','operator',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ begin
  perform set_config('fixture.inactive_code',public.issue_discovery_pilot_invite('inactive@example.com',true),true);
  for i in 1..19 loop perform public.issue_discovery_pilot_invite('cap-'||i||'@example.com',true); end loop;
  begin
    perform public.issue_discovery_pilot_invite('over-cap@example.com',true);
    raise exception 'operator issuance cap bypassed';
  exception when sqlstate 'PT429' then null; end;
end $$;
reset role;
update public.platform_admins set active=false where user_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare body jsonb;
begin
  body:=jsonb_build_object('name','Synthetic tester','email','inactive@example.com','company','Example only','website','','company_site','','consent',true,
    'review',jsonb_build_object('kind','discovery_readiness_v1','observations',
      (select jsonb_agg(jsonb_build_object('key',item.key,'state','not_assessed','evidence','')) from unnest(array['identity','products','policies','offers','access','market','visibility']) as item(key)),
      'feed',jsonb_build_object('status','not_assessed','rows',0,'validRows',0)));
  begin
    perform public.submit_discovery_readiness(gen_random_uuid(),body,current_setting('fixture.inactive_code'));
    raise exception 'inactive issuer invitation accepted';
  exception when sqlstate 'PT403' then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from private.discovery_pilot_invites)<>20 or exists(select 1 from public.assessment_requests) then
    raise exception 'issuance cap or inactive issuer invariant failed';
  end if;
end $$;
rollback;
