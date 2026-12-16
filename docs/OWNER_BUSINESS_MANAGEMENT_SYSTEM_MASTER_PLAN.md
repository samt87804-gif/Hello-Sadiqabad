## Owner Customer Book — Repeat order-history indicators — 8 December 2026

- Reuses the existing Premium-only, authenticated, business-scoped Customer Book and its existing `order_count`; no new customer table, duplicate CRM system, schema migration, RLS change or plan entitlement was added.
- The saved customer card now distinguishes **No linked orders**, **First recorded order**, and **Repeat customer** (2+ linked orders). The wording deliberately says “recorded” because one saved business history cannot prove a customer's first-ever purchase.
- Count source: all non-deleted orders linked to that saved customer in the selected business. It includes unpaid/cancelled orders; it is not a paid, delivered, loyalty, VIP or lifetime-value metric. Customer identity and counts stay private inside the existing Owner Customer Book.
- Existing order-insert synchronization creates/matches the private business customer using normalized Pakistani phone within the same business; existing list RPC checks active Owner/business ownership and counts linked non-deleted orders. Live production currently has 0 active orders and 0 customer rows, so no customer/order fixtures were created.
- Added pure helper tests for zero, one, repeat and invalid counts, plus source-contract coverage for the Customer Book labels and business-scoped linked-order query.
- Cloudflare Pages: application commit `012e26b546e084b76d2aeae6aa1bacdd48c1e32f` deployed successfully as deployment `1a29d491-98b5-42ea-9f25-f16c63be15ee`; the follow-up canonical-alias deployment `3f14491b-16cf-430d-a553-6811106e2cd3` succeeded for commit `d7a05976fbf2592f0e7a178850f538b760d52d44` and includes the same application code. GitHub CI for the final combined code/test tree is still pending; run `47900025948` for the earlier helper-only commit `d345835e0ef166482b8010885d52402e29710835` remains queued and is not treated as a pass for the final UI/test tree. Owner manual acceptance remains pending.
- This increment does not complete broader date-window customer analytics, configurable CRM segments, VIP/spending calculations, Store Orders row badges or business-aware notifications/reminders.

---

## Owner Store Orders — Bulk Fulfilment Status Updates — 8 December 2026

- Added selection of 2–30 orders from the currently loaded Owner order list (desktop and mobile), with a selected count, select-visible and clear controls.
- Added one batch target status selector for Accepted, Processing, Ready, Out for delivery and Completed. Rejected and Cancelled are deliberately excluded from bulk actions because they are consequential terminal decisions requiring per-order reasons and extra safeguards.
- Before applying, Owner sees a confirmation summary showing each order number and its current-to-target status. Accept requires a 3–500 character decision reason.
- Database RPC is atomic/all-or-nothing: it verifies active Owner, business ownership, Premium entitlement, all selected orders belong to the same business, no duplicates, 2–30 count, and calls the existing per-order transition function for each order. Existing payment verification, dispatch completion, cancellation/rejection and transition rules remain authoritative. Payment status/evidence/amounts are never changed.
- Every order continues to receive its existing individual audit event. A private RLS-protected append-only idempotency table records the batch request/result; reusing the same request UUID with a changed payload is rejected. A failed order rolls back the whole batch, so there is no partial update.
- Migration `20261207190609_owner_store_order_bulk_fulfillment` applied. Rollback-only SQL syntax test passed. Production currently has 0 Store Orders, so no real order/customer data was used or modified; a live successful batch journey cannot be demonstrated until legitimate orders exist.
- Permission verification: anonymous EXECUTE denied, authenticated wrapper EXECUTE allowed, private idempotency table RLS enabled and inaccessible directly; no saved batch requests. Supabase Security Advisor count for existing authenticated SECURITY DEFINER findings remains 19; private RLS-without-policy informational count is now 14 (includes the new intentionally private table).
- Automated unit tests cover bulk input count, duplicate IDs, allowed status list and decision-reason validation. GitHub CI and exact production deployment pending. Owner manual acceptance pending.

---

## Owner Store Orders — CSV/PDF reports release verification — 7 December 2026

- Application commit `f0e098f07c29fc4dfd35dd2b71c288fea4c057e1` is on GitHub `main`.
- GitHub CI run `47895802057` passed: Supabase Edge Function typecheck, Cloudflare SDK syntax check, TypeScript typecheck, automated tests and production build.
- Cloudflare Pages deployment `30d967c7-27f9-4b6a-a6b7-e81d69701b72` succeeded for the exact application commit and assigned canonical alias `https://hellosadiqabad.com`.
- No database migration or production data change was needed. Owner-authenticated report download/print behavior still requires manual acceptance.

---

## Owner Store Orders — filtered CSV/PDF reports — 7 December 2026

- Added Owner Store Orders report actions for CSV and browser Print / Save PDF. Both exports reuse the existing server-side order query and the complete active filter set (search, PKT date range, payment/fulfilment state, customer/product/area search, source, amount bounds and sort direction); they do not export only the currently loaded UI page.
- Export is bounded to 1,000 matching rows. The client fetches in 100-row pages and probes one extra row; if more than 1,000 match, it refuses a partial report and asks the Owner to narrow filters.
- Default export deliberately excludes customer name, phone, delivery address, payment reference/evidence, internal notes and private decision history. Included fields are order number, PKT date/time, item count, item subtotal, delivery fee, order value, payment method/status, fulfilment status and source.
- CSV uses UTF-8 BOM, RFC-style quoted cells and formula-leading string neutralization. PDF/print report HTML-escapes all dynamic content, is A4 landscape and states that order value is not necessarily collected revenue or profit. It includes selected business, generation time (PKT), filter summary and row count.
- No database/schema/RLS/Auth/finance/checkout changes and no customer/order/payment records created or modified. Existing Premium gate remains in place; report fetching goes through the same authenticated Owner-scoped query RPC.
- Automated report tests cover CSV formula injection, PKT dates/filter metadata, privacy exclusions, HTML escaping and financial wording. GitHub CI run `47895802057` passed TypeScript, automated tests, production build, Edge Function checks and Cloudflare SDK syntax. Exact Pages deployment `30d967c7-27f9-4b6a-a6b7-e81d69701b72` succeeded for commit `f0e098f07c29fc4dfd35dd2b71c288fea4c057e1` with the canonical alias. Owner manual acceptance pending.
- Owner manual acceptance pending.

---

## Owner Store Orders — Duplicate Order verification — 7 December 2026

- Application commit `50fcdfbe148bbe13b4222b5edea3c830e0f1fb6c` is on GitHub `main`. GitHub CI run `47893908273` passed both jobs: TypeScript, automated tests, production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function typecheck.
- Cloudflare Pages deployment `d13c5a8b-24c8-4db9-a842-d8dcb975636d` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- Live Supabase migration `20261207184002_owner_store_order_duplicate` is applied. Permission verification: public RPC is SECURITY INVOKER; private implementation is SECURITY DEFINER; anon EXECUTE denied; authenticated EXECUTE allowed. Supabase Security Advisor remains at the existing 19 authenticated SECURITY DEFINER findings, 13 private/internal RLS-without-policy informational findings and the existing leaked-password-protection warning; this increment introduced no additional advisor findings.
- Production data counts remain 0 orders, 0 order items, 0 payment-evidence rows, 0 dispatches and 0 internal notes. No production order/customer/payment data was created or modified for testing.
- Owner manual acceptance remains pending. Since no legitimate Store Order currently exists in production, do not create a fake test order. Complete the manual duplicate test when a legitimate source order is available.

---

## Owner Store Orders — Duplicate Order increment — 7 December 2026

