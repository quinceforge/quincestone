-- Reconcile the direct-write boundary from PR #178 without changing authority,
-- MFA enrollment requirements, audit RPCs, existing evidence or identity deletion.
-- Caller-bound SECURITY DEFINER commands remain the only application append path.
-- A service-role key bypasses RLS; do not let implicit or legacy API grants bypass
-- the audit command boundary. Preserve any existing service-role SELECT grants.
revoke all privileges on table public.platform_audit_events
  from public, anon, authenticated;
revoke insert, update, delete, truncate, references, trigger, maintain
  on table public.platform_audit_events from service_role;

-- Table REVOKE does not remove independent per-column grants. Include every
-- extant column (including any hosted drift) and preserve service-role reads.
do $$
declare
  column_list text;
begin
  select string_agg(format('%I', attname), ', ' order by attnum)
    into column_list
    from pg_attribute
    where attrelid = 'public.platform_audit_events'::regclass
      and attnum > 0 and not attisdropped;
  execute format(
    'revoke all privileges (%s) on table public.platform_audit_events from public, anon, authenticated',
    column_list
  );
  execute format(
    'revoke insert (%s), update (%s), references (%s) on table public.platform_audit_events from service_role',
    column_list, column_list, column_list
  );
end $$;

-- Intentionally retain the original actor FK (ON DELETE SET NULL) and owner
-- maintenance behavior. Stronger immutable retention and role-governance
-- policies require separate privacy/recovery/identity lifecycle acceptance.
