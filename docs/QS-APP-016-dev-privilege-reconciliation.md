# QS-APP-016 — Dev privilege reconciliation

Preserve #248 (application source anchor) and #249 (green source-derived forward/rollback/recovery rehearsal). This stacked audit changes no application source, migrations, test content, or hosted database.

## Ledger reconciliation
The read-only ledger contains 31 recorded migrations. Thirteen have byte-identical source counterparts (four exact versions, nine recorded under different versions). The remaining 18 contain 595 top-level statements. Diagnostic lexical comparison against 100 source files found 545 matching statements, preserving quoted and dollar-quoted literal contents, with 50 unmatched: 35 revocations, eight grants, three procedural blocks and four transaction/notification statements. This is diagnostic matching, not proof of equivalent order, effects, or full historical parity. No raw hosted SQL or data is committed.

## Effective access comparison
This audit compares 42 relations and three functions identified by the unmatched privileges, covering 306 rows: effective table privileges, column privileges, RLS policies, function execute access and definition fingerprints. It reproduces the source-derived 81-file baseline from #249 in a disposable Actions database and emits only metadata. The same read-only query runs separately on hosted Dev; no connection strings, credentials, or rows are used by CI. Compare both results before a hosted migration decision. The three procedural blocks require separate review.

All Vercel files explicitly exclude this audit branch. No history repair, hosted migration, merge or deployment is authorized. Independent acceptance and source-bound hosted backup/recovery proof remain mandatory.
