-- Bind every authenticated App receipt to membership in its write transaction.
-- The service-only generic receipt stays available for the installation gateway
-- and historical callers; edge-workspace must always use an actor-bound wrapper.
create or replace function public.edge_intake_receive_app(
  target_workspace_id uuid,
  target_actor_id uuid,
  target_idempotency_key text,
  target_message text,
  target_customer_id uuid default null
) returns table (interaction_id uuid, state text, duplicate boolean)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if target_workspace_id is null or target_actor_id is null then
    raise exception using errcode = 'QE403', message = 'workspace_membership_required';
  end if;
  perform 1 from public.workspace_members wm
    where wm.workspace_id = target_workspace_id and wm.user_id = target_actor_id
    for share;
  if not found then
    raise exception using errcode = 'QE403', message = 'workspace_membership_required';
  end if;
  if target_idempotency_key is null or char_length(target_idempotency_key) not between 16 and 200
    or target_message is null or char_length(target_message) not between 3 and 2000 then
    raise exception using errcode = 'QE422', message = 'invalid_app_intake';
  end if;
  if target_customer_id is not null then
    perform 1 from public.customers c
      where c.id = target_customer_id and c.workspace_id = target_workspace_id
      for share;
    if not found then
      raise exception using errcode = 'QE422', message = 'customer_not_in_workspace';
    end if;
  end if;
  return query select r.interaction_id, r.state, r.duplicate
    from public.edge_intake_receive(target_workspace_id, target_idempotency_key,
      'app', target_message, null, null, target_customer_id) r;
end;
$$;
revoke all on function public.edge_intake_receive_app(uuid,uuid,text,text,uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.edge_intake_receive_app(uuid,uuid,text,text,uuid) to service_role;
comment on function public.edge_intake_receive_app(uuid,uuid,text,text,uuid) is
  'Service-only App receipt; verified actor membership and optional customer binding are locked before writes.';
