-- Entirely synthetic. Keep pre-existing checkout and Account links across the transition.
-- Use the two identifiers asserted by commerce_canonical_departments.sql.
do $fixture$
declare
  customer uuid; product uuid; variant uuid; supplier uuid; purchase uuid;
  reviewer constant uuid := 'f2000000-0000-4000-8000-000000000001';
  shopper constant uuid := 'f2000000-0000-4000-8000-000000000002';
begin
  -- A customer can separately hold a platform role. A second customer has none.
  insert into auth.users(id) values (reviewer), (shopper);
  insert into public.platform_admins(user_id,role,active) values (reviewer,'admin',true);
  insert into public.platform_audit_events(actor_user_id,action,resource_type,metadata) values
    (null,'qs020.system','fixture','{"source":"system"}'),
    (reviewer,'qs020.review','fixture','{"source":"reviewer"}');
  insert into commerce_customers(name,auth_user_id) values ('QS020 reviewer',reviewer);
  insert into commerce_customers(name,auth_user_id) values ('QS019 fixture',shopper) returning id into customer;
  insert into commerce_products(slug,name,collection) values
    ('pet-grooming-vacuum-system','Legacy pet','companion') returning id into product;
  insert into commerce_products(slug,name,collection) values
    ('smart-bird-feeder-camera','Legacy home','home-outdoor'),('qs019-drive','Control','drive');
  insert into commerce_product_qa(product_id) values (product);
  insert into commerce_variants(product_id,sku,price_amount) values(product,'QS019-PET',500) returning id into variant;
  insert into commerce_product_media(product_id,variant_id,asset_url,media_type)
    values(product,variant,'https://example.invalid/ci.png','product');
  insert into commerce_suppliers(name) values ('QS019 supplier fixture') returning id into supplier;
  insert into commerce_supplier_products(supplier_id,variant_id,supplier_sku) values(supplier,variant,'QS019-S');
  insert into account_saved_products(customer_id,product_id) values(customer,product);
  insert into commerce_orders(customer_id,email,billing_address,shipping_address,subtotal_amount,total_amount,currency,status)
    values(customer,'ci@example.invalid','{}','{}',500,500,'USD','fulfillment_required') returning id into purchase;
  insert into commerce_order_items(order_id,variant_id,sku,product_name,quantity,unit_price_amount,line_total_amount)
    values(purchase,variant,'QS019-PET','Legacy pet',1,500,500);
  insert into commerce_payments(order_id,amount,currency,status,verified) values(purchase,500,'USD','succeeded',true);
  insert into commerce_fulfillments(order_id) values(purchase);
end
$fixture$;