- Implemented additive live migration `20261207184002_owner_store_order_duplicate`. The public RPC is `SECURITY INVOKER`; its private helper locks the source order, rechecks active Owner/business ownership and Premium entitlement, and validates the active delivery area plus every current product/variant before creating a new order.
- The new order copies customer and delivery details/instructions and the original item/variant name, quantity and unit-price snapshots. It receives a fresh order ID/number/idempotency key and is created as an Owner Manual order with `cash` / `cash_due` / `pending` states and dispatch tracking enabled. Existing source item prices are preserved; the current catalogue price is not silently substituted.
- Payment proof/reference, paid timestamp/status, fulfilment state, dispatch ledger, cancellation/rejection decisions, delivery attempts, internal notes and prior audit history are not copied. A new server-side audit event records the source order number; the new order detail timeline identifies its source.
- Duplicate is blocked for archived/deleted source orders, wrong-business/unauthorized Owners, non-Premium access, inactive delivery areas, inactive/deleted products or variants, empty/invalid item snapshots and inconsistent source totals. No inventory reservation/deduction is performed (Phase 3 scope).
- Production preflight found 0 existing Store Orders, 0 order items, 0 payment-evidence rows, 0 dispatches and 0 internal notes; no production order/customer/payment records were used or modified for implementation/testing.
- Automated regression coverage passed in GitHub CI run `47893908273`; exact Cloudflare Pages deployment `d13c5a8b-24c8-4db9-a842-d8dcb975636d` succeeded for commit `50fcdfbe148bbe13b4222b5edea3c830e0f1fb6c`. Owner manual acceptance remains pending and must use a legitimate existing order when one is available; do not create a fake production order solely for testing.

---

# Hello Sadiqabad — Owner Business Management System Master Plan

**Status:** Owner-approved complete product scope; planning baseline. Implementation is phased and begins only after this plan is committed. No application code, database schema/data, Auth, RLS, R2, checkout flag or production business records are changed by this planning commit.  
**Owner direction:** Build every feature in the Owner's supplied Business Management System specification; do not silently omit a listed feature. Keep the modules connected through authoritative server-side transactions.  
**Repository:** `samt87804-gif/Hello-Sadiqabad` — `main` only  
**Production:** https://hellosadiqabad.com  
**Timezone:** Asia/Karachi (PKT, UTC+05:00)

## 1. Product goal and delivery agreement

Build one connected Business Management System inside the existing Owner Portal. The system must provide Overview, Orders, Inventory, Customers, Hisab Kitab, Reports, Alerts & Reminders and Business Settings. Desktop uses a left sidebar and responsive workspace; mobile uses compact navigation, cards and touch-friendly full-screen forms. The existing Owner Portal routes and working listing, gallery, products, offers, reviews, inquiries, plans, payments, notifications and profile features must remain available.

The four core domains are not independent CRUD pages. They share business-scoped records and authoritative transaction flows:

- Order accepted → validate availability and reserve stock when inventory is enabled.
- Order dispatched/fulfilled → post the matching stock movement exactly once.
- Payment verified or COD cash actually received → post a receipt exactly once; order total alone is never cash received.
- Order creation → link or safely match a business customer and update customer order history.
- Purchase received → increase stock and create supplier payable / payment records without double-counting purchase expense.
- Customer payment received → reduce that customer's receivable and increase the selected cash/bank/wallet account.
- Return accepted → record returned quantities and condition; restock only sellable goods.
- Refund paid → record actual payout separately from refund request/approval.
- Every consequential change → append-only activity/audit record with server-derived actor and timestamp.

The source of truth remains the existing Supabase project, current migrations and guarded RPC/Edge Function architecture. Reuse existing Store Orders, Customer Book, Expenses, plan entitlements, analytics, media and audit systems; do not create parallel systems.

## 2. Verified starting point — existing foundations

The current repository already contains:
- Owner Portal shell and compact mobile navigation; existing route-based pages.
- Owner Dashboard Business Management Center with 1/7/30/90-day PKT reporting, financial chart/CSV, Customer Book, Expenses and manual cash Orders.
- Business-scoped private Customer and Expense tables, guarded Owner RPCs, RLS and audit logs.
- Store Orders with guest and Owner-manual order sources, order items, payment proof, Owner verification/rejection, separate payment and fulfilment states, order detail/history and Admin read-only inspection.
- Product catalogue, public product detail, product variants, product image moderation and compressed R2 media lifecycle.
- Existing plan entitlements and effective-dated subscription/Finance history.
- Existing notifications, analytics, QR/reviews and public SEO foundations.

Known boundaries from the latest source:
- Current Store Orders already use a server-side RPC for pricing and Owner-scoped access. Keep this path and extend it.
- Customer records are private and business-scoped; new order creation currently syncs basic customer identity/history.
- Expense Register is manual and is not a full accounting ledger.
- Product variants exist, but stock quantity, reservation and stock movement ledger are not yet present.
- Existing Finance subscription receipts are not store sales receipts. Never combine subscription billing with business trading accounts.
- Public guest checkout is currently launch-locked in frontend and server. This project does not authorize unlocking it.
- Current documented plan direction: Basic gets limited order handling/basic sales summary; Premium gets full inventory, customer records and expense/profit accounting. Plan changes must preserve historic assignments and data.

## 3. Navigation and workspace specification

### 3.1 Main navigation

1. **Overview** — business health, KPI cards, trend charts, latest activity and quick actions.
2. **Orders** — order dashboard, list, filters, order details, fulfilment, payment review, returns.
3. **Inventory** — products/variants, stock levels, movements, reservations, low-stock alerts and valuation.
4. **Customers** — customer directory, profile, history, segments, dues, follow-ups and loyalty.
5. **Hisab Kitab** — financial overview, income, expenses, accounts, cashbook/bankbook, receivables, payables, P&L and cash flow.
6. **Reports** — sales, payment, product, stock, customer, expense, returns and financial reports.
7. **Alerts & Reminders** — actionable alerts and scheduled reminders.
8. **Business Settings** — business-level preferences, accounts, stock rules, workflow, staff and branch settings where entitled.

Keep existing Owner Portal destinations accessible. Do not force an unrelated redesign of existing listing/profile routes.

### 3.2 Responsive UI requirements

- Desktop: sticky left sidebar, business switcher, global search, notifications, wide tables, filters and detail side panels.
- Mobile: compact header and menu/bottom-navigation pattern, cards instead of compressed tables, filter drawer, single-column forms, full-screen detail sheets and sticky primary actions where appropriate.
- Both: loading skeletons, honest empty/error states, Retry, busy/disabled submit controls, duplicate-submit guards, confirmation for irreversible/financial actions, keyboard/screen-reader support, safe-area spacing and no page-level horizontal overflow.
- Clear business context on every page. When switching business, clear previous private data immediately and discard stale requests.
- Never cache Owner/Admin/customer/order/payment/financial data offline. Writes require connectivity and must not show success offline.

## 4. Functional requirements — complete checklist

### 4.1 Orders Management

**Dashboard and filters**
- KPIs: Total, New, Processing, Ready to Ship, Delivered, Cancelled, Payment Pending and Cash Due.
- Date filters: Today, Yesterday, 7 days, 30 days and custom range.
- Filters: order status, payment status, delivery method, customer name/mobile, product, Online/Manual source and min/max amount.
- PKT calendar-day boundaries; pagination and server-side filtering; totals must not be inferred from a limited page.

**Order detail**
- Order number and date/time; customer contact/delivery data; products, variants and quantities; item subtotal, discount, delivery charge and grand total.
- Payment method/status, reference and private evidence preview.
- Separate fulfilment status, internal notes, customer instructions and complete activity timeline.
- Timeline actor and timestamps must be server-derived; show only authorized private details.

**Actions**
- Accept/reject with reason; processing, ready, dispatched, delivered; failed delivery attempt/customer unavailable; cancellation with reason; partial fulfilment; duplicate order from an existing order; invoice print/PDF; internal notes; immutable history.
- Keep payment and fulfilment separate. A submitted screenshot/reference never marks payment verified. Existing manual transfer requires both transaction reference and screenshot, then explicit Owner review.
- Preserve current edit/archive restrictions after payment evidence, receipt or fulfilment begins. Financial/operational history is archived/reversed, not silently deleted.

