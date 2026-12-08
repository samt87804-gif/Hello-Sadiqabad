## Owner Store Notifications & Reminders — acceptance checkpoint — 8 December 2026

- [x] Owner confirmed all nine supplied manual checks passed: inbox compatibility, default-on preferences, persistence after refresh, per-business isolation, bilingual labels, read/unread actions and mobile layout.
- [ ] Supplementary link-target and no-outbound-customer-message/Guest-Checkout-lock checks remain pending.
- Implementation, CI and exact Pages deployment evidence is maintained in `docs/OWNER_STORE_NOTIFICATIONS_PLAN.md`.

---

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

### Increment 3A — Customer Book recorded order-history indicators — 8 December 2026

- [~] Reuse the existing Premium-only Customer Book and server-returned `order_count`; do not add a duplicate customer directory, customer table, analytics counter or plan entitlement.
- [~] Saved customer cards distinguish No linked orders, First recorded order and Repeat customer (2+ linked orders). “First recorded” is intentionally not described as a customer's first-ever purchase.
- [~] The count is all non-deleted orders linked to that customer in the selected business, including unpaid/cancelled orders. It is an order-history count, not paid/delivered spending, loyalty, VIP or lifetime value.
- [x] Existing guest/order insert synchronization and Customer Book list RPC were inspected: identity is matched by normalized Pakistani phone within a business; list results are checked against active Owner/business ownership and linked customer ID. No database migration or live data change was needed.
- [~] Automated helper tests cover zero, one, repeat and invalid counts; source-contract regression coverage checks business scoping and the linked non-deleted order count. Cloudflare Pages deployment for application commit `012e26b546e084b76d2aeae6aa1bacdd48c1e32f` succeeded (deployment `1a29d491-98b5-42ea-9f25-f16c63be15ee`); the follow-up canonical-alias deployment `3f14491b-16cf-430d-a553-6811106e2cd3` also succeeded. GitHub CI for the final combined code/test tree is pending; run `47900025948` is still queued for the earlier helper-only commit and is not counted as a pass.
- [x] Owner confirmed all six Customer Book manual tests passed on 8 December 2026: first recorded order, repeat customer, linked-order count, multi-business isolation and responsive mobile labels.
- This small UI increment does not complete the broader Increment 3 date-window repeat metrics, configurable CRM segments, Admin read-only dashboard extension or privacy review for advanced CRM features.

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
- Inventory/stock deduction, overselling controls, full profit/loss accounting, tax accounting or double-entry bookkeeping. A simple Owner expense register is included.
- Full CRM, marketing automation, customer messaging campaigns or customer account creation.
- Admin mutation controls or changes to existing RLS/authentication.


## Increment 2 — Period KPI cards, financial reporting and Owner CRUD — 6 December 2026

**Implementation state:** Source implementation and six live database migrations are committed to GitHub main. Exact-commit CI passed, Cloudflare Pages deployment is verified, and the Owner confirmed all 12 desktop/tablet/mobile manual acceptance tests passed on 6 December 2026.

### Dashboard periods, KPI cards and reporting definitions

- [x] Add Today, 7D, 30D and 90D reporting controls. All ranges use inclusive Pakistan local calendar dates.
- [x] Add selected-period totals and separate Today values for Collected Sales, Orders Created and Expenses.
- [x] Add engagement cards for Profile Views, Phone Calls, WhatsApp Clicks, Directions, Shares and Total Interactions.
- [x] Total Interactions is exactly Calls + WhatsApp + Directions + Shares; Profile Views are intentionally excluded.
- [x] Add current Active Customers count and direct quick actions for Add Order, Customers and Expenses.
- [x] Collected Sales includes only orders whose payment is Verified or Cash Received and whose paid_at date falls in the selected PKT window. Pending proof, rejected proof and Cash Due are excluded.
- [x] Orders Created are counted by created_at in the selected PKT window, regardless of payment status.
- [x] Expenses are counted by Owner-entered expense_date in the selected PKT window.
- [x] Open Cash Due is displayed separately and is not treated as collected sales.
- [x] Add a responsive daily collected-sales vs expenses chart and a financial CSV export. CSV includes period and Today totals, daily Sales/Orders/Expenses, cash due and generation time in PKT; it contains no customer contact/address fields.
- [x] Existing engagement CSV remains available for the selected period; no synthetic/sample analytics are added.

### Owner Customer Book, Expenses and manual Order CRUD

