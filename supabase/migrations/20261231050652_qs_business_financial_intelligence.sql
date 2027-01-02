-- QS-APP-011: internal cost accounting and financial planning, never a payment rail.
create table public.business_expenses (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete restrict,
 project_id uuid,
 title text not null check(length(trim(title)) between 1 and 160),
 category text not null check(category in ('supplier','labour','software','travel','marketing','overhead','other')),
 currency text not null check(currency in ('USD','NGN','GBP','EUR')),
 amount_minor bigint not null check(amount_minor between 1 and 999999999999),
 incurred_on date not null,
 due_on date,
 evidence_reference text not null check(length(trim(evidence_reference)) between 1 and 500),
 status text not null default 'pending' check(status in ('pending','approved','rejected','paid_recorded','voided')),
 version integer not null default 1 check(version>0),
 created_by uuid not null references auth.users(id),
 reviewed_by uuid references auth.users(id),
 review_note text,
 settled_by uuid references auth.users(id),
 settlement_reference text,
 settled_on date,
 voided_by uuid references auth.users(id),
 void_note text,
 voided_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(workspace_id,project_id) references public.business_projects(workspace_id,id),
 check((status='paid_recorded')=(settled_by is not null and settlement_reference is not null and settled_on is not null)),
 check((status='voided')=(voided_by is not null and void_note is not null and voided_at is not null))
);
create table public.business_project_budget_versions (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 project_id uuid not null,
 currency text not null check(currency in ('USD','NGN','GBP','EUR')),
 amount_minor bigint not null check(amount_minor between 0 and 999999999999),
 version integer not null check(version>0),
 note text not null check(length(trim(note)) between 1 and 1000),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 unique(project_id,currency,version),
 foreign key(workspace_id,project_id) references public.business_projects(workspace_id,id)
);
create table private.qs_finance_requests (
 workspace_id uuid not null references public.workspaces(id),
 request_id uuid not null,
 actor_id uuid not null references auth.users(id),
 payload_hash text not null,
 result_id uuid,
 primary key(workspace_id,request_id)
);
revoke all on private.qs_finance_requests from public,anon,authenticated,service_role;
create index on public.business_expenses(workspace_id,status,due_on);
create index on public.business_expenses(workspace_id,project_id,currency);
create index on public.business_project_budget_versions(workspace_id,project_id,currency,version desc);
create function private.qs_finance_manager(p_workspace_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=auth.uid() and role in ('owner','admin'))
$$;
revoke all on function private.qs_finance_manager(uuid) from public,anon,authenticated,service_role;
grant execute on function private.qs_finance_manager(uuid) to authenticated;
alter table public.business_expenses enable row level security;
alter table public.business_project_budget_versions enable row level security;
revoke all on public.business_expenses,public.business_project_budget_versions from public,anon,authenticated,service_role;
grant select on public.business_expenses,public.business_project_budget_versions to authenticated;
create policy expense_manager_read on public.business_expenses for select to authenticated using(private.qs_finance_manager(workspace_id));
create policy budget_manager_read on public.business_project_budget_versions for select to authenticated using(private.qs_finance_manager(workspace_id));
create trigger budget_version_append_only before update or delete on public.business_project_budget_versions for each row execute function private.qs_execution_append_only();

create function private.qs_finance_command(p_workspace_id uuid,p_request_id uuid,p_command text,p_payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); r private.qs_finance_requests%rowtype; h text; v_result uuid;
 e public.business_expenses%rowtype; p public.business_projects%rowtype;
 b public.business_project_budget_versions%rowtype;
 title text; currency_code text; category text; reference text; note text;
 amount bigint; incurred date; due date; paid_date date; expected integer; project uuid;