**Returns, exchanges and refunds**
- Return request, reason, product condition, approve/reject, exchange/replacement, partial return, refund amount/status and full history.
- Return acceptance, stock disposition, refund approval and actual payout are distinct states.
- No automatic gateway payout is included. A refund is marked paid only after Owner records an actual payment action/reference. No fake receipt or payout.
- Returned stock goes to sellable stock only after inspection; damaged/expired goods go to a non-sellable disposition.

**Automation**
- New-order notification, payment-pending reminder, delayed-fulfilment alert, low-stock warning, duplicate-order warning, repeat-customer indicator, previous-order shortcut, daily summary and CSV/PDF export.
- Bulk status changes require explicit confirmation and per-order authorization/idempotency.

### 4.2 Inventory and stock control

**Product/variant inventory**
- Product name, SKU, optional barcode, purchase cost, selling price, on-hand quantity, reserved quantity, available quantity, low-stock threshold and stock valuation.
- Each sellable variant has its own stock identity and cost/price where applicable. Reuse existing product variant IDs and preserve historical order snapshots.

**Stock movement ledger**
- Stock In: supplier purchase/receiving, customer return, opening stock, approved correction.
- Stock Out: dispatched order, damaged/expired/lost goods, internal use and approved correction.
- Every movement records business, product/variant, quantity, reason/source, linked document, PKT display time, server actor and immutable audit identity.
- No direct client-side quantity/balance writes. Negative stock is blocked server-side.

**Reservation and order connection**
- Track on-hand, reserved and available separately; available = on-hand minus active reservations.
- Proposed default workflow for implementation: reserve when an order is accepted; release on cancellation/rejection; deduct the dispatched quantity at dispatch; partial dispatch posts only dispatched lines. Manual orders follow the same stock checks when inventory is enabled.
- Reservation, deduction and status transition must be atomic/idempotent under concurrent orders. No overselling.
- This proposed reservation/deduction point is a business-policy checkpoint to reconfirm against the actual order lifecycle before Phase 3 database changes.

**Reports and tools**
- Current stock, low/out of stock, valuation, product purchase cost, fast/slow moving, dead stock, damaged/expired, adjustments, movements and gross margin.
- Barcode/QR generation, camera scanning, search and stock in/out by scan; manual SKU/product search fallback when camera permission or scanning fails.

### 4.3 Purchasing, suppliers and locations

- Supplier directory: name, mobile, address, company, supplied products, purchase history, outstanding balance and payment history.
- Purchase Orders: draft/request, supplier submission, received quantities, partial receiving, stock update and supplier payment.
- Purchase invoice, supplier return, partial payments and due schedule.
- Receiving increases inventory only for verified received quantities. Purchase cost is tracked as inventory cost/COGS basis, not also duplicated as an operating expense.
- Multiple warehouses/branches: separate location stock, transfer request, dispatch, receipt and transfer history. Transfer never changes total business stock except for documented loss/adjustment.
- Warehouse and branch permissions are business-scoped.

### 4.4 Customer Book / CRM

**Profile and history**
- Private profile: name, Pakistani mobile, optional email/address/area, customer since, total/delivered/cancelled orders, verified spending, outstanding due, last order, favourite products and internal notes.
- Complete order, payment, return/refund and complaint history.
- Customer contact/address is never public or included in unrestricted exports.

**Segments and insights**
- New, Regular, Repeat, VIP, Inactive, High Spending and Due Balance segments.
- Thresholds are Owner-configurable; proposed defaults must be documented and must not be hard-coded as universal definitions.
- New/returning counts, purchase frequency, average verified purchase value, retention and inactive count.
- Customer lifetime value only when a documented calculation and sufficient verified history exist.

**Loyalty and follow-up**
- Loyalty points earned/redeemed, levels, reward and referral history.
- Points only on configured eligible, verified-and-fulfilled transactions; cancel/refund reversals must be idempotent.
- Optional birthday offers only where the customer voluntarily provided a date.
- Follow-up date/notes for pending orders/payments, feedback, repeat purchase and complaints.
- WhatsApp promotional automation is future opt-in only: capture consent, respect opt-out and use approved messaging controls. No unsolicited bulk messaging.

### 4.5 Hisab Kitab / accounting

**Financial dashboard**
- Collected income, expenses, receivables, payables, cash/bank balances, gross profit and net profit only when the underlying accounting data supports those labels.
- Clearly distinguish order value/gross sales, verified receipts, COD cash received, outstanding cash due, refunds and profit.
- Existing Dashboard sales metrics are not automatically accounting income.

**Income and expenses**
- Income sources: online/manual order receipts, cash sales, bank transfer, JazzCash, Easypaisa, other income and customer due recovery.
- Each receipt includes date, amount, method, reference, linked order/customer/account, receiver and notes.
- Order-linked receipts must not be manually entered again.
- Expenses: inventory purchase, rent, salaries, utilities, internet, transport, packaging, marketing, maintenance and other; recurring expenses, attachments, due dates, paid/unpaid, supplier, payment method and optional approval.
- Expense archive/correction preserves audit trail. Inventory purchases are not duplicated as ordinary expenses.

**Cashbook, bankbook and balances**
- Multiple accounts: cash in hand, bank, JazzCash, Easypaisa and other wallets.
- Opening balances, receipts, payments, transfers, closing balance and reconciliation.
- Internal transfers move value between accounts; they do not create income/expense or inflate total cash.
- Customer receivables and supplier payables support partial/multiple payments, due dates and full history.

**P&L and cash flow**
- Gross sales, discounts, returns, net sales, COGS, gross profit, operating expenses, other income/expenses and net profit.
- Gross Profit = Net Sales − COGS.
- Net Profit = Gross Profit − Operating Expenses + Other Income − Other Expenses.
- Cash Flow reports actual cash movement, not accrual profit.
- Until cost/receipt/return data is complete, show an explicitly limited report or “not enough data”; never invent a profit figure.

**Advanced accounting**
- Chart of Accounts, journal entries, double-entry ledger, General Ledger, Trial Balance, Balance Sheet, cash flow statement, AR/AP, financial-year reports, audit trail and period closing.
- Introduce as a controlled accounting-engine phase with balanced journal constraints, reversal entries, reconciliation and independent arithmetic tests. Never retrofit by rewriting historic rows.

### 4.6 Cross-module automation, search and alerts

- One global search across order number, customer name/mobile, product/SKU/barcode, supplier and expense/transaction references; results must be scoped to the selected business and role.
- Smart alerts: new order, payment pending, low/out of stock, supplier/customer dues, delayed order, high returns, unusual expense and negative-stock prevention.
- Clickable alerts deep-link only to authorized records.
- Business Activity Log records actor, time, action, old/new values and reason. Financial/stock entries are append-only; corrections use reversal/adjustment.
- All multi-record business actions use server-side atomic transactions and idempotency keys/unique source references. Retries must not duplicate stock, payments, receipts, loyalty points or journal postings.

### 4.7 Reports and analytics

- Daily/monthly sales, payment verification, actual cash collection, P&L, cash flow, stock valuation, low stock, product performance, customer, receivables/payables, expense analysis, returns/refunds and inventory movement.
- Each report states selected business, date range, PKT boundaries, metric definition and source; supports authorized CSV/PDF export.
- Export privacy: no unnecessary customer contact/address, formula injection protection, bounded rows and authenticated access for private reports.
- Reuse existing analytics; no duplicate event counters or fabricated backfill.

### 4.8 Future advanced ERP capabilities

- POS mode: fast counter billing, barcode scan and cash receipt.
- Quotations/estimates before an order.
- Purchase planning/reorder suggestions based on verified stock and sales.
- Product margin calculator.
- Staff roles (cashier, inventory manager, order manager) with least-privilege business-scoped permissions.
- Multi-branch central management.
- Invoices, purchase receipts, return notes and customer/supplier statements.
- AI insights may summarize verified business data and suggest actions; AI must never write financial, stock, order or customer records.

