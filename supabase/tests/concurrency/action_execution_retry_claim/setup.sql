\set ON_ERROR_STOP on
insert into auth.users (id,email) values ('e7200000-0000-4000-8000-000000000001','retry-race-owner@example.invalid');
insert into public.workspaces (id,name,slug,created_by) values
 ('e7200000-0000-4000-8000-0000000000a1','Retry Race','action-retry-race','e7200000-0000-4000-8000-000000000001');
insert into public.action_executions (id,workspace_id,action_type,provider,status,idempotency_key,parameters_hash,attempt_count,next_retry_at,error_code)
values ('e7200000-0000-4000-8000-0000000000b1','e7200000-0000-4000-8000-0000000000a1','calendar.create','google-calendar','retryable','retry-race-fixture-1',repeat('a',64),1,now()-interval '1 minute','GOOGLE_RATE_LIMITED');