- [x] Add a private business-scoped Customer Book with create, search, edit and soft-archive. Search accepts customer name and Pakistani mobile in local or normalized format.
- [x] Customer fields: name, normalized Pakistani mobile, optional email, address, area and private notes. Active mobile uniqueness is per business.
- [x] Existing/guest order contacts sync into the private customer book. Archiving a customer preserves all historical order links and audit records.
- [x] Add a private business-scoped Expense Register with create, search, edit and soft-archive. Fields include PKT date, category, description, amount and notes.
- [x] Expense categories: Inventory/Stock, Rent, Utilities, Salaries, Transport, Marketing, Maintenance, Packaging and Other.
- [x] Add Owner manual cash-order creation using saved customers, active catalogue products, required active product options and valid delivery areas. Server recalculates all product/variant prices and totals.
- [x] New manual orders always begin as Cash Due. The server rejects any attempt to mark cash received at order creation; cash receipt is recorded only through the existing completed-order cash-receipt action.
- [x] Only Owner-created owner_manual orders can be edited or archived. Guest/customer-submitted orders are not editable/archivable through these Owner CRUD RPCs.
- [x] Manual order edit/archive is server-locked after payment proof exists, payment has been received, or fulfilment has started. Delete means soft archive; immutable audit history and evidence are preserved.
- [x] All customer/expense/order actions are business-scoped and authenticated. Private customer and expense tables have RLS enabled and no direct authenticated table grants; access is through guarded RPCs.
- [x] Admin Store Orders remains read-only. No plan entitlements, subscriptions, guest checkout launch flags, payment gateways or inventory/stock rules were changed.

### Live migrations and database verification

- [x] Applied live migrations:
  - 20261205215929_owner_business_management_center
  - 20261205220018_owner_manual_order_identity_fix
  - 20261205220042_owner_order_edit_audit_snapshot
  - 20261205220659_owner_financial_series_order_count_fix
  - 20261205221646_owner_manual_order_cash_due_guard
  - 20261205222011_owner_manual_order_crud_source_guard
- [x] Rollback-only authenticated Owner tests passed for Today summary, customer create/search/update/archive, expense create/list/search/update/archive, manual order create/edit, server-side item pricing, fulfilment progression, cash receipt after completion, financial aggregation and soft archive.
- [x] Server rejected p_mark_paid=true during manual order creation.
- [x] Server rejected edit/archive attempts against a synthetic guest order. Cross-business dashboard access was denied.
- [x] Direct authenticated reads of private customer records remain denied. All synthetic product/customer/expense/order rows were rolled back; post-test fixture counts are zero.
- [x] Supabase Security Advisor showed no new public SECURITY DEFINER warning for these RPC wrappers. Its existing informational RLS-enabled/no-policy findings include private tables with direct table privileges withheld; existing unrelated project warnings remain.
- [x] Exact-main GitHub CI passed on commit 1b214573ef1cf22b3cbf5030c5c3924a05e123d5 (run 47576794657): TypeScript, automated tests, production build, Edge Function checks and dependency advisory gate passed.
- [x] Cloudflare Pages production deployment 5953a6c5-7a10-4294-8582-9f9ec585cd1e completed successfully for the exact commit; canonical alias https://hellosadiqabad.com is attached.
- [x] Owner confirmed all 12 manual acceptance tests passed on 6 December 2026: Today/7D/30D/90D KPI values, financial chart/CSV, KPI arithmetic, Customer CRUD, Expenses CRUD, manual Order creation/server pricing/Cash Due, edit/archive restrictions, business isolation, desktop/tablet/mobile responsiveness, and Admin Store Orders read-only regression.
- [x] Owner confirmation covers the complete manual acceptance checklist for this increment, including cash-receipt lifecycle and restrictions as represented in the approved test run.

### Manual acceptance — required after deployment

