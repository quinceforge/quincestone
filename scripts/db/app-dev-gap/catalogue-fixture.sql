-- Disposable CI-only fixtures, not a catalogue seed or supplier data.
insert into public.commerce_products(id,slug,name,collection) values
 ('a1660000-0000-4000-8000-000000000001','pet-grooming-vacuum-system','Synthetic legacy pet','companion'),
 ('a1660000-0000-4000-8000-000000000002','smart-bird-feeder-camera','Synthetic legacy home','home-outdoor');
insert into public.commerce_variants(id,product_id,sku,price_amount,status) values
 ('a1660000-0000-4000-8000-000000000011','a1660000-0000-4000-8000-000000000001','QS166-SYNTHETIC-PET',1000,'active'),
 ('a1660000-0000-4000-8000-000000000012','a1660000-0000-4000-8000-000000000002','QS166-SYNTHETIC-HOME',2000,'active');
insert into public.commerce_product_media(id,product_id,variant_id,asset_url,media_type,rights_status,publication_permission) values
 ('a1660000-0000-4000-8000-000000000021','a1660000-0000-4000-8000-000000000001','a1660000-0000-4000-8000-000000000011','https://example.invalid/synthetic-approved.png','product','approved',true),
 ('a1660000-0000-4000-8000-000000000022','a1660000-0000-4000-8000-000000000002','a1660000-0000-4000-8000-000000000012','https://example.invalid/synthetic-pending.png','product','pending',false);
