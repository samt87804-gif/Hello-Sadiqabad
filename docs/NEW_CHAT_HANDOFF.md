## Owner Store Notifications & Reminders — Owner manual acceptance PASS — 8 December 2026

- [x] Owner confirmed all nine supplied manual checks passed: legacy notifications remain visible, five per-business defaults are ON, save/refresh persistence works, settings stay isolated across businesses, English/Urdu labels display, existing Read/Unread/Mark All Read work, and mobile layout is usable.
- [x] Acceptance is recorded in `docs/OWNER_STORE_NOTIFICATIONS_PLAN.md` and `PROJECT_ROADMAP.md`.
- [ ] Two additional plan checks were not included in the supplied test list: verify each store-order alert link opens the correct internal Orders page; explicitly reconfirm no customer SMS/WhatsApp/email is sent and Guest Checkout remains locked.
- Application code commit: `9b3b3193c1f1a4e779f3324f30f6eb4eaa3b8303`; CI run `47907409494` passed; exact Cloudflare Pages deployment `93d9fc6a-f37b-4d20-a9f0-ecbed4e06089` succeeded with canonical alias. Later docs-only commit/deployment are recorded below in Git history.

---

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
- Migration `20261207190609_owner_store_order_bulk_fulfillment` applied. Owner manually tested the workflow with two existing orders; all nine supplied desktop/mobile, selection, confirmation, status, audit-history and payment/evidence-preservation checks passed. These were real Owner-authorized order actions, not synthetic test records.
- Permission verification: anonymous EXECUTE denied, authenticated wrapper EXECUTE allowed, private idempotency table RLS enabled and inaccessible directly; no saved batch idempotency requests. Supabase Security Advisor count for existing authenticated SECURITY DEFINER findings remains 19; private RLS-without-policy informational count is 14 (includes the intentionally private table).
- Automated unit tests cover bulk input count, duplicate IDs, allowed status list and decision-reason validation. Exact Cloudflare Pages deployment for application commit `5ce2b15d6b6ca8081b9835ea11ae0ede61a90f9f` succeeded (deployment `1ffc48ab-c42d-49ce-94ae-e95a4baaee0c`, canonical alias assigned). GitHub CI run `47899624435` was still queued at the latest check; do not mark CI passed until its conclusion is verified.
- [x] Owner manual acceptance: Owner confirmed all nine supplied bulk fulfilment tests passed, including desktop/mobile selection, confirmation, resulting statuses, individual audit histories and unchanged payment status/evidence.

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
- [x] Owner manual acceptance: Owner confirmed all six Customer Book Repeat Customer Indicator tests passed, including first recorded order, repeat classification, linked-order count, cross-business isolation and mobile layout. Since no legitimate Store Order currently exists in production, do not create a fake test order. Complete the manual duplicate test when a legitimate source order is available.

---

## Owner Store Orders — Duplicate Order increment — 7 December 2026

- Implemented additive live migration `20261207184002_owner_store_order_duplicate`. The public RPC is `SECURITY INVOKER`; its private helper locks the source order, rechecks active Owner/business ownership and Premium entitlement, and validates the active delivery area plus every current product/variant before creating a new order.
- The new order copies customer and delivery details/instructions and the original item/variant name, quantity and unit-price snapshots. It receives a fresh order ID/number/idempotency key and is created as an Owner Manual order with `cash` / `cash_due` / `pending` states and dispatch tracking enabled. Existing source item prices are preserved; the current catalogue price is not silently substituted.
- Payment proof/reference, paid timestamp/status, fulfilment state, dispatch ledger, cancellation/rejection decisions, delivery attempts, internal notes and prior audit history are not copied. A new server-side audit event records the source order number; the new order detail timeline identifies its source.
- Duplicate is blocked for archived/deleted source orders, wrong-business/unauthorized Owners, non-Premium access, inactive delivery areas, inactive/deleted products or variants, empty/invalid item snapshots and inconsistent source totals. No inventory reservation/deduction is performed (Phase 3 scope).
- Production preflight found 0 existing Store Orders, 0 order items, 0 payment-evidence rows, 0 dispatches and 0 internal notes; no production order/customer/payment records were used or modified for implementation/testing.
- Automated regression coverage passed in GitHub CI run `47893908273`; exact Cloudflare Pages deployment `d13c5a8b-24c8-4db9-a842-d8dcb975636d` succeeded for commit `50fcdfbe148bbe13b4222b5edea3c830e0f1fb6c`. Owner confirmed all Duplicate Order manual tests passed after using a legitimate existing order.

---

## Owner Store Orders — Duplicate Order increment — 7 December 2026

- Implemented additive live migration `20261207184002_owner_store_order_duplicate`. The public RPC is `SECURITY INVOKER`; its private helper locks the source order, rechecks active Owner/business ownership and Premium entitlement, and validates the active delivery area plus every current product/variant before creating a new order.
- The new order copies customer and delivery details/instructions and the original item/variant name, quantity and unit-price snapshots. It receives a fresh order ID/number/idempotency key and is created as an Owner Manual order with `cash` / `cash_due` / `pending` states and dispatch tracking enabled. Existing source item prices are preserved; the current catalogue price is not silently substituted.
- Payment proof/reference, paid timestamp/status, fulfilment state, dispatch ledger, cancellation/rejection decisions, delivery attempts, internal notes and prior audit history are not copied. A new server-side audit event records the source order number; the new order detail timeline identifies its source.
- Duplicate is blocked for archived/deleted source orders, wrong-business/unauthorized Owners, non-Premium access, inactive delivery areas, inactive/deleted products or variants, empty/invalid item snapshots and inconsistent source totals. No inventory reservation/deduction is performed (Phase 3 scope).
- Production preflight found 0 existing Store Orders, 0 order items, 0 payment-evidence rows, 0 dispatches and 0 internal notes; no production order/customer/payment records were used or modified for implementation/testing.
- Automated regression coverage and exact CI/Pages deployment are pending. Owner manual acceptance is pending and must use a legitimate existing order when one is available; do not create a fake production order solely for testing.

---

## Owner manual acceptance — portal session recovery — 7 December 2026

- Owner confirmed all six stale-session recovery tests passed for both Super Admin and Owner Portal: waiting with the browser tab, reopening the protected Admin route, using **Login Again**, signing in again, returning to the Admin Panel, and repeating the flow in Owner Portal.
- Manual acceptance is now passed for the portal re-login recovery change deployed in application commit `d42781c640b58b2dbcea04be62e7eab9427ecef5`.
- The acceptance covers recovery navigation and return-to-route behavior. It does not certify that a genuinely inactive account can sign in; the existing inactive-account denial remains a separate security behavior.
- No Auth settings, RLS, permissions, user records or session lifetime settings were changed.

---

## Owner manual acceptance — Free/Premium subscription cutover — 7 December 2026

- Owner confirmed all five manual test groups passed: Super Admin Premium pricing and history; Admin Free/Premium assignment options and monthly price; Owner Free/Premium plan prices and yearly 40/30/30 schedule; Free/Premium feature restrictions and preserved Free WhatsApp/cover capabilities; public Free business profile capabilities and Premium-only extras.
- This records manual acceptance of the Free/Premium pricing and entitlement cutover only. It does not mark the entire Phase 4 subscription lifecycle complete; renewals, expiry/reminders, payment/Finance lifecycle and other separately listed acceptance gates retain their existing status.
- No test assignment, Owner upgrade request, payment, receipt or business record was created as part of the manual check.

---

## Portal re-login recovery — verification update — 7 December 2026

- Application commit: `d42781c640b58b2dbcea04be62e7eab9427ecef5`.
- GitHub CI run `47890037409` passed both jobs: TypeScript, full automated tests (including the new portal re-login guard regression), production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function typecheck.
- Cloudflare Pages deployment `6ac16d6a-8714-47b4-b61e-e0b7a1909d3b` succeeded for the exact application commit and assigned canonical alias `https://hellosadiqabad.com`.
- Owner confirmed all manual stale-session recovery tests passed; production browser behavior is now manually accepted. No actual account was suspended/activated and no Auth settings, RLS, database or user records were changed.
- Manual acceptance: open a protected Admin/Owner URL after the session has become invalid/unverifiable; confirm **Login Again** signs out the stale client and opens `/login`; sign in with the active account and confirm the intended route is restored. Confirm a genuinely inactive account remains denied at sign-in.

