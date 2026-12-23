-- Exact database authority regression, isolated transaction, no provider dispatch.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id,email) values ('e7100000-0000-4000-8000-000000000001','retry-owner@example.invalid');
insert into public.workspaces (id,name,slug,created_by) values
 ('e7100000-0000-4000-8000-0000000000a1','Retry Test','action-retry-test','e7100000-0000-4000-8000-000000000001');
insert into public.action_executions (id,workspace_id,action_type,provider,status,idempotency_key,parameters_hash,attempt_count,next_retry_at,error_code,provider_reference)
select ('e7100000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,
 'e7100000-0000-4000-8000-0000000000a1','calendar.create','google-calendar',state,
 'retry-fixture:'||lpad(n::text,4,'0'), repeat('a',64), attempts, retry_at, code, ref
from (values
 (1,'authorized',0,null::timestamptz,null::text,null::text),
 (2,'retryable',1,now()+interval '30 minutes','GOOGLE_RATE_LIMITED',null),
 (3,'retryable',1,now()-interval '1 minute','GOOGLE_AUTH_FAILED',null),
 (4,'retryable',1,null,'GOOGLE_AUTH_FAILED',null),
 (5,'retryable',1,now()-interval '1 minute','GOOGLE_UNAVAILABLE',null),
 (6,'retryable',1,now()-interval '1 minute','GOOGLE_RATE_LIMITED','provider-event'),
 (7,'unknown',1,now()-interval '1 minute','GOOGLE_UNAVAILABLE',null),
 (8,'running',1,null,null,null),
 (9,'running',1,null,null,null),
 (10,'running',1,null,null,null),
 (11,'running',1,null,null,'known-provider-reference'),
 (12,'running',1,null,null,null),
 (13,'queued',2,null,null,null),
 (14,'retryable',0,now()-interval '1 minute','GOOGLE_AUTH_FAILED',null)
) as fixtures(n,state,attempts,retry_at,code,ref);
do $$ begin
 if has_function_privilege('anon','public.claim_action_execution(uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.claim_action_execution(uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.fail_action_execution(uuid,text,text,text,timestamptz,text)','EXECUTE')
 or not has_function_privilege('service_role','public.claim_action_execution(uuid)','EXECUTE')
 or not has_function_privilege('service_role','public.fail_action_execution(uuid,text,text,text,timestamptz,text)','EXECUTE')
 then raise exception 'retry authority grants failed'; end if;
end $$;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
do $$
declare n int; r public.action_executions; k uuid;
begin
  foreach n in array array[2,4,5,6,7,13,14] loop
    k := ('e7100000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid;
    begin
      perform public.claim_action_execution(k);
      raise exception 'unexpected claim: %',n;
    exception when sqlstate '55000' then null;
    end;
  end loop;
  r := public.claim_action_execution('e7100000-0000-4000-8000-000000000001');
  if r.status is distinct from 'running' or r.attempt_count is distinct from 1 then raise exception 'authorized claim failed'; end if;
  r := public.claim_action_execution('e7100000-0000-4000-8000-000000000003');
  if r.status is distinct from 'running' or r.attempt_count is distinct from 2 or r.next_retry_at is not null then raise exception 'due retry failed'; end if;
  begin
    perform public.claim_action_execution(r.id);
    raise exception 'duplicate claim';
  exception when sqlstate '55000' then null; end;
  r := public.fail_action_execution('e7100000-0000-4000-8000-000000000008','retryable','GOOGLE_RATE_LIMITED','Definitive denial',now()+interval '2 minutes',null);
  if r.status is distinct from 'retryable' or r.next_retry_at is null then raise exception 'valid scheduled retry rejected'; end if;
  r := public.fail_action_execution('e7100000-0000-4000-8000-000000000009','retryable','GOOGLE_UNAVAILABLE','Ambiguous',now()+interval '2 minutes',null);
  if r.status is distinct from 'unknown' or r.next_retry_at is not null then raise exception 'ambiguous retry accepted'; end if;
  r := public.fail_action_execution('e7100000-0000-4000-8000-000000000010','retryable','GOOGLE_AUTH_FAILED','Missing interval',null,null);
  if r.status is distinct from 'unknown' or r.next_retry_at is not null then raise exception 'unscheduled retry accepted'; end if;
  r := public.fail_action_execution('e7100000-0000-4000-8000-000000000011','retryable','GOOGLE_RATE_LIMITED','Existing reference',now()+interval '2 minutes','other-reference');
  if r.status is distinct from 'unknown' or r.provider_reference is distinct from 'known-provider-reference' or r.next_retry_at is not null then raise exception 'known reference lost or retried'; end if;
  r := public.fail_action_execution('e7100000-0000-4000-8000-000000000012','failed','EXECUTION_PERSISTENCE_FAILED','Provider success',null,'confirmed-reference');
  if r.status is distinct from 'unknown' or r.provider_reference is distinct from 'confirmed-reference' then raise exception 'known successful provider result lost'; end if;
end $$;
reset role;
rollback;
