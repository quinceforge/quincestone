-- Preserve the existing service-only public wrappers and private runtime authority.
-- Atomically claim only never-dispatched authorized/queued rows or a scheduled
-- definitive provider denial. Unknown outcomes and known provider references
-- require separate governed reconciliation, which is not activated here.
create or replace function private.claim_action_execution(target_id uuid)
returns public.action_executions language plpgsql security definer set search_path = '' as $$
declare
  row_value public.action_executions%rowtype;
begin
  update public.action_executions
  set status = 'running',
      attempt_count = attempt_count + 1,
      started_at = coalesce(started_at, now()),
      next_retry_at = null,
      updated_at = now()
  where id = target_id
    and provider_reference is null
    and (
      (status in ('authorized','queued') and attempt_count = 0)
      or (
        status = 'retryable'
        and attempt_count > 0
        and error_code in ('GOOGLE_AUTH_FAILED','GOOGLE_RATE_LIMITED')
        and next_retry_at is not null
        and next_retry_at <= now()
      )
    )
  returning * into row_value;
  if row_value.id is null then
    if not exists (select 1 from public.action_executions where id = target_id) then
      raise exception using errcode = 'P0002', message = 'Action execution not found.';
    end if;
    raise exception using errcode = '55000', message = 'Action execution is not claimable.';
  end if;
  return row_value;
end;
$$;

create or replace function private.fail_action_execution(
  target_id uuid, target_status text, target_error_code text,
  target_error_message text, target_retry_at timestamptz,
  target_provider_reference text
)
returns public.action_executions language plpgsql security definer set search_path = '' as $$
declare
  row_value public.action_executions%rowtype;
  final_status text;
  reference_value text;
begin
  select * into row_value from public.action_executions where id = target_id and status = 'running' for update;
  if row_value.id is null then
    raise exception using errcode = '55000', message = 'Action execution is not running.';
  end if;
  reference_value := coalesce(row_value.provider_reference, target_provider_reference);
  final_status := case
    when reference_value is not null then 'unknown'
    when target_status = 'retryable'
      and target_error_code in ('GOOGLE_AUTH_FAILED','GOOGLE_RATE_LIMITED')
      and target_retry_at is not null and target_retry_at > now() then 'retryable'
    when target_status in ('retryable','unknown') then 'unknown'
    when target_status = 'failed' then 'failed'
    else 'unknown'
  end;
  update public.action_executions set
    status = final_status, provider_reference = reference_value,
    error_code = left(coalesce(target_error_code, 'EXECUTION_FAILED'),128),
    error_message = left(case when final_status = 'unknown'
      then 'Provider outcome requires governed reconciliation before another attempt.'
      else coalesce(target_error_message,'Action execution failed.') end,2000),
    next_retry_at = case when final_status = 'retryable' then target_retry_at else null end,
    completed_at = case when final_status in ('failed','unknown') then now() else null end,
    updated_at = now()
  where id = target_id and status = 'running'
  returning * into row_value;
  if row_value.id is null then
    raise exception using errcode = '55000', message = 'Action execution is not running.';
  end if;
  perform private.emit_event(row_value.workspace_id,'action_execution',row_value.id,
    'action.execution_failed','system',null,'action:'||row_value.id::text,null,
    'action.execution_failed:'||row_value.id::text,
    jsonb_build_object('status',row_value.status,'error_code',row_value.error_code));
  return row_value;
end;
$$;

-- Existing private/public ACLs are retained explicitly. No customer/anonymous
-- capability, new schema exposure or direct table grant is introduced.
revoke all on function private.claim_action_execution(uuid) from public,anon,authenticated;
revoke all on function private.fail_action_execution(uuid,text,text,text,timestamptz,text) from public,anon,authenticated;
revoke all on function public.claim_action_execution(uuid) from public,anon,authenticated;
revoke all on function public.fail_action_execution(uuid,text,text,text,timestamptz,text) from public,anon,authenticated;
grant execute on function public.claim_action_execution(uuid) to service_role;
grant execute on function public.fail_action_execution(uuid,text,text,text,timestamptz,text) to service_role;