---

## Portal re-login recovery — 7 December 2026

- Production screenshot review found that `RequireRole` displayed “Account Suspended” whenever `isActiveUser` was false. That state is also set when profile/permission verification times out or temporarily fails, so a transient verification problem could be incorrectly described as an Admin suspension.
- Approved fix: replace the misleading suspension assertion with a neutral portal-verification message and add **Login Again** to both inactive/unverified and role-mismatch guard screens. The action signs out the stale client session, then opens `/login?next=<current path>` so the user can authenticate again and return to the intended portal route. Actual inactive-account checks at sign-in remain unchanged; no authorization/RLS checks are weakened.
- Added a focused regression test for the recovery action and route preservation. No database, Auth settings, RLS, user/business data or session lifetime configuration changed.
- Automated checks, CI, exact Pages deployment and live browser acceptance are pending for this increment. Owner manual acceptance remains pending.

---

## Browser smoke exception and verification checkpoint — 7 December 2026

- Main CI for commit `7e84d2c1dee50a0eca2f30c6330a1c19a20b213d` passed. Cloudflare Pages deployment `172e1fdc-905f-4f9d-b445-812483ce46ca` succeeded for that exact `main` commit and has the canonical `https://hellosadiqabad.com` alias.
- The separate Public Add Business Browser Smoke run `47884489880` failed on its WhatsApp-share-action assertion for a government-scheme route. A prior baseline run `47789736079` on commit `ec3fa...` failed in the same smoke suite at the same category of assertion on another scheme route. This is a pre-existing/out-of-scope public-share smoke issue, not attributed to the Free/Premium subscription changes; it has not been changed without approval.
- Database final audit remains clean for this scope: Free Rs. 0; Premium Rs. 749/month and Rs. 7,190/year; Basic catalogue row inactive; 0 Basic businesses, 0 Basic assignments, 0 pending Basic requests; 3 completed historical Basic requests retained; no remaining Basic arguments at business/order entitlement helper call sites.
- Pricing RPCs are public `SECURITY INVOKER` wrappers over private Super Admin-guarded `SECURITY DEFINER` helpers. Security Advisor is back to the prior 19 authenticated SECURITY DEFINER warnings; the 13 private/internal RLS-without-policy informational findings and existing leaked-password-protection warning remain.
- Owner manual acceptance is still pending. No real assignment, Owner upgrade request, payment, receipt or test business was created. Next action is the combined manual acceptance checklist for Super Admin pricing, Free/Premium UI gates and Owner upgrade quotes.

---

## Pricing RPC security hardening — 7 December 2026

- Live Supabase migration `20261207175748_admin_pricing_rpc_invoker_wrappers` applied. The two public pricing RPCs are now `SECURITY INVOKER` wrappers; private `SECURITY DEFINER` helpers perform the work and enforce `private.is_super_admin()`. Anonymous execution is revoked. The private price-history table remains inaccessible directly to anon/authenticated roles.
- Unauthorized no-JWT calls to both pricing RPCs were rejected by the Super Admin guard. No price change or Finance record was created during this check.
- Supabase Security Advisor's authenticated SECURITY DEFINER warning count returned from 21 to the prior baseline of 19. Remaining findings: 13 RLS-enabled/no-policy informational findings (private/internal tables), and the existing Auth leaked-password-protection warning.
- Application CI for commit `6fae8ffc217d5dde443f7dd9c571dba4eff2a780` passed: TypeScript, automated tests, production build and Edge Function type-check. Cloudflare Pages deployment `92e59efc-39a9-4966-b99f-5c0ae05d8b2b` succeeded for that exact `main` commit and has the canonical `https://hellosadiqabad.com` alias.
- The separate Public Add Business Browser Smoke later failed at a government-scheme WhatsApp-share assertion; a prior baseline run also failed in the same category. See the browser smoke exception checkpoint. Owner manual acceptance remains pending; no production test businesses, assignments, receipts or payments have been created.
- Next: confirm the public browser smoke result, verify production UI/RPC behavior, then issue the combined Owner/Super Admin manual acceptance checklist. Do not mark manual acceptance passed until the Owner confirms.

---

## Free/Premium entitlement consolidation — 7 December 2026

- Live Supabase migration `20261207174444_free_premium_entitlement_consolidation` applied. The private business-plan entitlement helper now accepts Premium only; all legacy helper call sites that requested Basic were moved to Premium.
- Legacy Basic effective access now resolves to Free. Owner global search, image-change entitlements, offer-poster checks, business-plan limit enforcement, business field review and public search ranking follow the Free/Premium model. Generic moderation can no longer approve a plan-upgrade submission; plan activation must use the payment-verification review workflow.
- Live database assertions passed: 0 Basic businesses, 0 Basic assignments, 0 pending Basic requests, 3 completed historical Basic requests preserved, and 0 remaining Basic arguments at business/order entitlement-helper call sites.
- Frontend source is aligned: only Free/Premium demo plans; Free WhatsApp and cover-image entitlements preserved; product catalogue, promotional offers, offer posters, Store Orders, manual orders, Customer Book, Expenses and financial reports are Premium-only. Legacy Basic business rows are presented as Free access. Historical finance types and records remain supported.
- Current code changes and regression updates are committed on `main`. CI and exact Cloudflare Pages deployment were subsequently verified in the later verification checkpoint; authenticated Owner/Super Admin UI behavior remains pending manual acceptance.
- Next: run CI, TypeScript, regression tests and production deployment checks; inspect any failures before issuing the combined manual acceptance checklist. Do not create test businesses, assignments, receipts or payments in production.

---

## Free/Premium backend pricing cutover — 7 December 2026

- Live Supabase migration `20261207173412_free_premium_effective_dated_pricing` applied. Added append-only private Premium price history and Super Admin-only price update/history RPCs; Premium catalogue now Rs. 749/month and Rs. 7,190/year. Basic catalogue row retained but inactive for new selection/history compatibility.
- Admin assignment reads the central Premium monthly price and snapshots `price_version_id`. Owner upgrade requests accept Premium only and save the quoted price version. Admin review honors the saved quote; verified Finance assignment records the same version. Existing yearly 40/30/30 allocation remains unchanged.
- Live audit after migration: 0 Basic businesses, 0 Basic assignments, 0 pending Basic requests; 3 completed historical Basic requests remain unchanged. No assignment, payment, receipt, or Owner request was created during migration.
- SQL post-deployment checks passed for catalogue prices, history row, inactive Basic catalogue, assignment version column, Premium-only request/review guards and Finance version snapshot. Security Advisor reports 21 authenticated SECURITY DEFINER warnings (2 added for the new protected pricing RPCs), 13 RLS-enabled/no-policy informational findings (including the private append-only price table), and the existing Auth leaked-password-protection warning. The new public RPCs enforce Super Admin authorization internally; this advisor warning requires later review.
- Admin/Owner UI is deployed from the existing app commit `6412a2673852fd1c468afa61cc2591de91f4c1ff`; the exact Pages deployment succeeded. Pricing and subscription workflows still need Owner manual acceptance. Do not test with real payments or create fake finance records.
- Next: complete Free/Premium entitlement consolidation and regression coverage, then provide the combined manual acceptance checklist. Owner acceptance remains pending.

---



## Free/Premium implementation progress — 7 December 2026

