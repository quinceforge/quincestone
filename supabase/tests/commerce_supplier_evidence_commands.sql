begin;
insert into auth.users(id) values ('e1000000-0000-4000-8000-000000000001'),('e1000000-0000-4000-8000-000000000002'),('e1000000-0000-4000-8000-000000000003');
insert into public.platform_admins(user_id,role,active) values ('e1000000-0000-4000-8000-000000000001','admin',true),('e1000000-0000-4000-8000-000000000002','operator',true);
insert into public.commerce_products(id,slug,name,collection) values
 ('e2000000-0000-4000-8000-000000000001','qs-supplier-fixture','Synthetic fixture','drive'),
 ('e2000000-0000-4000-8000-000000000002','qs-supplier-other','Other fixture','drive');
insert into public.commerce_variants(id,product_id,sku,price_amount,status,currency) values
 ('e3000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000001','QS-SUP-1',100,'active','NGN'),
 ('e3000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000002','QS-SUP-2',100,'active','NGN');
insert into public.commerce_product_qa(product_id,sourcing_status,exact_sku_verified,sample_status,quality_result,economics_approval,final_decision)
values ('e2000000-0000-4000-8000-000000000001','verified',true,'approved','pass',true,'ready');
set local role authenticated;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000003',true);
do $$ begin
 perform public.commerce_record_supplier('e2000000-0000-4000-8000-000000000001',now(),'Synthetic Supplier','Test source','Synthetic reference');
 raise exception 'ordinary user registered supplier';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
select public.commerce_record_supplier('e2000000-0000-4000-8000-000000000001',now(),'Synthetic Supplier','Test source','Synthetic reference');
do $$ begin
 perform public.commerce_record_supplier('e2000000-0000-4000-8000-000000000001',now(),' synthetic supplier ','test SOURCE','Synthetic reference');
 raise exception 'duplicate supplier accepted';
exception when unique_violation then null; end $$;
reset role;
select set_config('qs.test.supplier',(select id::text from public.commerce_suppliers where name='Synthetic Supplier' and platform='Test source'),true);
set local role authenticated;
do $$ declare p uuid:='e2000000-0000-4000-8000-000000000001'; s uuid:=current_setting('qs.test.supplier')::uuid; begin
 begin perform public.commerce_approve_supplier(p,now(),s,'Synthetic verification evidence'); raise exception 'operator approved'; exception when insufficient_privilege then null; end;
 begin perform public.commerce_select_supplier(p,now(),'e3000000-0000-4000-8000-000000000001',s,'QSKU','NGN',100,'Synthetic quote'); raise exception 'unapproved selected'; exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
do $$ declare p uuid:='e2000000-0000-4000-8000-000000000001'; s uuid:=current_setting('qs.test.supplier')::uuid; begin
 perform public.commerce_approve_supplier(p,now(),s,'Synthetic verification evidence');
 perform public.commerce_approve_supplier(p,now(),s,'Synthetic verification evidence');
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
do $$ declare p uuid:='e2000000-0000-4000-8000-000000000001'; s uuid:=current_setting('qs.test.supplier')::uuid; begin
 begin perform public.commerce_select_supplier(p,now(),'e3000000-0000-4000-8000-000000000002',s,'QSKU','NGN',100,'Synthetic quote'); raise exception 'foreign variant mapped'; exception when invalid_parameter_value then null; end;
 begin perform public.commerce_select_supplier(p,now(),'e3000000-0000-4000-8000-000000000001',s,'QSKU','NGN',0,'Synthetic quote'); raise exception 'zero cost accepted'; exception when invalid_parameter_value then null; end;
 perform public.commerce_select_supplier(p,now(),'e3000000-0000-4000-8000-000000000001',s,'QSKU','NGN',100,'Synthetic quote');
end $$;
do $$ begin
 if (select count(*) from public.commerce_product_review_history('e2000000-0000-4000-8000-000000000001')) <> 3 then raise exception 'product review history missing'; end if;
 if exists(select 1 from public.commerce_product_review_history('e2000000-0000-4000-8000-000000000002')) then raise exception 'unrelated review leaked'; end if;
end $$;
reset role;
do $$ declare p uuid:='e2000000-0000-4000-8000-000000000001'; s uuid:=current_setting('qs.test.supplier')::uuid; begin
 if not exists(select 1 from public.commerce_supplier_products where supplier_id=s and variant_id='e3000000-0000-4000-8000-000000000001' and supplier_sku='QSKU' and quoted_unit_cost=100 and is_selected) then raise exception 'mapping not persisted'; end if;
 if not exists(select 1 from public.commerce_product_qa where product_id=p and sourcing_status='pending' and not exact_sku_verified and sample_status='not_ordered' and quality_result='pending' and not economics_approval and final_decision='blocked') then raise exception 'supplier change did not invalidate QA'; end if;
 if (select count(*) from public.commerce_audit_events where action='supplier.approved' and resource_id=s::text and actor_user_id='e1000000-0000-4000-8000-000000000001')<>1 then raise exception 'approval audit incorrect'; end if;
 if not exists(select 1 from public.commerce_audit_events where action='supplier.variant.selected' and actor_user_id='e1000000-0000-4000-8000-000000000002' and metadata->>'supplier_id'=s::text) then raise exception 'selection audit missing'; end if;
 if private.commerce_product_launch_ready(p) then raise exception 'supplier mapping bypassed QA'; end if;
end $$;
set local role anon;
do $$ begin
 begin perform 1 from public.commerce_suppliers; raise exception 'private supplier exposed'; exception when insufficient_privilege then null; end;
 if exists(select 1 from public.commerce_catalog where slug='qs-supplier-fixture') then raise exception 'private product exposed'; end if;
end $$;
reset role;
rollback;