begin
 if u is null or p_request_id is null or p_command is null or jsonb_typeof(p_payload) is distinct from 'object' or length(p_payload::text)>8000 then raise exception using errcode='22023',message='Invalid financial request.'; end if;
 perform 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=u and role in ('owner','admin') for share;
 if not found then raise exception using errcode='42501',message='Financial owner or administrator required.'; end if;
 h:=encode(sha256(convert_to(jsonb_build_object('command',p_command,'payload',p_payload)::text,'UTF8')),'hex');
 insert into private.qs_finance_requests(workspace_id,request_id,actor_id,payload_hash) values(p_workspace_id,p_request_id,u,h) on conflict do nothing;
 select * into r from private.qs_finance_requests where workspace_id=p_workspace_id and request_id=p_request_id for update;
 if r.actor_id<>u or r.payload_hash<>h then raise exception using errcode='23505',message='Financial request reference conflict.'; end if;
 if r.result_id is not null then return r.result_id; end if;
 title:=nullif(trim(p_payload->>'title'),''); currency_code:=upper(p_payload->>'currency'); category:=p_payload->>'category';
 reference:=nullif(trim(p_payload->>'reference'),''); note:=nullif(trim(p_payload->>'note'),'');
 amount:=nullif(p_payload->>'amount_minor','')::bigint; incurred:=nullif(p_payload->>'incurred_on','')::date;
 due:=nullif(p_payload->>'due_on','')::date; paid_date:=nullif(p_payload->>'settled_on','')::date;
 expected:=nullif(p_payload->>'expected_version','')::integer; project:=nullif(p_payload->>'project_id','')::uuid;
 if p_command in ('record_expense','set_budget') then
  if currency_code is null or currency_code not in ('USD','NGN','GBP','EUR') or amount is null or amount<0 or amount>999999999999 then raise exception using errcode='22023',message='Invalid amount or currency.'; end if;
  if project is not null then
   select * into p from public.business_projects where id=project and workspace_id=p_workspace_id for update;
   if p.id is null then raise exception using errcode='42501',message='Project not in workspace.'; end if;
  end if;
  if p_command='record_expense' then
   if title is null or length(title)>160 or category is null or category not in ('supplier','labour','software','travel','marketing','overhead','other') or amount<1 or incurred is null or incurred>current_date or (due is not null and due<incurred) or reference is null or length(reference)>500 then raise exception using errcode='22023',message='Invalid expense evidence.'; end if;
   insert into public.business_expenses(workspace_id,project_id,title,category,currency,amount_minor,incurred_on,due_on,evidence_reference,created_by)
   values(p_workspace_id,project,title,category,currency_code,amount,incurred,due,reference,u) returning id into v_result;
  else
   if p.id is null or p.status not in ('planned','active') or note is null or length(note)>1000 then raise exception using errcode='22023',message='An open project and budget note are required.'; end if;
   select * into b from public.business_project_budget_versions where project_id=p.id and currency=currency_code order by version desc limit 1;
   if expected is distinct from coalesce(b.version,0) then raise exception using errcode='55000',message='Budget changed; refresh.'; end if;
   insert into public.business_project_budget_versions(workspace_id,project_id,currency,amount_minor,version,note,created_by)
   values(p_workspace_id,p.id,currency_code,amount,coalesce(b.version,0)+1,note,u) returning id into v_result;
  end if;
 elsif p_command in ('approve_expense','reject_expense','record_settlement','void_expense') then
  select * into e from public.business_expenses where workspace_id=p_workspace_id and id=(p_payload->>'record_id')::uuid for update;
  if e.id is null or e.created_by=u then raise exception using errcode='42501',message='Separate financial reviewer required.'; end if;
  if expected is distinct from e.version then raise exception using errcode='55000',message='Expense changed; refresh.'; end if;
  if p_command in ('approve_expense','reject_expense') and e.status='pending' and note is not null and length(note)<=1000 then
   update public.business_expenses set status=case when p_command='approve_expense' then 'approved' else 'rejected' end,reviewed_by=u,review_note=note,version=version+1,updated_at=now() where id=e.id;
  elsif p_command='record_settlement' and e.status='approved' and paid_date is not null and paid_date between e.incurred_on and current_date and reference is not null and length(reference)<=500 then
   update public.business_expenses set status='paid_recorded',settled_by=u,settlement_reference=reference,settled_on=paid_date,version=version+1,updated_at=now() where id=e.id;
  elsif p_command='void_expense' and e.status='approved' and note is not null and length(note)<=1000 then
   update public.business_expenses set status='voided',voided_by=u,void_note=note,voided_at=now(),version=version+1,updated_at=now() where id=e.id;
  else raise exception using errcode='55000',message='Financial transition unavailable.'; end if;
  v_result:=e.id;
 else raise exception using errcode='22023',message='Unknown financial command.'; end if;
 update private.qs_finance_requests set result_id=v_result where workspace_id=p_workspace_id and request_id=p_request_id;
 insert into public.events(workspace_id,aggregate_type,aggregate_id,event_type,actor_type,actor_id,payload)
 values(p_workspace_id,case when p_command='set_budget' then 'business_project_budget' else 'business_expense' end,v_result,'finance.'||p_command,'user',u,
 jsonb_build_object('record_id',v_result,'provider_verified',false,'funds_moved',false));
 return v_result;
