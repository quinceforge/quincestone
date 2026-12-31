-- QDE negotiation integrity: counteroffers, approvals, confidential drafts and
-- participant isolation. Additive. Never apply to a hosted project without the exact
-- project, ledger and grant review in docs/12_RELEASE_PROCESS.md.
--
-- Supersedes, without editing it, the command bodies and read policies of
-- 20261206031000_qde_governed_mutations.sql (PR #161):
--   * public.create_deal_draft(text,text,text,bigint,text,text,timestamptz) is replaced
--     by an eight-argument version with a trailing p_workspace_id default null, so
--     existing named-argument callers keep working.
--   * public.create_deal_counteroffer(uuid,bigint,text,text,timestamptz) is replaced by
--     a version that names the offer it counters and the version the caller saw.
--   * request_deal_decision and decide_deal_decision keep their signatures.
--   * private.is_deal_owner and private.is_deal_participant keep their signatures.
--
-- Authority model after this migration:
--   owning team   deal creator, deal owner, and owner/admin members of deals.workspace_id.
--                 Plain workspace members hold no Deals authority.
--   counterparty  an active (not removed) invited participant of a non-draft deal.
--                 Observers read; participants with role participant/counterparty act.
-- Every offer and deal status transition writes a deal_events row from a trigger in the
-- same transaction, so no command (or trusted server write) can skip the audit.

-- 1. Schema ---------------------------------------------------------------------------

alter table public.deal_offers
  add column if not exists proposer_side text,
  add column if not exists counters_offer_id uuid,
  add column if not exists superseded_by uuid;

alter table public.deal_participants
  add column if not exists invited_by uuid references auth.users(id),
  add column if not exists removed_at timestamptz,
  add column if not exists removed_by uuid references auth.users(id);

alter table public.deal_terms
  add column if not exists participant_id uuid;

-- Same-deal references are structural, not only command checks.
create unique index if not exists deal_offers_deal_id_id_key on public.deal_offers(deal_id, id);
create unique index if not exists deal_participants_deal_id_id_key on public.deal_participants(deal_id, id);
create unique index if not exists deal_terms_deal_id_id_key on public.deal_terms(deal_id, id);

alter table public.deal_offers
  add constraint deal_offers_counters_same_deal
    foreign key (deal_id, counters_offer_id) references public.deal_offers(deal_id, id),
  add constraint deal_offers_superseded_by_same_deal
    foreign key (deal_id, superseded_by) references public.deal_offers(deal_id, id)
    deferrable initially deferred;

-- NOT VALID: enforced for every new or changed row; legacy rows are not rewritten.
alter table public.deal_terms
  add constraint deal_terms_offer_same_deal
    foreign key (deal_id, offer_id) references public.deal_offers(deal_id, id)
    on delete set null (offer_id) not valid,
  add constraint deal_terms_participant_same_deal
    foreign key (deal_id, participant_id) references public.deal_participants(deal_id, id) not valid;
alter table public.deal_decisions
  add constraint deal_decisions_offer_same_deal
    foreign key (deal_id, offer_id) references public.deal_offers(deal_id, id)
    on delete set null (offer_id) not valid,
  add constraint deal_decisions_term_same_deal
    foreign key (deal_id, term_id) references public.deal_terms(deal_id, id)
    on delete set null (term_id) not valid;

-- Participant-private terms: visible to the owning team and that participant only.
alter table public.deal_terms drop constraint if exists deal_terms_visibility_check;
alter table public.deal_terms
  add constraint deal_terms_visibility_check check (visibility in ('internal','shared','private')),
  add constraint deal_terms_private_participant check ((visibility = 'private') = (participant_id is not null));

alter table public.deal_participants
  add constraint deal_participants_role_check check (role in ('participant','counterparty','observer')) not valid;

update public.deal_offers o
set proposer_side = case
  when o.proposed_by is null or o.proposed_by in (d.creator_id, d.owner_id) then 'owner'
  else 'counterparty' end
from public.deals d
where d.id = o.deal_id and o.proposer_side is null;
alter table public.deal_offers
  alter column proposer_side set not null,
  add constraint deal_offers_proposer_side_check check (proposer_side in ('owner','counterparty'));

create index if not exists deal_participants_active_user_idx
  on public.deal_participants(user_id, deal_id) where removed_at is null;
create index if not exists deal_terms_participant_idx on public.deal_terms(participant_id);
create index if not exists deal_offers_counters_idx on public.deal_offers(counters_offer_id);
create index if not exists deal_offers_superseded_by_idx on public.deal_offers(superseded_by);
create index if not exists deal_participants_invited_by_idx on public.deal_participants(invited_by);
create index if not exists deal_participants_removed_by_idx on public.deal_participants(removed_by);

-- 2. Authority helpers ----------------------------------------------------------------

-- Internal only: called from SECURITY DEFINER commands and helpers, never granted.
create or replace function private.deal_actor_side(target_deal uuid, target_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when target_user is null then null
    when exists (
      select 1 from public.deals d
      where d.id = target_deal
        and (target_user in (d.creator_id, d.owner_id)
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = d.workspace_id and wm.user_id = target_user and wm.role in ('owner','admin')))
    ) then 'owner'
    when exists (
      select 1 from public.deal_participants p join public.deals d on d.id = p.deal_id
      where p.deal_id = target_deal and p.user_id = target_user and p.removed_at is null
        and p.role in ('participant','counterparty') and d.status <> 'draft'
    ) then 'counterparty'
  end;
$$;

create or replace function private.is_deal_owner(target_deal uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.deal_actor_side(target_deal, (select auth.uid())) = 'owner', false);
$$;

-- Read access for invited participants: active rows only, never while the deal is a draft.
create or replace function private.is_deal_participant(target_deal uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.deal_participants p join public.deals d on d.id = p.deal_id
    where p.deal_id = target_deal and p.user_id = (select auth.uid()) and p.removed_at is null
      and d.status <> 'draft');
$$;

create or replace function private.is_own_deal_participant(target_participant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.deal_participants p
    where p.id = target_participant and p.user_id = (select auth.uid()) and p.removed_at is null);
$$;

revoke all on function private.deal_actor_side(uuid, uuid) from public, anon, authenticated;
revoke all on function private.is_deal_owner(uuid), private.is_deal_participant(uuid),
  private.is_own_deal_participant(uuid) from public, anon, authenticated;
grant execute on function private.is_deal_owner(uuid), private.is_deal_participant(uuid),
  private.is_own_deal_participant(uuid) to authenticated;

-- 3. Read policies ---------------------------------------------------------------------

drop policy if exists deals_select on public.deals;
drop policy if exists participants_select on public.deal_participants;
drop policy if exists offers_select on public.deal_offers;
drop policy if exists terms_select on public.deal_terms;
drop policy if exists decisions_select on public.deal_decisions;
drop policy if exists events_select on public.deal_events;

create policy deals_select on public.deals for select to authenticated
  using (private.is_deal_owner(id) or private.is_deal_participant(id));
create policy participants_select on public.deal_participants for select to authenticated
  using (private.is_deal_owner(deal_id)
    or (private.is_deal_participant(deal_id) and removed_at is null
        and (visibility = 'shared' or user_id = (select auth.uid()))));
create policy offers_select on public.deal_offers for select to authenticated
  using (private.is_deal_owner(deal_id) or (private.is_deal_participant(deal_id) and status <> 'draft'));
create policy terms_select on public.deal_terms for select to authenticated
  using (private.is_deal_owner(deal_id)
    or (private.is_deal_participant(deal_id)
        and (visibility = 'shared' or (visibility = 'private' and private.is_own_deal_participant(participant_id)))));
create policy decisions_select on public.deal_decisions for select to authenticated
  using (private.is_deal_owner(deal_id) or (private.is_deal_participant(deal_id) and visibility = 'shared'));
create policy events_select on public.deal_events for select to authenticated
  using (private.is_deal_owner(deal_id) or (private.is_deal_participant(deal_id) and visibility = 'shared'));

-- 4. Integrity and audit triggers -----------------------------------------------------

create or replace function private.qde_offer_guard()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_max integer;
  v_prev public.deal_offers%rowtype;
begin
  if tg_op = 'INSERT' then
    select max(version) into v_max from public.deal_offers where deal_id = new.deal_id and id <> new.id;
    if v_max is not null and new.version <= v_max then
      raise exception using errcode = '23514', message = 'Offer versions must increase monotonically.';
    end if;
    if new.status not in ('draft','proposed','counteroffer') then
      raise exception using errcode = '23514', message = 'A new offer must start open.';
    end if;
    if new.counters_offer_id is not null then
      select * into v_prev from public.deal_offers where id = new.counters_offer_id;
      if v_prev.id is null or v_prev.deal_id <> new.deal_id or v_prev.status <> 'superseded'
         or v_prev.superseded_by is distinct from new.id then
        raise exception using errcode = '23514',
          message = 'A counteroffer must supersede the offer it counters in the same transaction.';
      end if;
    end if;
    return new;
  end if;

  if (new.id, new.deal_id, new.version, new.proposed_by, new.proposer_side, new.value_minor, new.currency,
      new.summary, new.expires_at, new.created_at, new.counters_offer_id)
     is distinct from
     (old.id, old.deal_id, old.version, old.proposed_by, old.proposer_side, old.value_minor, old.currency,
      old.summary, old.expires_at, old.created_at, old.counters_offer_id) then
    raise exception using errcode = '23514', message = 'Offer versions are immutable; record a new version instead.';
  end if;
  if new.superseded_by is distinct from old.superseded_by
     and (old.superseded_by is not null or new.status <> 'superseded') then
    raise exception using errcode = '23514', message = 'Offer lineage is immutable.';
  end if;
  if new.status is distinct from old.status then
    if old.status not in ('draft','proposed','counteroffer','acceptable_pending_approval') then
      raise exception using errcode = '23514', message = format('Offer status %s is final.', old.status);
    end if;
    if new.status = 'draft' then
      raise exception using errcode = '23514', message = 'An offer cannot return to draft.';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.qde_offer_audit()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_deal_status text;
begin
  select status into v_deal_status from public.deals where id = new.deal_id;
  if tg_op = 'INSERT' then
    insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, to_value, metadata)
    values (new.deal_id, auth.uid(), 'offer_created',
      case when new.status = 'draft' or v_deal_status = 'draft' then 'internal' else 'shared' end,
      'offer', new.id,
      jsonb_build_object('version', new.version, 'status', new.status, 'value_minor', new.value_minor, 'currency', new.currency),
      jsonb_build_object('binding', false, 'kind', case when new.counters_offer_id is null then 'initial' else 'counteroffer' end,
        'counters_offer_id', new.counters_offer_id, 'proposer_side', new.proposer_side));
  elsif new.status is distinct from old.status then
    insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, from_value, to_value, metadata)
    values (new.deal_id, auth.uid(), 'offer_' || new.status,
      case when v_deal_status = 'draft' then 'internal' else 'shared' end,
      'offer', new.id,
      jsonb_build_object('version', old.version, 'status', old.status),
      jsonb_build_object('version', new.version, 'status', new.status),
      jsonb_strip_nulls(jsonb_build_object('replacement_offer_id', new.superseded_by)));
  end if;
  return null;
