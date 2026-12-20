-- QDE authority correction. Additive; never apply without exact project and ledger review.
-- Preserve the four existing commands and event contracts. Browser roles can read
-- authorized rows, but cannot directly mutate the deal graph or its audit history.
-- Helpers use the caller's verified identity, not a supplied actor ID.
create or replace function private.is_deal_owner(target_deal uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.deals d where d.id=target_deal and auth.uid() in (d.creator_id,d.owner_id)
  );
$$;
create or replace function private.is_deal_participant(target_deal uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.deal_participants p where p.deal_id=target_deal and p.user_id=auth.uid()
  );
$$;
revoke all on function private.is_deal_owner(uuid), private.is_deal_participant(uuid) from public, anon, authenticated;
grant execute on function private.is_deal_owner(uuid), private.is_deal_participant(uuid) to authenticated;

-- Remove recursive read policies and all browser-write policies.
drop policy if exists deals_select on public.deals;
drop policy if exists deals_insert on public.deals;
drop policy if exists deals_update on public.deals;
drop policy if exists deals_delete on public.deals;
drop policy if exists participants_select on public.deal_participants;
drop policy if exists participants_write on public.deal_participants;
drop policy if exists offers_select on public.deal_offers;
drop policy if exists offers_write on public.deal_offers;
drop policy if exists terms_select on public.deal_terms;
drop policy if exists terms_write on public.deal_terms;
drop policy if exists decisions_select on public.deal_decisions;
drop policy if exists decisions_write on public.deal_decisions;
drop policy if exists events_select on public.deal_events;
drop policy if exists events_insert on public.deal_events;

create policy deals_select on public.deals for select to authenticated
  using (private.is_deal_owner(id) or private.is_deal_participant(id));
create policy participants_select on public.deal_participants for select to authenticated
  using (private.is_deal_owner(deal_id) or (private.is_deal_participant(deal_id) and (visibility='shared' or user_id=auth.uid())));
create policy offers_select on public.deal_offers for select to authenticated
  using (private.is_deal_owner(deal_id) or private.is_deal_participant(deal_id));
create policy terms_select on public.deal_terms for select to authenticated
  using (private.is_deal_owner(deal_id) or (visibility='shared' and private.is_deal_participant(deal_id)));
create policy decisions_select on public.deal_decisions for select to authenticated
  using (private.is_deal_owner(deal_id) or (private.is_deal_participant(deal_id) and (visibility='shared' or decision_maker=auth.uid())));
create policy events_select on public.deal_events for select to authenticated
  using (private.is_deal_owner(deal_id) or (visibility='shared' and private.is_deal_participant(deal_id)));

revoke all on public.deals, public.deal_participants, public.deal_offers, public.deal_terms, public.deal_decisions, public.deal_events from public, anon, authenticated;
grant select on public.deals, public.deal_participants, public.deal_offers, public.deal_terms, public.deal_decisions, public.deal_events to authenticated;
revoke all on sequence public.deals_deal_number_seq from public, anon, authenticated;

-- Commands run with narrowly specified caller checks and fully qualified tables.
create or replace function public.create_deal_draft(p_title text, p_counterparty_name text default null, p_currency text default 'USD', p_value_minor bigint default null, p_scope text default null, p_commercial_terms text default null, p_expires_at timestamptz default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_deal uuid;
  v_offer uuid;
begin
  if v_user is null then raise exception 'authentication required'; end if;
  if nullif(trim(p_title),'') is null then raise exception 'deal title required'; end if;
  if p_value_minor is not null and p_value_minor < 0 then raise exception 'deal value cannot be negative'; end if;

  insert into public.deals(title, deal_type, status, creator_id, owner_id, counterparty_name, currency, value_minor, expires_at, next_action)
  values(trim(p_title), 'commercial', 'draft', v_user, v_user, nullif(trim(p_counterparty_name),''), upper(coalesce(nullif(trim(p_currency),''),'USD')), p_value_minor, p_expires_at, 'Review structured terms')
  returning id into v_deal;

  if p_value_minor is not null or nullif(trim(p_scope),'') is not null or nullif(trim(p_commercial_terms),'') is not null then
    insert into public.deal_offers(deal_id, version, status, proposed_by, value_minor, currency, summary, expires_at)
    values(v_deal, 1, 'draft', v_user, p_value_minor, upper(coalesce(nullif(trim(p_currency),''),'USD')), nullif(trim(p_scope),''), p_expires_at)
    returning id into v_offer;
  end if;

  if nullif(trim(p_scope),'') is not null then
    insert into public.deal_terms(deal_id, offer_id, kind, label, value, status, proposed_by, visibility)
    values(v_deal, v_offer, 'custom', 'Scope', jsonb_build_object('text', trim(p_scope)), 'open', v_user, 'shared');
  end if;
  if nullif(trim(p_commercial_terms),'') is not null then
    insert into public.deal_terms(deal_id, offer_id, kind, label, value, status, proposed_by, visibility)
    values(v_deal, v_offer, 'custom', 'Commercial terms', jsonb_build_object('text', trim(p_commercial_terms)), 'open', v_user, 'shared');
  end if;

  insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, to_value, metadata)
  values(v_deal, v_user, 'deal_created', 'internal', 'deal', v_deal, jsonb_build_object('status','draft'), jsonb_build_object('source','composer','binding',false));

  return v_deal;
