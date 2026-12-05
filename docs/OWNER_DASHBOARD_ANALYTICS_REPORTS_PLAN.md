# Owner Dashboard, Analytics & Reports — Implementation Plan

**Status:** Increment 1 committed to main and deployed to the canonical production alias on 6 December 2026. GitHub CI passed (run 47572692597); Cloudflare Pages deployment 901acb82-74dc-46a7-98a7-c2b402d4592a succeeded. Owner desktop/mobile manual acceptance is pending. This plan does not authorize checkout launch, subscription activation, payment gateway integration, or changes to plan pricing.

## 1. Goal

Replace the basic Owner Portal landing dashboard with a useful, responsive business workspace that helps Owners understand public listing performance and quickly manage store activity, payments, orders, customers, reviews, inquiries and reports.

The dashboard must use verified existing records and server-authorized data. It must never label order value as collected revenue, infer customer lifetime value from a small sample, or present partial-page counts as all-time totals.

## 2. Data and plan boundaries

- Reuse the existing public.owner_dashboard_stats / fetchOwnerDashboardStats analytics source; do not create duplicate analytics counters or event tables.
- Reuse the existing authenticated, business-scoped fetchOwnerStoreOrders / owner_query_store_orders path for recent Owner orders. Never fetch another Owner's business data.
- Subscription Finance history (/owner/payments) remains distinct from store-order payment evidence and cash collection (/owner/orders). The dashboard labels these separately.
- Increment 1 shows the **latest five orders only**. Payment status counts and Premium buyer counts are explicitly labelled as a latest-five snapshot; they are not all-time reporting.
- “Verified / cash received” is a status count, not a monetary total. total_pkr is order value and must not be called income, profit, settled revenue or cash received.
- Customer insights use the existing Premium analytics_full entitlement. Basic Owners continue to see customer details within their own order detail but do not receive Premium customer analytics. No new plan flag or subscription change is introduced in increment 1.
- Customer phone/address stay inside authenticated Owner order workflows. CSV export intentionally excludes phone and delivery address. Never place private customer data in analytics events, URLs, public APIs, or offline cache.
- Admin inspection remains read-only. This increment does not add Admin mutation access or change existing authorization/RLS.
- No checkout lock, store payment configuration, plan status, business record, or subscription is changed by this dashboard task.

## 3. Increment 1 — dashboard overview and useful reports

### Dashboard workspace
- [x] Replace the old landing layout with a responsive overview header showing the active business, publication state, effective plan and plan expiry countdown.
- [x] Add 7/30/90-day reporting controls tied to the existing analytics query.
- [x] Add KPI cards for profile views, phone calls, WhatsApp clicks, directions and shares.
- [x] Add a dedicated responsive SVG trend chart with axis labels, grid lines, date labels, legend, totals and a subtle area fill.
- [x] Add a business-profile health checklist with direct links to the relevant edit step.
- [x] Add action-centre counts for new inquiries, unanswered reviews and active offers.
- [x] Add quick access to Edit Listing, Products, Store Payment Setup, Store Orders, Analytics, Reviews and Plan & Benefits.
- [x] Preserve the no-business onboarding state and existing Owner shell/navigation.

### Store, payment and customer snapshot
- [x] Fetch only the latest five orders through the existing business-scoped Owner query; clear previous-business rows immediately when the active business changes.
- [x] Display recent order number, customer name, PKT date/time, order total, payment status and fulfilment status.
- [x] Add a payment-status snapshot for those latest five orders, distinguishing verified/cash-received, awaiting verification, COD cash due, rejected and open fulfilment.
- [x] Explicitly disclose that the snapshot covers the latest five orders and that order value is not cash received.
- [x] Show Premium customer insight counts only from the same latest-five sample. Basic receives a clear Premium entitlement explanation, not fabricated or hidden customer records.
- [x] Provide links to Store Orders and separate Owner subscription payment history.

### Reports and exports
- [x] Export the selected 7/30/90-day business engagement report as UTF-8 CSV with dated daily metrics and summary totals.
- [x] Export a latest-five-orders CSV with order number, UTC timestamp, customer name, item count, order total, payment method/status and fulfilment status.
- [x] Exclude customer phone and delivery address from exports.
- [x] Escape CSV cells and neutralize formula-leading text to reduce spreadsheet formula-injection risk.
- [x] Add automated tests for date-series/totals, UTF-8 BOM, CSV quoting, formula neutralization and private phone/address exclusion.