end $$;
revoke all on function private.qs_finance_command(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.qs_finance_command(uuid,uuid,text,jsonb) to authenticated;
create function public.qs_finance_command(p_workspace_id uuid,p_request_id uuid,p_command text,p_payload jsonb) returns uuid language sql security invoker set search_path='' as $$
 select private.qs_finance_command(p_workspace_id,p_request_id,p_command,p_payload)
$$;
revoke all on function public.qs_finance_command(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.qs_finance_command(uuid,uuid,text,jsonb) to authenticated;

-- Aggregate from canonical sources on the server, not from a truncated App page.
-- All monetary totals are decimal strings, by currency. Sandbox receipts and
-- Shop purchases never enter business revenue; live QDE receivables are unavailable.
create function private.qs_finance_report(p_workspace_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.qs_finance_manager(p_workspace_id) then raise exception using errcode='42501',message='Financial authority required.'; end if;
 with accepted as (
  select d.id,d.currency as deal_currency,o.currency,o.value_minor
  from public.deals d join public.deal_offers o on o.deal_id=d.id and o.status='accepted'
  where d.workspace_id=p_workspace_id and o.currency is not null and o.value_minor is not null and d.status in ('ready_for_agreement','agreed','execution_ready','in_progress','completed')
 ), drafts as (
  select f.* from public.deal_invoice_drafts f join accepted a on a.id=f.deal_id and a.currency=f.currency
 ), expenses as (select * from public.business_expenses where workspace_id=p_workspace_id),
 budgets as (select distinct on(project_id,currency) * from public.business_project_budget_versions where workspace_id=p_workspace_id order by project_id,currency,version desc),
 pipeline as (select * from public.business_opportunities where workspace_id=p_workspace_id and stage in ('new','qualified')),
 currencies as (select currency from accepted union select currency from drafts union select currency from expenses union select currency from budgets union select currency from pipeline),
 totals as (
  select c.currency,
   coalesce((select sum(estimated_amount_minor) from pipeline q where q.currency=c.currency),0)::text as pipeline_minor,
   coalesce((select sum(value_minor) from accepted a where a.currency=c.currency),0)::text as accepted_minor,
   coalesce((select sum(amount_minor) from drafts f where f.currency=c.currency),0)::text as draft_invoice_minor,
   coalesce((select sum(amount_minor) from expenses e where e.currency=c.currency and e.status in ('approved','paid_recorded')),0)::text as approved_expense_minor,
   coalesce((select sum(amount_minor) from expenses e where e.currency=c.currency and e.status='paid_recorded'),0)::text as recorded_paid_minor,
   coalesce((select sum(amount_minor) from expenses e where e.currency=c.currency and e.status='approved'),0)::text as approved_unsettled_minor,
   coalesce((select sum(amount_minor) from budgets b where b.currency=c.currency),0)::text as budget_minor
  from currencies c
 ), project_keys as (
  select project_id,currency from budgets union select project_id,currency from expenses where project_id is not null and status in ('approved','paid_recorded')
 ), projects as (
  select p.id,p.title,k.currency,b.version as budget_version,b.amount_minor::text as budget_minor,
   coalesce((select sum(e.amount_minor) from expenses e where e.project_id=p.id and e.currency=k.currency and e.status in ('approved','paid_recorded')),0)::text as approved_expense_minor
  from project_keys k join public.business_projects p on p.id=k.project_id and p.workspace_id=p_workspace_id
  left join budgets b on b.project_id=k.project_id and b.currency=k.currency
  order by p.title,k.currency limit 200
 ), due_items as (
  select currency,due_on,amount_minor,'draft_inflow'::text as kind from drafts where due_on between current_date and current_date+90
  union all select currency,due_on,amount_minor,'approved_outflow'::text from expenses where status='approved' and due_on between current_date and current_date+90
 ), due_months as (
  select currency,to_char(due_on,'YYYY-MM') as month,coalesce(sum(amount_minor) filter(where kind='draft_inflow'),0)::text as draft_inflow_minor,
   coalesce(sum(amount_minor) filter(where kind='approved_outflow'),0)::text as approved_outflow_minor
  from due_items group by currency,to_char(due_on,'YYYY-MM')
 ), customer_rows as (
  select c.id,c.full_name,k.currency,
   (select count(*) from public.business_opportunities o where o.workspace_id=p_workspace_id and o.customer_id=c.id and o.currency=k.currency)::integer as opportunities,
   coalesce((select sum(o.estimated_amount_minor) from pipeline o where o.customer_id=c.id and o.currency=k.currency),0)::text as open_pipeline_minor,
   coalesce((select sum(a.value_minor) from public.business_opportunities o join accepted a on a.id=o.deal_id where o.workspace_id=p_workspace_id and o.customer_id=c.id and a.currency=k.currency),0)::text as linked_accepted_minor
  from public.customers c join (select o.customer_id,o.currency from public.business_opportunities o where o.workspace_id=p_workspace_id union select o.customer_id,a.currency from public.business_opportunities o join accepted a on a.id=o.deal_id where o.workspace_id=p_workspace_id) k on k.customer_id=c.id
  where c.workspace_id=p_workspace_id order by c.full_name,k.currency limit 200
 )
 select jsonb_build_object('currency_totals',coalesce((select jsonb_agg(to_jsonb(t) order by t.currency) from totals t),'[]'),
 'project_costs',coalesce((select jsonb_agg(to_jsonb(p) order by p.title,p.currency) from projects p),'[]'),
 'planning_months',coalesce((select jsonb_agg(to_jsonb(m) order by m.month,m.currency) from due_months m),'[]'),
 'customer_history',coalesce((select jsonb_agg(to_jsonb(c) order by c.full_name,c.currency) from customer_rows c),'[]'),
 'pending_reviews',(select count(*) from expenses where status='pending'),
 'overdue_approved',(select count(*) from expenses where status='approved' and due_on<current_date),
 'live_revenue_available',false)
 into result;
 return result;
end $$;
revoke all on function private.qs_finance_report(uuid) from public,anon,authenticated,service_role;
grant execute on function private.qs_finance_report(uuid) to authenticated;
create function public.qs_finance_report(p_workspace_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select private.qs_finance_report(p_workspace_id)
$$;
revoke all on function public.qs_finance_report(uuid) from public,anon,authenticated,service_role;
grant execute on function public.qs_finance_report(uuid) to authenticated;
