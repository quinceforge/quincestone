begin;
insert into auth.users(id) values ('c1000000-0000-4000-8000-000000000001'),('c1000000-0000-4000-8000-000000000002'),('c1000000-0000-4000-8000-000000000003');
insert into public.platform_admins(user_id,role,active) values ('c1000000-0000-4000-8000-000000000001','admin',true),('c1000000-0000-4000-8000-000000000002','operator',true);
insert into public.commerce_products(id,slug,name,collection,updated_at) values
 ('c2000000-0000-4000-8000-000000000001','qs-edit-fixture','Fixture','drive','2020-01-01'),
 ('c2000000-0000-4000-8000-000000000002','qs-edit-other','Other','drive','2020-01-01');
insert into public.commerce_product_qa(product_id,content_approval,exact_sku_verified,price_approval,economics_approval,final_decision) values
 ('c2000000-0000-4000-8000-000000000001',true,true,true,true,'ready');
insert into public.commerce_variants(id,product_id,sku,currency) values ('c3000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000002','OTHER','NGN');
set local role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000003',true);
do $$ begin
 perform public.commerce_edit_product_draft('c2000000-0000-4000-8000-000000000001','2020-01-01','Name','Headline','Description');
 raise exception 'ordinary caller allowed';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000002',true);
do $$ declare p uuid := 'c2000000-0000-4000-8000-000000000001'; begin
 perform public.commerce_edit_product_draft(p,'2020-01-01','Changed name','Headline','Description');
 begin perform public.commerce_edit_product_draft(p,'2020-01-01','Stale','Headline','Description'); raise exception 'stale edit accepted'; exception when serialization_failure then null; end;
 begin perform public.commerce_save_private_variant(p,now(),'c3000000-0000-4000-8000-000000000001','OTHER','NGN',100,true); raise exception 'cross-product variant accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.commerce_save_private_variant(p,now(),null,'BAD','NGN',null,true); raise exception 'unpriced active variant accepted'; exception when invalid_parameter_value then null; end;
 perform public.commerce_save_private_variant(p,now(),null,'EDIT-SKU','NGN',100,true);
 begin perform public.commerce_review_private_product(p,now(),'content_approval',true,'synthetic evidence test'); raise exception 'operator reviewed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ declare p uuid := 'c2000000-0000-4000-8000-000000000001'; begin
 if not exists(select 1 from public.commerce_product_content where product_id=p and headline='Headline') then raise exception 'content not saved'; end if;
 if not exists(select 1 from public.commerce_product_qa where product_id=p and not content_approval and not exact_sku_verified and not price_approval and not economics_approval and final_decision='blocked') then raise exception 'stale QA not reset'; end if;
 if not exists(select 1 from public.commerce_variants where product_id=p and sku='EDIT-SKU' and status='active' and price_amount=100) then raise exception 'variant missing'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','c1000000-0000-4000-8000-000000000001',true);
do $$ declare p uuid := 'c2000000-0000-4000-8000-000000000001'; begin
 begin perform public.commerce_review_private_product(p,now(),'content_approval',true,'short'); raise exception 'empty evidence allowed'; exception when invalid_parameter_value then null; end;
 perform public.commerce_review_private_product(p,now(),'content_approval',true,'synthetic evidence reference');
 begin perform public.commerce_review_private_product(p,now(),'final_decision',true,'synthetic evidence reference'); raise exception 'incomplete final review allowed'; exception when check_violation then null; end;
 begin perform public.commerce_publish_reviewed_product(p,'2020-01-01'); raise exception 'stale publication allowed'; exception when serialization_failure then null; end;
 begin perform public.commerce_publish_reviewed_product(p,now()); raise exception 'incomplete publication allowed'; exception when check_violation then null; end;
end $$;
reset role;
do $$ declare p uuid := 'c2000000-0000-4000-8000-000000000001'; begin
 if not exists(select 1 from public.commerce_product_qa where product_id=p and content_approval and final_decision='blocked') then raise exception 'decision not persisted correctly'; end if;
 if not exists(select 1 from public.commerce_audit_events where action='product.qa.reviewed' and actor_user_id='c1000000-0000-4000-8000-000000000001' and resource_id=p::text and metadata->>'evidence_note'='synthetic evidence reference') then raise exception 'review audit missing'; end if;
 if exists(select 1 from public.commerce_products where id=p and publication_state='published') then raise exception 'private product exposed'; end if;
end $$;
-- Complete synthetic evidence and exercise the actual reviewed publication path.
insert into public.commerce_suppliers(id,name,status) values ('c4000000-0000-4000-8000-000000000001','Synthetic approved supplier','approved');
insert into public.commerce_supplier_products(supplier_id,variant_id,is_selected)
select 'c4000000-0000-4000-8000-000000000001',id,true from public.commerce_variants where sku='EDIT-SKU';
insert into public.commerce_product_media(product_id,asset_url,media_type,rights_status,publication_permission,verification_status,publication_status)
values ('c2000000-0000-4000-8000-000000000001','https://example.invalid/fixture.jpg','product','approved',true,'verified','published');
set local role authenticated;
do $$ declare p uuid := 'c2000000-0000-4000-8000-000000000001'; gate text; begin
 foreach gate in array array['sourcing_status','exact_sku_verified','sample_status','quality_result','functional_result','packaging_result','media_verification','economics_approval','shipping_terms_approval','returns_warranty_approval','price_approval','content_approval','final_decision'] loop
  perform public.commerce_review_private_product(p,now(),gate,true,'synthetic rollback-only evidence');
 end loop;
 if not public.commerce_product_ready_for_publication(p) then raise exception 'final review did not unlock publication'; end if;
 perform public.commerce_publish_reviewed_product(p,now());
 begin perform public.commerce_edit_product_draft(p,now(),'Unsafe','Headline','Description'); raise exception 'published edit allowed'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 if not exists(select 1 from public.commerce_catalog where slug='qs-edit-fixture' and sku='EDIT-SKU') then raise exception 'approved fixture not visible in catalog'; end if;
end $$;
reset role;
rollback;