### Verification still required
- [x] GitHub CI passed TypeScript, automated tests, production build and Edge Function checks for app commit e91a949343a9066de43ab4e1dc639ace0f3bc3ba (run 47572692597).
- [x] Exact-commit Cloudflare Pages deployment succeeded (901acb82-74dc-46a7-98a7-c2b402d4592a) and assigned the canonical alias https://hellosadiqabad.com. Authenticated browser behavior still requires Owner manual acceptance.
- [ ] Owner must manually test Basic and Premium plan views, no-order/empty/error states, 7/30/90 ranges, chart readability, CSV downloads, recent orders/payment snapshot and multi-business switching.
- [ ] Verify narrow mobile layout, tablet and desktop layout, no clipped content or page-wide horizontal scrolling.
- [ ] Verify Admin remains read-only and no Owner data appears across businesses.

## 4. Increment 2 — complete store reporting (planned; separate implementation gate)

- [ ] Inspect live order/evidence schema, current migrations, RLS, RPC grants and plan features before design.
- [ ] Add a narrow owner-authorized aggregate report RPC only if current sources cannot provide accurate full-range aggregates.
- [ ] Provide date-range order counts and order-value trends with explicit definitions.
- [ ] Separate electronic payments verified, COD cash received, COD cash due, pending verification and rejected amounts. Do not call uncollected COD or unverified orders revenue.
- [ ] Add payment-method mix, fulfilment funnel and cancellation/refusal metrics only where stored records support them.
- [ ] Use bounded daily series and server-side aggregation; do not load an unbounded order history into the browser.
- [ ] Add full-range report export with filters and clear PKT/UTC labels.
- [ ] Test cross-business denial, non-Owner denial, plan entitlement enforcement, timezone boundaries, pagination and aggregate correctness with rollback-only synthetic fixtures.

## 5. Increment 3 — customer insights and Admin read-only dashboard (planned)

- [ ] Confirm the exact customer feature entitlement from the approved plan matrix before implementing a customer directory or customer-level records.
- [ ] If approved, derive customer identity only from validated order phone records with normalization and duplicate-handling rules; do not invent customer accounts.
- [ ] Add repeat-customer and order-frequency metrics only with a defined date window and minimum data.
- [ ] Never expose phone/address in public analytics or CSV by default; any Owner customer record view must remain business-scoped and permission checked.
- [ ] Extend Admin's existing business-inspection mode read-only if requested; preserve the distinction between Owner and Admin actions.
- [ ] Add retention/privacy review before any CRM-style history, segmentation, marketing or export features.

## 6. Manual acceptance checklist

1. Login as a Basic Owner and verify overview, 7/30/90 controls, engagement chart, profile health, inquiry/review/offer counters, recent orders, payment snapshot and Premium customer-feature notice.
2. Login as a Premium Owner and verify the customer insight snapshot is shown only for the Premium effective plan.
3. Switch between two businesses and confirm the previous business's orders disappear immediately; no cross-business rows remain after loading.
4. Test a business with no store orders and a temporary network/RPC failure; the UI must distinguish empty from unavailable.
5. Download the engagement CSV and confirm selected period, daily rows, totals and PKT generation timestamp.
6. Download latest-five-orders CSV and confirm phone/address are absent and spreadsheet formulas are neutralized.
7. Verify recent order/payment counts are clearly marked latest-five, not all-time, and no order total is labelled as collected income.
8. Repeat on narrow mobile, tablet and desktop. Confirm responsive layout, readable chart, usable controls and no horizontal page overflow.
9. Confirm Admin read-only inspection still has no payment/fulfilment mutation controls.
10. Report manual results; do not mark Owner acceptance complete before Owner confirmation.

## 7. Out of scope

- Guest checkout launch, payment gateway automation, refunds, chargebacks, subscriptions, plan pricing or plan activation.
- Inventory/stock deduction, overselling controls, profit accounting, expense ledgers, tax accounting or bookkeeping.
- Full CRM, marketing automation, customer messaging campaigns or customer account creation.
- Admin mutation controls or changes to existing RLS/authentication.
