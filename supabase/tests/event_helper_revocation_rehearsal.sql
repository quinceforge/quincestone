-- Rehearse least-privilege tightening without altering the canonical migrations.
-- The included suite starts a transaction and rolls back grants and fixtures.
\set ON_ERROR_STOP on
\set rehearse_event_helper_revoke true
\ir governed_human_review_decision.sql
