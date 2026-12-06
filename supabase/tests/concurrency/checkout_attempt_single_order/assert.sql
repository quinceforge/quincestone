do $$
declare n int;
begin
  select count(*) into n from public.commerce_orders where checkout_attempt_id = 'c0ffee00-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'expected 1 order for the checkout attempt, found %', n; end if;
end $$;
