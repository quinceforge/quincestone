-- Disposable PostgreSQL only. Requires the candidate function and the existing schema.
-- Run in a transaction; never run against production. All fixtures roll back.
begin;
set local role anon;
do $$
declare
  request uuid := gen_random_uuid();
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
    insert into public.assessment_requests(name,email,company,website,message,company_site,assessment_status)
    values('Synthetic tester','pilot@example.com','Example only','','Synthetic request','','approved');
    raise exception 'anon set approval status';
  exception when insufficient_privilege then null; end;
  begin
    perform id from public.assessment_requests;
    raise exception 'anon read allowed';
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
end $$;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
do $$ begin
  if (select count(*) from public.assessment_requests where email='pilot@example.com')<>1 then raise exception 'operator cannot read submitted assessment'; end if;
end $$;
reset role;
-- Verify persistence and status as the disposable DB administrator only.
do $$ begin
  if (select count(*) from public.assessment_requests where email='pilot@example.com' and company='Example only' and message like '%discovery_readiness_v1%' and assessment_status='human_review')<>1 then
    raise exception 'expected exactly one unapproved intake row';
  end if;
end $$;
rollback;