- Re-verified live subscription data: 569 Free businesses, 3 Premium businesses (currently archived), 0 Basic businesses, 0 Basic plan assignments and 2 Free plan assignments. The 3 completed historical Basic plan-upgrade submissions remain audit history and are not to be deleted or rewritten.
- Added the first Admin/Owner UI code slice on main: Admin Finance now has Premium monthly/yearly price controls and price-history UI; Admin direct assignment reads the current Premium monthly price from the plan catalogue; Owner Plan & Payment shows only Free and Premium and uses the approved Rs. 749/Rs. 7,190 fallback values.
- Application commits: `cbe387bea92f7a50c5b28e9d56f34583682f80cf` and follow-up cleanup `6412a2673852fd1c468afa61cc2591de91f4c1ff`. CI runs are pending/in progress at this checkpoint; no matching successful CI or Pages deployment has yet been verified.
- A rollback-only SQL syntax test passed for the initial append-only Premium price-history table and Super Admin pricing RPC design. The transaction was rolled back; no production schema or price changed. Live catalogue prices remain Premium Rs. 1,200/month and Rs. 9,999/year until the coordinated backend migration is ready.
- Remaining before this increment can be accepted: apply a reviewed migration that centralizes effective-dated price snapshots across Admin assignment and Owner request/review/finance paths; then verify the price update RPC, assignment/request snapshots, Finance history, role restrictions and no Basic new-path behavior. Complete entitlement consolidation and legacy Basic handling in a separate tested pass. Do not claim deployment or manual acceptance until verified.
# Latest checkpoint — Owner-approved Free/Premium-only subscription direction — 7 December 2026

- Owner changed the product model from Free/Basic/Premium to exactly **Free and Premium**. Basic is to be removed from new plan comparisons, requests, assignments, renewals and entitlement design after a safe transition.
- Free is Rs. 0 with all Free features. Premium contains all paid features. Initial Premium prices: Rs. 749/month and Rs. 7,190/year.
- Super Admin must edit monthly and yearly Premium prices in Admin Panel. One central authoritative catalogue must feed public plan cards, Owner Plan & Payment, Admin assignment/review and new assignment calculations; avoid hard-coded duplicate prices.
- Price changes are effective-dated; existing assignment snapshots, active subscription terms, receipts and historic Finance records must not be silently rewritten.
- Explicit Free capabilities remain Free; all former paid Basic-only/shared Basic/Premium capabilities move to Premium unless Owner later approves otherwise.
- Existing annual 40/30/30 installment and reminder/grace/payment-verification safeguards remain unchanged for now.
- **Blocker before cutover:** Owner has not decided how existing Basic subscribers should transition. Do not auto-convert, cancel, extend, reprice or downgrade their active assignments. Preserve current behavior until the Owner decides.
- No code, database, entitlement, subscription, payment, checkout lock or production behavior changed by this planning checkpoint.
- First next task: audit live subscription/Finance schema and code, all Admin/Owner/public price consumers, plan entitlement gates and legacy Basic paths; design Admin-managed effective-dated Premium pricing and safe compatibility. Existing Basic transition requires Owner decision before production cutover.

# Latest checkpoint — Owner Store Order Invoice Print/PDF — 7 December 2026

- Owner Store Order Details now includes **Print / Save PDF**. It opens a clean A4-friendly invoice document using the existing server-loaded order snapshot; the browser print dialog can print it or save it as PDF.
- Invoice includes the selected business's current name/address/area/phone/email only when its ID matches the order's business, customer/delivery details, order date/number, item/variant, quantity, unit price, line total, subtotal, delivery fee and order total.
- Payment status and fulfilment status are explicitly separate. Invoice does not claim unpaid/pending orders are paid, does not expose payment proof/reference, Owner-only notes, decision reasons or customer private notes, and does not mutate order/payment state.
- Dynamic text is HTML-escaped. A mismatched selected business cannot leak its contact information into another business's invoice. No schema/migration, RLS, subscription, financial ledger, checkout lock or customer/order record changed.
- Application commit: `6fe1a275c1f81de32e04898a6f9ddf8f719d5e81`. GitHub CI run `47813394672` passed both jobs: TypeScript, automated tests (including invoice content/escaping/business-isolation tests), production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function typecheck.
- Cloudflare Pages deployment `69462107-a053-4b18-8869-e4e00a628132` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`. Authenticated Owner browser/print-dialog behavior has not been manually verified.
- No real customer/order/payment/financial records were created or changed. Owner integrated manual acceptance remains deferred until the full BMS build is complete. Guest checkout remains locked.
- Next Phase 2 item: duplicate order. Before implementation, define safe copy semantics so a new order never inherits the original payment proof, payment status, fulfilment status, dispatches, cancellation/rejection decisions, internal notes or audit history.

# Latest checkpoint — Owner Store Orders Partial fulfilment — 7 December 2026

- Partial dispatch supports multiple shipments per order with exact order-item quantities, server-generated dispatch numbers, Owner actor, timestamp and optional note.
- Server-side row locking, active Owner/business/plan checks, payment verification checks, duplicate/foreign item rejection and remaining-quantity limits protect dispatch operations.
- Owner detail exposes per-item ordered/dispatched/remaining quantities plus immutable dispatch history. New orders require all quantities to be dispatched before completion; historical orders retain legacy completion behavior.
- Once a shipment is recorded, cancellation is blocked pending the future Returns workflow. No inventory reservation/deduction, COGS or financial posting is included.
- Live migrations: `20261207093740_owner_store_order_partial_fulfilment` and `20261207093916_owner_store_order_dispatch_cancel_guard`. Private dispatch tables use RLS, deny direct client table access and have immutable update/delete triggers; anonymous RPC execution is denied.
- Application commit: `757d62b45cd5d2185e17620627d7098f2023fa4c`; GitHub CI run `47792757268` passed both jobs (TypeScript, all automated tests, production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function typecheck).
- Cloudflare Pages deployment `a47aaf89-4641-45c5-bb22-8851a7e6284a` succeeded for that exact commit, with canonical alias `https://hellosadiqabad.com`. The public homepage request returned successfully.
- Supabase security advisor: 19 authenticated SECURITY DEFINER warnings remain unchanged. The 12 RLS-enabled/no-policy INFO findings include the two new private dispatch tables; this is intentional because direct client table access is denied and all writes use guarded RPCs. One existing Auth leaked-password-protection warning remains.
- No real customer/order/payment/inventory/financial rows were created or modified. No order was dispatched. Owner-authenticated manual acceptance remains deferred until the complete BMS is built; guest checkout remains locked.


# Latest checkpoint — Owner Store Orders Accept/Reject decisions — 7 December 2026

- Added a distinct `rejected` fulfilment status; it is separate from `cancelled` and from payment-proof `rejected`. Existing orders/statuses were not rewritten.
- Pending orders can be accepted, rejected or cancelled. Both Accept and Reject require a trimmed 3–500 character reason. Rejected is terminal; later fulfilment transitions are blocked.
- Payment/fulfilment separation is preserved. Order rejection and cancellation are blocked while payment is pending verification, verified or COD cash has been received. Payment-proof review remains its own independent action/status.
- The public RPC wrapper is SECURITY INVOKER and enforces the existing Basic/Premium order entitlement; the private SECURITY DEFINER implementation rechecks active Owner, business ownership and row lock. Anonymous EXECUTE is denied. Legacy 2- and 3-argument RPC signatures remain for compatibility but cannot accept/reject without the mandatory reason.
- Accept/reject reason, from/to status, payment status, Owner actor and server timestamp are stored in the existing append-only audit log. Owner order detail history now returns and displays decision reasons. No reason text was added to customer-facing or public projections.
- Owner UI has required-reason Accept Order / Reject Order actions; Admin read-only order list labels the new status. Dashboard KPI adds a separate Rejected Orders count.
- Live Supabase migration ledger version: `20261207092246` (`owner_store_order_accept_reject_decisions`). The repository migration filename is aligned to this exact live version.
- GitHub CI run `47789904482` passed both jobs (TypeScript, automated tests, production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function typecheck). Cloudflare Pages deployment `b530a708-965e-4fdc-b476-8c36ee0a8570` succeeded for exact app commit `8ae4d2921e1f02072464dc4585ebcd8ea712363c`; canonical alias `https://hellosadiqabad.com` assigned.
- Database checks confirm the new fulfilment constraint, reason-aware RPC, Owner history projection, rejected KPI and anon/authenticated EXECUTE boundaries. Security advisor still reports 19 existing authenticated SECURITY DEFINER warnings; count is unchanged from baseline.
- No real order/customer/payment/inventory/financial records were created or modified. No order was accepted/rejected during implementation. Guest checkout remains launch-locked. Production Owner-authenticated behavior and integrated manual acceptance remain pending until the full Business Management System build is complete.
- Next Phase 2 increment: partial fulfilment. Preserve the future inventory rules: no stock reservation/dispatch deduction until the Phase 3 inventory ledger is implemented; partial quantities must be explicitly recorded and auditable.

