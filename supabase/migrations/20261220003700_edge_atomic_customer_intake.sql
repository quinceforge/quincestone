-- Atomic Business customer provisioning and durable intake receipt.
-- Only the trusted Edge runtime can call this function; the actor ID must come
-- from verified Auth, never from a client-supplied field. No browser grants.
-- Existing customer names are intentionally preserved; a replay must not edit
-- a customer record. Any intake collision aborts the entire customer transaction.
-- Hosted projects do not necessarily inherit service-role table privileges.
-- Grant only the columns needed by the service-only atomic intake function.
-- PostgreSQL FOR SHARE requires UPDATE privilege on at least one column;
-- grant only a timestamp column, never workspace/user/role or identity keys.
grant select (workspace_id,user_id), update (created_at) on public.workspace_members to service_role;
grant select (id,workspace_id,email), insert (workspace_id,full_name,email), update (updated_at) on public.customers to service_role;

create or replace function public.edge_intake_receive_customer(
  target_workspace_id uuid,
  target_actor_id uuid,
  target_full_name text,
  target_email text,
  target_idempotency_key text,
  target_message text
) returns table (interaction_id uuid, state text, duplicate boolean, customer_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(target_email));
  normalized_name text := btrim(target_full_name);
  resolved_customer_id uuid;
begin
  if target_workspace_id is null or target_actor_id is null then
    raise exception using errcode = 'QE403', message = 'workspace_membership_required';
  end if;
  -- Hold membership through the receipt transaction, so revocation cannot race
  -- a new customer/interaction write after this authorization decision.
  perform 1 from public.workspace_members wm
    where wm.workspace_id = target_workspace_id and wm.user_id = target_actor_id
    for share;
  if not found then
    raise exception using errcode = 'QE403', message = 'workspace_membership_required';
  end if;
  if normalized_name is null or char_length(normalized_name) not between 2 and 160
    or normalized_email is null or char_length(normalized_email) > 254
    or normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
    or target_idempotency_key is null or char_length(target_idempotency_key) not between 16 and 200
    or target_message is null or char_length(target_message) not between 3 and 2000 then
    raise exception using errcode = 'QE422', message = 'invalid_customer_intake';
  end if;

  insert into public.customers (workspace_id, full_name, email)
  values (target_workspace_id, normalized_name, normalized_email)
  on conflict (workspace_id, lower(email)) where email is not null do nothing
  returning id into resolved_customer_id;

  if resolved_customer_id is null then
    select c.id into resolved_customer_id from public.customers c
      where c.workspace_id = target_workspace_id and lower(c.email) = normalized_email
      for share;
  end if;
  if resolved_customer_id is null then
    raise exception using errcode = 'QE422', message = 'customer_resolution_failed';
  end if;

  return query
    select r.interaction_id, r.state, r.duplicate, resolved_customer_id
    from public.edge_intake_receive(
      target_workspace_id, target_idempotency_key, 'app', target_message,
      null, null, resolved_customer_id
    ) r;
end;
$$;

revoke all on function public.edge_intake_receive_customer(uuid,uuid,text,text,text,text)
  from public, anon, authenticated, service_role;
grant execute on function public.edge_intake_receive_customer(uuid,uuid,text,text,text,text)
  to service_role;
comment on function public.edge_intake_receive_customer(uuid,uuid,text,text,text,text) is
  'Service-only atomic customer resolution and durable receipt. Verified actor membership is checked and locked before writes.';