## 5. Data, security and accounting invariants

1. Every row and RPC is scoped to the selected business; multi-business switching clears old state before new data appears.
2. Owner authorization is derived server-side from the authenticated session and active Owner/business relationship.
3. RLS remains enabled; private tables have no unnecessary direct client grants. Use guarded RPCs/Edge Functions with fixed search paths and explicit role checks.
4. Admin inspection is clearly labelled, audited and strictly read-only; never impersonate Owner.
5. Private customer/contact/address, payment proof and financial records never appear in public APIs, public cache, analytics logs or unauthenticated exports.
6. No private Owner data is stored offline. All writes require online server confirmation.
7. Financial, stock, order and activity history is append-only where practical; correction is a linked reversal/adjustment, not destructive overwrite.
8. All balances and totals are calculated server-side using numeric-safe arithmetic. No client-supplied actor, balance, price, cost or verified payment state is trusted.
9. Idempotency, concurrency locks/constraints and source-document uniqueness protect all automated postings.
10. Every image upload path (product, customer attachment if approved, supplier invoice, return evidence, payment proof) must resize, re-encode and compress before upload; reject if output is not smaller than original. Private files stay in the private R2/capability path.
11. Store timestamps as timezone-aware values; render business dates in Asia/Karachi. Define start/end-of-day boundaries server-side.
12. Existing plans, receipts, assignments, business/customer/order/media data and historic price snapshots are preserved. Expiry/downgrade suspends entitlements but does not delete records.
13. Guest checkout remains locked until a separate explicit production-launch approval. This business-management scope does not activate a payment gateway or paid subscriptions.
14. No public SEO page may reveal private CRM/inventory/financial data. Public product/offer SEO remains limited to approved/published facts.

## 6. Plan entitlement approach

Use the existing plan table/effective plan flags as the entitlement source. Current documented direction remains:
- Basic: basic order management and basic sales summary; inventory, full CRM and accounting are locked.
- Premium: full inventory, stock alerts, customer records and expenses/profit accounting.
- Free: no paid store modules unless a current entitlement explicitly says otherwise.

The user has requested the complete system, not a silent change to plan pricing or access policy. Implement entitlement-aware UI and server checks while preserving the approved matrix and historic subscriptions. Any expansion of Basic/Free access, new paid tier, price/limit change or existing-owner migration is a separate documented policy decision before release.



### Subscription extension — Owner-requested Premium free trial (8 December 2026)

- [x] Confirmed final policy: one approved trial in the lifetime of each Owner account, for exactly one selected business. Rejected requests do not consume the lifetime entitlement; only Admin approval does.
- [x] Trial is optional and application-based. Owner requests from Plan & Payment; an authorized Admin approves/rejects from the existing Moderation Queue.
- [x] Live database foundation is applied: private one-time trial ledger, Owner/Admin RPCs, submission workflow guards, append-only trial identity/period history, a concurrency-safe one-pending-request-per-Owner index and 15-minute expiry-status job.
- [x] Approval sets the selected business to Premium with server-side start and one-calendar-month expiry. Existing effective-plan logic automatically falls back to Free at expiry; all business/store/financial records remain retained.
- [x] Existing paid Premium upgrade flow remains available during trial. Its existing period-start rule schedules the verified paid period after the current trial expiry; paid Finance receipts remain separate from the free trial.
- [x] No trial Finance receipt is created, and trial-only Premium access is excluded from paid-subscription Finance counts. Existing plan prices, paid assignments, receipts, yearly installments, guest checkout lock and payment-verification safeguards remain unchanged.
- [x] Owner/Admin UI, regression coverage, TypeScript, automated CI, production build and exact Cloudflare Pages deployment are verified on commit `c1b0e2418e4fdad7cb1bac033dce465dfb8f2765`; Owner manual acceptance remains pending.
- See `docs/OWNER_PREMIUM_FREE_TRIAL_PLAN.md` for implementation details and acceptance steps.

## 7. Phased implementation roadmap

The roadmap below is the full delivery sequence. Existing deployed foundations are reused and are not rebuilt from scratch. Each phase includes implementation, automated tests and CI/deployment verification as appropriate; final Owner manual acceptance is performed after the integrated system is built, with any safety-critical workflow tested earlier on isolated synthetic fixtures.

### Phase 0 — Requirements and source-of-truth baseline
- [x] Consolidate the complete feature list, architecture boundaries, dependencies, phase sequence and acceptance definition in this plan.
- [x] Inspect current Owner Portal, Store Orders, Customer Book, Expenses, product variants, existing analytics, plan entitlements and active umbrella plans.
- [ ] Before each implementation phase, re-read current main source, live migration ledger/schema, RLS/grants, relevant plan rules and deployment configuration.

### Phase 1 — Business Management Center foundation


### Phase 1 — Increment 3: Owner Global Search — 7 December 2026

- [x] Completed the plan-entitlement review against the live `public.plans` limits and the approved Business Growth matrix: Free receives no store search results; Basic receives Orders and Products; Premium receives Orders, Products, Customers and Expenses. Effective expiry is evaluated server-side.
- [x] Added `private.owner_global_search(uuid,text)` and the `public.owner_global_search` SECURITY INVOKER wrapper. The private SECURITY DEFINER implementation uses an empty search path, requires an authenticated active Owner, revalidates business ownership, and checks the effective plan before searching.
- [x] Search is bounded to 5 results per entity / 20 total and validates a 2–80 character query. Each result contains only entity ID, type, title and a generic subtitle/date/category; phone, email, address, private notes, expense amounts, order totals, payment state and payment proof are not returned.
- [x] Added the Owner Global Search UI to the shared Owner workspace and the separate Store Orders shell. Requests are debounced, stale responses are discarded, previous results clear on business switch, and no Owner data is cached offline.
- [x] Existing destination pages receive the search term: Orders, Customers, Expenses and Products. Expenses clear the default date window for a global search so older matching records can be found; product catalogue search filters only the visible list and does not alter plan-limit counts.
- [x] Added automated tests for safe result normalization, 20-result cap, allowed entity types and existing module destinations.
- [x] GitHub CI and exact-commit Cloudflare deployment verified. Application commit `b06aaa287af877a7b3d1d2df8019aa11aa8f4cfd` passed GitHub CI run `47694626607` (TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck). Cloudflare Pages deployment `ec1faed8-8cc1-449e-94e3-58f0c61eacd2` completed successfully for the exact commit on `main` and carries the `https://hellosadiqabad.com` alias. Logged-in Owner production behavior has not been manually accepted; that remains deferred until the integrated system is ready.
- [x] Owner confirmed supplied nine-step Store Notifications manual checklist passed 8 December 2026; two supplementary checks remain pending.
- [ ] Owner integrated desktop/mobile manual acceptance remains deferred until the full Business Management System build is ready.
- **Entitlement gap recorded for follow-up:** the existing Customers/Expenses list and mutation RPCs and the Store Orders list RPC currently enforce Owner/business ownership but do not all enforce the approved plan matrix themselves. This increment enforces plan visibility in Global Search only and deliberately does not change existing CRUD access or subscription behavior. A separate, reviewed entitlement-hardening task remains before final release.
- Live migration applied: `20261206195430` (`owner_global_search`). It is additive; no tables, existing rows, RLS policies, Auth, subscription history, checkout setting or infrastructure were changed.

