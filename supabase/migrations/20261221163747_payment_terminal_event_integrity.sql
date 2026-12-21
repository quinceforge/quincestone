-- Forward-only correction: terminal Stripe event IDs must not bypass immutable payload checks.
-- Preserve the first terminal result, including payment/order references; never reapply a changed delivery.
-- The existing unique review key and locked event row bound duplicate review/audit creation.
create or replace function public.process_stripe_webhook_event(p_event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  c_max_attempts constant integer := 8;
  v_event_id text;
  v_event_type text;
  v_created bigint;
  v_occurred_at timestamptz;
  v_object jsonb;
  v_hash text;
  v_ledger public.commerce_stripe_events%rowtype;
  v_result jsonb;
  v_state text;
  v_sqlstate text;
  v_message text;
  v_kind text;
begin
  if jsonb_typeof(p_event) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Invalid Stripe event envelope';
  end if;
  v_event_id := private.commerce_json_text(p_event, 'id');
  v_event_type := private.commerce_json_text(p_event, 'type');
  v_created := private.commerce_json_minor_amount(p_event -> 'created');
  v_object := p_event #> '{data,object}';
  if v_event_id is null or v_event_type is null or jsonb_typeof(v_object) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Invalid Stripe event envelope';
  end if;
  if v_created is null or v_created <= 0 then
    raise exception using errcode = '22023', message = 'Invalid Stripe event timestamp';
  end if;
  v_occurred_at := to_timestamp(v_created);
  -- Hash the immutable part of the event. pending_webhooks changes between deliveries.
  v_hash := encode(sha256(convert_to(jsonb_build_object(
    'id', p_event -> 'id', 'type', p_event -> 'type', 'created', p_event -> 'created',
    'livemode', p_event -> 'livemode', 'api_version', p_event -> 'api_version', 'data', p_event -> 'data')::text, 'UTF8')), 'hex');

  insert into public.commerce_stripe_events(event_id, event_type, event_created_at, payload_sha256, processing_state, attempts)
  values (v_event_id, v_event_type, v_occurred_at, v_hash, 'processing', 0)
  on conflict (event_id) do nothing;

  select * into v_ledger from public.commerce_stripe_events where event_id = v_event_id for update;

  if v_ledger.processing_state in ('processed', 'ignored', 'review') then
    -- A terminal event is a duplicate only when its original immutable payload matches.
    -- Legacy rows without a hash cannot establish equality; route them to review too.
    -- Hold the ledger row lock and preserve the original terminal result and references.
    if v_ledger.payload_sha256 is distinct from v_hash or v_ledger.event_type is distinct from v_event_type then
      if not exists (
        select 1 from public.commerce_payment_reviews
        where provider = 'stripe' and provider_event_id = v_event_id and kind = 'event_payload_mismatch'
      ) then
        perform private.commerce_open_payment_review('event_payload_mismatch', v_event_id,
          v_ledger.order_id, v_ledger.payment_id, null,
          jsonb_build_object('payload_sha256', v_ledger.payload_sha256, 'event_type', v_ledger.event_type),
          jsonb_build_object('payload_sha256', v_hash, 'event_type', v_event_type));
      end if;
      return jsonb_build_object('received', true, 'state', 'review', 'reconciled', false, 'review', true);
    end if;
    return jsonb_build_object('received', true, 'duplicate', true, 'state', v_ledger.processing_state);
  end if;

  update public.commerce_stripe_events
  set attempts = attempts + 1, updated_at = now(), payload_sha256 = coalesce(payload_sha256, v_hash)
  where event_id = v_event_id
  returning * into v_ledger;

  if v_ledger.payload_sha256 <> v_hash or v_ledger.event_type <> v_event_type then
    perform private.commerce_open_payment_review('event_payload_mismatch', v_event_id, null, null, null,
      jsonb_build_object('payload_sha256', v_ledger.payload_sha256, 'event_type', v_ledger.event_type),
      jsonb_build_object('payload_sha256', v_hash, 'event_type', v_event_type));
    v_result := jsonb_build_object('state', 'review', 'reconciled', false, 'review', true);
  else
    begin
      v_result := private.commerce_stripe_apply_event(v_event_id, v_event_type, v_occurred_at, v_object);
    exception when others then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_message = message_text;
      if v_ledger.attempts < c_max_attempts then
        update public.commerce_stripe_events
        set processing_state = 'failed', last_error = left(v_sqlstate || ': ' || v_message, 500), updated_at = now()
        where event_id = v_event_id;
        return jsonb_build_object('received', true, 'retry', true, 'state', 'failed');
      end if;
      -- Stripe retries for days; after the attempt budget the event is parked for a human
      -- instead of failing until the endpoint is disabled.
      v_kind := case when v_sqlstate = 'P0002' then 'unmatched_provider_event' else 'unprocessable_provider_event' end;
      perform private.commerce_open_payment_review(v_kind, v_event_id, null, null, null,
        jsonb_build_object('max_attempts', c_max_attempts),
        jsonb_build_object('event_type', v_event_type, 'error', left(v_sqlstate || ': ' || v_message, 500)));
      v_result := jsonb_build_object('state', 'review', 'reconciled', false, 'review', true,
        'error', left(v_sqlstate || ': ' || v_message, 500));
    end;
  end if;

  v_state := v_result ->> 'state';
  update public.commerce_stripe_events
  set processing_state = v_state,
      last_error = v_result ->> 'error',
      result = v_result - 'state' - 'error',
      order_id = nullif(v_result ->> 'order_id', '')::uuid,
      payment_id = nullif(v_result ->> 'payment_id', '')::uuid,
      processed_at = now(),
      updated_at = now()
  where event_id = v_event_id;

  return jsonb_build_object('received', true, 'state', v_state,
    'reconciled', coalesce((v_result ->> 'reconciled')::boolean, false),
    'review', coalesce((v_result ->> 'review')::boolean, false));
end;
$$;

revoke all on function public.process_stripe_webhook_event(jsonb) from public, anon, authenticated;
grant execute on function public.process_stripe_webhook_event(jsonb) to service_role;

comment on function public.process_stripe_webhook_event(jsonb) is
  'Atomic Stripe payment reconciliation. Matching terminal deliveries are duplicates; changed or unverifiable terminal payloads open a review without altering the original terminal ledger. Service-role only.';
