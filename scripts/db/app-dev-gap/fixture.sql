-- Synthetic-only, stable identifiers; no provider or customer data.
insert into auth.users(id) values
 ('a1510000-0000-4000-8000-000000000001'), ('a1510000-0000-4000-8000-000000000002');
insert into public.workspaces(id,name,slug,created_by) values
 ('a1510000-0000-4000-8000-000000000011','Rehearsal A','qs151-a','a1510000-0000-4000-8000-000000000001'),
 ('a1510000-0000-4000-8000-000000000012','Rehearsal B','qs151-b','a1510000-0000-4000-8000-000000000002');
-- Workspace creation must automatically create the two owner memberships.
-- Keep the trigger active; the generated memberships are captured in the archive.
do $qs_fixture$ begin
  if (select count(*) from public.workspace_members m join public.workspaces w
      on m.workspace_id=w.id and m.user_id=w.created_by
      where w.id in ('a1510000-0000-4000-8000-000000000011','a1510000-0000-4000-8000-000000000012')
      and m.role='owner') <> 2 then
    raise exception 'Expected automatic owner memberships';
  end if;
end; $qs_fixture$;
insert into public.customers(id,workspace_id,full_name) values
 ('a1510000-0000-4000-8000-000000000031','a1510000-0000-4000-8000-000000000011','Synthetic customer A'),
 ('a1510000-0000-4000-8000-000000000032','a1510000-0000-4000-8000-000000000012','Synthetic customer B');
insert into public.commerce_customers(id,auth_user_id,name) values
 ('a1510000-0000-4000-8000-000000000041','a1510000-0000-4000-8000-000000000001','Synthetic Shop customer');
insert into public.commerce_orders(id,customer_id,email,subtotal_amount,total_amount,currency,status)
values ('a1510000-0000-4000-8000-000000000051','a1510000-0000-4000-8000-000000000041','qs151@example.invalid',5000,5000,'USD','pending_payment');
insert into public.commerce_payments(id,order_id,provider,amount,currency,status,verified)
values ('a1510000-0000-4000-8000-000000000061','a1510000-0000-4000-8000-000000000051','stripe',5000,'USD','pending',false);
insert into public.commerce_fulfillments(id,order_id,source,status)
values ('a1510000-0000-4000-8000-000000000071','a1510000-0000-4000-8000-000000000051','supplier','required');
insert into public.commerce_refunds(id,order_id,payment_id,provider,provider_refund_id,amount,currency,status)
values ('a1510000-0000-4000-8000-000000000081','a1510000-0000-4000-8000-000000000051','a1510000-0000-4000-8000-000000000061','stripe','re_qs151_fixture',100,'USD','pending');
