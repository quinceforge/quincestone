-- Verify the hosted retry gate without dispatching a provider request.
\set ON_ERROR_STOP on
begin;
-- Also certify the service failure/retry path under the proposed least-privilege
-- event-helper boundary. The transaction restores the original grant on rollback.
revoke execute on function private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb) from authenticated;
do $$ begin
 if has_function_privilege('authenticated','private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb)','EXECUTE') or has_function_privilege('anon','private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb)','EXECUTE') or not has_function_privilege('service_role','private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb)','EXECUTE') then raise exception 'event helper privilege boundary failed'; end if;
end $$;
insert into auth.users (id,email) values ('e7100000-0000-4000-8000-000000000001','retry-gate-owner@example.invalid');
insert into public.workspaces (id,name,slug,created_by) values ('e7100000-0000-4000-8000-0000000000a1','Retry Gate Test','qs-retry-gate-test','e7100000-0000-4000-8000-000000000001');
insert into public.action_executions (id,workspace_id,action_type,provider,status,idempotency_key,parameters_hash,attempt_count) values
 ('e7100000-0000-4000-8000-000000000011','e7100000-0000-4000-8000-0000000000a1','fixture','google_calendar','authorized','retry-gate-test-0001',repeat('a',64),0),
 ('e7100000-0000-4000-8000-000000000012','e7100000-0000-4000-8000-0000000000a1','fixture','google_calendar','authorized','retry-gate-test-0002',repeat('a',64),0),
 ('e7100000-0000-4000-8000-000000000013','e7100000-0000-4000-8000-0000000000a1','fixture','google_calendar','queued','retry-gate-test-0003',repeat('a',64),1);
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
do $$
declare a constant uuid := 'e7100000-0000-4000-8000-000000000011'; b constant uuid := 'e7100000-0000-4000-8000-000000000012'; c constant uuid := 'e7100000-0000-4000-8000-000000000013'; r public.action_executions;
begin
 r := public.claim_action_execution(a);
 if r.status is distinct from 'running' or r.attempt_count is distinct from 1 then raise exception 'fresh claim failed'; end if;
 begin perform public.claim_action_execution(a); raise exception 'running action reclaimed'; exception when sqlstate '55000' then null; end;
 r := public.fail_action_execution(a,'retryable','GOOGLE_RATE_LIMITED','fixture',now()+interval '5 minutes',null);
 if r.status is distinct from 'retryable' or r.next_retry_at is null then raise exception 'definitive rejection did not schedule retry'; end if;
 begin perform public.claim_action_execution(a); raise exception 'future retry claimed early'; exception when sqlstate '55000' then null; end;
 r := public.claim_action_execution(b);
 r := public.fail_action_execution(b,'retryable','AMBIGUOUS_TIMEOUT','fixture',now()+interval '5 minutes',null);
 if r.status is distinct from 'unknown' or r.next_retry_at is not null then raise exception 'ambiguous failure must require reconciliation'; end if;
 begin perform public.claim_action_execution(b); raise exception 'unknown action reclaimed'; exception when sqlstate '55000' then null; end;
 begin perform public.claim_action_execution(c); raise exception 'previously attempted queued action reclaimed'; exception when sqlstate '55000' then null; end;
end $$;
reset role;
update public.action_executions set next_retry_at=now()-interval '1 minute' where id='e7100000-0000-4000-8000-000000000011';
set local role service_role;
do $$
declare a constant uuid := 'e7100000-0000-4000-8000-000000000011'; r public.action_executions;
begin
 r := public.claim_action_execution(a);
 if r.status is distinct from 'running' or r.attempt_count is distinct from 2 or r.next_retry_at is not null then raise exception 'due retry claim failed'; end if;
 r := public.fail_action_execution(a,'retryable','GOOGLE_RATE_LIMITED','fixture',now()+interval '5 minutes','synthetic-provider-reference');
 if r.status is distinct from 'unknown' or r.provider_reference is distinct from 'synthetic-provider-reference' or r.next_retry_at is not null then raise exception 'provider reference must require reconciliation'; end if;
 begin perform public.claim_action_execution(a); raise exception 'known provider reference reclaimed'; exception when sqlstate '55000' then null; end;
end $$;
reset role;
rollback;
select 'retry_gate_assertions_passed' as result;
