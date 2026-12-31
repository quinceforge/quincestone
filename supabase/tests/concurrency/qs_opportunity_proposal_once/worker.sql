begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"af610000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select public.qs_prepare_opportunity_proposal('af610000-0000-4000-8000-0000000000a1','af610000-0000-4000-8000-0000000000d1',2);
commit;
