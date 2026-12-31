-- QS-APP-006: additive opportunity pipeline; canonical customers, deals and events.
-- Source only until recovery, migration parity, independent acceptance and release approval.
create unique index qs_opportunity_customer_workspace_key on public.customers(workspace_id,id);
create unique index qs_opportunity_deal_workspace_key on public.deals(workspace_id,id);

create table public.business_opportunities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  customer_id uuid not null,
  title text not null check (char_length(title) between 3 and 160),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  estimated_amount_minor integer check (estimated_amount_minor >= 0),
  stage text not null default 'new' check (stage in ('new','qualified','proposal','won','lost')),
  version integer not null default 1 check (version > 0),
  deal_id uuid unique,
  request_id uuid not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id,request_id),
  foreign key (workspace_id,customer_id) references public.customers(workspace_id,id),
  foreign key (workspace_id,deal_id) references public.deals(workspace_id,id),
  check ((stage in ('proposal','won')) = (deal_id is not null))
);
create index qs_opportunity_workspace_updated on public.business_opportunities(workspace_id,updated_at desc,id);
create index qs_opportunity_customer on public.business_opportunities(workspace_id,customer_id);
create index qs_opportunity_creator on public.business_opportunities(created_by);
alter table public.business_opportunities enable row level security;
revoke all on public.business_opportunities from public, anon, authenticated;
grant select (id,workspace_id,customer_id,title,currency,estimated_amount_minor,stage,version,deal_id,created_at,updated_at)
  on public.business_opportunities to authenticated;
create policy qs_opportunity_member_read on public.business_opportunities for select to authenticated
  using (private.is_workspace_member(workspace_id));

