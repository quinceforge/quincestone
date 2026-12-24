-- Run only on disposable PostgreSQL/Supabase after migrations; rollback fixtures.
begin;
insert into auth.users(id) values
 ('a1000000-0000-4000-8000-000000000001'),
 ('a1000000-0000-4000-8000-000000000002'),
 ('a1000000-0000-4000-8000-000000000003');
insert into public.platform_admins(user_id,role,active) values
 ('a1000000-0000-4000-8000-000000000001','operator',true),
 ('a1000000-0000-4000-8000-000000000003','admin',false);
set local role authenticated;
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
do $$ begin
  perform public.commerce_create_product_draft('qs-test-denied','Test','drive','Synthetic description','Synthetic headline',null,null,null);
  raise exception 'ordinary identity allowed';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000003',true);
do $$ begin
  perform public.commerce_create_product_draft('qs-test-denied','Test','drive','Synthetic description','Synthetic headline',null,null,null);
  raise exception 'inactive admin allowed';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
do $$ declare created uuid; begin
  created := public.commerce_create_product_draft('qs-test-private-draft','Test','drive','Synthetic description','Synthetic headline','QS-TEST-SKU','NGN',12345);
  if created is null then raise exception 'missing product id'; end if;
  begin
    perform public.commerce_create_product_draft('qs-test-private-draft','Another','drive','Synthetic description','Synthetic headline',null,null,null);
    raise exception 'duplicate slug accepted';
  exception when unique_violation then null; end;
  begin
    perform public.commerce_create_product_draft('qs-test-duplicate-sku','Another','drive','Synthetic description','Synthetic headline','QS-TEST-SKU','NGN',100);
    raise exception 'duplicate SKU accepted';
  exception when unique_violation then null; end;
  begin
    perform public.commerce_create_product_draft('qs-test-invalid','Test','work','Synthetic description','Synthetic headline',null,null,null);
    raise exception 'unmigrated department accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.commerce_create_product_draft('qs-test-invalid','Test','drive','Synthetic description','Synthetic headline','QS-TEST-BAD','NGN',0);
    raise exception 'invalid price accepted';
  exception when invalid_parameter_value then null; end;
  perform public.commerce_create_product_draft('qs-test-no-variant','Test','companion','Synthetic description','Synthetic headline',null,null,null);
end $$;
reset role;
-- A forced audit failure must roll back the complete authoring command.
create function public.qs_test_draft_audit_failure() returns trigger language plpgsql as $$
begin
  if new.action='product.draft.created' then raise exception using errcode='P0002', message='synthetic audit failure'; end if;
  return new;
end $$;
create trigger qs_test_draft_audit_failure before insert on public.commerce_audit_events
for each row execute function public.qs_test_draft_audit_failure();
set local role authenticated;
do $$ begin
  perform public.commerce_create_product_draft('qs-test-audit-failure','Test','drive','Synthetic description','Synthetic headline',null,null,null);
  raise exception 'audit failure not propagated';
exception when no_data_found then null; end $$;
reset role;
drop trigger qs_test_draft_audit_failure on public.commerce_audit_events;
drop function public.qs_test_draft_audit_failure();
do $$ declare p uuid; begin
  select id into p from public.commerce_products where slug='qs-test-private-draft'
    and lifecycle_status='research' and merchandising_status='draft' and publication_state='private';
  if p is null then raise exception 'draft state not private'; end if;
  begin
    update public.commerce_products set lifecycle_status='active',merchandising_status='published',publication_state='published' where id=p;
    raise exception 'draft could bypass publication gate';
  exception when raise_exception then
    if sqlerrm <> 'product launch gates are incomplete' then raise; end if;
  end;
  if not exists(select 1 from public.commerce_product_qa where product_id=p and final_decision='blocked' and not exact_sku_verified and not price_approval) then
    raise exception 'QA defaults not blocked'; end if;
  if not exists(select 1 from public.commerce_product_content where product_id=p and headline='Synthetic headline') then raise exception 'content missing'; end if;
  if not exists(select 1 from public.commerce_variants where product_id=p and status='draft' and price_amount=12345 and currency='NGN') then raise exception 'variant missing or incorrect'; end if;
  if not exists(select 1 from public.commerce_audit_events where resource_id=p::text and actor_user_id='a1000000-0000-4000-8000-000000000001' and action='product.draft.created') then raise exception 'audit missing'; end if;
  if exists(select 1 from public.commerce_products where slug in ('qs-test-denied','qs-test-duplicate-sku','qs-test-invalid','qs-test-audit-failure')) then raise exception 'failed transaction left record'; end if;
  if (select count(*) from public.commerce_audit_events where action='product.draft.created' and actor_user_id='a1000000-0000-4000-8000-000000000001') <> 2 then raise exception 'duplicate or missing audit'; end if;
  if has_function_privilege('anon','public.commerce_create_product_draft(text,text,text,text,text,text,text,integer)','EXECUTE') or has_function_privilege('service_role','public.commerce_create_product_draft(text,text,text,text,text,text,text,integer)','EXECUTE') then raise exception 'unexpected function grant'; end if;
end $$;
set local role anon;
do $$ begin
  if exists(select 1 from public.commerce_catalog where slug in ('qs-test-private-draft','qs-test-no-variant')) then raise exception 'private draft exposed'; end if;
end $$;
reset role;
rollback;