# Latest checkpoint — Owner Store Orders customer delivery instructions — 7 December 2026

- Added optional customer-provided delivery instructions (maximum 500 trimmed characters) to the guest Store Cart checkout payload and form. The checkout launch lock remains false; no guest order was created.
- Live additive migration ledger version `20261207091424` (`owner_store_order_customer_delivery_instructions`) adds nullable `private.store_orders.delivery_instructions`, a 1–500 trimmed-character constraint, a backward-compatible 11-argument private/public RPC overload and Owner detail projection. Existing 10-argument RPC remains intact.
- Edge Function validates and normalizes the optional field, includes non-empty instructions in the idempotency request hash, and sends it through the new service-role-only RPC. Empty/omitted instructions retain the previous request-hash shape for compatibility with retries. Deployed `create-guest-store-order` version 8 with its existing `verify_jwt=false` setting unchanged.
- Owner Order Details displays the instructions separately from address and private internal notes. The Owner detail RPC alone exposes the field; Admin read-only details and public responses do not. Instruction text is not copied into audit logs. No historical orders were backfilled; current non-null row count is zero.
- Database privilege check: anon cannot execute the new public RPC; authenticated cannot execute the private overload; service_role can. GitHub CI run `47788174478` passed both jobs (TypeScript, tests, production build, dependency advisory gate, SDK syntax and Edge Function typecheck). Cloudflare Pages deployment `8fd400d8-f569-4a90-8244-900af6358fba` succeeded for exact app commit `0d19f021a4db909c51ca42431b5c8b2942e26017`; canonical alias assigned.
- Production checkout remains locked by design, so end-to-end guest submission and Owner display against a newly created real order are not yet behavior-tested. No real customer/order records were created or modified. Integrated Owner manual acceptance remains deferred until the full Business Management System build is complete.
- Next Phase 2 increment: Owner order Accept/Reject decisions with mandatory reasons and immutable history. Before implementation, inspect the current lifecycle and resolve whether rejection should be a distinct fulfilment state or use the existing cancellation state; do not silently conflate payment-proof rejection with order rejection.

# Latest checkpoint — Owner Store Orders cancellation reasons and failed delivery attempts — 7 December 2026

- Application changes are prepared in the current `main` increment. Cancellation requires a reason; failed delivery attempts are immutable timeline events and leave fulfilment status unchanged.
- Live additive migrations applied: `20261206233844_owner_store_order_cancellation_and_delivery_attempts` and `20261206233940_fix_store_delivery_attempt_event_id_type`.
- App source adds client validation, Owner UI controls, server RPC calls and timeline presentation/tests. GitHub CI `47717698938` passed all configured jobs; Cloudflare Pages deployment `ec6668e0-b015-47a6-8e07-c9d6ef565ce5` succeeded for exact commit `0f1462b17f5b674afcfb8000d19bb74b0b0963bb` with canonical alias. Owner-authenticated production behavior and manual acceptance remain pending.
- Owner manual acceptance remains deferred until the integrated Business Management System is complete.
- Next Phase 2 work after this increment: customer instructions workflow, then accept/reject lifecycle reasons and partial fulfilment planning with inventory reservation/dispatch rules. Do not merge these separate workflows prematurely.

# Latest checkpoint — Owner Store Orders private internal notes — 7 December 2026

- Added an Owner-only private notes panel to existing Order Details. Notes are append-only, server-stamped, 3–1000 trimmed characters and reloaded after save.
- Live migration `20261207130000_owner_store_order_internal_notes` applied. Private table RLS enabled, direct table privileges denied to anon/authenticated/service_role, immutable update/delete trigger installed. Private SECURITY DEFINER helpers validate active Owner/business ownership; public add-note wrapper is SECURITY INVOKER and enforces existing Basic/Premium entitlement. Anonymous execute denied.
- Detail RPC returns notes only to the owning Owner. Admin read-only detail/customer/public flows do not include notes. Audit log stores note ID/length, not note body. No order/customer/payment records created or changed.
- GitHub CI run `47708239040` passed for exact application commit `fe92cfa699a484fe2e06da8ba7d97ca704a37e04` (TypeScript, tests, dependency gate, SDK syntax, production build and Edge Function typecheck). Cloudflare Pages deployment `befc5708-a8da-4c6a-9f13-6b6b421e2742` succeeded for the same commit and canonical alias.
- Rollback-only synthetic test verified immutable update/delete protection; live notes table has zero rows. Owner integrated manual acceptance remains pending. Customer delivery instructions/messaging remain separate pending work.

# Latest checkpoint — Owner Store Orders advanced filters — 7 December 2026

- Added customer name/mobile, product/variant, delivery area/address, order source (guest vs Owner manual) and min/max order-total filters to the existing Owner Store Orders list. Filters run server-side before pagination and combine with current payment/fulfilment/date/search/sort and selected-business scope.
- Added an additive 15-argument RPC overload while retaining prior 7- and 9-argument signatures. Public wrapper is SECURITY INVOKER and enforces Basic/Premium entitlement; private helper revalidates active Owner/business. Anonymous execute denied. Live migration: `20261207100000_owner_store_order_advanced_filters`.
- Separate delivery-method filter remains pending because the verified live schema has no delivery-method field; area/address search is not a substitute. No order/customer/payment/financial data or checkout settings changed.
- CI, exact-commit Pages deployment and Owner manual acceptance are pending. Manual acceptance remains deferred until the integrated Business Management System is ready.

# Latest checkpoint — Owner Store Orders server-side KPI dashboard — 7 December 2026

- Baseline: `3a96e3215a71e4a3e098b00cbfa6e73c22d7f805`; prior quick date preset CI run `47705197195` passed and exact-commit Cloudflare Pages deployment `029a604e-aeeb-4b24-8495-17c385a3d615` succeeded.
- Added an Orders Overview with 10 full-range operational counts: total, new, processing, ready to ship, out for delivery, delivered, cancelled, payment pending, payment rejected and cash due.
- KPI query uses selected business + inclusive PKT From/To dates, excludes soft-archived orders and is independent of list search/status filters/pagination. Payment counts are separate from fulfilment and are not revenue.
- Live additive migration `20261207010000_owner_store_order_kpis` applied; private helper revalidates active Owner/business; public wrapper is SECURITY INVOKER and enforces Basic/Premium Store Orders access. Anonymous execute denied; existing security advisor warning count unchanged.
- Response validation and unit tests added. GitHub CI `47706543454` passed for application commit `d5224f9b8cbb367523bb4570872263fa02cc75e3`; Cloudflare Pages deployment `978fe5cf-5c26-42ca-a311-2da6db7cb814` succeeded for exact latest main/docs commit `cd56fbdf112b39e04f136dab50269a2f252ed7ff` and canonical alias. Owner integrated desktop/mobile manual acceptance remains deferred until all Business Management System phases are built.
- No customer/order/payment records, subscription history, RLS policies, checkout settings, or existing data were changed.

---

# Latest checkpoint — Owner Store Orders PKT quick date presets — 7 December 2026

- Current baseline before this increment: `6a0eacf42f94269a2c5f24bb5a7d797986fbf7ef`; latest CI run `47703593805` succeeded and exact-main Pages deployment `1e0e557d-6519-4819-ad6f-6f1086b78417` succeeded for that baseline.
- Added Today, Yesterday, Last 7 days and Last 30 days shortcuts beside existing custom PKT date inputs. Date calculations use Asia/Karachi and preserve the existing server-side inclusive date filter.
- Added deterministic unit tests for all presets and UTC-to-PKT rollover. No database migration, customer/order/financial data, subscription, RLS, Auth or checkout setting is changed.
- GitHub CI `47705197195` passed and Cloudflare Pages deployment `029a604e-aeeb-4b24-8495-17c385a3d615` succeeded for exact commit `3a96e3215a71e4a3e098b00cbfa6e73c22d7f805`. Owner manual acceptance remains deferred until the full Business Management System is ready.

