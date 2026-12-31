-- QS-APP-008: immutable accepted-offer agreement review and commercial planning.
-- No legal execution, invoice issuance, checkout, settlement or delivery completion.
create table public.deal_agreement_reviews (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete restrict,
  offer_id uuid not null,
  offer_version integer not null check (offer_version > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  value_minor bigint not null check (value_minor between 0 and 999999999999999),
  snapshot jsonb not null,
  snapshot_sha256 text not null check (snapshot_sha256 ~ '^[0-9a-f]{64}$'),
  prepared_by uuid not null references auth.users(id),
  prepared_at timestamptz not null default now(),
  unique (deal_id, offer_id),
  unique (deal_id, id),
  foreign key (deal_id, offer_id) references public.deal_offers(deal_id, id)
);
create table public.deal_agreement_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null,
  agreement_id uuid not null,
  side text not null check (side in ('owner','counterparty')),
  actor_id uuid not null references auth.users(id),
  snapshot_sha256 text not null check (snapshot_sha256 ~ '^[0-9a-f]{64}$'),
  acknowledged_at timestamptz not null default now(),
  foreign key (deal_id, agreement_id) references public.deal_agreement_reviews(deal_id,id),
  unique (agreement_id, side),
  unique (agreement_id, actor_id)
);
create table public.deal_invoice_drafts (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null,
  agreement_id uuid not null,
  request_id uuid not null unique,
  label text not null check (length(trim(label)) between 1 and 160),
  amount_minor bigint not null check (amount_minor between 1 and 999999999999999),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  due_on date,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (deal_id, agreement_id) references public.deal_agreement_reviews(deal_id,id)
);
create table public.deal_delivery_plans (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null,
  agreement_id uuid not null,
  request_id uuid not null unique,
  label text not null check (length(trim(label)) between 1 and 160),
  due_on date,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (deal_id, agreement_id) references public.deal_agreement_reviews(deal_id,id)
);
create table public.deal_commercial_requests (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null,
  agreement_id uuid not null,
  request_id uuid not null unique,
  kind text not null check (kind in ('cancellation','dispute')),
  reason text not null check (length(trim(reason)) between 1 and 1000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (deal_id, agreement_id) references public.deal_agreement_reviews(deal_id,id)
);
-- Agreement review is visible to current authorized parties only. Planning drafts
-- and internal requests are not disclosed to invited observers or counterparties.
do $$
declare t text;
begin
  foreach t in array array['deal_agreement_reviews','deal_agreement_acknowledgements','deal_invoice_drafts','deal_delivery_plans','deal_commercial_requests'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create index on public.%I(deal_id)',t);
    if t in ('deal_agreement_reviews','deal_agreement_acknowledgements') then
      execute format('create policy commercial_read on public.%I for select to authenticated using (private.is_deal_owner(deal_id) or private.is_deal_participant(deal_id))',t);
    elsif t = 'deal_commercial_requests' then
      execute format('create policy commercial_read on public.%I for select to authenticated using (private.is_deal_owner(deal_id) or (private.is_deal_participant(deal_id) and created_by = (select auth.uid())))',t);
    else
      execute format('create policy commercial_read on public.%I for select to authenticated using (private.is_deal_owner(deal_id))',t);
    end if;
  end loop;
end $$;
create index on public.deal_invoice_drafts(agreement_id);
create index on public.deal_delivery_plans(agreement_id);
create index on public.deal_commercial_requests(agreement_id);
-- Preserve immutable review evidence even against accidental privileged writes.
create function private.qs_commercial_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception using errcode='23514',message='Commercial review records are append-only.';
end; $$;
revoke all on function private.qs_commercial_append_only() from public, anon, authenticated, service_role;
do $$ declare t text; begin
  foreach t in array array['deal_agreement_reviews','deal_agreement_acknowledgements','deal_invoice_drafts','deal_delivery_plans','deal_commercial_requests'] loop
    execute format('create trigger commercial_append_only before update or delete on public.%I for each row execute function private.qs_commercial_append_only()',t);
  end loop;
end $$;
-- All operations serialize on the deal. Authorization and exact offer/version are
-- rechecked in database, regardless of the App's UI or feature flag.
create function private.qs_commercial_review(
  p_deal_id uuid, p_offer_id uuid, p_offer_version integer,
  p_command text, p_agreement_id uuid, p_snapshot_sha256 text,
  p_request_id uuid, p_label text, p_amount_minor bigint, p_due_on date
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  s text;
  d public.deals%rowtype;
  o public.deal_offers%rowtype;
  a public.deal_agreement_reviews%rowtype;
  ack public.deal_agreement_acknowledgements%rowtype;
  invoice public.deal_invoice_drafts%rowtype;
  delivery public.deal_delivery_plans%rowtype;
  req public.deal_commercial_requests%rowtype;
  doc jsonb;
  result_id uuid;
  label text := nullif(trim(p_label),'');
begin
  if u is null then raise exception using errcode='42501',message='Authentication required.'; end if;
  select * into d from public.deals where id=p_deal_id for update;
  s := private.deal_actor_side(p_deal_id,u);
  if d.id is null or coalesce(s,'') not in ('owner','counterparty') then
    raise exception using errcode='42501',message='No commercial authority.';
  end if;
  if d.status <> 'ready_for_agreement' then
    raise exception using errcode='23514',message='Deal is not ready for agreement review.';
  end if;
  select * into o from public.deal_offers where deal_id=d.id and id=p_offer_id and version=p_offer_version and status='accepted';
  if o.id is null or o.value_minor is null or o.currency is null then
    raise exception using errcode='23514',message='Exact accepted offer required.';
  end if;
  if p_command not in ('cancellation','dispute') and exists (select 1 from public.deal_decisions where deal_id=d.id and (offer_id is null or offer_id=o.id) and status in ('requested','declined')) then
    raise exception using errcode='23514',message='Unresolved authority decision.';
  end if;
  if p_command='prepare' then
    if s<>'owner' then raise exception using errcode='42501',message='Owning team required.'; end if;
    select * into a from public.deal_agreement_reviews where deal_id=d.id and offer_id=o.id;
    if a.id is not null then return a.id; end if;
    doc := jsonb_build_object('deal_id',d.id,'offer_id',o.id,'offer_version',o.version,
      'title',d.title,'currency',o.currency,'value_minor',o.value_minor,'summary',o.summary,
      'shared_terms',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'label',t.label,'kind',t.kind,'value',t.value,'status',t.status) order by t.id)
        from public.deal_terms t where t.deal_id=d.id and (t.offer_id=o.id or t.offer_id is null) and t.visibility='shared'),'[]'::jsonb));
    insert into public.deal_agreement_reviews(deal_id,offer_id,offer_version,currency,value_minor,snapshot,snapshot_sha256,prepared_by)
      values(d.id,o.id,o.version,o.currency,o.value_minor,doc,encode(sha256(convert_to(doc::text,'UTF8')),'hex'),u)
      returning id into result_id;
  else
    select * into a from public.deal_agreement_reviews where deal_id=d.id and offer_id=o.id and id=p_agreement_id;
    if a.id is null or a.snapshot_sha256 is distinct from p_snapshot_sha256 then
      raise exception using errcode='23514',message='Review the exact agreement snapshot.';
    end if;
    if p_command='acknowledge' then
      select * into ack from public.deal_agreement_acknowledgements where agreement_id=a.id and side=s;
      if ack.id is not null then
        if ack.actor_id=u then return ack.id; end if;
        raise exception using errcode='23505',message='This side already acknowledged.';
      end if;
      insert into public.deal_agreement_acknowledgements(deal_id,agreement_id,side,actor_id,snapshot_sha256)
        values(d.id,a.id,s,u,a.snapshot_sha256) returning id into result_id;
    elsif p_command in ('invoice','delivery') then
      if s<>'owner' then raise exception using errcode='42501',message='Owning team required.'; end if;
      if (select count(*) from public.deal_agreement_acknowledgements where agreement_id=a.id)<>2 then
        raise exception using errcode='23514',message='Both parties must acknowledge the snapshot first.';
      end if;
      if p_request_id is null or label is null or length(label)>160 then
        raise exception using errcode='22023',message='Valid request ID and label required.';
      end if;
      if p_command='invoice' then
        select * into invoice from public.deal_invoice_drafts where request_id=p_request_id;
        if invoice.id is not null then
          if invoice.agreement_id=a.id and invoice.created_by=u and invoice.label=label and invoice.amount_minor=p_amount_minor and invoice.due_on is not distinct from p_due_on then return invoice.id; end if;
          raise exception using errcode='23505',message='Request ID conflict.';
        end if;
        if (select count(*) from public.deal_invoice_drafts where agreement_id=a.id)>=100 then raise exception using errcode='23514',message='Invoice draft limit reached.'; end if;
        if p_amount_minor is null or p_amount_minor<1 or p_amount_minor>a.value_minor or
          (select coalesce(sum(amount_minor),0) from public.deal_invoice_drafts where agreement_id=a.id)+p_amount_minor>a.value_minor then
          raise exception using errcode='23514',message='Draft total exceeds accepted value.';
        end if;
        insert into public.deal_invoice_drafts(deal_id,agreement_id,request_id,label,amount_minor,currency,due_on,created_by)
          values(d.id,a.id,p_request_id,label,p_amount_minor,a.currency,p_due_on,u) returning id into result_id;
      else
        select * into delivery from public.deal_delivery_plans where request_id=p_request_id;
        if delivery.id is not null then
          if delivery.agreement_id=a.id and delivery.created_by=u and delivery.label=label and delivery.due_on is not distinct from p_due_on then return delivery.id; end if;
          raise exception using errcode='23505',message='Request ID conflict.';
        end if;
        if (select count(*) from public.deal_delivery_plans where agreement_id=a.id)>=100 then raise exception using errcode='23514',message='Delivery plan limit reached.'; end if;
        insert into public.deal_delivery_plans(deal_id,agreement_id,request_id,label,due_on,created_by)
          values(d.id,a.id,p_request_id,label,p_due_on,u) returning id into result_id;
      end if;
    elsif p_command in ('cancellation','dispute') then
      if p_request_id is null or label is null or length(label)>1000 then
        raise exception using errcode='22023',message='Valid request ID and reason required.';
      end if;
      select * into req from public.deal_commercial_requests where request_id=p_request_id;
      if req.id is not null then
        if req.agreement_id=a.id and req.created_by=u and req.kind=p_command and req.reason=label then return req.id; end if;
        raise exception using errcode='23505',message='Request ID conflict.';
      end if;
      if (select count(*) from public.deal_commercial_requests where agreement_id=a.id)>=100 then raise exception using errcode='23514',message='Request limit reached.'; end if;
      insert into public.deal_commercial_requests(deal_id,agreement_id,request_id,kind,reason,created_by)
        values(d.id,a.id,p_request_id,p_command,label,u) returning id into result_id;
    else raise exception using errcode='22023',message='Unknown commercial command.';
    end if;
  end if;
  insert into public.deal_events(deal_id,actor_id,event_type,visibility,object_type,object_id,to_value,metadata)
    values(d.id,u,'commercial_'||p_command,case when p_command in ('prepare','acknowledge') then 'shared' else 'internal' end,
      'deal',d.id,jsonb_build_object('record_id',result_id),jsonb_build_object('binding',false,'payable',false));
  return result_id;
end;
$$;
revoke all on function private.qs_commercial_review(uuid,uuid,integer,text,uuid,text,uuid,text,bigint,date) from public, anon, authenticated, service_role;
grant execute on function private.qs_commercial_review(uuid,uuid,integer,text,uuid,text,uuid,text,bigint,date) to authenticated;
create function public.qs_commercial_review(
  p_deal_id uuid, p_offer_id uuid, p_offer_version integer,
  p_command text, p_agreement_id uuid default null, p_snapshot_sha256 text default null,
  p_request_id uuid default null, p_label text default null, p_amount_minor bigint default null, p_due_on date default null
) returns uuid language sql security invoker set search_path = '' as $$
  select private.qs_commercial_review(p_deal_id,p_offer_id,p_offer_version,p_command,
    p_agreement_id,p_snapshot_sha256,p_request_id,p_label,p_amount_minor,p_due_on);
$$;
revoke all on function public.qs_commercial_review(uuid,uuid,integer,text,uuid,text,uuid,text,bigint,date) from public, anon, authenticated, service_role;
grant execute on function public.qs_commercial_review(uuid,uuid,integer,text,uuid,text,uuid,text,bigint,date) to authenticated;
