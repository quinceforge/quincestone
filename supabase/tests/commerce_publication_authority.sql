-- Synthetic fixture; run only in disposable database.
begin;
insert into auth.users(id) values ('b1000000-0000-4000-8000-000000000001'),('b1000000-0000-4000-8000-000000000002'),('b1000000-0000-4000-8000-000000000003');
insert into public.platform_admins(user_id,role,active) values ('b1000000-0000-4000-8000-000000000001','admin',true),('b1000000-0000-4000-8000-000000000002','operator',true);
insert into public.commerce_products(id,slug,name,collection) values ('b2000000-0000-4000-8000-000000000001','qs-gate-fixture','Synthetic fixture','drive');
insert into public.commerce_product_qa(product_id,sourcing_status,exact_sku_verified,sample_status,quality_result,functional_result,packaging_result,media_verification,economics_approval,shipping_terms_approval,returns_warranty_approval,price_approval,content_approval,final_decision)
values ('b2000000-0000-4000-8000-000000000001','verified',true,'approved','pass','pass','pass','approved',true,true,true,true,true,'ready');
insert into public.commerce_product_content(product_id,headline,short_description) values ('b2000000-0000-4000-8000-000000000001','Synthetic','Synthetic');
insert into public.commerce_variants(id,product_id,sku,status,price_amount,currency) values
 ('b3000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','QS-GATE-1','active',100,'NGN'),
 ('b3000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000001','QS-GATE-2','active',200,'NGN');
insert into public.commerce_product_media(product_id,asset_url,media_type,rights_status,publication_permission,verification_status,publication_status) values ('b2000000-0000-4000-8000-000000000001','https://example.invalid/test.jpg','product','approved',true,'verified','published');
insert into public.commerce_suppliers(id,name,status) values ('b4000000-0000-4000-8000-000000000001','Synthetic','review');
do $$ declare p uuid := 'b2000000-0000-4000-8000-000000000001'; begin
 if private.commerce_product_launch_ready(p) then raise exception 'missing supplier accepted'; end if;
 insert into public.commerce_supplier_products(supplier_id,variant_id,is_selected) values ('b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001',true);
 if private.commerce_product_launch_ready(p) then raise exception 'unapproved supplier accepted'; end if;
 update public.commerce_suppliers set status='approved' where id='b4000000-0000-4000-8000-000000000001';
 if private.commerce_product_launch_ready(p) then raise exception 'unmapped second active variant accepted'; end if;
 insert into public.commerce_supplier_products(supplier_id,variant_id,is_selected) values ('b4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000002',true);
 if not private.commerce_product_launch_ready(p) then raise exception 'valid evidence rejected'; end if;
 update public.commerce_variants set price_amount=null where id='b3000000-0000-4000-8000-000000000002';
 if private.commerce_product_launch_ready(p) then raise exception 'missing variant price accepted'; end if;
 update public.commerce_variants set price_amount=200 where id='b3000000-0000-4000-8000-000000000002';
 update public.commerce_product_media set publication_permission=false where product_id=p;
 if private.commerce_product_launch_ready(p) then raise exception 'unapproved media accepted'; end if;
 update public.commerce_product_media set publication_permission=true where product_id=p;
 update public.commerce_product_content set headline=' ' where product_id=p;
 if private.commerce_product_launch_ready(p) then raise exception 'empty content accepted'; end if;
 update public.commerce_product_content set headline='Synthetic' where product_id=p;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000003',true);
do $$ begin
 perform public.commerce_product_ready_for_publication('b2000000-0000-4000-8000-000000000001');
 raise exception 'ordinary caller read internal readiness';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000002',true);
do $$ declare p uuid := 'b2000000-0000-4000-8000-000000000001'; begin
 if not public.commerce_product_ready_for_publication(p) then raise exception 'operator readiness denied'; end if;
 begin perform public.commerce_publish_product(p); raise exception 'operator published'; exception when insufficient_privilege then null; end;
 begin update public.commerce_products set publication_state='published' where id=p; raise exception 'direct operator update allowed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','b1000000-0000-4000-8000-000000000001',true);
reset role;
update public.commerce_suppliers set status='blocked' where id='b4000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 perform public.commerce_publish_product('b2000000-0000-4000-8000-000000000001');
 raise exception 'admin bypassed supplier gate';
exception when check_violation then null; end $$;
reset role;
update public.commerce_suppliers set status='approved' where id='b4000000-0000-4000-8000-000000000001';
create function public.qs_test_publication_audit_failure() returns trigger language plpgsql as $$
begin raise exception using errcode='P0002',message='synthetic audit failure'; end $$;
create trigger qs_test_publication_audit_failure before insert on public.commerce_audit_events
for each row execute function public.qs_test_publication_audit_failure();
set local role authenticated;
do $$ begin
 perform public.commerce_publish_product('b2000000-0000-4000-8000-000000000001');
 raise exception 'audit failure ignored';
exception when no_data_found then null; end $$;
reset role;
do $$ begin
 if exists(select 1 from public.commerce_products where slug='qs-gate-fixture' and publication_state='published') then raise exception 'audit failure left published record'; end if;
end $$;
drop trigger qs_test_publication_audit_failure on public.commerce_audit_events;
drop function public.qs_test_publication_audit_failure();
set local role authenticated;
select public.commerce_publish_product('b2000000-0000-4000-8000-000000000001');
select public.commerce_publish_product('b2000000-0000-4000-8000-000000000001');
reset role;
do $$ begin
 if (select count(*) from public.commerce_audit_events where action='product.published' and resource_id='b2000000-0000-4000-8000-000000000001' and actor_user_id='b1000000-0000-4000-8000-000000000001') <> 1 then raise exception 'missing or duplicate audit'; end if;
 if has_function_privilege('anon','public.commerce_publish_product(uuid)','execute') or has_function_privilege('service_role','public.commerce_publish_product(uuid)','execute') then raise exception 'unexpected publish grants'; end if;
end $$;
set local role anon;
do $$ begin
 if not exists(select 1 from public.commerce_catalog where slug='qs-gate-fixture') then raise exception 'published product absent'; end if;
end $$;
reset role;
rollback;
