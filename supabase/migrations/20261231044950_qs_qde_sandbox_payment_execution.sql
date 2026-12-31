-- QS-APP-009: isolated sandbox execution only; no live invoices or legal signature.
-- Admission has no row by default. An authorized Dev operator must explicitly admit it.
create table private.qde_sandbox_admission (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
revoke all on private.qde_sandbox_admission from public,anon,authenticated,service_role;
create table public.deal_sandbox_invoices (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null,
  agreement_id uuid not null,
  draft_id uuid not null unique references public.deal_invoice_drafts(id) on delete restrict,
  payer_id uuid not null references auth.users(id),
  issued_by uuid not null references auth.users(id),
  amount_minor bigint not null check(amount_minor between 1 and 99999999),
  currency text not null check(currency='USD'),
  status text not null default 'issued' check(status in ('issued','pending','paid','failed','expired')),
  issued_at timestamptz not null default now(),
  checkout_started_at timestamptz,
  provider_session_id text unique check(provider_session_id ~ '^cs_test_[A-Za-z0-9_]+$'),
  provider_intent_id text unique check(provider_intent_id ~ '^pi_[A-Za-z0-9_]+$'),
  paid_event_id text unique references public.commerce_stripe_events(event_id),
  paid_at timestamptz,
  foreign key(deal_id,agreement_id) references public.deal_agreement_reviews(deal_id,id),
  check((status='paid')=(paid_event_id is not null and paid_at is not null and provider_intent_id is not null))
);
create index on public.deal_sandbox_invoices(deal_id);
create index on public.deal_sandbox_invoices(payer_id);
alter table public.deal_sandbox_invoices enable row level security;
revoke all on public.deal_sandbox_invoices from public,anon,authenticated,service_role;
grant select on public.deal_sandbox_invoices to authenticated;
create policy sandbox_invoice_read on public.deal_sandbox_invoices for select to authenticated
using(private.is_deal_owner(deal_id) or (payer_id=(select auth.uid()) and private.is_deal_participant(deal_id)));
-- Same provider ledger, explicit distinct target. Existing Shop events are untouched.
alter table public.commerce_stripe_events add column target_kind text not null default 'shop' check(target_kind in ('shop','qde_sandbox'));
alter table public.commerce_stripe_events add column sandbox_invoice_id uuid references public.deal_sandbox_invoices(id);
alter table public.commerce_stripe_events add constraint stripe_target_boundary check(
  (target_kind='shop' and sandbox_invoice_id is null) or
  (target_kind='qde_sandbox' and sandbox_invoice_id is not null and order_id is null and payment_id is null));
create function private.qs_qde_sandbox_admitted() returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select enabled from private.qde_sandbox_admission where singleton),false)
$$;
revoke all on function private.qs_qde_sandbox_admitted() from public,anon,authenticated,service_role;
create function private.qs_issue_sandbox_invoice(p_draft_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid();
  f public.deal_invoice_drafts%rowtype;
  a public.deal_agreement_reviews%rowtype;
  d public.deals%rowtype;
  payer uuid;
  i uuid;
begin
  if u is null or not private.qs_qde_sandbox_admitted() then raise exception using errcode='42501',message='Sandbox issuance unavailable.'; end if;
  select * into f from public.deal_invoice_drafts where id=p_draft_id;
  select * into d from public.deals where id=f.deal_id for update;
  if d.id is null or private.deal_actor_side(d.id,u) is distinct from 'owner' then raise exception using errcode='42501',message='Invoice authority required.'; end if;
  select * into a from public.deal_agreement_reviews where id=f.agreement_id and deal_id=d.id;
  select actor_id into payer from public.deal_agreement_acknowledgements where agreement_id=a.id and side='counterparty' and snapshot_sha256=a.snapshot_sha256;
  if d.status<>'ready_for_agreement' or a.id is null or payer is null or private.deal_actor_side(d.id,payer) is distinct from 'counterparty'
    or not exists(select 1 from public.deal_agreement_acknowledgements where agreement_id=a.id and side='owner' and snapshot_sha256=a.snapshot_sha256 and private.deal_actor_side(d.id,actor_id)='owner')
    or exists(select 1 from public.deal_commercial_requests where agreement_id=a.id)
    or exists(select 1 from public.deal_decisions where deal_id=d.id and (offer_id is null or offer_id=a.offer_id) and status in ('requested','declined'))
    or f.currency<>'USD' or f.amount_minor>99999999 then
    raise exception using errcode='23514',message='Sandbox invoice admission conditions not met.';
  end if;
  select id into i from public.deal_sandbox_invoices where draft_id=f.id;
  if i is not null then return i; end if;
  insert into public.deal_sandbox_invoices(deal_id,agreement_id,draft_id,payer_id,issued_by,amount_minor,currency)
  values(d.id,a.id,f.id,payer,u,f.amount_minor,f.currency) returning id into i;
  insert into public.deal_events(deal_id,actor_id,event_type,visibility,object_type,object_id,metadata)
  values(d.id,u,'sandbox_invoice_issued','shared','deal',d.id,jsonb_build_object('sandbox_invoice_id',i,'live',false));
  return i;
end $$;
revoke all on function private.qs_issue_sandbox_invoice(uuid) from public,anon,authenticated,service_role;
grant execute on function private.qs_issue_sandbox_invoice(uuid) to authenticated;
create function public.qs_issue_sandbox_invoice(p_draft_id uuid) returns uuid language sql security invoker set search_path='' as $$
select private.qs_issue_sandbox_invoice(p_draft_id)
$$;
revoke all on function public.qs_issue_sandbox_invoice(uuid) from public,anon,authenticated,service_role;
grant execute on function public.qs_issue_sandbox_invoice(uuid) to authenticated;

create function private.qs_begin_sandbox_checkout(p_invoice_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid();
  d public.deals%rowtype;
  i public.deal_sandbox_invoices%rowtype;
begin
  if u is null or not private.qs_qde_sandbox_admitted() then raise exception using errcode='42501',message='Sandbox checkout unavailable.'; end if;
  select * into i from public.deal_sandbox_invoices where id=p_invoice_id;
  select * into d from public.deals where id=i.deal_id for update;
  select * into i from public.deal_sandbox_invoices where id=p_invoice_id for update;
  if i.id is null or i.payer_id<>u or private.deal_actor_side(i.deal_id,u) is distinct from 'counterparty' then raise exception using errcode='42501',message='Payer authority required.'; end if;
  if d.status<>'ready_for_agreement' or i.status not in ('issued','pending') or exists(select 1 from public.deal_commercial_requests where agreement_id=i.agreement_id)
    or exists(select 1 from public.deal_decisions x join public.deal_agreement_reviews a on a.id=i.agreement_id where x.deal_id=d.id and (x.offer_id is null or x.offer_id=a.offer_id) and x.status in ('requested','declined'))
    or (i.provider_session_id is null and i.checkout_started_at<now()-interval '23 hours') then
    raise exception using errcode='23514',message='Invoice is not available for sandbox checkout.';
  end if;
  update public.deal_sandbox_invoices set checkout_started_at=coalesce(checkout_started_at,now()) where id=i.id returning * into i;
  return jsonb_build_object('id',i.id,'deal_id',i.deal_id,'amount_minor',i.amount_minor,'currency',i.currency,'session_id',i.provider_session_id);
end $$;
revoke all on function private.qs_begin_sandbox_checkout(uuid) from public,anon,authenticated,service_role;
grant execute on function private.qs_begin_sandbox_checkout(uuid) to authenticated;
create function public.qs_begin_sandbox_checkout(p_invoice_id uuid) returns jsonb language sql security invoker set search_path='' as $$
select private.qs_begin_sandbox_checkout(p_invoice_id)
$$;
revoke all on function public.qs_begin_sandbox_checkout(uuid) from public,anon,authenticated,service_role;
grant execute on function public.qs_begin_sandbox_checkout(uuid) to authenticated;

create function public.qs_bind_sandbox_checkout(p_invoice_id uuid,p_session_id text) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.deal_sandbox_invoices%rowtype;
begin
  if not private.qs_qde_sandbox_admitted() or p_session_id is null or p_session_id !~ '^cs_test_[A-Za-z0-9_]+$' then raise exception using errcode='42501',message='Sandbox binding unavailable.'; end if;
  select * into i from public.deal_sandbox_invoices where id=p_invoice_id for update;
  if i.id is null or i.checkout_started_at is null or i.status not in ('issued','pending') or (i.provider_session_id is not null and i.provider_session_id<>p_session_id) then raise exception using errcode='23514',message='Checkout binding conflict.'; end if;
  update public.deal_sandbox_invoices set provider_session_id=p_session_id,status='pending' where id=i.id;
  return i.id;
end $$;
revoke all on function public.qs_bind_sandbox_checkout(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.qs_bind_sandbox_checkout(uuid,text) to service_role;

-- The transport verifies the raw Stripe signature before invoking this service-only RPC.
-- Only the exact bound Checkout Session can produce a sandbox receipt.
create function public.qs_reconcile_sandbox_checkout(p_event jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  e text:=p_event->>'id'; typ text:=p_event->>'type'; obj jsonb:=p_event#>'{data,object}';
  ref text:=obj#>>'{metadata,sandbox_invoice_id}';
  h text;
  l public.commerce_stripe_events%rowtype;
  i public.deal_sandbox_invoices%rowtype;
  when_at timestamptz;
  next_status text;
  state text:='processed';
begin
  if not private.qs_qde_sandbox_admitted() or p_event->'livemode' is distinct from 'false'::jsonb or obj->'livemode' is distinct from 'false'::jsonb
    or e is null or e !~ '^evt_[A-Za-z0-9_]+$' or typ is null or typ not in ('checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired')
    or obj#>>'{metadata,qs_flow}' is distinct from 'qde_sandbox_v1' or ref is null or ref !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or jsonb_typeof(p_event->'created') is distinct from 'number' or p_event->>'created' !~ '^[0-9]{1,12}$' then raise exception using errcode='22023',message='Invalid sandbox event.'; end if;
  when_at:=to_timestamp((p_event->>'created')::bigint);
  h:=encode(sha256(convert_to(jsonb_build_object('id',p_event->'id','type',p_event->'type','created',p_event->'created','livemode',p_event->'livemode','api_version',p_event->'api_version','data',p_event->'data')::text,'UTF8')),'hex');
  -- Lock invoice first; avoids FK key-share lock upgrades on concurrent deliveries.
  select * into i from public.deal_sandbox_invoices where id=ref::uuid for update;
  if i.id is null or i.provider_session_id is null then raise exception using errcode='P0002',message='Sandbox checkout not bound; retry delivery.'; end if;
  insert into public.commerce_stripe_events(event_id,event_type,event_created_at,payload_sha256,processing_state,attempts,target_kind,sandbox_invoice_id)
  values(e,typ,when_at,h,'processing',1,'qde_sandbox',ref::uuid) on conflict(event_id) do nothing;
  select * into l from public.commerce_stripe_events where event_id=e for update;
  if l.target_kind<>'qde_sandbox' or l.sandbox_invoice_id is distinct from ref::uuid or l.payload_sha256 is distinct from h then
    raise exception using errcode='23514',message='Provider event identity conflict.';
  end if;
  if l.processing_state in ('processed','review','ignored') then return jsonb_build_object('received',true,'state',l.processing_state,'duplicate',true); end if;
  if obj->>'id' is distinct from i.provider_session_id or obj->>'client_reference_id' is distinct from i.id::text
    or obj->>'object' is distinct from 'checkout.session' or obj->>'mode' is distinct from 'payment'
    or obj->'amount_total' is distinct from to_jsonb(i.amount_minor) or obj->>'currency' is distinct from lower(i.currency) then
    state:='review';
  elsif typ in ('checkout.session.completed','checkout.session.async_payment_succeeded') and obj->>'payment_status'='paid' then
    if coalesce(obj->>'payment_intent','') !~ '^pi_[A-Za-z0-9_]+$' or (i.provider_intent_id is not null and i.provider_intent_id<>obj->>'payment_intent') then state:='review';
    elsif i.status<>'paid' then
      update public.deal_sandbox_invoices set status='paid',provider_intent_id=obj->>'payment_intent',paid_event_id=e,paid_at=when_at where id=i.id;
      insert into public.deal_events(deal_id,event_type,visibility,object_type,object_id,metadata)
      values(i.deal_id,'sandbox_payment_confirmed','shared','deal',i.deal_id,jsonb_build_object('sandbox_invoice_id',i.id,'live',false));
    end if;
  elsif typ='checkout.session.async_payment_succeeded' then state:='review';
  elsif typ in ('checkout.session.async_payment_failed','checkout.session.expired') and i.status<>'paid' then
    next_status:=case when typ='checkout.session.expired' then 'expired' else 'failed' end;
    update public.deal_sandbox_invoices set status=next_status where id=i.id;
  end if;
  update public.commerce_stripe_events set processing_state=state,processed_at=now(),updated_at=now(),result=jsonb_build_object('sandbox',true,'review',state='review') where event_id=e;
  return jsonb_build_object('received',true,'state',state);
end $$;
revoke all on function public.qs_reconcile_sandbox_checkout(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.qs_reconcile_sandbox_checkout(jsonb) to service_role;
