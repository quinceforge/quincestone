begin;
do $$
begin
  if has_function_privilege('anon','public.shop_payment_processing_ready()','execute')
    or has_function_privilege('authenticated','public.shop_payment_processing_ready()','execute') then
    raise exception 'Checkout readiness is server-only';
  end if;
end $$;

set local role service_role;
do $$ begin
  if public.shop_payment_processing_ready() is not true then
    raise exception 'Reconciler missing or inaccessible';
  end if;
end $$;
reset role;

revoke execute on function public.process_stripe_webhook_event(jsonb) from service_role;
set local role service_role;
do $$ begin
  if public.shop_payment_processing_ready() is not false then
    raise exception 'Checkout allowed without reconciliation authority';
  end if;
end $$;
reset role;
grant execute on function public.process_stripe_webhook_event(jsonb) to service_role;
alter function public.process_stripe_webhook_event(jsonb) rename to qs_test_disabled_webhook;
set local role service_role;
do $$ begin
  if public.shop_payment_processing_ready() is not false then
    raise exception 'Checkout allowed without a reconciliation function';
  end if;
end $$;
rollback;