end;
$$;

create or replace function private.qde_deal_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    if old.status in ('completed','declined','withdrawn','expired','cancelled') then
      raise exception using errcode = '23514', message = format('Deal status %s is final.', old.status);
    end if;
    if new.status = 'draft' then
      raise exception using errcode = '23514', message = 'A deal cannot return to draft.';
    end if;
    if new.status in ('ready_for_agreement','agreed','execution_ready','in_progress','completed')
       and not exists (select 1 from public.deal_offers where deal_id = new.id and status = 'accepted') then
      raise exception using errcode = '23514', message = format('Deal status %s requires an accepted offer.', new.status);
    end if;
    if new.status in ('proposed','negotiating','internal_review','awaiting_approval')
       and exists (select 1 from public.deal_offers where deal_id = new.id and status = 'accepted') then
      raise exception using errcode = '23514', message = 'A deal with an accepted offer cannot reopen negotiation.';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.qde_deal_audit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, from_value, to_value)
    values (new.id, auth.uid(), 'deal_status_changed',
      case when old.status in ('internal_review','awaiting_approval') or new.status in ('internal_review','awaiting_approval')
           then 'internal' else 'shared' end,
      'deal', new.id, jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  return null;
end;
$$;

-- Append-only audit. A row may disappear only with its deal (ON DELETE CASCADE).
create or replace function private.qde_event_append_only()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.deals where id = old.deal_id) then
    return old;
  end if;
  raise exception using errcode = '23514', message = 'Deal events are append-only.';
