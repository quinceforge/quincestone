-- QS-MODERNIZATION 009: rollback-only candidate rehearsal on disposable CI Postgres.
-- NOT a tracked migration and NOT authorized for hosted execution.
-- Derived from recovered Dev SQL 20261220122136; omit the empty-queue/8-column
-- preflight and superseded interim review function. Preserve pre-existing rows.
-- The CLI-generated migration is tracked on the review branch; hosted execution still requires independent release authorization.
\set ON_ERROR_STOP on
begin;
set local lock_timeout = '5s';
select set_config('qs.rehearsal_email','qs-reconcile-'||gen_random_uuid()::text||'@example.invalid',true);
insert into public.assessment_requests(name,email,message)
values('Legacy QA',current_setting('qs.rehearsal_email'),'Legacy assessment must remain intact');
insert into public.implementation_applications(name,email,message)
values('Legacy QA',current_setting('qs.rehearsal_email'),'Legacy application must remain intact');
insert into public.contact_messages(name,email,message)
values('Legacy QA',current_setting('qs.rehearsal_email'),'Legacy contact must remain intact');

-- Existing production already has these five review columns. The candidate
-- also supports a canonical replay that has not yet acquired those columns.
alter table public.assessment_requests
  add column if not exists assessment_status text not null default 'human_review',
  add column if not exists review_notes text,
  add column if not exists reviewed_by uuid references auth.users(id),
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_report jsonb not null default '{}'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid='public.assessment_requests'::regclass
    and conname='assessment_requests_assessment_status_check') then
    alter table public.assessment_requests add constraint assessment_requests_assessment_status_check
      check (assessment_status in ('human_review','in_review','approved','changes_requested','rejected'));
  end if;
end $$;
create index if not exists assessment_requests_review_queue_idx on public.assessment_requests(assessment_status,created_at desc);
alter table public.assessment_requests enable row level security;
drop policy if exists assessment_requests_platform_read on public.assessment_requests;
create policy assessment_requests_platform_read on public.assessment_requests for select to authenticated
  using (private.is_platform_operator(auth.uid()));

-- Preserve a terminal review and all its pre-existing values.
update public.assessment_requests set assessment_status='approved',review_notes='Legacy decision',
  reviewed_report='{"legacy":true}'::jsonb,reviewed_at=now()
where email=current_setting('qs.rehearsal_email');
create temporary table qs_legacy_snapshot on commit drop as
  select 'assessment' as kind,to_jsonb(a)-'assessment_payload'-'assessment_report' as row_data from public.assessment_requests a where email=current_setting('qs.rehearsal_email')
  union all select 'application',to_jsonb(a) from public.implementation_applications a where email=current_setting('qs.rehearsal_email')
  union all select 'contact',to_jsonb(a) from public.contact_messages a where email=current_setting('qs.rehearsal_email');

-- Explicitly remove direct intake mutations at both relation and column levels.
-- Keep legitimate operator SELECT policies and service-role authority intact.
do $$
declare t text; cols text;
begin
  foreach t in array array['assessment_requests','implementation_applications','contact_messages'] loop
    execute format('revoke insert,update,delete,truncate,references,trigger on public.%I from public,anon,authenticated',t);
    execute format('revoke select on public.%I from public,anon',t);
    select string_agg(quote_ident(attname),',') into cols from pg_attribute
      where attrelid=to_regclass('public.'||t) and attnum>0 and not attisdropped;
    execute format('revoke insert (%s),update (%s),references (%s) on public.%I from public,anon,authenticated',cols,cols,cols,t);
    execute format('revoke select (%s) on public.%I from public,anon',cols,t);
  end loop;
end $$;

-- Expose only caller-bound role checks through the public PostgREST schema.
-- The existing private helpers remain the authority for platform roles.
-- This migration provisions no administrator and grants no table privileges.
-- Close inherited Data API grants as well as the existing fail-closed RLS.
revoke all on table public.platform_admins, public.platform_audit_events from public, anon, authenticated;

