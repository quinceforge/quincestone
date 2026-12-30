do $$
declare
 ws constant uuid := 'e6100000-0000-4000-8000-0000000000a1';
 cid uuid;
begin
 select id into strict cid from public.customers where workspace_id = ws
   and email = 'atomic-concurrent@example.invalid' and full_name = 'Original Customer';
 if (select count(*) from public.customers where workspace_id = ws) <> 1 then
   raise exception 'concurrent provisioning created duplicate customers';
 end if;
 if (select count(*) from edge_conc_customer.receipts where phase = 'shared') <> 8
    or (select count(*) from edge_conc_customer.receipts where phase = 'shared' and not duplicate) <> 1
    or (select count(distinct interaction_id) from edge_conc_customer.receipts where phase = 'shared') <> 1
    or (select count(*) from edge_conc_customer.receipts where phase = 'distinct' and not duplicate) <> 8
    or (select count(distinct interaction_id) from edge_conc_customer.receipts where phase = 'distinct') <> 8
    or exists (select 1 from edge_conc_customer.receipts where customer_id <> cid or state <> 'received') then
   raise exception 'concurrent atomic receipts lost, duplicated or bound to the wrong customer';
 end if;
 if (select count(*) from public.interactions where workspace_id = ws and customer_id = cid) <> 9
    or (select count(*) from public.interactions where workspace_id = ws) <> 9
    or (select count(*) from private.edge_intake_jobs j join public.interactions i on i.id = j.interaction_id
        where i.workspace_id = ws and j.state = 'received') <> 9 then
   raise exception 'expected nine durable receipts and nine jobs for one customer';
 end if;
end $$;
