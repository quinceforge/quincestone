-- QS-APP-007: replay-safe App approval requests; canonical QDE command remains authority.
-- Do not activate hosted until exact migration parity is verified.
alter table public.deal_decisions add column app_request_id uuid, add column app_request_fingerprint bytea,
  add constraint qs_qde_request_binding check ((app_request_id is null)=(app_request_fingerprint is null));
create unique index qs_qde_request_once on public.deal_decisions(deal_id,app_request_id) where app_request_id is not null;

create function private.qs_request_deal_decision(p_deal_id uuid,p_title text,p_offer_id uuid,p_decision_maker uuid,p_reason text,p_request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid:=auth.uid();
  v_deal public.deals%rowtype;
  v_prior public.deal_decisions%rowtype;
  v_id uuid;
  v_title text:=btrim(p_title);
  v_reason text:=nullif(btrim(p_reason),'');
  v_fingerprint bytea;
begin
  if v_actor is null or p_deal_id is null then raise exception using errcode='42501',message='Deal authority required.'; end if;
  select * into v_deal from public.deals where id=p_deal_id for update;
  if not found or coalesce(private.deal_actor_side(v_deal.id,v_actor),'')<>'owner' then
    raise exception using errcode='42501',message='Deal authority required.';
  end if;
  if p_request_id is null or p_decision_maker is null or v_title is null or char_length(v_title) not between 1 and 160
    or char_length(coalesce(v_reason,''))>1000 then
    raise exception using errcode='22023',message='Invalid approval request.';
  end if;
  v_fingerprint:=sha256(convert_to(jsonb_build_object('title',v_title,'offer_id',p_offer_id,'decision_maker',p_decision_maker,'reason',v_reason)::text,'UTF8'));
  select * into v_prior from public.deal_decisions where deal_id=p_deal_id and app_request_id=p_request_id;
  if found then
    if v_prior.requested_by<>v_actor or v_prior.app_request_fingerprint is distinct from v_fingerprint then
      raise exception using errcode='22023',message='Request reference conflicts with a prior decision.';
    end if;
    return v_prior.id;
  end if;
  v_id:=public.request_deal_decision(p_deal_id,v_title,p_offer_id,null,p_decision_maker,v_reason);
  update public.deal_decisions set app_request_id=p_request_id,app_request_fingerprint=v_fingerprint where id=v_id;
  return v_id;
end;
$$;
revoke all on function private.qs_request_deal_decision(uuid,text,uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function private.qs_request_deal_decision(uuid,text,uuid,uuid,text,uuid) to authenticated;
create function public.qs_request_deal_decision(p_deal_id uuid,p_title text,p_offer_id uuid,p_decision_maker uuid,p_reason text,p_request_id uuid)
returns uuid language sql security invoker set search_path='' as $$
  select private.qs_request_deal_decision(p_deal_id,p_title,p_offer_id,p_decision_maker,p_reason,p_request_id);
$$;
revoke all on function public.qs_request_deal_decision(uuid,text,uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.qs_request_deal_decision(uuid,text,uuid,uuid,text,uuid) to authenticated;
