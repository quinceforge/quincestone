# QS-APP-011 — Financial intelligence

Source implementation only; no live financial services, payment rail or accounting certification.

- Owners/admins record actual expense evidence in supported currencies USD, NGN, GBP and EUR. A different current owner/admin approves or rejects it. Approved costs may be manually marked externally settled by a different actor with a date and evidence reference, or voided while unpaid. No funds move, no bank verification is inferred. Voiding preserves the original review metadata; settled records cannot be silently reversed.
- Project budget versions are append-only, exact-version guarded, and assigned to canonical workspace projects. Budget remaining is budget minus approved/recorded cost, not profit.
- The financial report aggregates **all** matching records server-side by currency, using decimal strings to preserve precision. Open pipeline estimates, accepted offers, draft invoice allocations, approved costs, manually settled expenses and current budgets are distinct metrics. No cross-currency summation or implied exchange rates.
- The next 90 days shows dated draft invoice allocations and approved unpaid cost due dates. It is planning, not actual cash forecasting or a bank balance. CRM-linked customer history uses canonical opportunities and accepted offers; currency is not silently converted.
- Pending review and overdue approved-cost counts are persistent operational attention indicators, not external notification dispatch.
- Sandbox receipts and fixed-price Shop purchases are excluded from business revenue. Live QDE receivables and revenue are explicitly unavailable until separately qualified. No fabricated zero or actual profitability.

Financial records are owner/admin-only, RLS constrained, same-tenant project bound, transactional, idempotent and audited via canonical events. No direct authenticated writes. `QUINCESTONE_BUSINESS_FINANCE_ENABLED=true` is a server-side App flag; leave false until exact CI, migration review and authorized Dev acceptance. Existing project and QDE migrations are prerequisites. Independent review and production release approval remain mandatory.
