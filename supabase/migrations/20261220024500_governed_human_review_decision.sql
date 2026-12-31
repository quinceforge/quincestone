-- A narrowly scoped decision boundary: no browser table-write grants.
-- The private helper authenticates and locks the actual workspace membership
-- and linked records before writing. Approval records authority, not dispatch.
create or replace function private.decide_human_review(target_review uuid, target_decision text, target_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  review_row public.human_reviews%rowtype;
  actor uuid := (select auth.uid());
  now_value timestamptz := now();
  next_interaction_status text;
  next_outcome jsonb;
  action_row public.action_executions%rowtype;
  proposed_action jsonb;
  should_execute boolean := false;
  action_key text;
  action_hash text;
  correlation_key text;
begin
  if actor is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  if target_decision is null or target_decision not in ('approved', 'rejected', 'resolved') then raise exception using errcode = '22023', message = 'Invalid human-review decision.'; end if;
  if target_reason is null or char_length(trim(target_reason)) < 3 or char_length(trim(target_reason)) > 2000 then raise exception using errcode = '22023', message = 'A decision reason between 3 and 2,000 characters is required.'; end if;
  select * into review_row from public.human_reviews r where r.id = target_review
    and exists (select 1 from public.workspace_members m where m.workspace_id = r.workspace_id and m.user_id = actor)
    for update;
  if review_row.id is null then raise exception using errcode = 'P0002', message = 'Review item not found.'; end if;
  perform 1 from public.workspace_members m where m.workspace_id = review_row.workspace_id and m.user_id = actor and m.role in ('owner', 'admin') for share;
  if not found then raise exception using errcode = '42501', message = 'Only workspace owners and admins can make human-review decisions.'; end if;
  if review_row.status in ('approved', 'rejected', 'resolved') then raise exception using errcode = '23514', message = 'This review item already has a terminal human decision.'; end if;

  perform 1 from public.interactions i where i.id = review_row.interaction_id and i.workspace_id = review_row.workspace_id for update;
  if not found then raise exception using errcode = '23514', message = 'Review interaction binding is invalid.'; end if;
  if review_row.trace_id is not null then
    perform 1 from public.intelligence_traces t where t.id = review_row.trace_id and t.workspace_id = review_row.workspace_id and t.interaction_id = review_row.interaction_id for update;
    if not found then raise exception using errcode = '23514', message = 'Review trace binding is invalid.'; end if;
  end if;

  proposed_action := coalesce(review_row.proposed_action, '{}'::jsonb);
  should_execute := target_decision = 'approved' and (
    coalesce(proposed_action -> 'execute' = 'true'::jsonb, false)
    or coalesce(proposed_action -> 'externalSideEffect' = 'true'::jsonb, false)
    or coalesce(proposed_action -> 'external_side_effect' = 'true'::jsonb, false)
  );
  correlation_key := 'review:' || review_row.id::text;

  update public.human_reviews set status = target_decision, decision = target_decision, decision_reason = trim(target_reason), actor_user_id = (select auth.uid()), reviewed_at = now_value where id = review_row.id;
  next_interaction_status := case when target_decision = 'approved' then 'in_progress' else 'completed' end;
  next_outcome := coalesce((select outcome from public.interactions where id = review_row.interaction_id), '{}'::jsonb) || jsonb_build_object(
    'status', case when target_decision = 'approved' and should_execute then 'authorized' when target_decision = 'approved' then 'authorized_not_executed' when target_decision = 'rejected' then 'rejected_by_human' else 'resolved_by_human' end,
    'humanDecision', target_decision, 'humanDecisionReason', trim(target_reason), 'humanDecisionAt', now_value,
    'externalExecution', case when should_execute then 'authorized' else 'not_executed' end
  );
  update public.interactions set status = next_interaction_status, outcome = next_outcome where id = review_row.interaction_id and workspace_id = review_row.workspace_id;

  if review_row.trace_id is not null then
    update public.intelligence_traces set
      outcome = coalesce(outcome, '{}'::jsonb) || jsonb_build_object('humanDecision', target_decision, 'humanDecisionReason', trim(target_reason), 'humanDecisionAt', now_value, 'externalExecution', case when should_execute then 'authorized' else 'not_executed' end),
      escalation = coalesce(escalation, '{}'::jsonb) || jsonb_build_object('resolvedByHuman', true, 'decision', target_decision, 'decisionReason', trim(target_reason))
    where id = review_row.trace_id and workspace_id = review_row.workspace_id;
  end if;

  perform private.emit_event(review_row.workspace_id, 'human_review', review_row.id, 'human_review.decided', 'user', (select auth.uid()), correlation_key, null, 'human_review.decided:' || review_row.id::text, jsonb_build_object('decision', target_decision, 'interaction_id', review_row.interaction_id, 'reason', trim(target_reason)));

  if should_execute then
    action_key := 'human_review:' || review_row.id::text;
    action_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(proposed_action::text, 'UTF8')), 'hex');
    insert into public.action_executions (workspace_id, interaction_id, trace_id, human_review_id, action_type, provider, status, idempotency_key, parameters, parameters_hash, requested_by, authorized_by, authorized_at)
    values (review_row.workspace_id, review_row.interaction_id, review_row.trace_id, review_row.id,
      coalesce(proposed_action ->> 'actionType', proposed_action ->> 'action_type', 'governed_action'),
      coalesce(proposed_action ->> 'provider', 'internal'), 'authorized', action_key,
      coalesce(proposed_action -> 'parameters', proposed_action), action_hash,
      actor, actor, now_value)
    returning * into action_row;

    if action_row.id is not null then
      perform private.emit_event(review_row.workspace_id, 'action_execution', action_row.id, 'action.authorized', 'user', actor, correlation_key, null, 'action.authorized:' || action_row.id::text, jsonb_build_object('action_type', action_row.action_type, 'provider', action_row.provider, 'human_review_id', review_row.id));
    end if;
  end if;

  return jsonb_build_object('ok', true, 'review_id', review_row.id, 'decision', target_decision, 'action_execution_id', case when action_row.id is null then null else action_row.id end, 'recorded_at', now_value);
end;
$$;


revoke all on function private.decide_human_review(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function private.decide_human_review(uuid, text, text) to authenticated;

create or replace function public.decide_human_review(target_review uuid, target_decision text, target_reason text)
returns jsonb language sql security invoker set search_path = '' as $$
  select private.decide_human_review(target_review, target_decision, target_reason);
$$;
revoke all on function public.decide_human_review(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.decide_human_review(uuid, text, text) to authenticated;

-- Review proposals originate from the governed runtime, not browser writes.
revoke insert, update, delete on public.human_reviews from anon, authenticated;
revoke insert, update, delete on public.action_executions from anon, authenticated;
