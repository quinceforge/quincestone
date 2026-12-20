-- RELEASE CANDIDATE ONLY: not an applied or tracked migration.
-- Generate a new migration after CLI availability and independent acceptance.
-- Depends on tracked assessment review, platform audit and 20261206030000_platform_authority_rpc_boundary.sql.
-- Existing assessment_requests is the canonical record; no duplicate store.
begin;
-- Retain legacy anonymous insert capability only for public input columns.
-- Prevent a direct anonymous caller setting ID, assessment_status or review fields.
revoke insert on public.assessment_requests from anon;
grant insert(name,email,company,website,message,company_site) on public.assessment_requests to anon;
-- Guard the canonical assessment queue across both direct legacy inserts and the RPC.
-- Private operational counters are not a second merchant store. No public data access.
create table if not exists private.assessment_intake_quota (
  bucket_start timestamptz not null,
  scope text not null check (scope in ('global','email')),
  subject_key text not null,
  request_count integer not null check (request_count between 1 and 60),
  primary key(bucket_start,scope,subject_key)
);
alter table private.assessment_intake_quota enable row level security;
revoke all on private.assessment_intake_quota from public,anon,authenticated;

create or replace function private.guard_assessment_intake()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  bucket timestamptz := date_trunc('hour', statement_timestamp(), 'UTC');
  normalized_email text := lower(btrim(new.email));
  email_key text; consumed integer;
begin
  if normalized_email is null or char_length(normalized_email) not between 3 and 254
    or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid request' using errcode='22023';
  end if;
  email_key := encode(sha256(convert_to(normalized_email,'UTF8')),'hex');
  -- Atomic upserts serialize the quota changes; a rejected insert rolls both back.
  -- Fixed UTC windows: 60 successful requests globally and 5 per email per hour.
  insert into private.assessment_intake_quota as quota(bucket_start,scope,subject_key,request_count)
    values(bucket,'global','all',1)
    on conflict(bucket_start,scope,subject_key) do update set request_count=quota.request_count+1
    where quota.request_count<60 returning request_count into consumed;
  if consumed is null then raise exception 'assessment intake limit reached' using errcode='PT429'; end if;
  insert into private.assessment_intake_quota as quota(bucket_start,scope,subject_key,request_count)
    values(bucket,'email',email_key,1)
    on conflict(bucket_start,scope,subject_key) do update set request_count=quota.request_count+1
    where quota.request_count<5 returning request_count into consumed;
  if consumed is null then raise exception 'assessment intake limit reached' using errcode='PT429'; end if;
  -- Bounded retention; hashes are pseudonymous, not anonymous.
  delete from private.assessment_intake_quota where bucket_start < bucket - interval '48 hours';
  return new;
end;
$$;
revoke all on function private.guard_assessment_intake() from public,anon,authenticated;
drop trigger if exists assessment_intake_quota_guard on public.assessment_requests;
create trigger assessment_intake_quota_guard before insert on public.assessment_requests
for each row execute function private.guard_assessment_intake();

-- Reserve the discovery envelope for the validated RPC while preserving legacy text and
-- ordinary JSON messages. Parse JSON rather than relying on a bypassable substring.
create or replace function private.is_reserved_discovery_message(message text)
returns boolean language plpgsql immutable security invoker set search_path = '' as $$
begin
  return coalesce((message::jsonb)->>'kind' = 'discovery_readiness_v1',false);