end;
$$;

revoke all on function private.qde_offer_guard(), private.qde_offer_audit(), private.qde_deal_guard(),
  private.qde_deal_audit(), private.qde_event_append_only() from public, anon, authenticated;

drop trigger if exists deal_offers_guard on public.deal_offers;
drop trigger if exists deal_offers_audit on public.deal_offers;
drop trigger if exists deals_status_guard on public.deals;
drop trigger if exists deals_status_audit on public.deals;
drop trigger if exists deal_events_append_only on public.deal_events;
create trigger deal_offers_guard before insert or update on public.deal_offers
  for each row execute function private.qde_offer_guard();
create trigger deal_offers_audit after insert or update on public.deal_offers
  for each row execute function private.qde_offer_audit();
create trigger deals_status_guard before update of status on public.deals
  for each row execute function private.qde_deal_guard();
create trigger deals_status_audit after update of status on public.deals
  for each row execute function private.qde_deal_audit();
create trigger deal_events_append_only before update or delete on public.deal_events
  for each row execute function private.qde_event_append_only();

-- Legacy repair before the uniqueness guarantee: if any deal has more than one open
-- offer (possible under the old unserialized command), keep the highest version open
-- and supersede the rest. The audit trigger above records each change.
with ranked as (
  select id, row_number() over (partition by deal_id order by version desc) as rn
  from public.deal_offers
  where status in ('draft','proposed','counteroffer','acceptable_pending_approval')
)
update public.deal_offers o set status = 'superseded'
from ranked r where o.id = r.id and r.rn > 1;

