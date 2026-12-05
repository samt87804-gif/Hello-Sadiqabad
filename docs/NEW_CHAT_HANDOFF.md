# Latest checkpoint — Owner order workflow accepted; Orders UX enhancement planned

## Verified on 6 December 2026

- Owner confirmed all Test Business Awais Owner-side tests passed:
  - Both synthetic private payment screenshots displayed.
  - `QA-PH6-AWAIS-VERIFY-20261205` was Verified.
  - `QA-PH6-AWAIS-REJECT-20261205` was Rejected with a reason.
  - Verified order fulfilment advanced through Accepted → Processing → Ready → Out for Delivery → Completed.
- Super Admin Store Orders read-only interface and both private proof previews were separately accepted earlier.
- Latest pre-update docs checkpoint `af62c31010f4e40192a66a7cd7b90f895161b955` is verified: GitHub CI run `47560982599` succeeded; exact Pages production deployment `230d592d-a315-4d0d-8059-ceab876fda56` succeeded with canonical alias `https://hellosadiqabad.com`.
- This checkpoint records Owner manual acceptance; it does not mean the newly requested Orders table/modal/activity-history enhancement is implemented.
- Guest checkout frontend/server launch locks remain false. No paid plans or subscriptions were activated.

## Owner-approved Orders UX requirements — next planned implementation

1. Desktop/tablet Orders inbox must be a proper headed table with rows and clear columns: Order #, Customer, Order Date/Time, Items, Total, Payment Method, Payment Status, Fulfilment Status, Last Updated and Actions.
2. Every row has a View Order action opening an accessible popup/modal. On mobile it becomes a full-height or near-full-height sheet, with stacked sections, touch-friendly actions and no page-wide horizontal overflow.
3. Detail popup shows customer/delivery information, items and price snapshots, totals, payment method/status, private proof/reference, eligible actions and full activity timeline.
4. Timeline must show order creation, proof/reference submission, payment Verified/Rejected with rejection reason, every fulfilment transition, cancellation and other supported terminal events. Each entry shows authoritative server timestamp and verified actor; never guess unknown historic actors.
5. Use the existing append-only order audit/event source where possible. Inspect live schema, migrations, RPCs and event writers before implementation. Add only missing event coverage via narrow additive server-side/RLS-protected changes; no duplicate event system and no historic record rewrite.
6. Include search, separate payment/fulfilment filters, sorting, bounded pagination, proper loading/empty/error states, accessible keyboard/focus behavior and automated security/event tests.
7. Preserve Owner business scoping, Admin read-only mode, private proof security, payment/fulfilment separation and existing transition gates.

## Remaining Phase 6 gates before cleanup/final review

- [ ] Re-open Admin → Finance → Store Orders (Read-only) after Owner actions; confirm updated payment/fulfilment statuses and no mutation controls.
- [ ] Clean only the two exact synthetic QA orders, evidence/item rows, exact inactive test product and associated private R2 objects; verify zero leftovers.
- [ ] Final Phase 6 acceptance review. Preserve Test Business Awais, its Owner account and Basic plan.
- Guest checkout stays locked; four-business subscription/store test remains on hold until every gate passes and launch is explicitly approved.

## Work discipline

- The table/modal/activity-history UX is planned only; no application code or database schema was changed in this docs checkpoint.
- Before implementation, inspect current Owner/Admin components, order data projections, audit/event schema and writers, RPC permissions, migrations, RLS and tests.
- Update this handoff, active plan and roadmap after each meaningful implementation checkpoint.