exception when invalid_text_representation then return false;
end;
$$;
revoke all on function private.is_reserved_discovery_message(text) from public,anon,authenticated;
grant execute on function private.is_reserved_discovery_message(text) to anon;
drop policy if exists "anonymous assessment insert" on public.assessment_requests;
create policy "anonymous assessment insert" on public.assessment_requests for insert to anon
with check (company_site='' and not private.is_reserved_discovery_message(message));
-- Operator-only SELECT is enforced by the existing assessment_requests_platform_read RLS policy.
grant select on public.assessment_requests to authenticated;
create or replace function public.submit_discovery_readiness(request_id uuid, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  merchant_name text; merchant_email text; merchant_company text; merchant_website text;
  observation jsonb; observed_keys text[] := '{}'; observed_key text; observed_state text; evidence text;
  answers jsonb := '{}'::jsonb; feed jsonb; feed_state text; rows_count integer; valid_count integer;
  summary text; new_id uuid; existing public.assessment_requests%rowtype;
begin
  if request_id is null or payload is null or jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>10000
    or payload->'consent' is distinct from 'true'::jsonb or coalesce(payload->>'company_site','') <> '' then
    raise exception 'invalid request' using errcode='22023';
  end if;
  if jsonb_typeof(payload->'name') is distinct from 'string' or jsonb_typeof(payload->'email') is distinct from 'string'
    or jsonb_typeof(payload->'company') is distinct from 'string' or jsonb_typeof(payload->'website') is distinct from 'string' then
    raise exception 'invalid business details' using errcode='22023';
  end if;
  merchant_name:=btrim(payload->>'name'); merchant_email:=lower(btrim(payload->>'email')); merchant_company:=btrim(payload->>'company'); merchant_website:=btrim(payload->>'website');
  if char_length(merchant_name) not between 2 and 100 or char_length(merchant_company) not between 2 and 120
    or char_length(merchant_email) not between 3 and 254 or merchant_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or char_length(merchant_website)>300 or (merchant_website<>'' and merchant_website !~ '^https?://[^[:space:]/@?#]+([/?#][^[:space:]]*)?$') then
    raise exception 'invalid business details' using errcode='22023';
  end if;
  if payload->'review'->>'kind' is distinct from 'discovery_readiness_v1' then raise exception 'invalid review kind' using errcode='22023'; end if;
  if jsonb_typeof(payload->'review'->'observations') is distinct from 'array' then raise exception 'invalid observations' using errcode='22023'; end if;
  if jsonb_array_length(payload->'review'->'observations')<>7 then raise exception 'seven observations required' using errcode='22023'; end if;
  for observation in select value from jsonb_array_elements(payload->'review'->'observations') loop
    observed_key:=observation->>'key'; observed_state:=observation->>'state'; evidence:=btrim(coalesce(observation->>'evidence',''));
    if jsonb_typeof(observation) is distinct from 'object' or jsonb_typeof(observation->'key') is distinct from 'string'
      or jsonb_typeof(observation->'state') is distinct from 'string' or jsonb_typeof(observation->'evidence') is distinct from 'string'
      or observed_key not in ('identity','products','policies','offers','access','market','visibility') or observed_key=any(observed_keys)
      or observed_state not in ('observed','missing','not_assessed') or char_length(evidence)>160
      or (observed_state<>'not_assessed' and evidence='') or (observed_state='not_assessed' and evidence<>'') then
      raise exception 'invalid observation' using errcode='22023';
    end if;
    observed_keys:=array_append(observed_keys,observed_key);
    answers:=answers||jsonb_build_object(observed_key,observed_state||case when evidence<>'' then ': '||evidence else '' end);
  end loop;
  feed:=payload->'review'->'feed'; feed_state:=feed->>'status';
  if jsonb_typeof(feed) is distinct from 'object' or jsonb_typeof(feed->'status') is distinct from 'string'
     or feed_state not in ('not_assessed','invalid','format_checks_passed')
     or jsonb_typeof(feed->'rows') is distinct from 'number' or jsonb_typeof(feed->'validRows') is distinct from 'number'
     or (feed->>'rows') !~ '^[0-9]{1,3}$' or (feed->>'validRows') !~ '^[0-9]{1,3}$' then
    raise exception 'invalid feed summary' using errcode='22023';
  end if;
  rows_count:=(feed->>'rows')::integer; valid_count:=(feed->>'validRows')::integer;
  if rows_count>500 or valid_count>rows_count
    or (feed_state='not_assessed' and (rows_count<>0 or valid_count<>0))
    or (feed_state='format_checks_passed' and (rows_count=0 or rows_count<>valid_count))
    or (feed_state='invalid' and rows_count>0 and rows_count=valid_count) then
    raise exception 'inconsistent feed summary' using errcode='22023';
  end if;
  answers:=answers||jsonb_build_object('feed_summary',feed_state||': '||valid_count||' of '||rows_count||' rows; merchant-supplied, not verified');
  summary:=jsonb_build_object('version',1,'kind','discovery_readiness_v1','answers',answers,
    'report',jsonb_build_object('priority','UNVERIFIED MERCHANT INTAKE','flags',jsonb_build_array('Discovery readiness','No provider approval'),'recommendation','Human review required: inspect business evidence, catalogue and eligibility. A paid pilot needs separately agreed terms.'))::text;
  if char_length(summary)>2000 then raise exception 'review summary too long' using errcode='PT422'; end if;
  -- Serialize the same identifier before quota allocation. Exact retries reuse the
  -- committed row even when the intake quota is exhausted; changed input is rejected.
  perform pg_advisory_xact_lock(hashtextextended(request_id::text, 905187));
  select * into existing from public.assessment_requests where id=request_id;
  if found then
    if existing.name is distinct from merchant_name or existing.email is distinct from merchant_email
      or existing.company is distinct from merchant_company or existing.website is distinct from merchant_website
      or existing.message is distinct from summary then
      raise exception 'request conflict' using errcode='22023';
    end if;
    return request_id;
  end if;
  insert into public.assessment_requests(id,name,email,company,website,message,company_site,assessment_status)
  values(request_id,merchant_name,merchant_email,merchant_company,merchant_website,summary,'','human_review')
  on conflict(id) do nothing returning id into new_id;
  if new_id is not null then return new_id; end if;
  select * into existing from public.assessment_requests where id=request_id;
  if not found or existing.name is distinct from merchant_name or existing.email is distinct from merchant_email
    or existing.company is distinct from merchant_company or existing.website is distinct from merchant_website or existing.message is distinct from summary then
    raise exception 'request conflict' using errcode='22023';
  end if;
  return request_id;
end;
$$;
revoke all on function public.submit_discovery_readiness(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.submit_discovery_readiness(uuid,jsonb) to anon,authenticated;
-- A public intake RPC deliberately has no account/session requirement; it may only create
-- a bounded human-review request. No reads, approvals, payments, or provider calls are exposed.

-- Narrow assessment decision authority. Do not widen the generic admin-only audit API:
-- the fixed assessment action/resource and caller-derived actor are written atomically
-- inside this authorized operation, with no client-selected audit fields.
create or replace function public.decide_assessment_review(
  target_assessment uuid, target_decision text, target_notes text default null,
  target_report jsonb default null
) returns public.assessment_requests language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  row_data public.assessment_requests%rowtype;
  next_report jsonb;
  notes text := nullif(btrim(coalesce(target_notes,'')), '');
begin
  if actor is null or not private.is_platform_operator(actor) then
    raise exception 'platform operator authority required' using errcode='42501';
  end if;
  if target_assessment is null or target_decision is null or
    target_decision not in ('approved','changes_requested','rejected') or
    char_length(coalesce(notes,''))>4000 or
    (target_report is not null and (jsonb_typeof(target_report)<>'object' or octet_length(target_report::text)>10000)) then
    raise exception 'invalid assessment decision' using errcode='22023';
  end if;
  select * into row_data from public.assessment_requests where id=target_assessment for update;
  if not found then raise exception 'assessment not found' using errcode='22023'; end if;
  next_report:=coalesce(target_report,row_data.reviewed_report,'{}'::jsonb);
  -- Exact same reviewer and decision retry returns the existing outcome without another audit.
  if row_data.assessment_status=target_decision and row_data.reviewed_by=actor
    and row_data.review_notes is not distinct from notes and row_data.reviewed_report=next_report then
    return row_data;
  end if;
  if row_data.assessment_status in ('approved','rejected') then
    raise exception 'assessment is already terminal' using errcode='55000';
  end if;
  update public.assessment_requests set assessment_status=target_decision,review_notes=notes,
    reviewed_by=actor,reviewed_at=now(),reviewed_report=next_report where id=target_assessment returning * into row_data;
  insert into public.platform_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
    values(actor,'assessment.review.'||target_decision,'assessment_request',target_assessment::text,
      jsonb_build_object('assessment_status',target_decision,'has_review_notes',notes is not null));
  return row_data;
end;
$$;
revoke all on function public.decide_assessment_review(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.decide_assessment_review(uuid,text,text,jsonb) to authenticated;

-- Fixed-window persisted quotas are defense in depth, not bot identity verification.
-- Release gate: trusted ingress/anti-bot configuration, abuse/load monitoring and real environment acceptance.
commit;
