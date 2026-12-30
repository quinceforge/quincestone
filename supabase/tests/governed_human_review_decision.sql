-- Governed review decisions: real database roles, tenant boundaries, atomic
-- state/event updates, and authorization without external execution.
\set ON_ERROR_STOP on
begin;
-- Optional rollback-only rehearsal of the proposed event-helper grant tightening.
-- The default test still exercises the unmodified migration replay.
\if :{?rehearse_event_helper_revoke}
revoke execute on function private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb) from authenticated;
do $$ begin
  if has_function_privilege('authenticated','private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb)','EXECUTE')
     or has_function_privilege('anon','private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb)','EXECUTE')
     or not has_function_privilege('service_role','private.emit_event(uuid,text,uuid,text,text,uuid,text,uuid,text,jsonb)','EXECUTE') then
    raise exception 'event helper rehearsal privilege boundary failed';
  end if;
end $$;
\endif
insert into auth.users (id,email) values
 ('e7000000-0000-4000-8000-000000000001','review-owner@example.invalid'),
 ('e7000000-0000-4000-8000-000000000002','review-member@example.invalid'),
 ('e7000000-0000-4000-8000-000000000003','review-outsider@example.invalid');
insert into public.workspaces (id,name,slug,created_by) values
 ('e7000000-0000-4000-8000-0000000000a1','Review Test','governed-review-test','e7000000-0000-4000-8000-000000000001');
insert into public.workspace_members (workspace_id,user_id,role) values
 ('e7000000-0000-4000-8000-0000000000a1','e7000000-0000-4000-8000-000000000002','member');
select set_config('t.review_ws','e7000000-0000-4000-8000-0000000000a1',true);
do $$ begin
 if has_function_privilege('anon','public.decide_human_review(uuid,text,text)','EXECUTE')
    or not has_function_privilege('authenticated','public.decide_human_review(uuid,text,text)','EXECUTE')
    or has_table_privilege('authenticated','public.human_reviews','UPDATE')
    or has_table_privilege('authenticated','public.action_executions','INSERT') then
   raise exception 'decision grants incorrect';
 end if;
end $$;
set local role service_role;
select interaction_id as i1 from public.edge_intake_receive(current_setting('t.review_ws')::uuid,
 'governed-review-key-001','app','A request requiring review',null,null,null) \gset
select claim_token as c1 from public.edge_intake_claim(:'i1',current_setting('t.review_ws')::uuid,60) \gset
select * from public.edge_intake_complete(:'i1',:'c1','escalated',
 '{"execution_version":"edge-workspace-5","intent":{"primary":"quote_request"},"outcome":{"status":"ready_for_review"}}',
 '{"reason":"Requires decision","proposed_action":{"kind":"human_review","execute":true,"actionType":"test_authorization","provider":"internal","parameters":{"fixture":true}}}');
select interaction_id as i2 from public.edge_intake_receive(current_setting('t.review_ws')::uuid,
 'governed-review-key-002','app','Another request requiring review',null,null,null) \gset
select claim_token as c2 from public.edge_intake_claim(:'i2',current_setting('t.review_ws')::uuid,60) \gset
select * from public.edge_intake_complete(:'i2',:'c2','escalated',
 '{"execution_version":"edge-workspace-5","outcome":{"status":"ready_for_review"}}',
 '{"reason":"Requires decision","proposed_action":{"execute":false}}');
reset role;
select set_config('t.review_one',(select id::text from public.human_reviews where interaction_id=:'i1'),true),
 set_config('t.review_two',(select id::text from public.human_reviews where interaction_id=:'i2'),true);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$ begin
 perform public.decide_human_review(current_setting('t.review_one')::uuid,'approved','Unauthorized outsider');
 raise exception 'expected outsider denial';
