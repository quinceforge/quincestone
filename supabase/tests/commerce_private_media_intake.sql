-- Synthetic metadata test only; storage HTTP delivery is a separate integration test.
begin;
insert into auth.users(id) values ('f1000000-0000-4000-8000-000000000001'),('f1000000-0000-4000-8000-000000000002');
insert into public.platform_admins(user_id,role,active) values ('f1000000-0000-4000-8000-000000000001','admin',true),('f1000000-0000-4000-8000-000000000002','operator',true);
insert into public.commerce_products(id,slug,name,collection) values ('f2000000-0000-4000-8000-000000000001','qs-media-fixture','Fixture','drive');
insert into storage.objects(bucket_id,name) values ('commerce-product-media-private','private/f2000000-0000-4000-8000-000000000001/f3000000-0000-4000-8000-000000000001.png');
set local role authenticated;
select set_config('request.jwt.claim.sub','f1000000-0000-4000-8000-000000000002',true);
do $$ declare p uuid:='f2000000-0000-4000-8000-000000000001'; m uuid:='f3000000-0000-4000-8000-000000000001'; begin
 begin perform public.commerce_record_private_media(p,now(),m,'private/foreign.png','product','Fixture'); raise exception 'foreign path accepted'; exception when invalid_parameter_value then null; end;
 begin
  perform public.commerce_record_private_media_batch(p,now(),'product','Fixture',jsonb_build_array(
   jsonb_build_object('id',m,'path','private/'||p||'/'||m||'.png'),
   jsonb_build_object('id','f3000000-0000-4000-8000-000000000002','path','private/missing.png')));
  raise exception 'invalid batch accepted';
 exception when invalid_parameter_value then null; end;
 -- The first insert and its audit must roll back when a later asset fails.
 perform public.commerce_record_private_media_batch(p,now(),'product','Fixture',
  jsonb_build_array(jsonb_build_object('id',m,'path','private/'||p||'/'||m||'.png')));
 begin perform public.commerce_review_private_media(p,now(),m,'approve','Synthetic evidence reference'); raise exception 'operator approved'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.commerce_product_media where id='f3000000-0000-4000-8000-000000000001' and rights_status='pending' and not publication_permission and publication_status='unpublished') then raise exception 'private media not correctly created'; end if;
 if not exists(select 1 from storage.buckets where id='commerce-product-media-private' and not public
  and file_size_limit=10485760 and allowed_mime_types=array['image/jpeg','image/png','image/webp','image/avif']) then
  raise exception 'private bucket configuration differs from the media contract';
 end if;
 if (select count(*) from public.commerce_audit_events where resource_id='f3000000-0000-4000-8000-000000000001'
  and action='product.media.uploaded') <> 1 then raise exception 'batch rollback or retry audit differs'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','f1000000-0000-4000-8000-000000000001',true);
do $$ declare p uuid:='f2000000-0000-4000-8000-000000000001'; m uuid:='f3000000-0000-4000-8000-000000000001'; begin
 begin perform public.commerce_review_private_media(p,now(),m,'approve','short'); raise exception 'missing evidence accepted'; exception when invalid_parameter_value then null; end;
 perform public.commerce_review_private_media(p,now(),m,'approve','Synthetic evidence reference');
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.commerce_product_media where id='f3000000-0000-4000-8000-000000000001' and rights_status='approved' and publication_permission and verification_status='verified') then raise exception 'review not saved'; end if;
 if not exists(select 1 from public.commerce_product_qa where product_id='f2000000-0000-4000-8000-000000000001' and media_verification='pending' and final_decision='blocked') then raise exception 'QA bypassed'; end if;
 if not exists(select 1 from public.commerce_audit_events where action='product.media.reviewed' and actor_user_id='f1000000-0000-4000-8000-000000000001') then raise exception 'missing audit'; end if;
end $$;
set local role anon;
do $$ begin
 if exists(select 1 from public.commerce_product_media where id='f3000000-0000-4000-8000-000000000001') then raise exception 'private product media exposed'; end if;
 if exists(select 1 from storage.objects where bucket_id='commerce-product-media-private') then raise exception 'private storage directly visible'; end if;
end $$;
reset role;
-- Valid private media is exposed through the catalog only after full approval.
insert into public.commerce_product_content(product_id,headline,short_description) values ('f2000000-0000-4000-8000-000000000001','Synthetic headline','Synthetic description');
insert into public.commerce_variants(id,product_id,sku,status,price_amount,currency) values ('f5000000-0000-4000-8000-000000000001','f2000000-0000-4000-8000-000000000001','QS-MEDIA-SKU','active',100,'NGN');
insert into public.commerce_suppliers(id,name,status) values ('f4000000-0000-4000-8000-000000000001','Synthetic supplier','approved');
insert into public.commerce_supplier_products(supplier_id,variant_id,is_selected) values ('f4000000-0000-4000-8000-000000000001','f5000000-0000-4000-8000-000000000001',true);
update public.commerce_product_qa set sourcing_status='verified',exact_sku_verified=true,sample_status='approved',quality_result='pass',functional_result='pass',packaging_result='pass',media_verification='approved',economics_approval=true,shipping_terms_approval=true,returns_warranty_approval=true,price_approval=true,content_approval=true,final_decision='ready' where product_id='f2000000-0000-4000-8000-000000000001';
-- Simulate a missing backing object with a temporary private catalog reference.
-- Storage protects its metadata against direct deletion; leave that guard and
-- the original object intact, and restore the synthetic reference by rollback.
savepoint missing_private_object;
update public.commerce_product_media
 set storage_path='private/f2000000-0000-4000-8000-000000000001/f3000000-0000-4000-8000-000000000001.webp'
 where id='f3000000-0000-4000-8000-000000000001';
set local role authenticated;
do $missing_private_object$ begin
 perform public.commerce_publish_reviewed_product('f2000000-0000-4000-8000-000000000001',now());
 raise exception 'missing private object allowed publication';
exception when check_violation then
 if sqlerrm <> 'Private media object missing' then raise; end if;
end $missing_private_object$;
reset role;
rollback to savepoint missing_private_object;
release savepoint missing_private_object;
set local role authenticated;
select public.commerce_publish_reviewed_product('f2000000-0000-4000-8000-000000000001',now());
-- Simulate a retry after a lost response using a version older than the published row.
select public.commerce_publish_reviewed_product('f2000000-0000-4000-8000-000000000001',now()-interval '1 second');
reset role;
do $$ begin
 if (select count(*) from public.commerce_audit_events where resource_id='f2000000-0000-4000-8000-000000000001'
  and action='product.published') <> 1 then raise exception 'retry duplicated the publication audit'; end if;
end $$;
set local role anon;
do $$ begin
 if not exists(select 1 from public.commerce_product_media where id='f3000000-0000-4000-8000-000000000001' and asset_url='/api/catalog-media/f3000000-0000-4000-8000-000000000001') then raise exception 'approved published media not readable'; end if;
 if exists(select 1 from storage.objects where bucket_id='commerce-product-media-private') then raise exception 'direct storage exposed'; end if;
end $$;
reset role;
set local role authenticated;
select public.commerce_review_private_media('f2000000-0000-4000-8000-000000000001',now(),
 'f3000000-0000-4000-8000-000000000001','restrict','Synthetic withdrawal evidence');
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.commerce_product_media where id='f3000000-0000-4000-8000-000000000001') then
  raise exception 'withdrawn media remains public';
 end if;
 if not exists(select 1 from public.commerce_catalog where slug='qs-media-fixture') then
  raise exception 'withdrawing media unexpectedly retired the product';
 end if;
end $$;
reset role;
rollback;