---

# Latest checkpoint — Owner Store Orders Phase 2 date filters and Premium trial scope — 7 December 2026

- Owner confirmed Premium free trial applies to exactly one selected business only, not all linked businesses. Admin approval mode and repeat-trial eligibility remain open decisions.
- Phase 2 increment implemented in source: Store Orders supports inclusive From/To dates in Asia/Karachi, server-side filtering before pagination, clear-date action and client date validation. Existing search/status/sort, selected-business scope and Basic/Premium entitlement wrapper are preserved.
- Added tests for valid/partial dates, invalid dates and reversed ranges. Live migration `20261206211855_owner_store_order_date_filters` was applied and privilege-checked; verify the repository commit/CI/Pages deployment before relying on production application availability.
- Integrated Owner manual acceptance remains deferred until the full Business Management System is ready.

---

# Latest checkpoint — Premium free-trial requirement recorded — 7 December 2026

- Owner requested an application-based one-calendar-month Premium free trial for eligible Free-plan Owners.
- Requirement recorded in the Business Growth master plan, Owner Business Management System plan and roadmap. It is planning-only; no trial has been enabled and no subscription, receipt, assignment, business or Owner data was changed.
- Required lifecycle: authorized activation with server timestamps/countdown; automatic Free entitlement fallback at expiry unless paid upgrade is effective; retain all records and restore paid-plan access after later upgrade; immutable audit history and replay/eligibility protections.
- Owner confirmed: the trial applies to exactly one selected business only, even when the Owner has multiple linked businesses. Still to confirm before trial implementation: Admin approval vs automatic approval and one-time/repeat eligibility.
- Current application source remains cfbe47485d0e7ca33137cff57a1049f79ac37722. Next execution order from the Business Growth master plan is Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 → Phase 8 → Phase 9 → Phase 1. Continue Phase 2 Advanced Orders after rereading current source, active plan, migrations, RLS and tests.

---

# Latest checkpoint — Owner Store plan entitlements and Basic manual orders — 7 December 2026

- Basic manual orders now accept customer name/mobile directly. The server creates/matches a private business-customer identity and links the order. Premium saved-customer selection remains.
- Customer Book and Expenses are Premium-only in UI and server RPCs. Store Orders require active Basic/Premium. Expired plans resolve to Free. Basic dashboard shows only simple collected sales and order totals.
- Live migrations: `20261206202248`, `20261206202342`, `20261206202428`, `20261206202713`. Public wrappers are SECURITY INVOKER; helper validates active Owner/business ownership/effective plan; anonymous execute denied.
- No business/customer/order/expense/Finance rows, subscription history, RLS policies or checkout flags changed. No test customer records created.
- Automated entitlement contract tests, TypeScript, production build, dependency advisory gate and Edge Function typecheck passed. GitHub CI run `47697932505` passed both jobs: TypeScript, all automated tests (including the entitlement contract suite), production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function typecheck. Cloudflare Pages deployment `012e7d55-3c20-47f9-890d-afffb0445f38` succeeded for exact main commit `1fe8ffb1b7fabf274c99c3ed970e8cde23e1a2ab`; deploy stage is `success` and the canonical `https://hellosadiqabad.com` alias is assigned.
- Logged-in Owner UI behavior and responsive device behavior remain pending manual acceptance, deferred until integrated Business Management System completion.

**Next:** continue Phase 1 common filters/date ranges/export primitives and unified Management Center overview, after fresh source inspection.

---

# Latest checkpoint — Owner Global Search implementation — 7 December 2026

- Added the shared Owner Global Search UI to the common Owner workspace and Store Orders. It searches the selected business only, debounces input, clears stale results on business switches and does not cache private data offline.
- Added a dedicated minimal-result RPC via live migration `20261206195430`. It revalidates active Owner + business ownership server-side, applies effective plan gates (Free: none; Basic: Orders/Products; Premium: all four), and returns only ID/type/title/subtitle with 5 results per module / 20 total.
- Orders, Customers, Expenses and Products pages accept the query string. Expenses global search clears the default date range; product filtering does not affect plan-limit counts.
- Automated tests added for result normalization, allowed types, safe destinations and result bounds. GitHub CI `47694626607` passed all jobs. Cloudflare Pages deployment `ec1faed8-8cc1-449e-94e3-58f0c61eacd2` succeeded for exact application commit `b06aaa287af877a7b3d1d2df8019aa11aa8f4cfd` on `main` with the production alias. Logged-in Owner behavior remains pending manual acceptance.
- No existing CRUD access, RLS policies, Auth, customer/business/financial records, subscription prices/history, checkout lock or infrastructure settings were changed.
- Known follow-up: existing Customers/Expenses and Store Orders list/mutation RPCs do not all enforce the approved plan matrix. Global Search gates results correctly, but direct existing module access remains a separate entitlement-hardening task before final release.
- Owner manual acceptance remains deferred until the integrated Business Management System build is ready.

**Next:** verify CI and exact production deployment for this increment, then continue Phase 1 common filters/date ranges/export primitives and unified Overview foundation.


---

# Latest checkpoint — Business Management Center Phase 1 Alerts & Notifications — 7 December 2026

- Extended existing Owner Notifications inbox with English/Urdu search, read/unread/all filter, notification-type filter, result counts, clear-filters action and separate no-match/empty states.
- Existing safe internal links, read/unread actions, mark-all-read, realtime refresh and Owner-account unread badge are preserved. Navigation label changed only; `/owner/notifications` route remains the same.
- Live notification schema has no `business_id`, due date, schedule or source-record reference. Existing read RPC is scoped to `auth.uid()`. Inbox remains account-wide; business-specific alerts and scheduled reminders are deferred pending additive schema/RLS/RPC design.
- Automated filter tests added. No database/RLS/Auth, customer/business/order/financial data, plan or checkout setting changed.
- Owner integrated desktop/mobile manual acceptance remains pending until full system build.
- Next: inspect and define safe global search across currently existing Owner modules; confirm module-specific authorization, privacy, entitlement and bounded result contracts before implementation.

---

# Latest checkpoint — Business Management Center Phase 1 selected-business context — 6 December 2026

- Added reusable OwnerBusinessContext to the shared Owner shell and Store Orders. The active business, category/area, listing status and plan are visible even when an Owner has only one linked business; a switcher appears for multiple businesses.
- Unified selected-business resolution priority and persisted Store Orders selection under the existing signed-in-Owner-scoped preference key. Existing request-sequence guards continue to discard stale responses.
- Added unit tests for route/current/persisted selection priority, invalid IDs, empty lists and user-scoped storage keys.
- No database/RLS/Auth, plan, business/customer/order/financial data or checkout changes.
- Owner visual/manual acceptance remains pending until the integrated Business Management System build is ready.

- Verification evidence: exact-main commit `b2b7482d0f8f238e2c5e00c550f4e516ff1873e9`; GitHub CI run `47687301666` passed TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck. Cloudflare Pages production deployment `7c286524-fa78-47ed-8d13-04be6ac026ac` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Production Owner UI and device behavior remain unverified pending the integrated manual acceptance run.
- Next: continue Phase 1 with workspace overview/shell, common filter/export primitives, and server-authorized alert/search contracts; inspect each existing implementation before adding new modules.

---

# Latest checkpoint — Business Management Center Phase 1 navigation increment — 6 December 2026

