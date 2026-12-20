-- Disposable PostgreSQL only. Requires the candidate function and the existing schema.
-- Run in a transaction; never run against production. All fixtures roll back.
begin;
set local role anon;
do $$
declare
  request uuid := 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  body jsonb := jsonb_build_object('name','Synthetic tester','email','pilot@example.com','company','Example only','website','https://example.com','company_site','','consent',true,
    'review',jsonb_build_object('kind','discovery_readiness_v1','observations',
      (select jsonb_agg(jsonb_build_object('key',item.key,'state','not_assessed','evidence','')) from unnest(array['identity','products','policies','offers','access','market','visibility']) as item(key)),
      'feed',jsonb_build_object('status','not_assessed','rows',0,'validRows',0)));
begin
  if public.submit_discovery_readiness(request,body) is distinct from request then raise exception 'unexpected reference'; end if;
  if public.submit_discovery_readiness(request,body) is distinct from request then raise exception 'retry failed'; end if;
  begin
    perform public.submit_discovery_readiness(request,jsonb_set(body,'{company}','"Other company"'));
    raise exception 'different input accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_discovery_readiness(gen_random_uuid(),jsonb_set(body,'{consent}','false'));
    raise exception 'no-consent request accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_discovery_readiness(gen_random_uuid(),jsonb_set(body,'{review,feed,validRows}','1'));
    raise exception 'inconsistent data accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_discovery_readiness(gen_random_uuid(),jsonb_set(body,'{review,observations}',
      (select jsonb_agg(jsonb_build_object('key',item.key,'state','observed','evidence',repeat('"',160))) from unnest(array['identity','products','policies','offers','access','market','visibility']) as item(key))));
    raise exception 'oversize serialized evidence accepted';
  exception when sqlstate 'PT422' then null; end;
  begin
    insert into public.assessment_requests(name,email,company,website,message,company_site,assessment_status)
    values('Synthetic tester','pilot@example.com','Example only','','Synthetic request','','approved');
    raise exception 'anon set approval status';
  exception when insufficient_privilege then null; end;
  begin
    perform id from public.assessment_requests;
    raise exception 'anon read allowed';
  exception when insufficient_privilege then null; end;
  -- Four more requests fill the per-email limit; an exact retry is still successful.
  for i in 1..4 loop
    perform public.submit_discovery_readiness(gen_random_uuid(),
      jsonb_set(body,'{email}','"PILOT@example.com"'));
  end loop;
  begin
    perform public.submit_discovery_readiness(gen_random_uuid(),body);
    raise exception 'email quota did not reject new request';
  exception when sqlstate 'PT429' then null; end;
  if public.submit_discovery_readiness(request,body) is distinct from request then
    raise exception 'exact retry blocked after quota';
  end if;
  begin
    insert into public.assessment_requests(name,email,company,website,message,company_site)
    values('Legacy tester','PILOT@example.com','Example only','','Legacy assessment text','');
    raise exception 'direct insert bypassed shared email limit';
  exception when sqlstate 'PT429' then null; end;
  begin
    insert into public.assessment_requests(name,email,company,website,message,company_site)
    values('Legacy tester','legacy@example.com','Example only','','{"kind":"discovery\u005freadiness_v1"}','');
    raise exception 'direct insert spoofed reserved discovery envelope';
  exception when insufficient_privilege then null; end;
  insert into public.assessment_requests(name,email,company,website,message,company_site)
    values('Legacy tester','legacy@example.com','Example only','','Legacy assessment text','');
  begin
    perform request_count from private.assessment_intake_quota;
    raise exception 'anon read private quota counters';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- The operator is independent of the public submitter. RLS must distinguish these identities.
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.platform_admins(user_id,role,active) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','operator',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
do $$ begin
  if exists(select 1 from public.assessment_requests where email='pilot@example.com') then raise exception 'ordinary authenticated user saw merchant data'; end if;
  begin
    perform public.decide_assessment_review('dddddddd-dddd-4ddd-8ddd-dddddddddddd','approved');
    raise exception 'ordinary caller decided assessment';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ begin
  if (select count(*) from public.assessment_requests where email='pilot@example.com')<>5 then raise exception 'operator cannot read submitted assessment'; end if;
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
  -- Exact same review retries are idempotent.
  perform public.decide_assessment_review('dddddddd-dddd-4ddd-8ddd-dddddddddddd','approved','Verified public sample','{"sample":"fixture"}');
  begin
    perform public.decide_assessment_review('dddddddd-dddd-4ddd-8ddd-dddddddddddd','rejected');
    raise exception 'terminal assessment changed';
  exception when sqlstate '55000' then null; end;
end $$;
reset role;
-- Verify persistence, audit identity and status as the disposable DB administrator only.
do $$ begin
  if (select count(*) from public.assessment_requests where email='pilot@example.com' and company='Example only' and message like '%discovery_readiness_v1%' and assessment_status='human_review')<>4 then
    raise exception 'expected four remaining unapproved intake rows';
  end if;
  if (select count(*) from public.platform_audit_events where actor_user_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    and action='assessment.review.approved' and resource_type='assessment_request'
    and resource_id='dddddddd-dddd-4ddd-8ddd-dddddddddddd' and metadata->>'assessment_status'='approved')<>1 then
    raise exception 'expected one caller-bound assessment audit event for decision and retry';
  end if;
  if (select count(*) from public.assessment_requests where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd'
    and assessment_status='approved' and reviewed_by='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')<>1 then
    raise exception 'expected one reviewed assessment';
  end if;
  if (select request_count from private.assessment_intake_quota where scope='global' and subject_key='all') is distinct from 6 then
    raise exception 'rejected or exact retry consumed capacity';
  end if;
end $$;
-- Inject a failure at the audit write boundary; decision must roll back with it.
create function private.fixture_reject_audit() returns trigger language plpgsql as $$
begin raise exception 'fixture audit unavailable' using errcode='P0001'; end $$;
create trigger fixture_reject_audit before insert on public.platform_audit_events
for each row execute function private.fixture_reject_audit();
set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ declare target uuid;
begin
  select id into target from public.assessment_requests where email='pilot@example.com' and assessment_status='human_review' limit 1;
  begin
    perform public.decide_assessment_review(target,'rejected');
    raise exception 'audit failure was not propagated' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  if (select assessment_status from public.assessment_requests where id=target) is distinct from 'human_review' then
    raise exception 'review persisted despite audit failure';
  end if;
end $$;
reset role;
rollback;

-- Global bound also applies when every request uses a distinct address (no existing fixtures).
begin;
set local role anon;
do $$ begin
  insert into public.assessment_requests(name,email,company,website,message,company_site)
  select 'Synthetic legacy request','scope-'||i||'@example.com','Example only','','Legacy assessment text',''
  from generate_series(1,60) as sample(i);
  begin
    insert into public.assessment_requests(name,email,company,website,message,company_site)
    values('Legacy tester','overflow@example.com','Example only','','Legacy assessment text','');
    raise exception 'global quota did not reject request';
  exception when sqlstate 'PT429' then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.assessment_requests where email like 'scope-%@example.com')<>60 then
    raise exception 'global quota changed authorized row count';
  end if;
end $$;
rollback;