create unique index if not exists deal_offers_one_open_per_deal on public.deal_offers(deal_id)
  where status in ('draft','proposed','counteroffer','acceptable_pending_approval');
create unique index if not exists deal_offers_one_accepted_per_deal on public.deal_offers(deal_id)
  where status = 'accepted';

-- 5. Commands --------------------------------------------------------------------------

drop function if exists public.create_deal_draft(text,text,text,bigint,text,text,timestamptz);
drop function if exists public.create_deal_counteroffer(uuid,bigint,text,text,timestamptz);

create function public.create_deal_draft(
  p_title text, p_counterparty_name text default null, p_currency text default 'USD',
  p_value_minor bigint default null, p_scope text default null, p_commercial_terms text default null,
  p_expires_at timestamptz default null, p_workspace_id uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_deal uuid;
  v_offer uuid;
  v_currency text := upper(coalesce(nullif(trim(p_currency), ''), 'USD'));
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  if nullif(trim(p_title), '') is null then raise exception using errcode = '22023', message = 'Deal title required.'; end if;
  if v_currency !~ '^[A-Z]{3}$' then raise exception using errcode = '22023', message = 'Currency must be a three-letter ISO 4217 code.'; end if;
  if p_value_minor is not null and (p_value_minor < 0 or p_value_minor > 999999999999999) then
    raise exception using errcode = '22023', message = 'Deal value must be between 0 and 999999999999999 minor units.';
  end if;
  if p_workspace_id is not null and not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = p_workspace_id and wm.user_id = v_user and wm.role in ('owner','admin')) then
    raise exception using errcode = '42501', message = 'Workspace not found or not authorized.';
  end if;

  insert into public.deals(title, deal_type, status, creator_id, owner_id, workspace_id, counterparty_name, currency, value_minor, expires_at, next_action)
  values (trim(p_title), 'commercial', 'draft', v_user, v_user, p_workspace_id, nullif(trim(p_counterparty_name), ''),
    v_currency, p_value_minor, p_expires_at, 'Review structured terms')
  returning id into v_deal;

  insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, to_value, metadata)
  values (v_deal, v_user, 'deal_created', 'internal', 'deal', v_deal, jsonb_build_object('status', 'draft'),
    jsonb_build_object('source', 'composer', 'binding', false));

  if p_value_minor is not null or nullif(trim(p_scope), '') is not null or nullif(trim(p_commercial_terms), '') is not null then
    insert into public.deal_offers(deal_id, version, status, proposed_by, proposer_side, value_minor, currency, summary, expires_at)
    values (v_deal, 1, 'draft', v_user, 'owner', p_value_minor, v_currency, nullif(trim(p_scope), ''), p_expires_at)
    returning id into v_offer;
  end if;
  if nullif(trim(p_scope), '') is not null then
    insert into public.deal_terms(deal_id, offer_id, kind, label, value, status, proposed_by, visibility)
    values (v_deal, v_offer, 'custom', 'Scope', jsonb_build_object('text', trim(p_scope)), 'open', v_user, 'shared');
  end if;
  if nullif(trim(p_commercial_terms), '') is not null then
    insert into public.deal_terms(deal_id, offer_id, kind, label, value, status, proposed_by, visibility)
    values (v_deal, v_offer, 'custom', 'Commercial terms', jsonb_build_object('text', trim(p_commercial_terms)), 'open', v_user, 'shared');
  end if;
  return v_deal;
end;
$$;