end;
$$;

create or replace function public.create_deal_counteroffer(p_deal_id uuid, p_value_minor bigint default null, p_currency text default null, p_summary text default null, p_expires_at timestamptz default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_previous public.deal_offers%rowtype; v_offer uuid; v_version integer; v_deal public.deals%rowtype; v_currency text;
begin
 if v_user is null then raise exception 'authentication required'; end if;
 select * into v_deal from public.deals d where d.id=p_deal_id and (d.owner_id=v_user or d.creator_id=v_user) for update;
 if v_deal.id is null then raise exception using errcode='42501',message='Deal not found or not authorized.'; end if;
 if v_deal.status not in ('draft','proposed','negotiating','internal_review','awaiting_approval','ready_for_agreement') then raise exception using errcode='55000',message='Deal is not open for negotiation.'; end if;
 if v_deal.expires_at is not null and v_deal.expires_at <= now() then raise exception using errcode='55000',message='Deal has expired.'; end if;
 select * into v_previous from public.deal_offers where deal_id=p_deal_id and status in ('draft','proposed','counteroffer','acceptable_pending_approval') order by version desc limit 1 for update;
 select coalesce(max(version),0)+1 into v_version from public.deal_offers where deal_id=p_deal_id;
 v_currency := upper(coalesce(nullif(trim(p_currency),''),v_previous.currency,v_deal.currency));
 if p_value_minor is not null and p_value_minor < 0 then raise exception using errcode='22023',message='Deal value cannot be negative.'; end if;
 if v_previous.id is not null then update public.deal_offers set status='superseded' where id=v_previous.id; end if;
 insert into public.deal_offers(deal_id,version,status,proposed_by,value_minor,currency,summary,expires_at) values(p_deal_id,v_version,'counteroffer',v_user,p_value_minor,v_currency,nullif(trim(p_summary),''),p_expires_at) returning id into v_offer;
 if v_previous.id is not null then insert into public.deal_events(deal_id,actor_id,event_type,visibility,object_type,object_id,from_value,to_value,metadata) values(p_deal_id,v_user,'offer_superseded','shared','offer',v_previous.id,jsonb_build_object('version',v_previous.version,'value_minor',v_previous.value_minor,'currency',v_previous.currency),jsonb_build_object('version',v_version,'value_minor',p_value_minor,'currency',v_currency),jsonb_build_object('replacement_offer_id',v_offer)); end if;
 insert into public.deal_events(deal_id,actor_id,event_type,visibility,object_type,object_id,to_value,metadata) values(p_deal_id,v_user,'offer_created','shared','offer',v_offer,jsonb_build_object('version',v_version,'value_minor',p_value_minor,'currency',v_currency),jsonb_build_object('binding',false,'kind','counteroffer'));
 update public.deals set status='negotiating',value_minor=coalesce(p_value_minor,value_minor),currency=v_currency,next_action='Review latest counteroffer',updated_at=now() where id=p_deal_id;
 return v_offer;
end; $$;

create or replace function public.request_deal_decision(p_deal_id uuid,p_title text,p_offer_id uuid default null,p_term_id uuid default null,p_decision_maker uuid default null,p_reason text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid:=auth.uid(); v_decision uuid; v_deal public.deals%rowtype;
begin
 if v_user is null then raise exception 'authentication required'; end if;
 if nullif(trim(p_title),'') is null then raise exception 'decision title required'; end if;
 select * into v_deal from public.deals d where d.id=p_deal_id and (d.owner_id=v_user or d.creator_id=v_user) for update;
 if v_deal.id is null then raise exception using errcode='42501',message='Deal not found or not authorized.'; end if;
 if v_deal.status not in ('draft','proposed','negotiating','internal_review','awaiting_approval','ready_for_agreement') then raise exception using errcode='55000',message='Deal is not open for negotiation.'; end if;
 if v_deal.expires_at is not null and v_deal.expires_at <= now() then raise exception using errcode='55000',message='Deal has expired.'; end if;
 if p_offer_id is not null and not exists(select 1 from public.deal_offers where id=p_offer_id and deal_id=p_deal_id) then raise exception using errcode='22023',message='Offer does not belong to deal.'; end if;
 if p_term_id is not null and not exists(select 1 from public.deal_terms where id=p_term_id and deal_id=p_deal_id and (p_offer_id is null or offer_id=p_offer_id)) then raise exception using errcode='22023',message='Term does not belong to deal or offer.'; end if;
 if p_decision_maker is not null and p_decision_maker not in (v_deal.creator_id,v_deal.owner_id)
   and not exists(select 1 from public.deal_participants where deal_id=p_deal_id and user_id=p_decision_maker) then raise exception using errcode='42501',message='Decision maker must be connected to the deal.'; end if;
 insert into public.deal_decisions(deal_id,offer_id,term_id,title,requested_by,decision_maker,status,reason,visibility) values(p_deal_id,p_offer_id,p_term_id,trim(p_title),v_user,p_decision_maker,'requested',nullif(trim(p_reason),''),'internal') returning id into v_decision;
 insert into public.deal_events(deal_id,actor_id,event_type,visibility,object_type,object_id,to_value,metadata) values(p_deal_id,v_user,'decision_requested','internal','decision',v_decision,jsonb_build_object('status','requested','decision_maker',p_decision_maker),jsonb_build_object('reason',nullif(trim(p_reason),'')));
 update public.deals set status='awaiting_approval',next_action='Authority decision required',updated_at=now() where id=p_deal_id;
 return v_decision;
end; $$;

create or replace function public.decide_deal_decision(p_decision_id uuid,p_outcome text,p_reason text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid:=auth.uid(); v_decision public.deal_decisions%rowtype; v_deal public.deals%rowtype;
begin
 if v_user is null then raise exception 'authentication required'; end if;
 if p_outcome is null or p_outcome not in ('approved','declined') then raise exception 'invalid decision outcome'; end if;
 select * into v_decision from public.deal_decisions where id=p_decision_id and decision_maker=v_user;
 if v_decision.id is null then raise exception using errcode='42501',message='Decision not found or not authorized.'; end if;
 select * into v_deal from public.deals where id=v_decision.deal_id for update;
 if v_deal.id is null or not (v_user in (v_deal.creator_id,v_deal.owner_id) or exists(select 1 from public.deal_participants where deal_id=v_deal.id and user_id=v_user)) then
   raise exception using errcode='42501',message='Decision not found or not authorized.';
 end if;
 if v_deal.status not in ('draft','proposed','negotiating','internal_review','awaiting_approval','ready_for_agreement') or (v_deal.expires_at is not null and v_deal.expires_at <= now()) then raise exception using errcode='55000',message='Deal is not open for a decision.'; end if;
 select * into v_decision from public.deal_decisions where id=p_decision_id and deal_id=v_deal.id and decision_maker=v_user for update;
 if v_decision.id is null then raise exception using errcode='42501',message='Decision not found or not authorized.'; end if;
 if v_decision.status<>'requested' then raise exception using errcode='55000',message='Decision already resolved.'; end if;
 update public.deal_decisions set status=p_outcome,reason=coalesce(nullif(trim(p_reason),''),reason),decided_at=now() where id=p_decision_id;
 insert into public.deal_events(deal_id,actor_id,event_type,visibility,object_type,object_id,from_value,to_value,metadata) values(v_decision.deal_id,v_user,'decision_recorded','internal','decision',p_decision_id,jsonb_build_object('status','requested'),jsonb_build_object('status',p_outcome),jsonb_build_object('reason',nullif(trim(p_reason),'')));
 return p_decision_id;
end; $$;


revoke all on function public.create_deal_draft(text,text,text,bigint,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.create_deal_counteroffer(uuid,bigint,text,text,timestamptz) from public, anon, authenticated;
revoke all on function public.request_deal_decision(uuid,text,uuid,uuid,uuid,text) from public, anon, authenticated;
revoke all on function public.decide_deal_decision(uuid,text,text) from public, anon, authenticated;
grant execute on function public.create_deal_draft(text,text,text,bigint,text,text,timestamptz) to authenticated;
grant execute on function public.create_deal_counteroffer(uuid,bigint,text,text,timestamptz) to authenticated;
grant execute on function public.request_deal_decision(uuid,text,uuid,uuid,uuid,text) to authenticated;
grant execute on function public.decide_deal_decision(uuid,text,text) to authenticated;