- Grouped the 20 existing Owner Portal destinations into five labelled sections: Business Management, Business Profile, Store Setup, Engagement and Account. Desktop sidebar and mobile menu both use the groups.
- All existing Owner routes, active-route behavior, unread notification badge, mobile menu close behavior and sign-out are preserved.
- Added `scripts/owner-business-management-nav.test.mjs`; CI run `47686167077` passed TypeScript, automated tests, production build and Edge Function typecheck.
- Exact main commit: `c24a0e325e28ad714081f34add99b3c8af8400ae`. Cloudflare Pages deployment `2dc6144d-57f4-4d34-a47f-c35dd302fd50` succeeded and canonical alias is assigned.
- Owner desktop/mobile visual acceptance is pending. This is only Phase 1 increment 1; the new module screens, shared alerts/search and workspace foundation remain to be built.
- No database, RLS, Auth, business/customer/financial records, plan entitlements or checkout locks were changed.

## Next implementation step
Continue Phase 1 Business Management Center foundation: inspect and implement the selected-business context, shared workspace shell and server-authorized search/alert contracts without introducing duplicate analytics, notification or customer/order systems. Re-read the latest master plan and current main source before changes.

---

# Latest checkpoint — Owner Business Management System full-scope plan approved — 6 December 2026

## Owner direction
- Owner requested implementation of every feature in the supplied connected Business Management System specification. The complete feature inventory and phase sequence are recorded in `docs/OWNER_BUSINESS_MANAGEMENT_SYSTEM_MASTER_PLAN.md`.
- Delivery order: Phase 0 planning/source audit, then Phases 1–10 in the plan. Existing Owner Dashboard, Customer Book, Expenses, manual cash Orders and Store Orders are foundations to extend; no replacement or duplicate subsystem.
- User-facing integrated manual acceptance is planned after the system build. Automated tests, permission checks, rollback-only database tests and CI remain mandatory during development; safety checks cannot be deferred until after release.

## Verified existing foundations and boundaries
- Owner Dashboard increment 2, Customer Book CRUD, Expense Register CRUD, manual cash Orders and 1/7/30/90-day business summary are already implemented and Owner-manually accepted.
- Store Orders has separate payment/fulfilment states, Owner proof review, detail/history and Admin read-only inspection. Product variants already exist.
- Inventory stock ledger/reservations, supplier purchasing, warehouses, full CRM/loyalty, central accounting/cashbooks, returns/refunds and advanced ERP are future work.
- Current Basic/Premium entitlement matrix and historic Finance records must be preserved; no plan pricing/entitlement transition is authorized by this feature request.
- Public guest checkout remains locked in frontend and server; no production launch or paid subscription activation is authorized here.

## Approved phase sequence
1. Phase 1 — Business Management Center foundation.
2. Phase 2 — Advanced Orders.
3. Phase 3 — Inventory core and order integration.
4. Phase 4 — Suppliers, purchasing, warehouses and barcode.
5. Phase 5 — Customer CRM and loyalty.
6. Phase 6 — Central Hisab Kitab/accounting engine.
7. Phase 7 — Returns, exchanges and refund operations.
8. Phase 8 — Connected automation, alerts, global search and reports.
9. Phase 9 — POS, quotations, purchase planning, staff roles, multi-branch and read-only AI insights.
10. Phase 10 — integrated hardening, release and ongoing SEO.

## Critical business-policy checkpoints
- Confirm stock reservation at order acceptance and stock deduction at dispatch (partial dispatch per line) before Phase 3 schema/RPC work.
- Confirm any change to Basic/Premium access before altering entitlements.
- Confirm refund authorization/payout and loyalty reward/eligibility rules before financial mutations.
- Confirm opening balances/history policy before enabling a complete P&L/Balance Sheet.
- All records remain business-scoped; private Owner/customer/payment data is never cached offline; financial/stock changes are atomic, idempotent and auditable.
- Only synthetic test fixtures may be used. No real customer/business records or fabricated payments/receipts.

## Next task
Begin Phase 1 only after a fresh focused read of the current main source, routes/navigation, plan entitlement source, notifications, search, RLS/RPCs and live Supabase migration ledger. Implement a narrow compatible foundation slice, then update the master plan, Owner Portal audit plan, roadmap and this handoff. Keep integrated manual acceptance pending until the system build is ready.

---

# Latest checkpoint — Four-business paid-plan scenario: synthetic rollback-only verification — 6 December 2026

## Owner approval and safe scope
- Owner approved only the safe alternative: represent the four selected business scenarios with synthetic fixtures and run rollback-only database tests. The four selected live businesses and their linked Owner accounts were not used or changed.
- Existing production Supabase was inspected read-only first: Finance ledger was empty (0 assignments, 0 receipts, 0 installments, 0 adjustments); current catalog values were Basic Rs. 500/month and Premium Rs. 1,200/month.

## Test results
- Four ownerless, archived synthetic fixtures were exercised through `public.admin_assign_business_plan`:
  1. Basic renewal — Rs. 500 fee, Rs. 0 received, Rs. 500 outstanding.
  2. Premium renewal — Rs. 1,200 fee, Rs. 0 received, Rs. 1,200 outstanding.
  3. Basic-to-Premium change — Rs. 1,200 standard, Rs. 1,000 agreed, Rs. 200 waived, Rs. 0 received, Rs. 1,000 outstanding.
  4. New Free-to-Premium assignment — Rs. 1,200 fee, Rs. 0 received, Rs. 1,200 outstanding.
- Assignment kind, plan pricing, period boundaries, waiver and outstanding assertions passed. Three negative guards rejected discount-without-reason, overpayment and bank transfer without a reference.
- No receipt or payment evidence was created. The transaction ended with an intentional rollback after successful assertions.
- Post-rollback read-only verification: 0 Finance assignments, 0 receipts, 0 installments, 0 receipt adjustments, 0 synthetic businesses and 0 synthetic audit rows.

## Boundaries and remaining acceptance
- This test is database-only. Fixtures were ownerless; Owner notification and Owner Portal UI behavior were not covered. It does not complete Admin/Owner manual acceptance or the Phase 4 monthly-schedule UI acceptance.
- The four selected live businesses, their Owners, current plan assignments and financial history remain unchanged. No real paid plan was activated; no checkout flag, subscription, RLS/Auth setting or production business data was changed.
- The real four-business paid-plan activation and production launch remain separate approval scopes. Guest checkout stays locked.

# Latest checkpoint — Phase 6 end-to-end acceptance and final launch-gate audit — 6 December 2026

## Scope and Owner acceptance
- Owner explicitly confirmed all manual tests passed: synthetic guest order creation, guest-token-bound payment proof, WebP compression/upload, proof confirmation/replay protection, Owner private preview, payment verification and fulfilment completion.
- Evidence `c6729be0-db6f-437a-b3b4-a9694c26ff86`: live DB showed evidence `verified`; linked PKR 1 guest order payment `verified`, fulfilment `completed`; WebP size 44,278 bytes.

## Exact QA cleanup
- Existing cleanup worker response: HTTP 200, `claimed=1, deleted=1, retry_scheduled=0`.
- A fresh private inspect capability returned HTTP 404 for the exact former R2 object.
- Removed exact evidence, order item, order, synthetic customer, inactive QA product, disabled fake payment method and all exact-object capabilities. Final QA DB/RPC/capability counts are zero; system audit logs retained.
- Test Business Awais business, Owner account, Basic plan and published listing were preserved.

## Temporary QA harness retirement
- Removed temporary Super Admin QA component, Admin nav entry/route, API helper and original harness test.
- Removed QA-only Edge Function branch; guest checkout is again blocked by the normal server-side launch guard.
- Dropped QA RPC wrappers through migration `20261206180222_phase6_remove_guest_checkout_qa_harness`.
- Added `scripts/phase6-qa-retirement.test.mjs` to prevent accidental reintroduction and protect the closed checkout guard.

## Current production state and verification
- GitHub main implementation commit: `65660c9207dc2013de5c40bba59c155ba2ce2479`.
- CI run `47682764071`: passed Edge Function type-check, TypeScript, automated tests and production build.
- Cloudflare Pages deployment `c982adf4-40ef-4ab1-a966-c4cd8a0116a6`: success for the exact commit; canonical alias `https://hellosadiqabad.com`.
- Edge Functions: `create-guest-store-order` ACTIVE v7, `store-payment-proof` ACTIVE v5, cleanup worker ACTIVE v4; deployed sources match GitHub main.
- StoreCart frontend flag and server `STORE_CHECKOUT_LAUNCH_ENABLED` are both false. Live create-order smoke returned HTTP 503 `Guest checkout is not open yet.`.
- Read-only database audit: Test Business Awais remains published on Basic; its store settings, delivery areas and payment methods are all absent (zero rows). QA products/orders/evidence/capabilities/RPCs are all zero.
- Daily cleanup cron remains active at 02:00 UTC. No RLS/auth policy or subscription/plan setting was changed in the QA retirement.

