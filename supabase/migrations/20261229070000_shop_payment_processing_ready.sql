-- Read-only prerequisite for creating a Stripe session. No customer or event data.
create or replace function public.shop_payment_processing_ready()
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select coalesce(
    current_user = 'service_role'
    and to_regclass('public.commerce_stripe_events') is not null
    and has_function_privilege(current_user, to_regprocedure('public.process_stripe_webhook_event(jsonb)'), 'execute')
    and not has_function_privilege('anon', to_regprocedure('public.process_stripe_webhook_event(jsonb)'), 'execute')
    and not has_function_privilege('authenticated', to_regprocedure('public.process_stripe_webhook_event(jsonb)'), 'execute'),
    false
  );
$$;
revoke all on function public.shop_payment_processing_ready() from public, anon, authenticated;
grant execute on function public.shop_payment_processing_ready() to service_role;