- [x] Increment 1: regrouped all 20 existing Owner destinations into Business Management, Business Profile, Store Setup, Engagement and Account sections on desktop/mobile; preserved every existing route, active state, unread badge and sign-out. Added a regression test for section labels, route retention and responsive navigation landmarks.
- [ ] Build the unified Overview/Business Management Center shell and extend navigation as the new Orders, Inventory, Customers, Hisab Kitab, Reports, Alerts and Settings screens become available, without removing existing routes.
- [ ] Add business-context header/switcher and selected-business isolation/stale-response guards to new modules.
- [x] Establish business-aware Owner notification/alert foundation: additive business/order metadata, dedupe keys, per-business preference RPCs, immediate new guest-order inbox alert, scheduled reminder processor and existing-inbox integration. Owner supplied manual checklist passed 8 December 2026; supplementary link-target and outbound-message/checkout-lock checks remain pending.
- [x] Owner Global Search contracts and UI implemented (see Phase 1 Increment 3). Common date/filter/export primitives continue to be delivered in module-specific increments.
- [ ] Define server-side entitlement gates, permission matrix and idempotency/source-reference conventions.
- [ ] Responsive desktop/mobile UI states, loading/empty/error/retry/busy/accessibility behavior.



### Phase 2 increment — Store Orders PKT date-range filtering — 7 December 2026

- [x] Add inclusive From/To calendar-date filters to Store Orders UI, with clear-date action and valid date input constraints.
- [x] Apply date boundaries server-side in the Owner order-list RPC before pagination, using `Asia/Karachi` local-day boundaries; preserve existing business scope, plan entitlement, search, payment/fulfilment filters and sort.
- [x] Add client validation and automated tests for valid, partial, invalid and reversed date ranges; CI run `47703441463` passed.
- [x] GitHub CI run `47703441463` passed TypeScript, tests, production build, dependency advisory gate, SDK Jobs syntax and Edge Function typecheck.
- [x] Cloudflare Pages deployment `1d5fca61-a546-4253-8139-602518f89e04` succeeded for exact commit `615617190985fd7d1b8d839475aa0ce58e0b2068` and production alias.
- [ ] Logged-in Owner behavior and integrated desktop/mobile manual acceptance remain deferred until the complete system is ready.

### Phase 2 increment — Store Orders PKT quick date presets — 7 December 2026

- [x] Added Today, Yesterday, Last 7 days and Last 30 days quick filters alongside the existing custom From/To date inputs.
- [x] Presets calculate calendar dates in `Asia/Karachi`, including UTC-to-PKT date rollover; they reuse the existing server-side inclusive date-range RPC and do not change pagination or business/plan guards.
- [x] Added deterministic automated coverage for all four presets and PKT day rollover.
- [x] GitHub CI run `47705197195` passed and Pages deployment `029a604e-aeeb-4b24-8495-17c385a3d615` succeeded for exact quick-date commit `3a96e3215a71e4a3e098b00cbfa6e73c22d7f805`.
- [ ] Integrated Owner manual acceptance remains deferred until the complete system is ready.

### Phase 2 increment — Server-side Store Orders KPI dashboard — 7 December 2026

- [x] Add a business-scoped, server-aggregated Orders Overview for total, new, processing, ready-to-ship, out-for-delivery, delivered and cancelled fulfilment states, plus payment-pending, payment-rejected and cash-due counts.
- [x] KPI counts use all non-archived orders for the selected business and selected inclusive PKT From/To range; they do not depend on list pagination, search, or status filters.
- [x] Keep payment and fulfilment metrics separate and explicitly label them as operational counts, not revenue.
- [x] Add a private SECURITY DEFINER aggregate helper with active Owner/business revalidation and a public SECURITY INVOKER wrapper enforcing the existing Basic/Premium Store Orders entitlement; anonymous execution denied.
- [x] Add response-contract tests. Live migration `20261207010000_owner_store_order_kpis` applied; exact grants/security attributes verified; security advisor warning count unchanged at 19 existing findings.
- [x] GitHub CI run `47706543454` passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function typecheck for application commit `d5224f9b8cbb367523bb4570872263fa02cc75e3`.
- [x] Cloudflare Pages deployment `978fe5cf-5c26-42ca-a311-2da6db7cb814` succeeded for exact latest main/docs commit `cd56fbdf112b39e04f136dab50269a2f252ed7ff`; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Logged-in Owner behavior and integrated desktop/mobile manual acceptance remain deferred until the complete system is ready.

### Phase 2 — Advanced Orders
- [x] Server-side Orders KPI dashboard: total, new, processing, ready-to-ship, out-for-delivery, delivered, cancelled, payment-pending, payment-rejected and cash-due counts; scoped to selected business and inclusive PKT date range.
- [~] Date/status/payment/customer/product/area/source/amount filters with pagination implemented; a distinct delivery-method filter remains pending because the live order schema has no such field.
- [~] Existing order detail, timeline, private proof and Owner-only append-only internal notes implemented; customer instructions remain pending as a separately scoped customer-provided data/communication workflow.
- [~] Accept/reject reasons, processing/ready/dispatched/delivered, failed attempt/customer unavailable, cancellation reason and partial fulfilment implemented; invoice Print/PDF now implemented; duplicate order and remaining follow-ups continue below.
- [x] Invoice Print / Save PDF and Duplicate Order are implemented; Owner confirmed Duplicate Order manual tests passed. CSV/PDF order reports are implemented; Owner confirmed all CSV/PDF manual tests passed on 8 December 2026. Bulk fulfilment updates with confirmation and per-order audit are implemented and Owner manual acceptance passed on 8 December 2026 (nine tests across desktop/mobile, two existing orders, audit history and payment/evidence preservation). Cloudflare Pages deployment is verified for commit `5ce2b15d6b6ca8081b9835ea11ae0ede61a90f9f`; GitHub CI run `47899624435` was queued at the latest check.
- [x] Customer Book repeat-history indicators are implemented and deployed; Owner confirmed all six manual tests passed on 8 December 2026. CI for the final combined code/test tree remains unverified.
- [ ] Business-aware notifications/reminders and broader configurable customer segments/order-frequency insights remain pending.
- [ ] Keep payment verification separate from fulfilment; preserve current guest checkout launch lock.

### Phase 3 — Inventory core and order integration
- [ ] Product/variant stock identity, SKU/barcode, cost/selling price, on-hand/reserved/available and thresholds.
- [ ] Append-only stock movement ledger and controlled opening stock/adjustment workflows.
- [ ] Atomic order reservation, cancellation release, partial dispatch and exactly-once stock deduction.
- [ ] Low-stock/out-of-stock alerts, stock valuation and movement history.
- [ ] Server-side negative-stock and concurrency/overselling protection.

### Phase 4 — Suppliers, purchasing and warehouse operations
- [ ] Supplier profiles, products, purchase history, balances and payment history.
- [ ] Purchase orders, partial receiving, invoice, supplier returns and partial supplier payments.
- [ ] Warehouse/branch locations and stock transfer request/dispatch/receipt/history.
- [ ] Barcode/QR label generation, camera scan, search and manual fallback.
- [ ] Purchase and supplier workflows integrated with stock and accounting without double-entry.

### Phase 5 — Advanced Customer CRM
- [ ] Customer profiles, order/payment/return/complaint history and private insights.
- [ ] Configurable customer segments and verified-spending/retention calculations.
- [ ] Follow-up dates, reminders and complaint history.
- [ ] Loyalty points, levels, referrals, redemption and reversal rules.
- [ ] Consent/opt-out design before any WhatsApp promotional automation.

### Phase 6 — Hisab Kitab accounting engine
- [ ] Central transaction/ledger foundation and account chart; define cash/bank/wallet accounts.
- [ ] Link verified order receipts, COD receipts, other income, expenses and customer/supplier payments exactly once.
- [ ] Cashbook, bankbook, transfers, opening/closing balances and reconciliation.
- [ ] Receivables/payables, due dates, partial payments and statements.
- [ ] Inventory purchase capitalization, COGS, discounts, returns and gross/net profit definitions.
- [ ] P&L and cash-flow reporting with explicit data completeness indicators.
- [ ] Double-entry journal, General Ledger, Trial Balance and Balance Sheet with balanced-entry enforcement and period close.