-- Shares a draft with its invited participants. Only the owning team may propose.
create function public.propose_deal(p_deal_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_deal public.deals%rowtype;
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  select * into v_deal from public.deals where id = p_deal_id for update;
  if v_deal.id is null or coalesce(private.deal_actor_side(v_deal.id, v_user), '') <> 'owner' then
    raise exception using errcode = '42501', message = 'Deal not found or not authorized.';
  end if;
  if v_deal.status <> 'draft' then raise exception using errcode = '55000', message = 'Only a draft deal can be proposed.'; end if;
  if v_deal.expires_at is not null and v_deal.expires_at <= now() then
    raise exception using errcode = '55000', message = 'Deal has expired.';
  end if;
  if exists (select 1 from public.deal_decisions where deal_id = v_deal.id and status = 'requested') then
    raise exception using errcode = '55000', message = 'Resolve open authority decisions before proposing.';
  end if;
  update public.deals set status = 'proposed', next_action = 'Awaiting counterparty response', updated_at = now()
  where id = v_deal.id;
  update public.deal_offers set status = 'proposed' where deal_id = v_deal.id and status = 'draft';
  return v_deal.id;
end;
$$;

-- Records a new offer version. When the deal has an open offer, the caller must name it
-- and the version they saw; the previous offer is superseded in the same transaction.
create function public.create_deal_counteroffer(
  p_deal_id uuid, p_counters_offer_id uuid, p_counters_version integer,
  p_value_minor bigint default null, p_currency text default null, p_summary text default null,
  p_expires_at timestamptz default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_deal public.deals%rowtype;
  v_side text;
  v_current public.deal_offers%rowtype;
  v_offer uuid := gen_random_uuid();
  v_version integer;
  v_currency text;
  v_amount bigint;
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  select * into v_deal from public.deals where id = p_deal_id for update;
  v_side := private.deal_actor_side(v_deal.id, v_user);
  if v_deal.id is null or v_side is null then
    raise exception using errcode = '42501', message = 'Deal not found or not authorized.';
  end if;
  if v_deal.status = 'draft' then
    raise exception using errcode = '55000', message = 'Deal is a draft. Propose it before negotiating.';
  end if;
  if v_deal.status not in ('proposed','negotiating','awaiting_approval') then
    raise exception using errcode = '55000', message = 'Deal is not open for negotiation.';
  end if;
  if v_deal.expires_at is not null and v_deal.expires_at <= now() then
    raise exception using errcode = '55000', message = 'Deal has expired.';
  end if;
  if p_counters_offer_id is not null
     and not exists (select 1 from public.deal_offers where id = p_counters_offer_id and deal_id = v_deal.id) then
    raise exception using errcode = '22023', message = 'The countered offer does not belong to this deal.';
  end if;

  select * into v_current from public.deal_offers
  where deal_id = v_deal.id and status in ('draft','proposed','counteroffer','acceptable_pending_approval')
  for update;
  if v_current.id is null then
    if p_counters_offer_id is not null then
      raise exception using errcode = '40001', message = 'The offer you are countering is no longer open. Review the latest version.';
    end if;
  elsif p_counters_offer_id is distinct from v_current.id or p_counters_version is distinct from v_current.version then
    raise exception using errcode = '40001', message = 'The offer changed since you viewed it. Review the latest version.';
  end if;

  v_currency := upper(coalesce(nullif(trim(p_currency), ''), v_deal.currency));
  if v_currency !~ '^[A-Z]{3}$' then
    raise exception using errcode = '22023', message = 'Currency must be a three-letter ISO 4217 code.';
  end if;
  if v_currency <> v_deal.currency then
    raise exception using errcode = '22023', message = format('Offers must use the deal currency (%s).', v_deal.currency);
  end if;
  v_amount := coalesce(p_value_minor, v_current.value_minor);
  if v_amount is null then raise exception using errcode = '22023', message = 'Offer amount required.'; end if;
  if v_amount < 0 or v_amount > 999999999999999 then
    raise exception using errcode = '22023', message = 'Offer amount must be between 0 and 999999999999999 minor units.';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    raise exception using errcode = '22023', message = 'Offer expiry must be in the future.';
  end if;
  if char_length(coalesce(p_summary, '')) > 4000 then
    raise exception using errcode = '22023', message = 'Offer summary is limited to 4000 characters.';
  end if;

  select coalesce(max(version), 0) + 1 into v_version from public.deal_offers where deal_id = v_deal.id;
  if v_current.id is not null then
    update public.deal_offers set status = 'superseded', superseded_by = v_offer where id = v_current.id;
    -- Authority requested on a superseded offer no longer applies.
    with cancelled as (
      update public.deal_decisions set status = 'cancelled', decided_at = now()
      where deal_id = v_deal.id and offer_id = v_current.id and status = 'requested'
      returning id
    )
    insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, from_value, to_value, metadata)
    select v_deal.id, v_user, 'decision_cancelled', 'internal', 'decision', c.id,
      jsonb_build_object('status', 'requested'), jsonb_build_object('status', 'cancelled'),
      jsonb_build_object('reason', 'offer_superseded', 'replacement_offer_id', v_offer)
    from cancelled c;
  end if;
  insert into public.deal_offers(id, deal_id, version, status, proposed_by, proposer_side, value_minor, currency, summary, expires_at, counters_offer_id)
  values (v_offer, v_deal.id, v_version, 'counteroffer', v_user, v_side, v_amount, v_currency, nullif(trim(p_summary), ''), p_expires_at, v_current.id);

  update public.deals set
    status = case when exists (select 1 from public.deal_decisions where deal_id = v_deal.id and status = 'requested')
                  then 'awaiting_approval' else 'negotiating' end,
    value_minor = v_amount, next_action = 'Review latest counteroffer', updated_at = now()
  where id = v_deal.id;
  return v_offer;
end;
$$;

-- Accepts exactly the offer version the caller reviewed. Only the other side may accept.
create function public.accept_deal_offer(p_offer_id uuid, p_expected_version integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_deal_id uuid;
  v_deal public.deals%rowtype;
  v_side text;
  v_offer public.deal_offers%rowtype;
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  select deal_id into v_deal_id from public.deal_offers where id = p_offer_id;
  select * into v_deal from public.deals where id = v_deal_id for update;
  v_side := private.deal_actor_side(v_deal.id, v_user);
  if v_deal.id is null or v_side is null then
    raise exception using errcode = '42501', message = 'Offer not found or not authorized.';
  end if;
  select * into v_offer from public.deal_offers where id = p_offer_id for update;
  if v_deal.status not in ('proposed','negotiating') then
    raise exception using errcode = '55000', message = 'Deal is not open for acceptance.';
  end if;
  if v_deal.expires_at is not null and v_deal.expires_at <= now() then
    raise exception using errcode = '55000', message = 'Deal has expired.';
  end if;
  if v_offer.status not in ('proposed','counteroffer') or v_offer.version is distinct from p_expected_version then
    raise exception using errcode = '40001', message = 'The offer changed since you viewed it. Review the latest version.';
  end if;
  if v_offer.proposed_by = v_user then
    raise exception using errcode = '42501', message = 'The offer author cannot accept their own offer.';
  end if;
  if v_offer.proposer_side = v_side then
    raise exception using errcode = '42501', message = 'Only the counterparty may accept this offer.';
  end if;
  if v_offer.expires_at is not null and v_offer.expires_at <= now() then
    raise exception using errcode = '55000', message = 'Offer has expired.';
  end if;
  if v_offer.value_minor is null then
    raise exception using errcode = '55000', message = 'An offer without an amount cannot be accepted.';
  end if;
  if exists (select 1 from public.deal_decisions where offer_id = v_offer.id and status in ('requested','declined')) then
    raise exception using errcode = '55000', message = 'Offer has unresolved or declined authority decisions.';
  end if;

  update public.deal_offers set status = 'accepted' where id = v_offer.id;
  update public.deals set status = 'ready_for_agreement', value_minor = v_offer.value_minor, currency = v_offer.currency,
    next_action = 'Prepare agreement for the accepted offer', updated_at = now()
  where id = v_deal.id;
  return v_offer.id;
end;
$$;

create or replace function public.request_deal_decision(
  p_deal_id uuid, p_title text, p_offer_id uuid default null, p_term_id uuid default null,
  p_decision_maker uuid default null, p_reason text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_decision uuid;
  v_deal public.deals%rowtype;
  v_offer public.deal_offers%rowtype;
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  if nullif(trim(p_title), '') is null then raise exception using errcode = '22023', message = 'Decision title required.'; end if;
  select * into v_deal from public.deals where id = p_deal_id for update;
  if v_deal.id is null or coalesce(private.deal_actor_side(v_deal.id, v_user), '') <> 'owner' then
    raise exception using errcode = '42501', message = 'Deal not found or not authorized.';
  end if;
  if v_deal.status not in ('draft','proposed','negotiating','internal_review','awaiting_approval','ready_for_agreement') then
    raise exception using errcode = '55000', message = 'Deal is not open for negotiation.';
  end if;
  if v_deal.expires_at is not null and v_deal.expires_at <= now() then
    raise exception using errcode = '55000', message = 'Deal has expired.';
  end if;
  if p_offer_id is not null then
    select * into v_offer from public.deal_offers where id = p_offer_id and deal_id = p_deal_id;
    if v_offer.id is null then raise exception using errcode = '22023', message = 'Offer does not belong to deal.'; end if;
    if v_offer.status not in ('draft','proposed','counteroffer','acceptable_pending_approval') then
      raise exception using errcode = '55000', message = 'Authority can only be requested on the open offer.';
    end if;
  end if;
  if p_term_id is not null and not exists (
    select 1 from public.deal_terms where id = p_term_id and deal_id = p_deal_id and (p_offer_id is null or offer_id = p_offer_id)) then
    raise exception using errcode = '22023', message = 'Term does not belong to deal or offer.';
  end if;
  if p_decision_maker is null then raise exception using errcode = '22023', message = 'Decision maker required.'; end if;
  if p_decision_maker = v_user then
    raise exception using errcode = '42501', message = 'Decisions cannot be self-approved. Assign another member of the owning team.';
  end if;
  if coalesce(private.deal_actor_side(v_deal.id, p_decision_maker), '') <> 'owner' then
    raise exception using errcode = '42501', message = 'Decision maker must be an authorized member of the owning team.';
  end if;
  if v_offer.id is not null and v_offer.proposed_by = p_decision_maker then
    raise exception using errcode = '42501', message = 'The offer author cannot approve their own offer.';
  end if;

  insert into public.deal_decisions(deal_id, offer_id, term_id, title, requested_by, decision_maker, status, reason, visibility)
  values (p_deal_id, p_offer_id, p_term_id, trim(p_title), v_user, p_decision_maker, 'requested', nullif(trim(p_reason), ''), 'internal')
  returning id into v_decision;
  insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, to_value, metadata)
  values (p_deal_id, v_user, 'decision_requested', 'internal', 'decision', v_decision,
    jsonb_build_object('status', 'requested', 'decision_maker', p_decision_maker), jsonb_build_object('reason', nullif(trim(p_reason), '')));
  update public.deals set
    status = case when status in ('proposed','negotiating','internal_review') then 'awaiting_approval' else status end,
    next_action = 'Authority decision required', updated_at = now()
  where id = p_deal_id;
  return v_decision;
end;
$$;

create or replace function public.decide_deal_decision(p_decision_id uuid, p_outcome text, p_reason text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_decision public.deal_decisions%rowtype;
  v_deal public.deals%rowtype;
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  if p_outcome is null or p_outcome not in ('approved','declined') then
    raise exception using errcode = '22023', message = 'Invalid decision outcome.';
  end if;
  select * into v_decision from public.deal_decisions where id = p_decision_id and decision_maker = v_user;
  if v_decision.id is null then raise exception using errcode = '42501', message = 'Decision not found or not authorized.'; end if;
  select * into v_deal from public.deals where id = v_decision.deal_id for update;
  if v_deal.id is null or coalesce(private.deal_actor_side(v_deal.id, v_user), '') <> 'owner' then
    raise exception using errcode = '42501', message = 'Decision not found or not authorized.';
  end if;
  select * into v_decision from public.deal_decisions where id = p_decision_id and deal_id = v_deal.id and decision_maker = v_user for update;
  if v_decision.id is null then raise exception using errcode = '42501', message = 'Decision not found or not authorized.'; end if;
  if v_decision.status <> 'requested' then raise exception using errcode = '55000', message = 'Decision already resolved.'; end if;
  if v_decision.requested_by = v_user then
    raise exception using errcode = '42501', message = 'Decisions cannot be self-approved.';
  end if;
  if exists (select 1 from public.deal_offers where id = v_decision.offer_id and proposed_by = v_user) then
    raise exception using errcode = '42501', message = 'The offer author cannot approve their own offer.';
  end if;
  if v_deal.status not in ('draft','proposed','negotiating','internal_review','awaiting_approval','ready_for_agreement')
     or (v_deal.expires_at is not null and v_deal.expires_at <= now()) then
    raise exception using errcode = '55000', message = 'Deal is not open for a decision.';
  end if;

  update public.deal_decisions set status = p_outcome, reason = coalesce(nullif(trim(p_reason), ''), reason), decided_at = now()
  where id = p_decision_id;
  insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, from_value, to_value, metadata)
  values (v_decision.deal_id, v_user, 'decision_recorded', 'internal', 'decision', p_decision_id,
    jsonb_build_object('status', 'requested'), jsonb_build_object('status', p_outcome), jsonb_build_object('reason', nullif(trim(p_reason), '')));
  if v_deal.status = 'awaiting_approval'
     and not exists (select 1 from public.deal_decisions where deal_id = v_deal.id and status = 'requested') then
    update public.deals set status = 'negotiating', next_action = 'Authority decisions resolved', updated_at = now()
    where id = v_deal.id;
  end if;
  return p_decision_id;
end;
$$;

create function public.invite_deal_participant(
  p_deal_id uuid, p_user_id uuid, p_display_name text,
  p_role text default 'counterparty', p_visibility text default 'shared')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_deal public.deals%rowtype;
  v_participant uuid;
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  select * into v_deal from public.deals where id = p_deal_id for update;
  if v_deal.id is null or coalesce(private.deal_actor_side(v_deal.id, v_user), '') <> 'owner' then
    raise exception using errcode = '42501', message = 'Deal not found or not authorized.';
  end if;
  if v_deal.status in ('completed','declined','withdrawn','expired','cancelled') then
    raise exception using errcode = '55000', message = 'Deal is closed.';
  end if;
  if p_user_id is null or not exists (select 1 from auth.users where id = p_user_id) then
    raise exception using errcode = '22023', message = 'Participant identity not found.';
  end if;
  if p_role is null or p_role not in ('counterparty','observer') then
    raise exception using errcode = '22023', message = 'Participant role must be counterparty or observer.';
  end if;
  if p_visibility is null or p_visibility not in ('internal','shared') then
    raise exception using errcode = '22023', message = 'Participant visibility must be internal or shared.';
  end if;
  if char_length(coalesce(trim(p_display_name), '')) not between 1 and 120 then
    raise exception using errcode = '22023', message = 'Participant display name required (up to 120 characters).';
  end if;
  if private.deal_actor_side(v_deal.id, p_user_id) = 'owner' then
    raise exception using errcode = '22023', message = 'Members of the owning team are not invited as participants.';
  end if;
  if exists (select 1 from public.deal_participants where deal_id = v_deal.id and user_id = p_user_id and removed_at is null) then
    raise exception using errcode = '55000', message = 'Already an active participant.';
  end if;
  insert into public.deal_participants(deal_id, user_id, display_name, role, visibility, invited_by)
  values (v_deal.id, p_user_id, trim(p_display_name), p_role, p_visibility, v_user)
  returning id into v_participant;
  insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, to_value)
  values (v_deal.id, v_user, 'participant_invited', 'internal', 'participant', v_participant,
    jsonb_build_object('role', p_role, 'visibility', p_visibility));
  return v_participant;
end;
$$;

-- Removal takes effect immediately: every read helper and command checks removed_at.
create function public.remove_deal_participant(p_participant_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_deal_id uuid;
  v_deal public.deals%rowtype;
  v_participant public.deal_participants%rowtype;
begin
  if v_user is null then raise exception using errcode = '42501', message = 'Authentication required.'; end if;
  select deal_id into v_deal_id from public.deal_participants where id = p_participant_id;
  select * into v_deal from public.deals where id = v_deal_id for update;
  if v_deal.id is null or coalesce(private.deal_actor_side(v_deal.id, v_user), '') <> 'owner' then
    raise exception using errcode = '42501', message = 'Participant not found or not authorized.';
  end if;
  select * into v_participant from public.deal_participants where id = p_participant_id for update;
  if v_participant.removed_at is not null then
    raise exception using errcode = '55000', message = 'Participant already removed.';
  end if;
  update public.deal_participants set removed_at = now(), removed_by = v_user where id = p_participant_id;
  insert into public.deal_events(deal_id, actor_id, event_type, visibility, object_type, object_id, from_value, to_value)
  values (v_deal.id, v_user, 'participant_removed', 'internal', 'participant', p_participant_id,
    jsonb_build_object('role', v_participant.role), jsonb_build_object('removed', true));
  return p_participant_id;
end;
$$;

revoke all on function
  public.create_deal_draft(text,text,text,bigint,text,text,timestamptz,uuid),
  public.propose_deal(uuid),
  public.create_deal_counteroffer(uuid,uuid,integer,bigint,text,text,timestamptz),
  public.accept_deal_offer(uuid,integer),
  public.request_deal_decision(uuid,text,uuid,uuid,uuid,text),
  public.decide_deal_decision(uuid,text,text),
  public.invite_deal_participant(uuid,uuid,text,text,text),
  public.remove_deal_participant(uuid)
from public, anon, authenticated;
grant execute on function
  public.create_deal_draft(text,text,text,bigint,text,text,timestamptz,uuid),
  public.propose_deal(uuid),
  public.create_deal_counteroffer(uuid,uuid,integer,bigint,text,text,timestamptz),
  public.accept_deal_offer(uuid,integer),
  public.request_deal_decision(uuid,text,uuid,uuid,uuid,text),
  public.decide_deal_decision(uuid,text,text),
  public.invite_deal_participant(uuid,uuid,text,text,text),
  public.remove_deal_participant(uuid)
to authenticated;