## Final launch gate / next action
- Synthetic end-to-end acceptance and cleanup gates are closed.
- Production launch, guest-checkout unlock, paid-plan/subscription activation and the four-business paid-plan test remain separate scope. They require a separate explicit Owner approval.
- Do not change frontend/server checkout locks or activate paid plans before that approval. No production launch has been performed.

# Latest checkpoint — Owner Dashboard Business Management Center increment 2 — 6 December 2026

## User authorization and requested scope
- Owner directly authorized a more useful responsive Owner Dashboard with Today, 7D, 30D and 90D KPI cards; sales, orders, expenses, profile views, calls, WhatsApp, directions, shares and total interactions; quick actions; reports; and Owner CRUD for orders, customers and expenses.
- Owner also asked for a standing documentation rule so new chats can continue safely. Rule 13 was added to docs/PROJECT_WORKING_RULES.md.

## Current code implementation committed, CI-passed and deployed
- New src/lib/ownerBusinessManagement.ts: authenticated RPC helpers and types for business summary, Customer Book, Expenses and manual cash orders.
- New src/components/owner/OwnerFinancialChart.tsx: responsive daily collected-sales vs expenses SVG chart.
- New src/components/owner/OwnerManualOrderDialog.tsx: manual cash-order create/edit form with saved customer, active product/variant, delivery area and server-priced total preview.
- Updated src/components/owner/OwnerDashboardWorkspace.tsx: Today/7D/30D/90D selector; engagement KPI cards; Total Interactions excludes Profile Views; financial cards and chart; financial CSV; direct Add Order, Customers and Expenses actions.
- Updated src/pages/owner/OwnerPortalPages.tsx: selected-period financial summary and export; Owner Customers and Owner Expenses pages with create/search/edit/soft-archive.
- Updated src/pages/owner/OwnerOrders.tsx: Add Order, eligible manual order edit/archive and business-switch cleanup.
- Updated src/lib/storeOrders.ts: manual order/customer identity and editability fields in typed order results.
- Updated src/lib/ownerDashboardExport.ts and tests for financial CSV.
- Updated src/App.tsx and src/components/owner/OwnerNav.tsx with Customer/Expenses routes and links.
- Final source commit: 1b214573ef1cf22b3cbf5030c5c3924a05e123d5 (directly on main). The preceding implementation commit 6206ef9c897a506e905acbcc3bb1d2e5390a60a3 initially failed because the financial CSV export function was missing; the follow-up commit added it.
- Exact-commit GitHub CI run 47576794657 passed: TypeScript, automated tests, production build, Edge Function type checks and dependency advisory gate.
- Cloudflare Pages production deployment 5953a6c5-7a10-4294-8582-9f9ec585cd1e succeeded for exact commit 1b214573ef1cf22b3cbf5030c5c3924a05e123d5. Canonical alias https://hellosadiqabad.com is attached.
- Deployment is verified; authenticated Owner UI behavior is not browser-tested by the assistant. Owner manual acceptance remains pending.

## KPI/accounting definitions
- Collected Sales = only payment_status verified/cash_received with non-null paid_at, by Pakistan local calendar date. Pending/rejected proofs and Cash Due are excluded.
- Orders = non-archived orders by created_at in the selected PKT date window.
- Expenses = non-archived records by Owner-entered PKT expense_date.
- Total Interactions = Calls + WhatsApp + Directions + Shares; Profile Views are separate.
- Open Cash Due is shown separately; it is not collected sales.
- Financial CSV contains daily sales, order count, expenses, selected-period totals, Today values, open cash due and PKT generation time; it excludes customer phone/address.

## Owner CRUD and security rules
- Customer Book: private, business-scoped create/search/edit/archive; Pakistani phone normalized; archive preserves historical order links.
- Expenses: private, business-scoped create/search/edit/archive; date/category/description/amount/notes; archive excludes future totals but preserves audit history.
- Manual Orders: use saved customers and active catalog products/variants; server recalculates prices. New orders start cash_due; p_mark_paid=true is rejected. Cash receipt can only be recorded after fulfilment completion.
- Only order_source owner_manual orders may be edited/archived. Guest orders cannot be edited/archived. Any manual order with payment evidence, received payment or fulfilment progress is locked. Archive is soft only.
- Private Customer/Expense tables have RLS enabled and no direct authenticated table grants; Owner operations are guarded RPCs. Admin Store Orders remains read-only.
- Checkout launch flags, subscriptions, plans, payment gateways and inventory/stock were not changed.

## Live Supabase migration history
1. 20261205215929_owner_business_management_center
2. 20261205220018_owner_manual_order_identity_fix
3. 20261205220042_owner_order_edit_audit_snapshot
4. 20261205220659_owner_financial_series_order_count_fix
5. 20261205221646_owner_manual_order_cash_due_guard
6. 20261205222011_owner_manual_order_crud_source_guard
- Rollback-only authenticated Owner tests passed for Customer/Expense CRUD, manual Order create/edit/archive, server-priced items, fulfilment progression, cash receipt after completion, cash-at-creation denial, guest-order edit/archive denial, financial aggregation and cross-business denial.
- Post-test synthetic fixture counts are zero. Direct authenticated table reads of private customer records remain denied.
- Security Advisor has existing project-wide warnings and informational RLS-no-policy findings for private tables whose direct table grants are withheld; no new public SECURITY DEFINER warning was reported for these RPC wrappers.

## Documentation and continuity
- Active plan: docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md.
- Owner Portal audit, roadmap, Business Growth master plan and Phase 6 integration note updated.
- Rule 13 in docs/PROJECT_WORKING_RULES.md requires these documents to be updated after every meaningful Owner Dashboard/business-management change and requires a fresh source-of-truth review at the start of every new chat.

## Next verification gates
- [x] Commit source, six migration files and docs directly to main (final source commit 1b214573ef1cf22b3cbf5030c5c3924a05e123d5).
- [x] Exact-commit GitHub CI run 47576794657 passed all configured jobs.
- [x] Cloudflare Pages deployment 5953a6c5-7a10-4294-8582-9f9ec585cd1e succeeded and canonical alias is attached.
- [x] Owner confirmed all 12 manual tests passed on 6 December 2026: Today/7D/30D/90D KPIs, KPI arithmetic, financial chart/CSV, Customer CRUD, Expenses CRUD, manual Order creation/server pricing/Cash Due, edit/archive restrictions, cross-business isolation, desktop/tablet/mobile responsiveness, and Admin read-only Store Orders regression.
- [x] Owner manual acceptance for Dashboard increment 2 is complete and recorded in the active plan, Owner Portal audit plan and roadmap.

## Phase 6 / launch gates
- Previous Owner Orders UI and Admin read-only manual acceptance passed; exact synthetic fixtures were cleaned with zero leftovers.
- Dashboard increment 2 manual acceptance is now passed separately; it does not alter Phase 6 launch conditions.
- Actual deployed cleanup-worker R2 deletion-failure/retry integration and final Phase 6 acceptance review subsequently passed; see the current checkpoint at the top.
- Guest checkout remains locked; no Basic/Premium monthly/yearly subscriptions activated. Do not unlock checkout or activate plans without explicit launch approval.