### Phase 7 — Returns, exchanges and refund operations
- [ ] Return request/decision, product condition, partial return and exchange/replacement.
- [ ] Return stock disposition (sellable/damaged/expired) and linked stock adjustments.
- [ ] Refund request/approval/actual payout states, refund reference and linked cash/bank movement.
- [ ] Reverse sales, tax/discount/COGS/loyalty effects through linked adjustments; never delete original transaction.
- [ ] Complete customer/order/accounting audit history.

### Phase 8 — Connected automation, alerts and reports
- [ ] Atomic/idempotent integration for order, stock, customer, supplier and accounting events.
- [ ] Smart Alerts & Reminders Center and daily summaries.
- [ ] Global search across all authorized modules.
- [ ] Complete operational and financial reports with definitions, PKT ranges and safe exports.
- [ ] Product/customer/stock/return performance analytics using real data only.

### Phase 9 — Advanced ERP capabilities
- [ ] POS mode, quotation/estimate, reorder planning and margin calculator.
- [ ] Staff roles and granular business-scoped permissions.
- [ ] Multi-branch operational controls and statements.
- [ ] Business documents and printable invoices/receipts/return notes.
- [ ] Read-only AI insights over verified data; no AI write access.

### Phase 10 — Integrated hardening, release and ongoing SEO
- [ ] Full automated regression/security/concurrency/idempotency/financial arithmetic and upload-pipeline coverage.
- [ ] Complete Owner desktop/mobile integrated acceptance and Admin read-only regression.
- [ ] TypeScript, unit/integration tests, production build, CI, migration/RLS/grant verification and exact Pages deployment.
- [ ] Production smoke tests for authorized flows while preserving checkout launch lock.
- [ ] Update SEO workflow for any new public product/business pages; keep private operational data out of indexing.
- [ ] Document rollout, recovery, monitoring, Owner instructions and remaining limitations.

## 8. Phase acceptance and release gates

A phase can be marked implemented only with code and matching documentation. Automated checks run throughout development; they are not postponed until the end. User-facing manual acceptance is scheduled after the integrated system is ready, but high-risk payment, inventory, permission and accounting workflows must have automated rollback-only tests and synthetic fixture checks before production release.

For every phase record separately:
- Implementation status and exact files/migrations/RPCs/Edge Functions.
- Automated tests, including authorization denial, invalid input, retry/idempotency, concurrency and failure paths.
- TypeScript, test suite and production build.
- Live migration version, RLS, grants and security checks where applicable.
- GitHub CI run and exact commit.
- Cloudflare Pages deployment for the exact commit.
- Production smoke/browser/device verification.
- Owner manual acceptance (pending until the Owner confirms).

Use only labelled synthetic fixtures, never real customer/business records. Define rollback/cleanup before fixture creation and verify zero leftovers. Never fabricate payment, receipt, sales, customer, stock or analytics records in production.

## 9. Important policy checkpoints before relevant implementation

The plan records recommended defaults, not permission to make consequential financial/business assumptions silently:
1. Confirm the proposed stock reservation point (order accepted) and deduction point (dispatch; partial dispatch per line) before Phase 3 schema/RPC work.
2. Confirm any exception to the current Basic/Premium entitlement matrix before changing plan access.
3. Confirm refund policy details (who authorizes, payout evidence/reference and customer notification) before Phase 7 financial mutations.
4. Confirm loyalty eligibility thresholds/reward value and opt-in/opt-out rules before enabling rewards or messaging.
5. Confirm multi-branch/staff role authority and branch-level financial reporting before Phase 9 access-control changes.
6. Confirm accounting opening balances and historical migration policy before enabling a real P&L/Balance Sheet. Do not backfill or infer historic stock/cost/cash balances.

## Phase 1 — Increment 1 implementation checkpoint — 6 December 2026

- [x] Owner navigation grouped on desktop sidebar and mobile menu; all 20 prior destinations are retained.
- [x] Added `scripts/owner-business-management-nav.test.mjs` to the automated suite; route retention and responsive landmarks are asserted.
- [x] GitHub CI run `47686167077` passed TypeScript, automated tests, production build and Edge Function typecheck for exact commit `c24a0e325e28ad714081f34add99b3c8af8400ae`.
- [x] Cloudflare Pages deployment `2dc6144d-57f4-4d34-a47f-c35dd302fd50` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned.
- [ ] Owner desktop/mobile visual acceptance remains pending. This increment does not implement the new module screens or complete Phase 1.
- No database migration, RLS, Auth, business data, plan entitlement, checkout flag or private data handling changed.

## 10. Current state and next action

- Planning baseline only; no new Business Management System feature has been implemented by this document.
- Existing Owner Dashboard/Customer Book/Expenses/manual Orders remain in place and must be extended, not replaced.
- Existing guest checkout stays locked; paid subscription activation remains separately gated.
- **Next implementation task:** Phase 1 — Business Management Center foundation. Before coding, perform a fresh focused audit of OwnerNav/routes, current plan flags, business switcher, notifications, global search/indexes, current RLS/RPCs and the live migration ledger. Then implement the smallest compatible foundation slice and update this plan, Owner Portal audit plan, roadmap and handoff.


## Phase 1 — Increment 2 implementation checkpoint — 6 December 2026

- [x] Added a reusable selected-business context component for existing Owner workspace pages. It shows the active business name, category/area, listing status and plan; multi-business Owners can switch, while single-business Owners still see the active context.
- [x] Reused the same context component in Store Orders rather than maintaining a separate business selector.
- [x] Standardized selected-business resolution (route selection, current selection, last persisted selection, then first server-returned Owner business) and persisted Store Orders selection under the signed-in Owner's existing per-user preference key.
- [x] Added unit coverage for valid/invalid selections, priority order, empty business lists and user-scoped storage keys. Existing Owner data loaders and Store Orders request-sequence guards remain responsible for stale-response protection.
- [ ] Full Phase 1 remains in progress: new module screens, shared alerts/search contracts, permission/entitlement matrix, common filters/exports and full responsive/error-state acceptance are not yet complete.
- [ ] Owner integrated desktop/mobile manual acceptance remains pending until the Business Management System build is ready.
- No database migration, RLS/grant, Auth, plan entitlement, customer/order/financial record, payment workflow or checkout setting was changed.

- Verification evidence: exact-main commit `b2b7482d0f8f238e2c5e00c550f4e516ff1873e9`; GitHub CI run `47687301666` passed TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck. Cloudflare Pages production deployment `7c286524-fa78-47ed-8d13-04be6ac026ac` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Production Owner UI and device behavior remain unverified pending the integrated manual acceptance run.


## Phase 1 — Increment 3: Owner alerts and notification filtering — 7 December 2026

- [x] Extended the existing Owner Notifications page into an Alerts & Notifications inbox without adding a second notification table, delivery worker or unread-count system.
- [x] Added local title/message search (English and Urdu), read/unread/all status filter, notification-type filter, result counts, clear-filters action and explicit no-match state. Existing safe internal-link validation, per-item read/unread action, mark-all-read action and realtime refresh are preserved.
- [x] Added automated filter tests for default ordering, unread/read states, combined type/status filters, English/Urdu matching, case-insensitive search and no-match behavior.
- [ ] Server-authorized global search, business-scoped alert/reminder contracts, scheduled reminders and full module-level alert generation remain pending.
- **Schema constraint discovered:** live `public.notifications` currently has only `id`, `user_id`, `type`, bilingual title/body, `link_path`, `is_read`, and `created_at`; there is no `business_id`, due date, reminder schedule or source-record reference. Existing rows and the mark-read RPC are Owner-account scoped, not selected-business scoped. Therefore this increment intentionally keeps the inbox account-wide and does not pretend that a notification belongs to the currently selected business. Any business-aware alert migration/RPC requires a separately designed additive contract and live RLS/grant review.
- No database migration, RLS/grant, Auth, plan entitlement, financial/customer/order data or checkout setting changed. Owner integrated manual acceptance remains pending.