create or replace function public.is_platform_admin(target_user uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case when auth.uid() is not null and auth.uid() = target_user
    then private.is_platform_admin(auth.uid()) else false end;
$$;

create or replace function public.is_platform_operator(target_user uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case when auth.uid() is not null and auth.uid() = target_user
    then private.is_platform_operator(auth.uid()) else false end;
$$;

-- Preserve the existing caller-binding and admin-only audit authority.
create or replace function public.record_platform_audit(
  target_actor uuid,
  target_action text,
  target_resource_type text,
  target_resource_id text default null,
  target_metadata jsonb default '{}'::jsonb
)
returns uuid language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or target_actor is distinct from auth.uid()
    or not private.is_platform_admin(auth.uid()) then
    raise exception using errcode = '42501', message = 'Platform administrator authority required.';
  end if;
  return private.record_platform_audit(auth.uid(), target_action, target_resource_type, target_resource_id, target_metadata);
end;
$$;

revoke all on function public.is_platform_admin(uuid) from public, anon, authenticated;
revoke all on function public.is_platform_operator(uuid) from public, anon, authenticated;
revoke all on function public.record_platform_audit(uuid,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.is_platform_admin(uuid) to authenticated;
grant execute on function public.is_platform_operator(uuid) to authenticated;
grant execute on function public.record_platform_audit(uuid,text,text,text,jsonb) to authenticated;

comment on function public.is_platform_admin(uuid) is 'Caller-bound check; authentication and workspace membership do not confer platform authority.';
comment on function public.is_platform_operator(uuid) is 'Caller-bound check; only active platform operators or administrators qualify.';
comment on function public.record_platform_audit(uuid,text,text,text,jsonb) is 'Caller-bound administrator audit command; no browser table writes.';

-- RELEASE CANDIDATE ONLY: not an applied or tracked migration.
-- Generate a new migration after CLI availability and independent acceptance.
-- Depends on tracked submission/calendar, assessment review, platform audit and 20261206030000_platform_authority_rpc_boundary.sql.
-- Existing assessment_requests is the canonical record; no duplicate store.

-- Route every web lead form through a bounded RPC. No direct client insert can
-- spoof the pilot envelope or consume the pilot quota before authorization.
revoke insert on public.assessment_requests,public.implementation_applications,public.contact_messages from public,anon,authenticated;
revoke insert(name,email,company,website,message,company_site) on public.assessment_requests from public,anon,authenticated;
drop policy if exists "anonymous assessment insert" on public.assessment_requests;
drop policy if exists "anonymous application insert" on public.implementation_applications;
drop policy if exists "anonymous contact insert" on public.contact_messages;
-- Hosted Dev revoked inherited Data API privileges. Restore only the queue
-- read needed by Admin, through the existing caller-bound operator SELECT RLS.
-- Neither ordinary authenticated users nor anonymous clients can see the rows.
revoke select,update,delete,truncate,references,trigger on public.assessment_requests from public,anon,authenticated;
grant select on public.assessment_requests to authenticated;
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
  email_key text; intake_kind text; consumed integer;
begin
  if normalized_email is null or char_length(normalized_email) not between 3 and 254
    or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid request' using errcode='22023';
  end if;
  intake_kind := case when tg_table_name='assessment_requests' then
      case when private.is_reserved_discovery_message(new.message) then 'discovery' else 'legacy_assessment' end
      when tg_table_name='implementation_applications' then 'legacy_application'
      when tg_table_name='contact_messages' then 'legacy_contact' else null end;
  if intake_kind is null then raise exception 'invalid intake target' using errcode='22023'; end if;
  email_key := intake_kind||':'||encode(sha256(convert_to(normalized_email,'UTF8')),'hex');
  -- Atomic upserts serialize the quota changes; a rejected insert rolls both back.
  -- Fixed UTC windows: 60 successful requests per intake kind and 5 per email/kind per hour.
  insert into private.assessment_intake_quota as quota(bucket_start,scope,subject_key,request_count)
    values(bucket,'global',intake_kind,1)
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
drop trigger if exists application_intake_quota_guard on public.implementation_applications;
create trigger application_intake_quota_guard before insert on public.implementation_applications
for each row execute function private.guard_assessment_intake();
drop trigger if exists contact_intake_quota_guard on public.contact_messages;
create trigger contact_intake_quota_guard before insert on public.contact_messages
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
-- Preserve legacy structured preliminary evidence in its intended canonical columns,
-- separate from the human-reviewed report. Do not replay conflicting status changes.
alter table public.assessment_requests
  add column if not exists assessment_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(assessment_payload)='object'),
  add column if not exists assessment_report jsonb not null default '{}'::jsonb check (jsonb_typeof(assessment_report)='object');

-- Reconcile the deployed web form contract without blindly replaying the
-- conflicting pending migration. The three canonical tables remain unchanged.
create or replace function public.submit_public_form(submission_kind text, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  n text; e text; c text; w text; m text; reason text; submitted uuid;
  assessment jsonb; answers jsonb; report jsonb; pair record; flag jsonb;
  saved_answers jsonb:='{}'::jsonb; saved_report jsonb:='{}'::jsonb; saved_payload jsonb:='{}'::jsonb;
begin
  if submission_kind is null or submission_kind not in ('assessment_requests','implementation_applications','contact_messages')
    or jsonb_typeof(payload) is distinct from 'object'
    or coalesce(payload->>'company_site','')<>'' or jsonb_typeof(payload->'name') is distinct from 'string'
    or jsonb_typeof(payload->'email') is distinct from 'string' or jsonb_typeof(payload->'message') is distinct from 'string'
    or (payload ? 'company' and jsonb_typeof(payload->'company') is distinct from 'string')
    or (payload ? 'website' and jsonb_typeof(payload->'website') is distinct from 'string') then
    raise exception 'invalid request' using errcode='22023';
  end if;
  if octet_length(payload::text)>24000 then raise exception 'combined assessment too long' using errcode='PT422'; end if;
  n:=btrim(payload->>'name'); e:=lower(btrim(payload->>'email')); c:=btrim(coalesce(payload->>'company',''));
  w:=btrim(coalesce(payload->>'website','')); m:=btrim(payload->>'message'); reason:=coalesce(payload->>'contact_reason','general');
  if char_length(n) not between 2 and 100 or char_length(e) not between 3 and 254
    or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or char_length(c)>120 or char_length(w)>300
    or (w<>'' and w !~ '^https?://[^[:space:]/@?#]+([/?#][^[:space:]]*)?$')
    or char_length(m) not between 10 and 2000 or private.is_reserved_discovery_message(m) then
    raise exception 'invalid request' using errcode='22023';
  end if;
  if payload ? 'assessment' then
    if submission_kind<>'assessment_requests' or jsonb_typeof(payload->'assessment') is distinct from 'string' then
      raise exception 'invalid structured assessment' using errcode='22023';
    end if;
    begin assessment:=(payload->>'assessment')::jsonb;
    exception when invalid_text_representation then raise exception 'invalid structured assessment' using errcode='22023'; end;
    answers:=assessment->'answers'; report:=assessment->'report';
    if jsonb_typeof(assessment) is distinct from 'object' or assessment->'version' is distinct from '1'::jsonb
      or jsonb_typeof(answers) is distinct from 'object' or jsonb_typeof(report) is distinct from 'object'
      or assessment ? 'kind' then raise exception 'invalid structured assessment' using errcode='22023'; end if;
    -- Store only actual assessment question answers; identity lives in the main row.
    for pair in select key,value from jsonb_each(answers) loop
      if pair.key not in ('name','email','company','website','digital_state','demand','leak','qualification','knowledge','policy','outcome')
        or jsonb_typeof(pair.value) is distinct from 'string' or char_length(pair.value #>> '{}')>1200 then
        raise exception 'invalid assessment answer' using errcode='22023';
      end if;
      if pair.key not in ('name','email','company','website') then
        saved_answers:=saved_answers||jsonb_build_object(pair.key,pair.value);
      end if;
    end loop;
    if jsonb_typeof(report->'score') is distinct from 'number' or report->>'score' !~ '^[0-9]{1,3}$'
      or jsonb_typeof(report->'priority') is distinct from 'string' or report->>'priority' not in ('high','medium','foundational')
      or jsonb_typeof(report->'recommendation') is distinct from 'string' or char_length(report->>'recommendation')>500
      or report->>'status' is distinct from 'human_review' or jsonb_typeof(report->'flags') is distinct from 'array' then
      raise exception 'invalid preliminary report' using errcode='22023';
    end if;
    if (report->>'score')::integer>100 or jsonb_array_length(report->'flags')>12 then
      raise exception 'invalid preliminary report bounds' using errcode='22023';
    end if;
    for flag in select value from jsonb_array_elements(report->'flags') loop
      if jsonb_typeof(flag) is distinct from 'string' or char_length(flag #>> '{}')>160 then raise exception 'invalid preliminary flag' using errcode='22023'; end if;
    end loop;
    saved_payload:=jsonb_build_object('version',1,'answers',saved_answers);
    saved_report:=jsonb_build_object('status','human_review','score',report->'score','priority',report->'priority',
      'flags',report->'flags','recommendation',report->'recommendation','source','merchant_supplied_unverified');
  end if;
  if submission_kind='assessment_requests' then
    insert into public.assessment_requests(name,email,company,website,message,company_site,assessment_status,assessment_payload,assessment_report)
      values(n,e,c,w,m,'','human_review',saved_payload,saved_report) returning id into submitted;
  elsif submission_kind='implementation_applications' then
    insert into public.implementation_applications(name,email,company,website,message,company_site)
      values(n,e,c,w,m,'') returning id into submitted;
  else
    if reason not in ('request-assessment','discuss-implementation','platform-integration','media','general','technical','legal-privacy') then
      raise exception 'invalid contact reason' using errcode='22023';
    end if;
    insert into public.contact_messages(name,email,company,website,message,company_site,contact_reason)
      values(n,e,c,w,m,'',reason) returning id into submitted;
  end if;
  return submitted;
end;
$$;
revoke all on function public.submit_public_form(text,jsonb) from public,anon,authenticated;
grant execute on function public.submit_public_form(text,jsonb) to anon,authenticated;

-- Pilot invitation is an expiring bearer capability, never an account or payment.
-- Only hashes retained; no browser grants, token returned once to authorized operator.
create table if not exists private.discovery_pilot_invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  email_hash text not null check (email_hash ~ '^[0-9a-f]{64}$'),
  issued_by uuid references auth.users(id) on delete set null,
  issued_at timestamptz not null default statement_timestamp(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  used_at timestamptz,
  bound_request_id uuid unique,
  check (expires_at>issued_at),
  check ((used_at is null)=(bound_request_id is null)),
  check (revoked_at is null or used_at is null)
);
create index if not exists discovery_pilot_invites_email_idx on private.discovery_pilot_invites(email_hash,expires_at);
create index if not exists discovery_pilot_invites_actor_idx on private.discovery_pilot_invites(issued_by,issued_at);
alter table private.discovery_pilot_invites enable row level security;
revoke all on private.discovery_pilot_invites from public,anon,authenticated;

create or replace function public.issue_discovery_pilot_invite(target_email text, consent_attested boolean, replace_existing boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor uuid:=auth.uid(); normalized_email text:=lower(btrim(target_email));
  subject_hash text; secret text; issued_id uuid; expires timestamptz:=statement_timestamp()+interval '7 days'; prior_id uuid;
begin
  if actor is null or not private.is_platform_operator(actor) then
    raise exception 'platform operator authority required' using errcode='42501';
  end if;
  if normalized_email is null or char_length(normalized_email) not between 3 and 254
    or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or consent_attested is distinct from true or replace_existing is null then raise exception 'invalid invitation details' using errcode='22023'; end if;
  subject_hash:=encode(sha256(convert_to(normalized_email,'UTF8')),'hex');
  -- Per-operator issuance bound; serialize issuance for the same merchant.
  perform pg_advisory_xact_lock(hashtextextended(actor::text,905188));
  perform pg_advisory_xact_lock(hashtextextended(subject_hash,905189));
  if (select count(*) from private.discovery_pilot_invites where issued_by=actor and issued_at>=statement_timestamp()-interval '24 hours')>=20 then
    raise exception 'invitation issuance limit reached' using errcode='PT429';
  end if;
  for prior_id in select id from private.discovery_pilot_invites
    where email_hash=subject_hash and used_at is null and revoked_at is null and expires_at>statement_timestamp()
    order by id for update loop
    if not replace_existing then raise exception 'active invitation exists' using errcode='PT409'; end if;
    update private.discovery_pilot_invites set revoked_at=statement_timestamp() where id=prior_id;
    insert into public.platform_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
      values(actor,'discovery.invite.revoked','discovery_pilot_invite',prior_id::text,'{}'::jsonb);
  end loop;
  secret:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  insert into private.discovery_pilot_invites(token_hash,email_hash,issued_by,expires_at)
    values(encode(sha256(convert_to(secret,'UTF8')),'hex'),subject_hash,actor,expires) returning id into issued_id;
  insert into public.platform_audit_events(actor_user_id,action,resource_type,resource_id,metadata)
    values(actor,'discovery.invite.issued','discovery_pilot_invite',issued_id::text,jsonb_build_object('expires_at',expires,'merchant_consent_attested',true));
  delete from private.discovery_pilot_invites where expires_at<statement_timestamp()-interval '30 days';
  return secret;
end;
$$;
revoke all on function public.issue_discovery_pilot_invite(text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.issue_discovery_pilot_invite(text,boolean,boolean) to authenticated;

-- Operator-only SELECT is enforced by the existing assessment_requests_platform_read RLS policy.
grant select on public.assessment_requests to authenticated;
-- No previous two-argument overload can remain callable.
drop function if exists public.submit_discovery_readiness(uuid,jsonb);
create or replace function public.submit_discovery_readiness(request_id uuid, payload jsonb, pilot_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  merchant_name text; merchant_email text; merchant_company text; merchant_website text;
  observation jsonb; observed_keys text[] := '{}'; observed_key text; observed_state text; evidence text;
  answers jsonb := '{}'::jsonb; feed jsonb; feed_state text; rows_count integer; valid_count integer;
  summary text; new_id uuid; existing public.assessment_requests%rowtype; invite private.discovery_pilot_invites%rowtype;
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
  -- Verify invitation at the actual database boundary before consuming any quota.
  -- Same opaque token may only retry its one previously bound request identifier.
  if pilot_token is null or pilot_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invitation unavailable' using errcode='PT403';
  end if;
  select * into invite from private.discovery_pilot_invites
    where token_hash=encode(sha256(convert_to(pilot_token,'UTF8')),'hex') for update;
  if not found or invite.revoked_at is not null or invite.expires_at<=clock_timestamp()
    or not private.is_platform_operator(invite.issued_by)
    or invite.email_hash is distinct from encode(sha256(convert_to(merchant_email,'UTF8')),'hex')
    or (invite.bound_request_id is not null and invite.bound_request_id<>request_id) then
    raise exception 'invitation unavailable' using errcode='PT403';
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
  -- Serialize also on request ID. An unused invitation cannot claim an existing row.
  perform pg_advisory_xact_lock(hashtextextended(request_id::text, 905187));
  select * into existing from public.assessment_requests where id=request_id;
  if invite.bound_request_id is not null then
    if not found or existing.name is distinct from merchant_name or existing.email is distinct from merchant_email
      or existing.company is distinct from merchant_company or existing.website is distinct from merchant_website
      or existing.message is distinct from summary then
      raise exception 'request conflict' using errcode='22023';
    end if;
    return request_id;
  end if;
  if found then raise exception 'request conflict' using errcode='22023'; end if;
  insert into public.assessment_requests(id,name,email,company,website,message,company_site,assessment_status)
    values(request_id,merchant_name,merchant_email,merchant_company,merchant_website,summary,'','human_review')
    returning id into new_id;
  update private.discovery_pilot_invites set used_at=clock_timestamp(),bound_request_id=new_id where id=invite.id;
  return new_id;
end;
$$;
revoke all on function public.submit_discovery_readiness(uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.submit_discovery_readiness(uuid,jsonb,text) to anon,authenticated;
-- A valid invitation only creates a bounded human-review request. No reads,
-- approvals, payments, provider calls or unchecked discovery intake are exposed.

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

-- Invite-only pilot admission plus segregated quotas is not unrestricted bot protection.
-- Public legacy forms remain bounded but untrusted; broader activation requires abuse/load monitoring and real environment acceptance.



-- The rehearsal must not change any existing row, including the terminal decision.
do $$
begin
  if (select count(*) from qs_legacy_snapshot)<>3 then raise exception 'legacy fixture count mismatch'; end if;
  if exists (
    (select kind,row_data from qs_legacy_snapshot)
    except
    (select 'assessment',to_jsonb(a)-'assessment_payload'-'assessment_report' from public.assessment_requests a where email=current_setting('qs.rehearsal_email')
      union all select 'application',to_jsonb(a) from public.implementation_applications a where email=current_setting('qs.rehearsal_email')
      union all select 'contact',to_jsonb(a) from public.contact_messages a where email=current_setting('qs.rehearsal_email'))
  ) then raise exception 'legacy data changed'; end if;
end $$;
-- Reuse the hosted preflight as a fail-closed assertion rather than a report.
create temporary table qs_rehearsal_gates on commit drop as
-- QS-MODERNIZATION 009: hosted Corporate intake release preflight.
-- Read-only catalogue inspection; safe before authorization for production mutation.
-- Run on the explicit target database. Every row must report PASS before
-- enabling Corporate intake. This does not replace behavioral or migration replay tests.
with rpc(signature, public_intake) as (
  values ('public.submit_public_form(text,jsonb)',true),
         ('public.submit_discovery_readiness(uuid,jsonb,text)',true),
         ('public.decide_assessment_review(uuid,text,text,jsonb)',false),
         ('public.issue_discovery_pilot_invite(text,boolean,boolean)',false)
), intake(table_name, trigger_name) as (
  values ('assessment_requests','assessment_intake_quota_guard'),
         ('implementation_applications','application_intake_quota_guard'),
         ('contact_messages','contact_intake_quota_guard')
), checks as (
  select 'rpc: '||r.signature as gate,
    coalesce(p.prosecdef and
      exists (select 1 from unnest(p.proconfig) setting where setting in ('search_path=""','search_path=')) and
      has_function_privilege('anon',p.oid,'EXECUTE')=r.public_intake and
      has_function_privilege('authenticated',p.oid,'EXECUTE') and
      not exists (select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE'),false) as passed
  from rpc r left join pg_proc p on p.oid=to_regprocedure(r.signature)
  union all
  select 'quota trigger: '||i.table_name,
    exists (select 1 from pg_trigger t where t.tgrelid=to_regclass('public.'||i.table_name)
      and t.tgname=i.trigger_name and not t.tgisinternal and t.tgenabled in ('O','A')
      and t.tgfoid=to_regprocedure('private.guard_assessment_intake()')
      and (t.tgtype & 7)=7)
  from intake i
  union all
  select 'table boundary: '||i.table_name, coalesce(c.relrowsecurity and
    not exists (select 1 from (values ('anon'),('authenticated')) r(role_name)
      where has_any_column_privilege(r.role_name,c.oid,'INSERT') or
            has_any_column_privilege(r.role_name,c.oid,'UPDATE') or
            has_table_privilege(r.role_name,c.oid,'DELETE') or
            has_table_privilege(r.role_name,c.oid,'TRUNCATE')) and
    not has_any_column_privilege('anon',c.oid,'SELECT'),false)
  from intake i left join pg_class c on c.oid=to_regclass('public.'||i.table_name)
  union all
  select 'private table: '||n.name, coalesce(c.relrowsecurity and
    not has_schema_privilege('anon','private','USAGE') and
    not exists (select 1 from (values ('anon'),('authenticated')) r(role_name)
      where has_any_column_privilege(r.role_name,c.oid,'SELECT') or
            has_any_column_privilege(r.role_name,c.oid,'INSERT') or
            has_any_column_privilege(r.role_name,c.oid,'UPDATE') or
            has_table_privilege(r.role_name,c.oid,'DELETE')),false)
  from (values ('assessment_intake_quota'),('discovery_pilot_invites')) n(name)
  left join pg_class c on c.oid=to_regclass('private.'||n.name)
  union all
  select 'assessment column: '||n.name, exists (select 1 from pg_attribute a
    where a.attrelid=to_regclass('public.assessment_requests') and a.attname=n.name and a.attnum>0 and not a.attisdropped)
  from (values ('assessment_payload'),('assessment_report'),('reviewed_report')) n(name)
)
select gate, case when passed then 'PASS' else 'BLOCK' end as status
from checks order by gate;
do $$
declare bad text;
begin
  select string_agg(gate,', ') into bad from qs_rehearsal_gates where status is distinct from 'PASS';
  if (select count(*) from qs_rehearsal_gates)<>15 or bad is not null then
    raise exception 'Corporate reconciliation preflight failed: %',bad;
  end if;
  select string_agg(p.oid::regprocedure::text,', ') into bad
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where p.prosecdef and n.nspname in ('public','private') and p.prorettype<>'trigger'::regtype
    and has_function_privilege('anon',p.oid,'EXECUTE')
    and p.oid not in (to_regprocedure('public.submit_public_form(text,jsonb)'),to_regprocedure('public.submit_discovery_readiness(uuid,jsonb,text)'));
  if bad is not null then raise exception 'unexpected anonymous privileged RPC: %',bad; end if;
end $$;
-- Existing hosted behavior suite, within the same rollback-only transaction.
select set_config('qs.probe_email','qs-intake-probe-'||gen_random_uuid()::text||'@example.invalid',true);
set local role anon;
do $$
declare
  e text := current_setting('qs.probe_email');
  p jsonb := jsonb_build_object('name','Synthetic QA','email',e,'message','Synthetic rollback-only intake probe');
  receipt uuid;
begin
  begin
    perform public.submit_public_form('unknown',p);
    raise exception 'unknown intake kind accepted';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.submit_public_form('contact_messages',p||'{"company_site":"bot"}'::jsonb);
    raise exception 'honeypot accepted';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.submit_public_form('assessment_requests',p||jsonb_build_object('message','{"kind":"discovery_readiness_v1"}'));
    raise exception 'reserved envelope accepted';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.submit_public_form('contact_messages',p||'{"contact_reason":"unknown"}'::jsonb);
    raise exception 'unknown contact reason accepted';
  exception when sqlstate '22023' then null; end;
  for i in 1..5 loop
    receipt:=public.submit_public_form('contact_messages',p);
    if receipt is null then raise exception 'missing contact receipt'; end if;
  end loop;
  begin
    perform public.submit_public_form('contact_messages',p);
    raise exception 'sixth contact accepted';
  exception when sqlstate 'PT429' then null; end;
  receipt:=public.submit_public_form('implementation_applications',p);
  if receipt is null then raise exception 'missing application receipt'; end if;
  receipt:=public.submit_public_form('assessment_requests',p);
  if receipt is null then raise exception 'missing assessment receipt'; end if;
  begin
    perform public.issue_discovery_pilot_invite(e,true,false);
    raise exception 'anonymous invitation issued';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$
declare e text:=current_setting('qs.probe_email');
begin
  if (select count(*) from public.contact_messages where email=e)<>5 then raise exception 'contact count mismatch'; end if;
  if (select count(*) from public.implementation_applications where email=e)<>1 then raise exception 'application count mismatch'; end if;
  if (select count(*) from public.assessment_requests where email=e and assessment_status='human_review')<>1 then raise exception 'assessment count/status mismatch'; end if;
end $$;
select 'corporate_intake_behavior_passed' as verdict;

-- Governed pilot intake: exercise actual API roles, invitation binding and
-- terminal decisions. All identities and receipts are synthetic and rolled back.
do $$
declare a uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); r uuid:=gen_random_uuid();
begin
  perform set_config('qs.gov_actor',a::text,true);
  perform set_config('qs.gov_user',u::text,true);
  perform set_config('qs.gov_request',r::text,true);
  perform set_config('qs.gov_email','qs-governed-'||r::text||'@example.invalid',true);
  insert into auth.users(id,email,aud,role) values
    (a,'qs-governed-actor-'||a::text||'@example.invalid','authenticated','authenticated'),
    (u,'qs-governed-user-'||u::text||'@example.invalid','authenticated','authenticated');
  insert into public.platform_admins(user_id,role,active) values(a,'admin',true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
end $$;
set local role authenticated;
do $$
begin
  begin
    perform public.issue_discovery_pilot_invite(current_setting('qs.gov_email'),true,false);
    raise exception 'ordinary user issued invitation';
  exception when insufficient_privilege then null; end;
  begin
    perform public.decide_assessment_review(current_setting('qs.gov_request')::uuid,'approved',null,null);
    raise exception 'ordinary user decided assessment';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('qs.gov_actor'),'role','authenticated')::text,true);
end $$;
set local role authenticated;
do $$
declare token text;
begin
  token:=public.issue_discovery_pilot_invite(current_setting('qs.gov_email'),true,false);
  if token is null or length(token)<>64 then raise exception 'missing invitation'; end if;
  perform set_config('qs.gov_token',token,true);
  begin
    perform public.issue_discovery_pilot_invite(current_setting('qs.gov_email'),true,false);
    raise exception 'duplicate active invitation issued';
  exception when sqlstate 'PT409' then null; end;
end $$;
reset role;
do $$ begin
  perform set_config('request.jwt.claims','{}',true);
end $$;
set local role anon;
do $$
declare r uuid:=current_setting('qs.gov_request')::uuid; token text:=current_setting('qs.gov_token');
  p jsonb; receipt uuid;
begin
  p:=jsonb_build_object('consent',true,'name','Synthetic QA','email',current_setting('qs.gov_email'),
    'company','Synthetic QA Business','website','',
    'review',jsonb_build_object('kind','discovery_readiness_v1','observations',
      (select jsonb_agg(jsonb_build_object('key',k,'state','not_assessed','evidence','') order by k)
       from unnest(array['identity','products','policies','offers','access','market','visibility']) k),
      'feed',jsonb_build_object('status','not_assessed','rows',0,'validRows',0)));
  begin
    perform public.submit_discovery_readiness(r,p||jsonb_build_object('email','wrong@example.invalid'),token);
    raise exception 'invitation accepted different email';
  exception when sqlstate 'PT403' then null; end;
  receipt:=public.submit_discovery_readiness(r,p,token);
  if receipt is distinct from r then raise exception 'wrong pilot receipt'; end if;
  if public.submit_discovery_readiness(r,p,token) is distinct from r then raise exception 'retry receipt mismatch'; end if;
  begin
    perform public.submit_discovery_readiness(gen_random_uuid(),p,token);
    raise exception 'invitation accepted second request';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.submit_discovery_readiness(r,p||jsonb_build_object('name','Changed QA'),token);
    raise exception 'changed replay accepted';
  exception when sqlstate '22023' then null; end;
end $$;
reset role;
do $$ begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('qs.gov_user'),'role','authenticated')::text,true);
end $$;
set local role authenticated;
do $$
declare r uuid:=current_setting('qs.gov_request')::uuid;
begin
  if exists(select 1 from public.assessment_requests where id=r) then raise exception 'ordinary user saw review'; end if;
  begin
    perform public.decide_assessment_review(r,'approved','QA',null);
    raise exception 'ordinary user decided existing assessment';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('qs.gov_actor'),'role','authenticated')::text,true);
end $$;
set local role authenticated;
do $$
declare r uuid:=current_setting('qs.gov_request')::uuid; first_result public.assessment_requests; replay public.assessment_requests;
begin
  if not exists(select 1 from public.assessment_requests where id=r and assessment_status='human_review') then raise exception 'operator cannot see pending assessment'; end if;
  first_result:=public.decide_assessment_review(r,'approved','Synthetic decision','{"qa":true}'::jsonb);
  replay:=public.decide_assessment_review(r,'approved','Synthetic decision','{"qa":true}'::jsonb);
  if first_result.assessment_status is distinct from 'approved' or first_result.reviewed_by is distinct from current_setting('qs.gov_actor')::uuid
    or to_jsonb(first_result) is distinct from to_jsonb(replay) then raise exception 'decision replay mismatch'; end if;
  begin
    perform public.decide_assessment_review(r,'rejected','Different decision',null);
    raise exception 'terminal review changed';
  exception when sqlstate '55000' then null; end;
end $$;
reset role;
do $$
declare r uuid:=current_setting('qs.gov_request')::uuid; a uuid:=current_setting('qs.gov_actor')::uuid;
begin
  if (select count(*) from public.assessment_requests where id=r and assessment_status='approved' and reviewed_by=a)<>1 then raise exception 'decision persistence mismatch'; end if;
  if (select count(*) from public.platform_audit_events where actor_user_id=a and resource_id=r::text and action='assessment.review.approved')<>1 then raise exception 'duplicate or missing decision audit'; end if;
  if (select count(*) from private.discovery_pilot_invites where bound_request_id=r and used_at is not null)<>1 then raise exception 'invitation consumption mismatch'; end if;
end $$;
select 'corporate_governed_intake_passed' as verdict;

select 'corporate_intake_reconciliation_rehearsal_passed' as verdict;
rollback;
