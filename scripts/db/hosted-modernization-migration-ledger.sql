-- QS-MODERNIZATION 009: read-only migration ledger inspection for the 11
-- changed migration paths on PR #203 at 8e4bd0fe219a90592486e629954b536b1fc64e97.
-- Run on the explicitly identified target, alongside hosted-corporate-intake-preflight.sql.
-- This is NOT a complete repository migration inventory, schema equivalence proof,
-- permission to apply SQL, or permission to repair migration history.
-- NOT_RECORDED is expected before an authorized migration to a target lacking it.
-- Every historical alias needs content comparison and an independently accepted
-- reconciliation plan. Never infer equivalence from names or schema checks alone.
-- Do not blindly replay, rename, or repair recorded migrations.
--
-- Dev observation, 2026-12-27: five canonical versions and four historical aliases
-- matched the corresponding GitHub SQL byte-for-byte. The historical governed
-- decision and Corporate intake scripts did NOT match their canonical counterparts.
-- Revalidate those comparisons against the exact release SHA before any repair.
with expected(version, name, historical_version, historical_name) as (
  values
    ('20261206150000','revoke_unused_api_role_table_privileges','20261220030258','revoke_unused_api_role_table_privileges'),
    ('20261207020000','edge_intake_processing_state','20261220025547','edge_intake_processing_state'),
    ('20261207020100','edge_installation_rate_limits','20261220030212','edge_installation_rate_limits'),
    ('20261219121751','qs_build_007_workspace_member_read_contract',null,null),
    ('20261219130748','qs_build_007_customer_email_contract',null,null),
    ('20261220003700','edge_atomic_customer_intake','20261220030335','edge_atomic_customer_intake'),
    ('20261220024500','governed_human_review_decision','20261220030452','qs_governed_human_review_with_action_substrate'),
    ('20261220030522','edge_runtime_service_column_privileges',null,null),
    ('20261220060031','edge_actor_bound_app_receipt',null,null),
    ('20261221013942','harden_action_execution_retry_gate',null,null),
    ('20261226154308','corporate_intake_reconciliation','20261220122136','qs_edge_005_dev_invited_discovery_intake')
)
select e.version as canonical_version, e.name as canonical_name,
       c.name as recorded_canonical_name,
       h.version as recorded_historical_version, h.name as recorded_historical_name,
       case
         when c.version is not null and c.name is distinct from e.name then 'VERSION_NAME_MISMATCH'
         when h.version is not null and h.name is distinct from e.historical_name then 'VERSION_NAME_MISMATCH'
         when c.version is not null and h.version is not null then 'BOTH_PRESENT_REVIEW_REQUIRED'
         when c.version is not null then 'CANONICAL_VERSION_PRESENT'
         when h.version is not null then 'HISTORICAL_VERSION_PRESENT_REVIEW_REQUIRED'
         else 'NOT_RECORDED'
       end as status
from expected e
left join supabase_migrations.schema_migrations c on c.version=e.version
left join supabase_migrations.schema_migrations h on h.version=e.historical_version
order by e.version;
