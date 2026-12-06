-- Disposable database only. Synthetic fixtures rollback. Ported from the PGlite
-- fixture of PR #162 to real Supabase roles and request.jwt.claims.
begin;
insert into auth.users (id,email) values
 ('10000000-0000-4000-8000-000000000001','account-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000002','account-b@example.invalid');
insert into public.commerce_customers (id,auth_user_id,name,email) values
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','B','account-b@example.invalid');
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub','10000000-0000-4000-8000-000000000001','role','authenticated','aal','aal1')::text,true);
do $$ begin
  begin
    insert into public.commerce_customers(auth_user_id,email,name) values (auth.uid(),'forged@example.invalid','A');
    raise exception 'forged email accepted';
  exception when insufficient_privilege then null; end;
  insert into public.commerce_customers(auth_user_id,email,name) values (auth.uid(),'account-a@example.invalid','A');
  update public.commerce_customers set name='Updated',phone='123' where auth_user_id=auth.uid();
  if not exists(select 1 from public.commerce_customers where auth_user_id=auth.uid() and name='Updated' and phone='123') then
    raise exception 'legitimate profile update failed';
  end if;
  if exists(select 1 from public.commerce_customers where auth_user_id <> auth.uid()) then raise exception 'other customer exposed'; end if;
  begin
    insert into public.commerce_customers(id,auth_user_id,email,name)
    values ('20000000-0000-4000-8000-000000000003',auth.uid(),'account-a@example.invalid','A');
    raise exception 'caller-supplied customer identifier accepted';
  exception when insufficient_privilege then null; end;
  begin
    update public.commerce_customers set status='active' where auth_user_id=auth.uid();
    raise exception 'status writable';
  exception when insufficient_privilege then null; end;
  begin
    update public.commerce_customers set email='changed@example.invalid' where auth_user_id=auth.uid();
    raise exception 'email writable';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.commerce_customers where auth_user_id=auth.uid();
    raise exception 'customer deletion permitted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.commerce_customers set status='blocked' where auth_user_id='10000000-0000-4000-8000-000000000001';
insert into public.commerce_orders (id,customer_id,email,subtotal_amount,total_amount) values
 ('30000000-0000-4000-8000-000000000001',(select id from public.commerce_customers where auth_user_id='10000000-0000-4000-8000-000000000001'),'account-a@example.invalid',100,100),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','account-b@example.invalid',100,100);
insert into public.commerce_returns (id,order_id,customer_id,reason,notes) values
 ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',(select id from public.commerce_customers where auth_user_id='10000000-0000-4000-8000-000000000001'),'test','internal'),
 ('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002',(select id from public.commerce_customers where auth_user_id='10000000-0000-4000-8000-000000000001'),'mismatched','internal');
insert into public.commerce_order_items(id,order_id,sku,product_name,quantity,unit_price_amount,line_total_amount) values
 ('50000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','test-a','Synthetic A',1,100,100),
 ('50000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','test-b','Synthetic B',1,100,100);
insert into public.commerce_return_items(return_id,order_item_id,quantity) values
 ('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',1),
 ('40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002',1);
set local role authenticated;
do $$ declare changed integer; begin
  update public.commerce_customers set name='Blocked edit' where auth_user_id=auth.uid();
  get diagnostics changed=row_count;
  if changed <> 0 then raise exception 'blocked profile writable'; end if;
  if (select count(id) from public.commerce_returns) <> 1 then raise exception 'return ownership boundary failed'; end if;
  if (select count(*) from public.commerce_return_items) <> 1 then raise exception 'return item ownership boundary failed'; end if;
  begin
    perform notes from public.commerce_returns;
    raise exception 'internal notes readable';
  exception when insufficient_privilege then null; end;
  begin
    update public.commerce_returns set status='refunded';
    raise exception 'return transition allowed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.commerce_returns(order_id,customer_id,reason) values ('30000000-0000-4000-8000-000000000001',(select id from public.commerce_customers where auth_user_id=auth.uid()),'test');
    raise exception 'direct return insert allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims',json_build_object('sub','10000000-0000-4000-8000-000000000002','role','authenticated','aal','aal1')::text,true);
do $$ begin
  if exists(select id from public.commerce_returns) or exists(select return_id from public.commerce_return_items) then
    raise exception 'other customer or mismatched return exposed to second identity';
  end if;
end $$;
reset role;
set local role service_role;
update public.commerce_returns set status='reviewing' where id='40000000-0000-4000-8000-000000000001';
reset role;
do $$ begin
  if not exists(select 1 from public.commerce_returns where id='40000000-0000-4000-8000-000000000001' and status='reviewing') then
    raise exception 'trusted service reconciliation failed';
  end if;
  if has_table_privilege('anon','public.commerce_customers','SELECT')
    or has_any_column_privilege('anon','public.commerce_returns','SELECT')
    or has_table_privilege('authenticated','public.commerce_returns','DELETE')
    or not has_table_privilege('service_role','public.commerce_returns','UPDATE') then raise exception 'grant boundary failed'; end if;
end $$;
rollback;
