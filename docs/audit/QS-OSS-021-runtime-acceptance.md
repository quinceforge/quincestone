# QS-OSS-021 — Admin and Shop runtime acceptance register

Status: BLOCKED / NOT ACCEPTED. Draft PR #213 only.
No deployment or production promotion authorized.

## QS-ONE-017 verification scope

The baseline at `76f6d196c29d5be58e8c7aec85a6786463b9df01` passed all six workflows, including [Artemis Proof](https://github.com/quinceforge/quincestone/actions/runs/52292701226). The [database job](https://github.com/quinceforge/quincestone/actions/runs/52292701234) exercised four SQL files and one concurrency scenario. That evidence applies only to the baseline.

This candidate restores the missing regression fixtures from `e1e5d7308622034b2516d872e65ac88f34fa555b` without modifying the 89 migrations. Require all 21 SQL files (including the inventory query) and 12 concurrency scenarios on disposable local Supabase. Confirm that the Admin and Shop tests exercise the catalog, media, department and checkout boundaries. Recheck the exact candidate SHA and each workflow before review.

The browser matrix must include the Create private draft and Manage product links, private image preview, withdrawal after publication, and five department destinations. Check that old Companion and Home + Outdoor links redirect to Pet and Home. Test operator and admin with distinct identities. Keep private object storage inaccessible from the browser.

## Runtime evidence not established
- No exact-source Vercel preview was identified in the inspected deployment history.
- No authenticated browser session was available for viewport, keyboard, navigation or interaction testing.
- No proof of checkout through a complete synthetic payment/order/fulfillment flow in a hosted preview.
- No formal human approving review.

## Required protected-preview matrix
1. Admin: unauthorized user denied; operator allowed only permitted actions; admin-only commands denied to operator.
2. Product: create private draft, edit with version guard, preview private content, reject incomplete supplier/QA/media gates, publish only after all gates.
3. Shop: browse five departments, product variant and price, cart, guest checkout with synthetic Stripe fixtures, signed webhook, order and fulfillment state.
4. Negative: duplicate Stripe events, out-of-order refunds, tampered amount/currency, missing payment, checkout retry, RLS and cross-tenant access.
5. Responsive: 1440, 1280, 1024, 768, 430, 390 widths, keyboard focus, reduced motion and console errors.
6. Capture deployment ID, exact SHA, test logs, screenshots, role identities, review verdict.

## Release gate
Remain DRAFT. No merge, production deploy, hosted migration, real supplier order or live payment before independent review and owner approval.