1. Owner Dashboard par Today, 7D, 30D aur 90D select karein. Confirm karein ke tamam cards aur financial chart selected period ke mutabiq update hote hain.
2. Collected Sales, Orders, Expenses aur Active Customers cards check karein. Today sub-values compare karein; cash due ko sales mein include nahi hona chahiye.
3. Profile Views, Phone Calls, WhatsApp Clicks, Directions, Shares aur Total Interactions check karein. Total Interactions = Calls + WhatsApp + Directions + Shares; Profile Views is mein shamil na hon.
4. Financial chart aur CSV export check karein. Daily Sales paid_at, Orders created_at aur Expenses expense_date ke mutabiq hon.
5. Customers page par synthetic customer create, name/mobile search (03... aur +923...), edit aur archive karein. Purane orders ka customer history link rehna chahiye.
6. Expenses page par synthetic expense create, edit, date/search filters aur archive karein. Selected-period totals update hon.
7. Store Orders → Add Order se manual cash order banayein. Customer/product/variant select karein; total server-verified price se match ho aur initial payment status Cash Due ho.
8. Eligible unpaid manual order edit aur archive karein. Guest order, proof-submitted/reviewed order, paid order ya fulfilment-started order ko edit/archive karne ki koshish par server denial verify karein.
9. Manual order ko Accepted → Processing → Ready → Out for Delivery → Completed karein; phir Cash Received record karein. Dashboard Collected Sales sirf cash receipt ke baad update ho.
10. Doosra business select karein aur confirm karein ke pehle business ka customer, expense, order ya dashboard data doosre business mein nazar na aaye.
11. Desktop, tablet aur narrow mobile par cards, charts, forms, modals aur internal scrolling check karein; page-wide horizontal overflow nahi hona chahiye.
12. Super Admin → Finance → Store Orders (Read-only) check karein. Owner CRUD ya payment/fulfilment mutation controls Admin ko nazar nahi aane chahiye.
13. Manual acceptance sirf Owner ki explicit confirmation ke baad passed mark hogi.



## Plan entitlement follow-up — 7 December 2026

- Basic Dashboard now displays only collected sales and order-count summary. Premium retains customer/expense totals, Sales vs Expenses chart and financial CSV export.
- Basic manual cash orders accept customer name/mobile directly; server links a private customer identity. Premium continues to select saved Customer Book entries.
- Customer Book and Expenses are Premium-only in UI/server RPCs. Store Orders remain Basic/Premium. Expired plans resolve to Free. Existing records and subscription/Finance history are retained.
- Four additive migrations applied: `20261206202248`, `20261206202342`, `20261206202428`, `20261206202713`.
- [x] CI and exact Pages deployment verified. GitHub CI run `47697932505` passed both jobs: TypeScript, all automated tests (including the entitlement contract suite), production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function typecheck. Cloudflare Pages deployment `012e7d55-3c20-47f9-890d-afffb0445f38` succeeded for exact main commit `1fe8ffb1b7fabf274c99c3ed970e8cde23e1a2ab`; deploy stage is `success` and the canonical `https://hellosadiqabad.com` alias is assigned.
- [ ] Owner manual acceptance remains deferred until integrated Business Management System completion.


## Store Orders operational KPI separation — 7 December 2026

- The dedicated Store Orders page now has a separate server-side operational KPI summary for fulfilment states and payment workflow counts.
- These operational counts are deliberately separate from the Owner Dashboard financial report. They do not represent collected sales or revenue; existing accounting rules continue to count only verified electronic payments and COD cash actually received.
- Full-range aggregation is scoped to the selected business and PKT date boundaries, not the latest-five dashboard snapshot. GitHub CI `47706543454` passed for application commit `d5224f9b8cbb367523bb4570872263fa02cc75e3`; Cloudflare Pages deployment `978fe5cf-5c26-42ca-a311-2da6db7cb814` succeeded for exact latest docs commit `cd56fbdf112b39e04f136dab50269a2f252ed7ff`.

## Premium Owner Analytics and Product entitlement correction — 8 December 2026

- [x] Owner Products data options load the live plan catalogue together with products and submissions. The Add Product control now receives the effective Premium product allowance instead of defaulting to a missing/zero limit.
- [x] Premium Analytics uses the existing business-scoped dashboard statistics source. The report includes five KPIs (views, calls, WhatsApp, directions, shares), engagement chart, total interaction summary, actual top search terms, daily activity table and UTF-8 CSV export.
- [x] Full reporting is gated by the effective Premium plan only. A valid Premium trial qualifies; Free and expired plans do not receive Premium-only reporting.
- [x] GitHub CI TypeScript check, automated tests and production build passed on `c465712eb8e0740898a4339b2b1e9bd7c2cfba16`.
- [x] Cloudflare Pages production deployment succeeded: `9ce8ba7b-7e05-4a39-acdd-b58589dab6d1`; canonical domain alias verified.
- [ ] Owner manual acceptance for Products and Analytics is pending.
- Data limitation: the current live `owner_dashboard_stats` RPC returns `top_search_terms: []`; the available search-log schema does not associate individual search queries with a business. The dashboard therefore displays an explicit no-attributed-search-data state rather than fabricated terms. Business-specific search-term attribution is not claimed as implemented.
