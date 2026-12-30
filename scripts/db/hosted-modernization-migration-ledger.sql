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
-- 2026-12-29: the governed-review alias is exactly three tracked migrations
-- concatenated with two LF bytes between each file. Full-bundle equality is
-- additional source provenance, not permission to modify migration history.
-- 2026-12-30: Dev Corporate alias matches the archived, non-executable source
-- byte-for-byte (33565 bytes). This is NOT canonical candidate equivalence.
-- Expected SHA-256 values are of the exact UTF-8 migration files at 59241a7f9298613eb1dce02395e0eb01eee74fdf.
-- Only a single non-null recorded statement is comparable byte-for-byte; split
-- statements are deliberately UNVERIFIABLE rather than treated as a mismatch.
-- A content match is not proof of application or authority to repair history.
with expected(version, name, historical_version, historical_name, expected_sha256) as (
  values
    ('20261206150000','revoke_unused_api_role_table_privileges','20261220030258','revoke_unused_api_role_table_privileges','021f8022e9fb4addd83324b05c8fd43512fdd95adf9b0821cd5b1b8d5f83533f'),
    ('20261207020000','edge_intake_processing_state','20261220025547','edge_intake_processing_state','d84a8d12f707e9cf9050b0f16edca9afe63e36344366bf986a8d752c7ed1f2e0'),
    ('20261207020100','edge_installation_rate_limits','20261220030212','edge_installation_rate_limits','7f9ab1f26a719a95f0945e65be804b8f4cd9d0298b1dfdbbe85951f7ac0534e9'),
    ('20261219121751','qs_build_007_workspace_member_read_contract',null,null,'21ecd171240428a10e94ff343707afb5f502c5bcbc59a1d652ca97660cdf7346'),
    ('20261219130748','qs_build_007_customer_email_contract',null,null,'80285aad26782ed57b6bad6f7cd5ab6694d93bdaed50fc2f53b4e9053fef5c58'),
    ('20261220003700','edge_atomic_customer_intake','20261220030335','edge_atomic_customer_intake','78cfd517bce9dd6822b853194c2a11eca562a371714011dccbebc3a5ed4728cb'),
    ('20261220024500','governed_human_review_decision','20261220030452','qs_governed_human_review_with_action_substrate','a8b7dbe0d9769402b65fb22742dc9e70c5c635dca0fd0ea3b8ea364f1aaf2817'),
    ('20261220030522','edge_runtime_service_column_privileges',null,null,'477b561e960d4399a91c487ae229ba10351498d512d4b806a6d01244e5f60f76'),
    ('20261220060031','edge_actor_bound_app_receipt',null,null,'0f1375ff4dbf697ba70dbeb421686a145efac531d0092e531a3f80196d60ac70'),
    ('20261221013942','harden_action_execution_retry_gate',null,null,'21adf558ec3f54f78def43333fca0741b9e51db81ae822aa28a16a1f50af81a2'),
    ('20261226154308','corporate_intake_reconciliation','20261220122136','qs_edge_005_dev_invited_discovery_intake','3facb451414783173bfe836de4cb4c996c6468ce8004cd63c90b76a595fcff7b')
), bundle_expected as (
  select '7859df3d614f4e42b9f13935f68bd88190116a20b60b4bb943ee3129273bf760'::text as digest
), corporate_archive_expected as (
  select 'a30760f5df3bc74de331ab6ddccffe1441dcaf3c19f0639a4016381b9c58a13e'::text as digest
)
select e.version as canonical_version, e.name as canonical_name,
       c.name as recorded_canonical_name,
       h.version as recorded_historical_version, h.name as recorded_historical_name,
       e.expected_sha256,
       cardinality(c.statements) as canonical_statement_count,
       cardinality(h.statements) as historical_statement_count,
       case when cardinality(c.statements)=1 then encode(sha256(convert_to(c.statements[1],'UTF8')),'hex') end as canonical_sha256,
       case when cardinality(h.statements)=1 then encode(sha256(convert_to(h.statements[1],'UTF8')),'hex') end as historical_sha256,
       case when c.version is null then 'NOT_RECORDED'
            when cardinality(c.statements) is distinct from 1 or c.statements[1] is null then 'UNVERIFIABLE'
            when encode(sha256(convert_to(c.statements[1],'UTF8')),'hex')=e.expected_sha256 then 'BYTE_MATCH'
            else 'BYTE_MISMATCH' end as canonical_content_status,
       case when h.version is null then 'NOT_RECORDED'
            when cardinality(h.statements) is distinct from 1 or h.statements[1] is null then 'UNVERIFIABLE'
            when encode(sha256(convert_to(h.statements[1],'UTF8')),'hex')=e.expected_sha256 then 'BYTE_MATCH'
            else 'BYTE_MISMATCH' end as historical_content_status,
       -- A suffix match alone does not certify the prefix; full-bundle provenance
       -- is reported separately and checked against tracked source bytes in CI.
       case when e.version <> '20261220024500' then 'NOT_APPLICABLE'
            when h.version is null then 'NOT_RECORDED'
            when cardinality(h.statements) is distinct from 1 or h.statements[1] is null then 'UNVERIFIABLE'
            when octet_length(h.statements[1]) < 7598 then 'SUFFIX_MISMATCH'
            when encode(sha256(substring(convert_to(h.statements[1],'UTF8') from octet_length(h.statements[1])-7598+1)),'hex')=e.expected_sha256 then 'CANONICAL_SUFFIX_MATCH'
            else 'SUFFIX_MISMATCH' end as governed_review_suffix_status,
       case when e.version <> '20261220024500' then 'NOT_APPLICABLE'
            when h.version is null then 'NOT_RECORDED'
            when cardinality(h.statements) is distinct from 1 or h.statements[1] is null then 'UNVERIFIABLE'
            when h.name is distinct from e.historical_name then 'VERSION_NAME_MISMATCH'
            when encode(sha256(convert_to(h.statements[1],'UTF8')),'hex')=b.digest then 'CANONICAL_BUNDLE_MATCH'
            else 'BUNDLE_MISMATCH' end as governed_review_bundle_status,
       case when e.version <> '20261226154308' then 'NOT_APPLICABLE'
            when h.version is null then 'NOT_RECORDED'
            when cardinality(h.statements) is distinct from 1 or h.statements[1] is null then 'UNVERIFIABLE'
            when h.name is distinct from e.historical_name then 'VERSION_NAME_MISMATCH'
            when encode(sha256(convert_to(h.statements[1],'UTF8')),'hex')=ca.digest then 'DEV_ARCHIVE_MATCH_NOT_CANONICAL'
            else 'DEV_ARCHIVE_MISMATCH' end as corporate_archive_status,
       case
         when c.version is not null and c.name is distinct from e.name then 'VERSION_NAME_MISMATCH'
         when h.version is not null and h.name is distinct from e.historical_name then 'VERSION_NAME_MISMATCH'
         when c.version is not null and h.version is not null then 'BOTH_PRESENT_REVIEW_REQUIRED'
         when c.version is not null then 'CANONICAL_VERSION_PRESENT'
         when h.version is not null then 'HISTORICAL_VERSION_PRESENT_REVIEW_REQUIRED'
         else 'NOT_RECORDED'
       end as status
from expected e cross join bundle_expected b cross join corporate_archive_expected ca
left join supabase_migrations.schema_migrations c on c.version=e.version
left join supabase_migrations.schema_migrations h on h.version=e.historical_version
order by e.version;