## Phase 6 cleanup worker failure-path coverage — 6 December 2026
- [x] Extracted the claimed-item cleanup loop into a dependency-injected helper; production auth, Vault token, one-time R2 capability, media endpoint and DB RPC contracts are unchanged.
- [x] Added five isolated automated tests for success, media HTTP failure, network exception, capability issuance failure and DB completion failure. Local Node test run passed all five.
- [x] Exact-main CI run `47622743387` passed all configured jobs for commit `5b436c7ad8ea3f1d0df751505d7f94fb5d713b73`.
- [x] Cloudflare Pages deployment `8548b262-6d6b-4c91-bf92-80277be8d832` succeeded for that exact commit.
- [x] Supabase cleanup Edge Function ACTIVE v2; deployed entrypoint, helper and shared R2 capability helper match GitHub main byte-for-byte. Vault-authenticated production smoke invocation returned HTTP 200 with an empty batch.
- [x] Actual deployed-worker forced R2 deletion-failure/retry integration subsequently passed using synthetic-only evidence; no R2 binding, Vault secret or cron schedule was altered. Checkout remains locked.

## Next safe action
- Complete exact-main CI; if green, deploy only the updated cleanup Edge Function and verify deployed source matches main. Then assess whether an actual worker failure can be induced without changing production infrastructure or real evidence. Do not unlock checkout.

## Public cache and expired-session reliability fix — 6 December 2026

- [x] Added getPublicSupabaseClient() with persistSession=false, autoRefreshToken=false and detectSessionInUrl=false; public reads no longer inherit a visitor's expired Auth JWT. The existing authenticated client remains unchanged for private Owner/Admin actions.
- [x] Migrated public business directory reads, categories, areas, public settings, ads, homepage category counts, public offline-download reads and SDK Jobs public reads to the anonymous client. Existing RLS remains authoritative.
- [x] Homepage changed to Promise.allSettled; available sections remain visible if one optional source fails.
- [x] Added Cache-Control: no-store, max-age=0, must-revalidate for /, /index.html, /sw.js and /offline-precache.json; fingerprinted /assets/* remain public, max-age=31536000, immutable.
- [x] Service Worker registration uses updateViaCache=none; it checks for updates on registration, focus, visibility return and reconnect. It does not force reload or alter existing wait-for-old-tabs activation behavior.
- [x] Exact code commit: c1e43e668279962d77edc04356a86ecebea9f073. GitHub CI run 47640016600 passed both build and Edge Function jobs. Cloudflare Pages deployment 42cef916-468d-4e04-9141-5ad6bce25a5f succeeded for the exact commit with canonical alias https://hellosadiqabad.com.
- [ ] Owner must manually verify homepage, Search and SDK Jobs on the browser that previously showed the errors, without clearing cache first. Also test a fresh tab and navigation after deployment.
- [ ] Owner/Admin authenticated portal regression, mobile browser and installed PWA update acceptance remain pending.
- [ ] This change did not modify Supabase schema/RLS/Auth settings, private portal access, user/business/order data, R2 objects or checkout launch flags.

Next actions: Public cache/session acceptance and Phase 6 cleanup-worker failure/retry testing have since passed. The full synthetic guest checkout/proof/Owner journey and exact QA cleanup are also complete; only separate production-launch approval remains.

## Phase 6 deployed cleanup failure/retry gate — 6 December 2026

- [x] Read current live schema and migration history before the QA helper; existing queue had no evidence rows and cron was active. No real customer/business evidence was used.
- [x] Temporary service-role-only exact-ID claim helper was restricted to an order number and transaction reference beginning `QA-PH6-CLEANUP-`, exact linked order/evidence/business, exact derived private R2 key and due retention/retry state.
- [x] Deployed worker test produced a controlled media endpoint 503: first invocation HTTP 200 `claimed=1, deleted=0, retry_scheduled=1`; row status `delete_retry`, attempt count 1 and next retry scheduled.
- [x] Advanced only that exact synthetic row's retry time for test immediacy. Second invocation HTTP 200 `claimed=1, deleted=1, retry_scheduled=0`; the normal media capability path deleted the actual private R2 object.
- [x] Removed exact synthetic order/customer/evidence and confirmed no QA rows or R2 objects remain. System deletion audit event retained. Test Business Awais unchanged.
- [x] Removed all temporary QA code from media endpoint and cleanup worker; deployed cleanup Edge Function ACTIVE v4 uses the ordinary batch claim only. Applied and committed removal migration `20261206110350_phase6_remove_qa_cleanup_claim`; no temporary RPC remains.
- [x] Post-removal normal worker smoke returned HTTP 200 with all counters zero; daily 02:00 UTC cron remains active.
- [x] Cleanup code commit `4990994d0ba750ef7ff8805cab356069543884f9`, CI run `47641764233` passed, exact Pages deployment `6e264ab6-72c5-487a-9aba-75215c15c414` succeeded.
- [x] Phase 6 final read-only launch-gate review passed. Separate explicit production-launch approval remains pending; checkout stays locked.

**Other open owner action:** The 6 December public cache/session reliability release is deployed, but the owner still needs to test homepage, Search and SDK Jobs on the previously affected browser without clearing cache, plus authenticated Owner/Admin and mobile/PWA regression. Do not mark those manual checks passed until confirmed.

## Public cache/session reliability — Owner acceptance — 6 December 2026

- [x] Owner confirmed all manual tests passed for Homepage, Search and SDK Jobs on the previously affected browser; record only these public-route tests as accepted.
- [x] Release source commit `c1e43e668279962d77edc04356a86ecebea9f073`; CI run `47640016600` passed; exact Pages deployment `42cef916-468d-4e04-9141-5ad6bce25a5f` succeeded.
- [ ] Authenticated Owner/Admin portal regression and installed PWA/mobile update tests are separate acceptance scopes and must not be assumed passed.

## Phase 6 final gate audit — 6 December 2026

- [x] Owner confirmed Homepage, Search and SDK Jobs public-route cache/session browser tests passed without clearing cache first.
- [x] Owner Orders desktop/mobile acceptance, private proof previews, Verify/Reject, fulfilment progression and Admin read-only regression are accepted in the Phase 6 plan. Synthetic QA order/item/evidence/product/capability records and private R2 objects were cleaned; current read-only checks show zero QA orders/evidence/items and zero active R2 media capabilities.
- [x] Deployed cleanup worker controlled failure → retry schedule → successful private R2 deletion integration passed. Temporary QA helper/failure injection removed; cleanup Edge Function ACTIVE v4 source matches main; daily 02:00 UTC cron active; queue empty.
- [x] Deployed guest-order v5, payment-proof v5 and cleanup v4 source match GitHub main. Frontend and server launch locks both remain false; live guest-order endpoint smoke returned expected HTTP 503 closed response and created no order.
- [x] Latest documentation commit `bd800a24ce28e408c5ca6aa9b185f672b12c296c` CI run `47657511655` passed all jobs; exact Pages deployment `15a24b53-dcd2-4e35-b051-f5d2e5a096e3` succeeded.
- [x] The live synthetic guest-facing end-to-end order creation → proof initiation → compressed WebP upload → confirmation/replay protection → Owner review journey passed; exact cleanup is recorded in the current checkpoint at the top.
- [x] Guest checkout remains locked and paid plans/subscriptions remain inactive; separate explicit Owner production-launch approval is still required.

- Verification evidence: exact application commit `7a3b36d4a979abcaf147fe49c7e35cde25dfcbca`; GitHub CI run `47692191371` completed successfully (TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck). Cloudflare Pages production deployment `abc2189e-94c1-4349-8f7f-f12f7de509d1` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Authenticated Owner inbox behavior and responsive device acceptance remain unverified pending integrated manual testing.

- Logged-in Owner production behavior is not directly verified. Integrated desktop/mobile manual acceptance remains deferred until the full Business Management System is ready.


- [x] Final application commit: `af88a757df0231bcdb6781f6ae4bf84ab84b91ad`; GitHub CI run `47707495830` passed Edge Function typecheck, SDK Jobs syntax, dependency advisory gate, TypeScript, automated tests and production build. An initial amount-regex test failure was corrected in the follow-up commit before final acceptance.
- [x] Cloudflare Pages deployment `fe3d8e04-0933-418c-88eb-4295a6ce7cf8` succeeded for that exact final commit; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Owner integrated desktop/mobile manual acceptance remains deferred until the full Business Management System is ready.
