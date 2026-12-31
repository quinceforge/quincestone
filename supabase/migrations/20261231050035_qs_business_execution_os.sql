-- QS-APP-010: workspace execution system. QDE-linked work is planning only.
create table public.business_projects (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete restrict,
 customer_id uuid,
 source_deal_id uuid unique,
 title text not null check(length(trim(title)) between 3 and 160),
 description text not null default '' check(length(description)<=4000),
 due_on date,
 mode text not null check(mode in ('internal','deal_planning')),
 status text not null default 'planned' check(status in ('planned','active','review','completed','cancelled')),
 version integer not null default 1 check(version>0),
 created_by uuid not null references auth.users(id),
 review_requested_by uuid references auth.users(id),
 reviewed_by uuid references auth.users(id),
 review_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(workspace_id,id),
 foreign key(workspace_id,customer_id) references public.customers(workspace_id,id),
 foreign key(workspace_id,source_deal_id) references public.deals(workspace_id,id),
 check((mode='deal_planning')=(source_deal_id is not null))
);
create table public.business_project_tasks (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 project_id uuid not null,
 source_plan_id uuid unique references public.deal_delivery_plans(id),
 title text not null check(length(trim(title)) between 1 and 160),
 description text not null default '' check(length(description)<=4000),
 kind text not null default 'task' check(kind in ('task','milestone')),
 assignee_id uuid references auth.users(id),
 due_on date,
 status text not null default 'todo' check(status in ('todo','in_progress','blocked','done')),
 version integer not null default 1 check(version>0),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(workspace_id,project_id) references public.business_projects(workspace_id,id)
);
create table public.business_project_documents (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 project_id uuid not null,
 document_id uuid not null,
 version integer not null check(version>0),
 title text not null check(length(trim(title)) between 1 and 160),
 body text not null check(length(trim(body)) between 1 and 12000),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 unique(project_id,document_id,version),
 foreign key(workspace_id,project_id) references public.business_projects(workspace_id,id)
);
-- Explicit, separately shared text only; external participants never see internal tasks or documents.
create table public.business_deal_progress (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 project_id uuid not null,
 deal_id uuid not null,
 body text not null check(length(trim(body)) between 1 and 2000),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 foreign key(workspace_id,project_id) references public.business_projects(workspace_id,id),
 foreign key(workspace_id,deal_id) references public.deals(workspace_id,id)
);
create table public.business_deal_progress_ack (
 id uuid primary key default gen_random_uuid(),
 progress_id uuid not null references public.business_deal_progress(id),
 actor_id uuid not null references auth.users(id),
 acknowledged_at timestamptz not null default now(),
 unique(progress_id,actor_id)
);
create table private.qs_execution_requests (
 workspace_id uuid not null references public.workspaces(id),
 request_id uuid not null,
 actor_id uuid not null references auth.users(id),
 payload_hash text not null,
 result_id uuid,
 primary key(workspace_id,request_id)
);
revoke all on private.qs_execution_requests from public,anon,authenticated,service_role;
create index on public.business_projects(workspace_id,updated_at desc);
create index on public.business_project_tasks(workspace_id,project_id,updated_at desc);
create index on public.business_project_tasks(workspace_id,assignee_id,status);
create index on public.business_project_documents(workspace_id,project_id);
create index on public.business_deal_progress(deal_id,created_at desc);
create index on public.business_deal_progress(workspace_id,project_id);
create function private.qs_progress_counterparty(p_deal_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(private.deal_actor_side(p_deal_id,auth.uid())='counterparty',false)
$$;
revoke all on function private.qs_progress_counterparty(uuid) from public,anon,authenticated,service_role;
grant execute on function private.qs_progress_counterparty(uuid) to authenticated;
do $$ declare t text; begin
 foreach t in array array['business_projects','business_project_tasks','business_project_documents','business_deal_progress','business_deal_progress_ack'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to authenticated',t);
  if t in ('business_projects','business_project_tasks','business_project_documents') then
   execute format('create policy execution_member_read on public.%I for select to authenticated using (private.is_workspace_member(workspace_id))',t);
  end if;
 end loop;
end $$;
create policy shared_progress_read on public.business_deal_progress for select to authenticated
 using(private.is_workspace_member(workspace_id) or private.qs_progress_counterparty(deal_id));
create policy progress_ack_read on public.business_deal_progress_ack for select to authenticated using(
 exists(select 1 from public.business_deal_progress p where p.id=progress_id and
  (private.is_workspace_member(p.workspace_id) or (actor_id=(select auth.uid()) and private.qs_progress_counterparty(p.deal_id)))));
-- Shared progress and documents are append-only; new document versions supersede visibly.
create function private.qs_execution_append_only() returns trigger language plpgsql set search_path='' as $$
begin raise exception using errcode='23514',message='Execution evidence is append-only.'; end $$;
revoke all on function private.qs_execution_append_only() from public,anon,authenticated,service_role;
create trigger project_document_append_only before update or delete on public.business_project_documents for each row execute function private.qs_execution_append_only();
create trigger project_progress_append_only before update or delete on public.business_deal_progress for each row execute function private.qs_execution_append_only();
create trigger project_progress_ack_append_only before update or delete on public.business_deal_progress_ack for each row execute function private.qs_execution_append_only();

-- Narrow command boundary: workspace role locked, project serialized, explicit version for
-- transitions, idempotency receipt and canonical event in the same transaction.
create function private.qs_business_execution(p_workspace_id uuid,p_request_id uuid,p_command text,p_payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); r text; admin boolean;
 p public.business_projects%rowtype; t public.business_project_tasks%rowtype;
 doc public.business_project_documents%rowtype; d public.deals%rowtype;
 plan public.deal_delivery_plans%rowtype; req private.qs_execution_requests%rowtype;
 v_result uuid; h text; title text; description text; new_state text; a uuid; c uuid; source uuid; due date;
 expected integer; group_id uuid; body text;
begin
 if u is null or p_workspace_id is null or p_request_id is null or p_command is null
  or jsonb_typeof(p_payload) is distinct from 'object' or length(p_payload::text)>20000 then raise exception using errcode='22023',message='Invalid execution request.'; end if;
 select role into r from public.workspace_members where workspace_id=p_workspace_id and user_id=u for share;
 if r is null then raise exception using errcode='42501',message='Workspace membership required.'; end if;
 admin:=r in ('owner','admin');
 h:=encode(sha256(convert_to(jsonb_build_object('command',p_command,'payload',p_payload)::text,'UTF8')),'hex');
 insert into private.qs_execution_requests(workspace_id,request_id,actor_id,payload_hash) values(p_workspace_id,p_request_id,u,h) on conflict do nothing;
 select * into req from private.qs_execution_requests where workspace_id=p_workspace_id and request_id=p_request_id for update;
 if req.actor_id<>u or req.payload_hash<>h then raise exception using errcode='23505',message='Execution request reference conflict.'; end if;
 if req.result_id is not null then return req.result_id; end if;
 title:=nullif(trim(p_payload->>'title'),''); description:=coalesce(trim(p_payload->>'description'),''); body:=nullif(trim(p_payload->>'body'),'');
 due:=nullif(p_payload->>'due_on','')::date; expected:=nullif(p_payload->>'expected_version','')::integer;
 if p_command='create_project' then
  if not admin then raise exception using errcode='42501',message='Owning team required.'; end if;
  if title is null or length(title) not between 3 and 160 or length(description)>4000 then raise exception using errcode='22023',message='Invalid project.'; end if;
  source:=nullif(p_payload->>'deal_id','')::uuid; c:=nullif(p_payload->>'customer_id','')::uuid;
  if source is not null then
   select * into d from public.deals where id=source and workspace_id=p_workspace_id for share;
   if d.id is null or d.status not in ('ready_for_agreement','agreed','execution_ready','in_progress') or not exists(select 1 from public.deal_offers where deal_id=d.id and status='accepted') then raise exception using errcode='23514',message='Accepted workspace deal required.'; end if;
   select customer_id into c from public.business_opportunities where workspace_id=p_workspace_id and deal_id=d.id;
   if exists(select 1 from public.business_projects where source_deal_id=d.id) then raise exception using errcode='23505',message='Deal already has a planning project.'; end if;
  end if;
  if c is not null and not exists(select 1 from public.customers where workspace_id=p_workspace_id and id=c) then raise exception using errcode='42501',message='Customer unavailable.'; end if;
  insert into public.business_projects(workspace_id,customer_id,source_deal_id,title,description,due_on,mode,created_by)
  values(p_workspace_id,c,source,title,description,due,case when source is null then 'internal' else 'deal_planning' end,u) returning * into p;
  v_result:=p.id;
 else
  select * into p from public.business_projects where workspace_id=p_workspace_id and id=(p_payload->>'project_id')::uuid for update;
  if p.id is null then raise exception using errcode='42501',message='Project unavailable.'; end if;
  if p_command='project_state' then
   if not admin then raise exception using errcode='42501',message='Owning team required.'; end if;
   if expected is distinct from p.version then raise exception using errcode='55000',message='Project changed; refresh.'; end if;
   new_state:=p_payload->>'state';
   if new_state='active' and p.status='planned' then
    update public.business_projects set status='active',version=version+1,updated_at=now() where id=p.id;
   elsif new_state='review' and p.status='active' and exists(select 1 from public.business_project_tasks where project_id=p.id)
    and not exists(select 1 from public.business_project_tasks where project_id=p.id and status<>'done') then
    update public.business_projects set status='review',version=version+1,review_requested_by=u,reviewed_by=null,review_note=null,updated_at=now() where id=p.id;
   elsif new_state in ('completed','active') and p.status='review' then
    if p.review_requested_by=u or body is null or length(body)>1000 then raise exception using errcode='42501',message='Separate reviewer and review note required.'; end if;
    update public.business_projects set status=new_state,version=version+1,reviewed_by=u,review_note=body,updated_at=now() where id=p.id;
   elsif new_state='cancelled' and p.status in ('planned','active') and body is not null and length(body)<=1000 then
    update public.business_projects set status='cancelled',version=version+1,review_note=body,updated_at=now() where id=p.id;
   else raise exception using errcode='55000',message='Project transition unavailable.'; end if;
   v_result:=p.id;
  elsif p_command in ('create_task','import_milestone') then
   if not admin or p.status not in ('planned','active') then raise exception using errcode='42501',message='Task creation unavailable.'; end if;
   if (select count(*) from public.business_project_tasks where project_id=p.id)>=100 then raise exception using errcode='23514',message='Project task limit reached.'; end if;
   a:=nullif(p_payload->>'assignee_id','')::uuid;
   if a is not null then perform 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=a for share; if not found then raise exception using errcode='42501',message='Assignee must be a current member.'; end if; end if;
   if p_command='import_milestone' then
    select * into plan from public.deal_delivery_plans where id=(p_payload->>'source_plan_id')::uuid and deal_id=p.source_deal_id;
    if plan.id is null then raise exception using errcode='42501',message='Deal milestone unavailable.'; end if;
    title:=plan.label;due:=plan.due_on;description:='';
   end if;
   if title is null or length(title)>160 or length(description)>4000 or coalesce(p_payload->>'kind','task') not in ('task','milestone') then raise exception using errcode='22023',message='Invalid task.'; end if;
   insert into public.business_project_tasks(workspace_id,project_id,source_plan_id,title,description,kind,assignee_id,due_on,created_by)
   values(p_workspace_id,p.id,plan.id,title,description,case when plan.id is not null then 'milestone' else coalesce(p_payload->>'kind','task') end,a,due,u) returning id into v_result;
  elsif p_command in ('task_state','assign_task') then
   select * into t from public.business_project_tasks where workspace_id=p_workspace_id and project_id=p.id and id=(p_payload->>'record_id')::uuid for update;
   if t.id is null or p.status not in ('planned','active') or (not admin and t.assignee_id is distinct from u) then raise exception using errcode='42501',message='Task authority required.'; end if;
   if expected is distinct from t.version then raise exception using errcode='55000',message='Task changed; refresh.'; end if;
   if p_command='assign_task' then
    if not admin then raise exception using errcode='42501',message='Owning team required.'; end if;
    a:=nullif(p_payload->>'assignee_id','')::uuid;
    if a is not null then perform 1 from public.workspace_members where workspace_id=p_workspace_id and user_id=a for share; if not found then raise exception using errcode='42501',message='Assignee must be a current member.'; end if; end if;
    update public.business_project_tasks set assignee_id=a,version=version+1,updated_at=now() where id=t.id;
   else
    new_state:=p_payload->>'state';
    if p.status<>'active' or new_state is null or not ((t.status='todo' and new_state in ('in_progress','blocked')) or (t.status='in_progress' and new_state in ('blocked','done')) or (t.status='blocked' and new_state='in_progress') or (admin and t.status='done' and new_state='in_progress')) then raise exception using errcode='55000',message='Task transition unavailable.'; end if;
    update public.business_project_tasks set status=new_state,version=version+1,updated_at=now() where id=t.id;
   end if;
   v_result:=t.id;
  elsif p_command in ('create_document','revise_document') then
   if not admin or p.status not in ('planned','active') then raise exception using errcode='42501',message='Document authority required.'; end if;
   if (select count(*) from public.business_project_documents where project_id=p.id)>=100 then raise exception using errcode='23514',message='Document history limit reached.'; end if;
   if title is null or length(title)>160 or body is null or length(body)>12000 then raise exception using errcode='22023',message='Invalid document.'; end if;
   if p_command='revise_document' then
    group_id:=(p_payload->>'record_id')::uuid;
    select * into doc from public.business_project_documents where project_id=p.id and document_id=group_id order by version desc limit 1;
    if doc.id is null or expected is distinct from doc.version then raise exception using errcode='55000',message='Document changed; refresh.'; end if;
   else group_id:=gen_random_uuid(); end if;
   insert into public.business_project_documents(workspace_id,project_id,document_id,version,title,body,created_by)
   values(p_workspace_id,p.id,group_id,coalesce(doc.version,0)+1,title,body,u) returning id into v_result;
  elsif p_command='share_progress' then
   if not admin or p.mode<>'deal_planning' or p.status not in ('planned','active','review','completed') or body is null or length(body)>2000 then raise exception using errcode='42501',message='Shared planning update unavailable.'; end if;
   select * into d from public.deals where id=p.source_deal_id for share;
   if d.status not in ('ready_for_agreement','agreed','execution_ready','in_progress') then raise exception using errcode='55000',message='Deal no longer open for planning updates.'; end if;
   if (select count(*) from public.business_deal_progress where project_id=p.id)>=100 then raise exception using errcode='23514',message='Progress history limit reached.'; end if;
   insert into public.business_deal_progress(workspace_id,project_id,deal_id,body,created_by)
   values(p_workspace_id,p.id,p.source_deal_id,body,u) returning id into v_result;
  else raise exception using errcode='22023',message='Unknown execution command.'; end if;
 end if;
 update private.qs_execution_requests set result_id=v_result where workspace_id=p_workspace_id and request_id=p_request_id;
 insert into public.events(workspace_id,aggregate_type,aggregate_id,event_type,actor_type,actor_id,payload)
 values(p_workspace_id,'business_project',p.id,'execution.'||p_command,'user',u,jsonb_build_object('record_id',v_result,'mode',p.mode,'commercial_execution',false));
 return v_result;
end $$;
revoke all on function private.qs_business_execution(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.qs_business_execution(uuid,uuid,text,jsonb) to authenticated;
create function public.qs_business_execution(p_workspace_id uuid,p_request_id uuid,p_command text,p_payload jsonb) returns uuid language sql security invoker set search_path='' as $$
 select private.qs_business_execution(p_workspace_id,p_request_id,p_command,p_payload)
$$;
revoke all on function public.qs_business_execution(uuid,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.qs_business_execution(uuid,uuid,text,jsonb) to authenticated;

-- Counterparty receipt is a non-binding acknowledgement of the explicit progress note.
create function private.qs_ack_business_progress(p_progress_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p public.business_deal_progress%rowtype; a uuid;
begin
 select * into p from public.business_deal_progress where id=p_progress_id;
 perform 1 from public.deals where id=p.deal_id for share;
 if u is null or p.id is null or private.deal_actor_side(p.deal_id,u) is distinct from 'counterparty' then raise exception using errcode='42501',message='Counterparty authority required.'; end if;
 insert into public.business_deal_progress_ack(progress_id,actor_id) values(p.id,u) on conflict do nothing returning id into a;
 if a is null then select id into a from public.business_deal_progress_ack where progress_id=p.id and actor_id=u; return a; end if;
 insert into public.deal_events(deal_id,actor_id,event_type,visibility,object_type,object_id,metadata)
 values(p.deal_id,u,'planning_progress_acknowledged','shared','deal',p.deal_id,jsonb_build_object('progress_id',p.id,'binding',false));
 return a;
end $$;
revoke all on function private.qs_ack_business_progress(uuid) from public,anon,authenticated,service_role;
grant execute on function private.qs_ack_business_progress(uuid) to authenticated;
create function public.qs_ack_business_progress(p_progress_id uuid) returns uuid language sql security invoker set search_path='' as $$
 select private.qs_ack_business_progress(p_progress_id)
$$;
revoke all on function public.qs_ack_business_progress(uuid) from public,anon,authenticated,service_role;
grant execute on function public.qs_ack_business_progress(uuid) to authenticated;