- Verification evidence: exact application commit `7a3b36d4a979abcaf147fe49c7e35cde25dfcbca`; GitHub CI run `47692191371` completed successfully (TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck). Cloudflare Pages production deployment `abc2189e-94c1-4349-8f7f-f12f7de509d1` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Authenticated Owner inbox behavior and responsive device acceptance remain unverified pending integrated manual testing.


## Phase 1 — Increment 4 verification — 7 December 2026

- [x] Basic manual order captures customer name/mobile and the server safely creates or matches a private customer identity linked to the order. Premium retains saved Customer Book selection.
- [x] Customer Book and Expenses require active Premium in UI and server RPCs. Store Orders require active Basic or Premium; expired plans resolve to Free. Basic dashboard shows only collected sales and order totals.
- [x] Four additive migrations applied: `20261206202248`, `20261206202342`, `20261206202428`, `20261206202713`. Public RPC wrappers are SECURITY INVOKER with empty search_path; private helper validates active Owner/business ownership and effective plan. Anonymous execute is denied.
- [x] No existing business/customer/order/expense/Finance rows, subscriptions, RLS policies or checkout locks changed. No synthetic or real customer fixtures were created.
- [x] Automated contract tests and effective-plan tests passed in CI. GitHub CI run `47697932505` passed both jobs: TypeScript, all automated tests (including the entitlement contract suite), production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function typecheck. Cloudflare Pages deployment `012e7d55-3c20-47f9-890d-afffb0445f38` succeeded for exact main commit `1fe8ffb1b7fabf274c99c3ed970e8cde23e1a2ab`; deploy stage is `success` and the canonical `https://hellosadiqabad.com` alias is assigned.
- [ ] Owner manual acceptance remains deferred until the integrated Business Management System build is ready.


### Phase 2 increment — Advanced Store Orders filters — 7 December 2026

- [x] Extended the existing server-side Owner Store Orders query with customer name/mobile, product/variant name, delivery area/address, Online customer vs Owner manual source, and minimum/maximum order-total filters.
- [x] All filters combine with existing business scope, payment/fulfilment status, general search, inclusive PKT date range and stable paginated results. Filtering is applied before pagination; KPI aggregates remain independent of list filters.
- [x] Added client-side amount-range validation and database-side validation for source, amount bounds, search lengths and reversed ranges. Existing 9-argument and 7-argument RPC signatures remain intact; the new 15-argument overload is SECURITY INVOKER at the public boundary and delegates to the private Owner/business-authorized helper. Anonymous execution is denied.
- [ ] Separate delivery-method filter remains pending: the verified live order schema has no delivery-method column. Area/address search is available and is not represented as a delivery-method filter.
- [x] GitHub CI and exact-commit Cloudflare deployment verified. No order/customer/payment/financial records or checkout settings were changed.
- [x] Final application commit: `af88a757df0231bcdb6781f6ae4bf84ab84b91ad`; GitHub CI run `47707495830` passed Edge Function typecheck, SDK Jobs syntax, dependency advisory gate, TypeScript, automated tests and production build. An initial amount-regex test failure was corrected in the follow-up commit before final acceptance.
- [x] Cloudflare Pages deployment `fe3d8e04-0933-418c-88eb-4295a6ce7cf8` succeeded for that exact final commit; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Owner integrated desktop/mobile manual acceptance remains deferred until the full Business Management System is ready.



### Phase 2 increment — Owner-only internal order notes — 7 December 2026

- [x] Added private append-only internal notes to Owner Store Orders. Only the authenticated, active business Owner with Basic/Premium Store Orders entitlement can add/read notes through guarded RPCs; customer/public and Admin read-only detail responses do not include them.
- [x] Notes are stored in `private.store_order_internal_notes`, with RLS enabled, no direct table privileges for anon/authenticated/service_role, an immutable update/delete trigger, server-derived actor ID and audit-log event. Note body is not duplicated into the general audit log.
- [x] Owner Order Details now displays the private notes, allows 3–1000 character notes and refreshes the detail after save. No customer notification or customer-visible message is sent.
- [ ] Customer-provided delivery instructions and Owner-to-customer messaging remain separate pending work. No order/customer/payment records were created or changed.
- [x] GitHub CI run `47708239040` passed for application commit `fe92cfa699a484fe2e06da8ba7d97ca704a37e04`: TypeScript, automated tests, dependency advisory gate, SDK Jobs syntax, production build and Supabase Edge Function typecheck.
- [x] Cloudflare Pages deployment `befc5708-a8da-4c6a-9f13-6b6b421e2742` succeeded for the exact application commit; canonical alias `https://hellosadiqabad.com` assigned.
- [x] Rollback-only synthetic trigger test confirmed internal notes reject UPDATE and DELETE. Live note table currently contains zero rows; no real order/customer data was used for testing.
- [ ] Owner manual desktop/mobile acceptance remains deferred until the integrated Business Management System is ready.


## Owner Store Orders — cancellation reasons and failed delivery attempts — 7 December 2026

- Implemented in application source: cancellation now requires an Owner-entered 3–500 character reason; the reason is persisted with the order and included in the immutable audit timeline. Existing historical cancelled orders remain readable with a null reason; no historical data was backfilled.
- Added a separate failed-delivery-attempt action available only while an order is Out for delivery. Outcomes are Customer unavailable, Address issue, Customer requested reschedule, or Other; a 3–500 character note is required. Each event receives a server-side attempt number, actor and timestamp and appears in the Owner timeline. The order remains Out for delivery; no customer notification is sent.
- Payment verification/fulfilment separation, existing cancellation payment restrictions, active Owner/business ownership and Basic/Premium entitlement wrappers remain enforced. The old two-argument fulfilment RPC remains backward-compatible for non-cancellation transitions; cancellation through that old signature is rejected because it cannot supply a reason.
- Live additive migrations applied: `20261206233844_owner_store_order_cancellation_and_delivery_attempts` and corrective `20261206233940_fix_store_delivery_attempt_event_id_type`. New public RPCs deny anon execution; public wrappers are SECURITY INVOKER and private implementations SECURITY DEFINER. RLS/privileges and server-side validation were retained.
- Application automated tests added for cancellation reason validation, failed-delivery outcome/note validation and timeline rendering. GitHub CI run `47717698938` passed (TypeScript, automated tests, production build, dependency gate, SDK syntax and Edge Function typecheck). Cloudflare Pages deployment `ec6668e0-b015-47a6-8e07-c9d6ef565ce5` succeeded for exact application commit `0f1462b17f5b674afcfb8000d19bb74b0b0963bb` and assigned the canonical `https://hellosadiqabad.com` alias. Owner-authenticated production behavior and manual acceptance remain pending. Owner integrated manual acceptance remains deferred until the complete Business Management System is ready.
- No real order, customer, payment, inventory or financial record was created or modified for testing. Rollback is additive: revert the app commit and, if required, drop the new RPCs/trigger/function and the newly added nullable `cancellation_reason` column only after confirming no release uses them; do not delete audit events or historical order data.


## Phase 2 increment — customer-provided delivery instructions — 7 December 2026

- [x] Added an optional customer delivery-instructions field (maximum 500 trimmed characters) to the guest checkout form and payload; customer instructions remain separate from Owner-only private notes and future Owner-to-customer messaging.
- [x] Added nullable private `delivery_instructions` order storage with a database length constraint and backward-compatible private/public RPC overload. Existing RPC signature and historical orders remain compatible.
- [x] Edge Function validation, normalization and idempotency hash include non-empty instructions; omitted/blank instructions preserve the legacy hash shape. Supabase Edge Function version 8 deployed with its prior JWT verification setting unchanged.
- [x] Owner order detail displays instructions separately. Admin inspection and public responses do not expose the field; audit logs do not store its content.
- [x] Live migration ledger version `20261207091424`; anon EXECUTE denied, private overload authenticated EXECUTE denied, service_role permitted. No historical backfill or real order/customer test data.
- [x] GitHub CI run `47788174478` passed; Cloudflare Pages deployment `8fd400d8-f569-4a90-8244-900af6358fba` succeeded for exact commit `0d19f021a4db909c51ca42431b5c8b2942e26017`.
- [ ] Guest checkout is intentionally still launch-locked, so end-to-end order submission and Owner display remain unverified. Integrated Owner manual acceptance remains deferred until the complete Business Management System is built.
- [ ] Next: reasoned Owner Accept/Reject lifecycle actions. Decide the correct order-rejection state separately from payment-proof rejection before implementation.