exception when sqlstate 'P0002' then null; end $$;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ begin
 perform public.decide_human_review(current_setting('t.review_one')::uuid,'approved','Unauthorized member');
 raise exception 'expected member denial';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claims','{"sub":"e7000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
\if :{?rehearse_event_helper_revoke}
-- A real workspace owner must not be able to bypass the governed RPC.
do $$ begin
  perform private.emit_event(current_setting('t.review_ws')::uuid,'fixture',
    current_setting('t.review_ws')::uuid,'fixture.direct_event','system',null,
    'event-helper-denial-fixture',null,'event-helper-denial-fixture','{}'::jsonb);
  raise exception 'direct authenticated event emission unexpectedly succeeded';
exception when insufficient_privilege then null; end $$;
\endif
do $$ begin
 perform public.decide_human_review(current_setting('t.review_one')::uuid,null,'Missing decision');
 raise exception 'expected invalid decision';
exception when invalid_parameter_value then null; end $$;
do $$ begin
 perform public.decide_human_review(current_setting('t.review_one')::uuid,'approved',null);
 raise exception 'expected invalid reason';
exception when invalid_parameter_value then null; end $$;
do $$ declare receipt jsonb; begin
 receipt := public.decide_human_review(current_setting('t.review_one')::uuid,'approved','Approved by verified owner');
 if receipt->>'ok' is distinct from 'true' or receipt->>'action_execution_id' is null then
   raise exception 'missing authorized decision receipt';
 end if;
 receipt := public.decide_human_review(current_setting('t.review_two')::uuid,'rejected','Rejected by verified owner');
 if receipt->>'ok' is distinct from 'true' or receipt->>'action_execution_id' is not null then
   raise exception 'unexpected rejection receipt';
 end if;
end $$;
do $$ begin
 perform public.decide_human_review(current_setting('t.review_one')::uuid,'resolved','Repeated decision');
 raise exception 'expected terminal decision conflict';
exception when check_violation then null; end $$;
reset role;
\if :{?rehearse_event_helper_revoke}
do $$ begin
  if exists(select 1 from public.events where workspace_id=current_setting('t.review_ws')::uuid
    and idempotency_key='event-helper-denial-fixture') then
    raise exception 'denied direct call persisted an event';
  end if;
end $$;
\endif
do $$ declare
 r1 uuid := current_setting('t.review_one')::uuid;
 r2 uuid := current_setting('t.review_two')::uuid;
 actor uuid := 'e7000000-0000-4000-8000-000000000001';
begin
 if not exists (select 1 from public.human_reviews where id=r1 and status='approved' and actor_user_id=actor)
 or not exists (select 1 from public.human_reviews where id=r2 and status='rejected' and actor_user_id=actor)
 or not exists (select 1 from public.interactions i join public.human_reviews r on i.id=r.interaction_id where r.id=r1 and i.outcome->>'externalExecution'='authorized')
 or not exists (select 1 from public.intelligence_traces t join public.human_reviews r on t.id=r.trace_id where r.id=r2 and t.outcome->>'externalExecution'='not_executed')
 or (select count(*) from public.action_executions where human_review_id=r1 and status='authorized' and authorized_by=actor and attempt_count=0 and char_length(parameters_hash)=64)<>1
 or exists (select 1 from public.action_executions where human_review_id=r2)
 or (select count(*) from public.events where aggregate_id in (r1,r2) and event_type='human_review.decided' and actor_id=actor)<>2
 or (select count(*) from public.events e join public.action_executions a on e.aggregate_id=a.id where a.human_review_id=r1 and e.event_type='action.authorized' and e.actor_id=actor)<>1 then
   raise exception 'decision transaction, actor or action boundary failed';
 end if;
end $$;
-- Verify the canonical service lifecycle separately from real provider dispatch.
-- Hosted Dev may omit the historical runtime migration; CI must exercise it.
do $$
declare signature text;
begin
  foreach signature in array array[
    'public.claim_action_execution(uuid)',
    'public.complete_action_execution(uuid,text,jsonb)',
    'public.fail_action_execution(uuid,text,text,text,timestamptz,text)'
  ] loop
    if not has_function_privilege('service_role',signature,'EXECUTE')
       or has_function_privilege('authenticated',signature,'EXECUTE')
       or has_function_privilege('anon',signature,'EXECUTE') then
      raise exception 'canonical service lifecycle grants incorrect: %', signature;
    end if;
  end loop;
end $$;
select set_config('t.action_id',(
  select id::text from public.action_executions
  where human_review_id=current_setting('t.review_one')::uuid
),true);
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
do $$
declare
  action_id uuid := current_setting('t.action_id')::uuid;
  claimed public.action_executions;
  completed public.action_executions;
begin
  claimed := public.claim_action_execution(action_id);
  if claimed.status is distinct from 'running' or claimed.attempt_count is distinct from 1 then
    raise exception 'canonical service lifecycle claim failed';
  end if;
  completed := public.complete_action_execution(action_id,'synthetic-ci-reference','{"fixture":true}'::jsonb);
  if completed.status is distinct from 'succeeded'
     or completed.provider_reference is distinct from 'synthetic-ci-reference' then
    raise exception 'canonical service lifecycle completion failed';
  end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.events
      where aggregate_id=current_setting('t.action_id')::uuid
        and event_type='action.executed' and actor_type='system' and actor_id is null)<>1 then
    raise exception 'canonical service lifecycle completion event missing';
  end if;
end $$;
-- No provider is invoked; all fixture rows are rolled back.
rollback;