-- Lock authorizing membership through all writes. No supplied role or actor ID.
create function private.require_qs_opportunity_writer(p_workspace_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_actor uuid := auth.uid();
begin
  if v_actor is null or p_workspace_id is null then
    raise exception using errcode='42501', message='Workspace authority required.';
  end if;
  perform 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=v_actor
    and role in ('owner','admin') for share;
  if not found then raise exception using errcode='42501', message='Workspace authority required.'; end if;
  return v_actor;
end;
$$;
revoke all on function private.require_qs_opportunity_writer(uuid) from public,anon,authenticated;

create function private.qs_create_opportunity(p_workspace_id uuid,p_customer_id uuid,p_title text,p_currency text,p_amount integer,p_request_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.require_qs_opportunity_writer(p_workspace_id);
  v_title text := btrim(p_title);
  v_currency text := upper(btrim(p_currency));
  v_id uuid;
  v_existing public.business_opportunities%rowtype;
begin
  if p_customer_id is null or p_request_id is null or v_title is null or char_length(v_title) not between 3 and 160
    or v_currency is null or v_currency !~ '^[A-Z]{3}$' or (p_amount is not null and p_amount<0) then
    raise exception using errcode='22023', message='Invalid opportunity.';
  end if;
  perform 1 from public.customers where id=p_customer_id and workspace_id=p_workspace_id for share;
  if not found then raise exception using errcode='42501', message='Customer not available in workspace.'; end if;
  insert into public.business_opportunities(workspace_id,customer_id,title,currency,estimated_amount_minor,request_id,created_by)
    values(p_workspace_id,p_customer_id,v_title,v_currency,p_amount,p_request_id,v_actor)
    on conflict(workspace_id,request_id) do nothing returning id into v_id;
  if v_id is null then
    select * into v_existing from public.business_opportunities where workspace_id=p_workspace_id and request_id=p_request_id;
    if not found or v_existing.created_by<>v_actor or v_existing.customer_id<>p_customer_id or v_existing.title<>v_title
      or v_existing.currency<>v_currency or v_existing.estimated_amount_minor is distinct from p_amount then
      raise exception using errcode='22023', message='Request reference conflicts with an existing opportunity.';
    end if;
    return v_existing.id;
  end if;
  insert into public.events(workspace_id,aggregate_type,aggregate_id,event_type,actor_type,actor_id,payload)
    values(p_workspace_id,'business_opportunity',v_id,'opportunity_created','user',v_actor,jsonb_build_object('version',1,'stage','new'));
  return v_id;
end;
$$;

-- Only pre-proposal states may be manually qualified/lost. Never infer agreement or
-- payment from a CRM stage. A linked proposal has its own canonical QDE lifecycle.
create function private.qs_transition_opportunity(p_workspace_id uuid,p_opportunity_id uuid,p_expected_version integer,p_stage text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.require_qs_opportunity_writer(p_workspace_id);
  v_row public.business_opportunities%rowtype;
begin
  select * into v_row from public.business_opportunities where id=p_opportunity_id and workspace_id=p_workspace_id for update;
  if not found then raise exception using errcode='42501',message='Opportunity not available.'; end if;
  if p_expected_version is null or p_expected_version<1 then raise exception using errcode='22023',message='Invalid version.'; end if;
  if v_row.version=p_expected_version+1 and v_row.stage=p_stage and p_stage in ('qualified','lost') then return v_row.id; end if;
  if v_row.version<>p_expected_version then raise exception using errcode='55000',message='Opportunity changed; refresh.'; end if;
  if p_stage is null or not ((v_row.stage='new' and p_stage in ('qualified','lost')) or (v_row.stage='qualified' and p_stage='lost')) then
    raise exception using errcode='55000',message='Opportunity transition not permitted.';
  end if;
  update public.business_opportunities set stage=p_stage,version=version+1,updated_at=now() where id=v_row.id;
  insert into public.events(workspace_id,aggregate_type,aggregate_id,event_type,actor_type,actor_id,payload)
    values(p_workspace_id,'business_opportunity',v_row.id,'opportunity_stage_changed','user',v_actor,
      jsonb_build_object('from',v_row.stage,'to',p_stage,'version',v_row.version+1));
  return v_row.id;
end;
$$;

-- Lock the opportunity and create a canonical QDE draft once in the same transaction.
-- A retry at the original version returns the same ID; no new deal, offer or event.
create function private.qs_prepare_opportunity_proposal(p_workspace_id uuid,p_opportunity_id uuid,p_expected_version integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  v_actor uuid := private.require_qs_opportunity_writer(p_workspace_id);
  v_row public.business_opportunities%rowtype;
  v_name text;
  v_deal uuid;
begin
  select * into v_row from public.business_opportunities where id=p_opportunity_id and workspace_id=p_workspace_id for update;
  if not found then raise exception using errcode='42501',message='Opportunity not available.'; end if;
  if p_expected_version is null or p_expected_version<1 then raise exception using errcode='22023',message='Invalid version.'; end if;
  if v_row.stage='proposal' and v_row.version=p_expected_version+1 and v_row.deal_id is not null then return v_row.deal_id; end if;
  if v_row.stage<>'qualified' or v_row.version<>p_expected_version or v_row.deal_id is not null then
    raise exception using errcode='55000',message='Qualify the current opportunity before preparing a proposal.';
  end if;
  select full_name into v_name from public.customers where id=v_row.customer_id and workspace_id=p_workspace_id for share;
  if not found then raise exception using errcode='42501',message='Customer not available.'; end if;
  v_deal := public.create_deal_draft(v_row.title,v_name,v_row.currency,v_row.estimated_amount_minor::bigint,null,null,null,p_workspace_id);
  update public.business_opportunities set stage='proposal',deal_id=v_deal,version=version+1,updated_at=now() where id=v_row.id;
  insert into public.events(workspace_id,aggregate_type,aggregate_id,event_type,actor_type,actor_id,payload)
    values(p_workspace_id,'business_opportunity',v_row.id,'opportunity_proposal_prepared','user',v_actor,
      jsonb_build_object('deal_id',v_deal,'version',v_row.version+1,'binding',false));
  return v_deal;
end;
$$;

-- Only non-exposed functions have elevated database authority. Public RPCs run as
-- the caller and delegate to the narrow, fully qualified commands above.
revoke all on function private.qs_create_opportunity(uuid,uuid,text,text,integer,uuid),
  private.qs_transition_opportunity(uuid,uuid,integer,text),
  private.qs_prepare_opportunity_proposal(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function private.qs_create_opportunity(uuid,uuid,text,text,integer,uuid),
  private.qs_transition_opportunity(uuid,uuid,integer,text),
  private.qs_prepare_opportunity_proposal(uuid,uuid,integer) to authenticated;

create function public.qs_create_opportunity(p_workspace_id uuid,p_customer_id uuid,p_title text,p_currency text,p_amount integer,p_request_id uuid)
returns uuid language sql security invoker set search_path='' as $$
  select private.qs_create_opportunity(p_workspace_id,p_customer_id,p_title,p_currency,p_amount,p_request_id);
$$;
create function public.qs_transition_opportunity(p_workspace_id uuid,p_opportunity_id uuid,p_expected_version integer,p_stage text)
returns uuid language sql security invoker set search_path='' as $$
  select private.qs_transition_opportunity(p_workspace_id,p_opportunity_id,p_expected_version,p_stage);
$$;
create function public.qs_prepare_opportunity_proposal(p_workspace_id uuid,p_opportunity_id uuid,p_expected_version integer)
returns uuid language sql security invoker set search_path='' as $$
  select private.qs_prepare_opportunity_proposal(p_workspace_id,p_opportunity_id,p_expected_version);
$$;
revoke all on function public.qs_create_opportunity(uuid,uuid,text,text,integer,uuid),
  public.qs_transition_opportunity(uuid,uuid,integer,text),
  public.qs_prepare_opportunity_proposal(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.qs_create_opportunity(uuid,uuid,text,text,integer,uuid),
  public.qs_transition_opportunity(uuid,uuid,integer,text),
  public.qs_prepare_opportunity_proposal(uuid,uuid,integer) to authenticated;