## Phase 2 increment — reasoned Order Accept/Reject — 7 December 2026

- [x] Added separate `rejected` fulfilment status; not conflated with cancellation or payment-proof rejection.
- [x] Pending orders support Accept / Reject / Cancel. Accept and Reject require a 3–500 trimmed-character reason; rejected is terminal.
- [x] Payment safeguards: order rejection/cancellation are blocked while payment is pending verification, verified or cash received. Payment status remains separate and unchanged by order decisions.
- [x] Server validates transition, reason, active Owner, business ownership, row lock and Basic/Premium entitlement. SECURITY INVOKER public wrapper; private SECURITY DEFINER implementation; anonymous execution denied. Legacy 2/3 argument signatures remain compatible but cannot accept/reject without a reason.
- [x] Append-only audit history records Owner actor, server timestamp, from/to status, payment status and decision reason. Owner detail history exposes the reason; no public/customer projection exposes it.
- [x] Owner decision UI and Admin read-only status label updated. Dashboard KPI includes a separate Rejected Orders count.
- [x] Live migration ledger version `20261207092246`. GitHub CI `47789904482` passed; Cloudflare Pages deployment `b530a708-965e-4fdc-b476-8c36ee0a8570` succeeded for exact commit `8ae4d2921e1f02072464dc4585ebcd8ea712363c` with canonical alias.
- [ ] Owner-authenticated production workflow/manual acceptance remains deferred until the integrated Business Management System is complete. No real order/customer/payment/inventory/financial records used for tests.
- [ ] Next Phase 2 increment: partial fulfilment, with explicit item quantities and immutable history; do not implement inventory reservations or deductions before Phase 3 inventory integration.



## Owner Store Orders — Partial fulfilment — 7 December 2026

- Added an append-only dispatch ledger with separate shipment headers and item quantities. One order can be dispatched across multiple shipments; each dispatch stores a server-generated sequence number, Owner actor, timestamp, optional operational note and exact order-line quantities.
- Owner order detail now reports ordered, dispatched and remaining quantity per item and shows a dedicated dispatch history. Each successful dispatch also creates an immutable audit event.
- Dispatch RPC locks the order row, verifies active Owner/business ownership and existing Basic/Premium order entitlement, requires the order to be Ready or Out for delivery, preserves manual-payment verification rules, rejects duplicate/foreign order lines and prevents dispatch quantities exceeding remaining quantities.
- A new order is marked for dispatch tracking by default. Existing historical orders are marked legacy/untracked so their previous completion workflow is preserved. A tracked order cannot be completed until all ordered quantities have been dispatched. Once any dispatch exists, cancellation is blocked; returns will be handled in the later Returns phase.
- Dispatch and dispatch-item tables have RLS enabled, no direct client table privileges and append-only update/delete triggers. Anonymous RPC execution is denied; authenticated Owner execution goes through a SECURITY INVOKER plan-entitlement wrapper and private SECURITY DEFINER authorization.
- Inventory reservation, stock deduction, stock restoration, COGS and financial posting are intentionally not implemented here; those remain Phase 3/Finance scope. Guest checkout remains launch-locked.
- Live Supabase migrations: `20261207093740_owner_store_order_partial_fulfilment` and `20261207093916_owner_store_order_dispatch_cancel_guard`. Database verification confirmed both private tables exist with RLS, direct anon/authenticated SELECT denied, anon RPC EXECUTE denied and authenticated RPC EXECUTE granted. No existing orders were present for metadata backfill; no customer/order/payment/stock/financial rows were created or modified.
- Application source/tests and CI/deployment status are recorded in the latest handoff after verification. Owner-authenticated manual acceptance remains deferred until the integrated BMS build is complete.


## Owner Store Orders — Partial fulfilment — 7 December 2026

- Added an append-only dispatch ledger with separate shipment headers and item quantities. One order can be dispatched across multiple shipments; each dispatch stores a server-generated sequence number, Owner actor, timestamp, optional operational note and exact order-line quantities.
- Owner order detail reports ordered, dispatched and remaining quantity per item and shows dedicated dispatch history. Each successful dispatch creates an immutable audit event.
- Dispatch RPC locks the order row, verifies active Owner/business ownership and existing Basic/Premium order entitlement, requires the order to be Ready or Out for delivery, preserves manual-payment verification rules, rejects duplicate/foreign order lines and prevents quantities exceeding remaining quantities.
- New orders are marked for dispatch tracking by default. Existing historical orders are marked legacy/untracked so their previous completion workflow is preserved. A tracked order cannot be completed until all ordered quantities have been dispatched. Once any dispatch exists, cancellation is blocked; returns will be handled in the later Returns phase.
- Dispatch and dispatch-item tables have RLS enabled, no direct client table privileges and append-only update/delete triggers. Anonymous RPC execution is denied; authenticated Owner execution goes through a SECURITY INVOKER plan-entitlement wrapper and private SECURITY DEFINER authorization.
- Inventory reservation, stock deduction, stock restoration, COGS and financial posting are intentionally not implemented here; those remain Phase 3/Finance scope. Guest checkout remains launch-locked.
- Live migrations: `20261207093740_owner_store_order_partial_fulfilment` and `20261207093916_owner_store_order_dispatch_cancel_guard`. Database verification confirmed both private tables exist with RLS, direct anon/authenticated SELECT denied, anon RPC EXECUTE denied and authenticated RPC EXECUTE granted. Existing orders count was zero at migration time; no customer/order/payment/stock/financial rows were created or modified.
- Application commit `757d62b45cd5d2185e17620627d7098f2023fa4c`, CI `47792757268` passed both jobs, and Pages deployment `a47aaf89-4641-45c5-bb22-8851a7e6284a` succeeded with the canonical alias. Public homepage request returned successfully.
- Security advisor has 19 existing authenticated SECURITY DEFINER warnings (unchanged); two private-table RLS/no-policy INFO findings are expected because client table access is denied. One existing Auth leaked-password-protection warning remains.
- Owner-authenticated manual acceptance remains deferred until the integrated BMS build is complete.



## Owner Store Orders — Invoice Print/PDF — 7 December 2026

- [x] Added an Owner-only Print / Save PDF action to the existing Order Details view. It generates an A4-friendly, text-based invoice from the existing order detail snapshot and uses the browser print dialog (including Save as PDF); no PDF library or new storage/upload path was introduced.
- [x] Invoice includes matched selected-business identity/contact fields, customer/delivery information, order number/date, item/variant, quantity, unit/line price, subtotal, delivery fee and total.
- [x] Payment and fulfilment status remain separate. No "paid" claim is made for pending/cash-due states; payment proof/reference, private notes and internal decision history are excluded. Printing does not change order/payment state.
- [x] Escaped all dynamic text; automated tests cover totals/status, HTML injection and selected-business mismatch.
- [x] GitHub CI run `47813394672` passed both jobs; Cloudflare Pages deployment `69462107-a053-4b18-8869-e4e00a628132` succeeded for exact commit `6fe1a275c1f81de32e04898a6f9ddf8f719d5e81` with canonical alias.
- [ ] Authenticated Owner browser/print-dialog manual acceptance remains deferred until the complete BMS integrated test run.
- [x] Duplicate Order Owner manual acceptance confirmed passed. [x] CSV/PDF order report Owner manual acceptance confirmed passed on 8 December 2026. Bulk fulfilment status updates with atomic confirmation/audit are implemented; [ ] Owner manual acceptance pending. Notification/reminder and duplicate/repeat-customer indicators remain pending.

