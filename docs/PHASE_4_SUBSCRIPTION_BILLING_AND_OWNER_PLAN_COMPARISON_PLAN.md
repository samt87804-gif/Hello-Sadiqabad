## Owner manual acceptance — Free/Premium subscription cutover — 7 December 2026

- Owner confirmed all five manual test groups passed: Super Admin Premium pricing and history; Admin Free/Premium assignment options and monthly price; Owner Free/Premium plan prices and yearly 40/30/30 schedule; Free/Premium feature restrictions and preserved Free WhatsApp/cover capabilities; public Free business profile capabilities and Premium-only extras.
- This records manual acceptance of the Free/Premium pricing and entitlement cutover only. It does not mark the entire Phase 4 subscription lifecycle complete; renewals, expiry/reminders, payment/Finance lifecycle and other separately listed acceptance gates retain their existing status.
- No test assignment, Owner upgrade request, payment, receipt or business record was created as part of the manual check.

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
# Phase 4 — Subscription Billing & Owner Plan Comparison

**Status (4 December 2026):** Monthly-price initial slice and Owner plan comparison/yearly selection UI manually accepted. Yearly and Free lifecycle backend implemented and rollback-tested. Admin-configured monthly installment scheduling is implemented, applied to live Supabase, rollback-tested, CI-passed and deployed to the canonical Pages domain. Admin/Owner monthly-schedule UI acceptance and final Phase 4 regression remain pending. Phase 4 is not complete.

## Owner-approved two-plan replacement — 7 December 2026

This decision supersedes the old three-tier plan/pricing/comparison details in this document:

- Exactly two plans: **Free** and **Premium**. Basic is not offered for new requests, assignments, renewals or comparisons after cutover.
- Free is Rs. 0 and includes all Free features.
- Premium includes all paid features. Initial prices: **Rs. 749/month** and **Rs. 7,190/year**.
- Super Admin manages Premium monthly/yearly prices in Admin Panel. All public, Owner and Admin pricing displays and new assignment calculations use one centrally stored current catalogue; do not hard-code duplicate prices.
- Price changes are effective-dated and apply to new assignments/renewals only. Existing assignment prices, active subscriptions, receipts and historic Finance records remain immutable.
- Explicit Free features remain Free; all former paid Basic-only/shared Basic/Premium features become Premium unless the Owner approves otherwise.
- Existing annual 40/30/30 payment schedule, reminder/grace lifecycle and payment-verification safeguards remain in force.
- **Live transition audit — 7 December 2026:** 0 Basic businesses and 0 Basic plan assignments. No active Basic subscriber transition is currently required. Preserve the 3 completed historical Basic upgrade submissions unchanged; do not offer Basic in new requests, assignments or renewals.
- No application/database cutover, subscription activation or checkout unlock is included in this planning update.

**Implementation order:** audit live Finance/plan assignments, entitlements, RPCs and all public/Owner/Admin pricing consumers; design an additive effective-dated Premium price catalogue and immutable assignment snapshots; implement Admin price management; update all plan displays and new assignment calculations; remove Basic from new assignment and entitlement paths with backward-compatible legacy handling; add role/plan/price-edit/renewal/legacy/expiry tests; then CI and deployment. Do not perform the production Basic cutover until the transition policy is confirmed.

## Approved pricing and lifecycle — historical three-tier baseline (superseded)



- Free: Rs. 0, six calendar months from publication; existing 10/7/3/1 reminders, seven-day grace and safe unpublish remain in force.
- Basic: Rs. 500 monthly or Rs. 4,500 yearly.
- Premium: Rs. 1,200 monthly or Rs. 9,999 yearly.
- Yearly: 40% at activation, 30% due one calendar month later, final 30% due two calendar months later.
- Reminder schedule per unpaid installment: seven days before due date, on due date, and on the final day of the ten-day grace period.
- After grace, paid entitlements downgrade to Free; listing publication and all business/financial data remain preserved.
- Monthly installment schedules are allowed only when Super Admin explicitly configures them for the individual assignment.
- Existing historic assignments/receipts are not repriced.

## Owner Portal experience — Free/Premium only

- Plan & Payment compares Free and Premium only using the re-audited live plan limits/features; no Basic option is offered.
- Monthly/Yearly switch updates prices, yearly effective monthly equivalent and savings.
- Premium yearly savings are calculated dynamically from the current Admin-configured monthly/yearly catalogue; do not hard-code savings.
- Yearly request asks the Owner to pay/confirm only the 40% initial installment. It remains pending until an authorized Admin verifies the transaction.
- After approval, Owner sees total annual price, paid/remaining balance, three installment amounts, due dates and statuses.
- Admin review shows billing cycle, total fee, amount reported paid and the 30/30 due structure before verification.

## Admin-configured monthly installments — 4 December 2026

- Super Admin may configure a monthly installment schedule on an individual **monthly** paid-plan assignment only after at least one genuine payment receipt has already been recorded and a balance remains.
- The first installment row snapshots the already-recorded initial payment; it does not create or modify a receipt. The remaining net balance is split into **2–12 equal future monthly installments**. Any paisa rounding remainder is assigned to the final installment.
- Admin selects the first future due date. Later due dates fall on the corresponding monthly dates. Existing receipt rows and adjustments remain append-only.
- An assignment can have only one schedule; it cannot be replaced or silently edited. Invalid counts, same-day/past due dates, zero initial payment, no outstanding balance, yearly assignments and duplicate schedules are rejected server-side.
- Monthly reminders go to the Owner and active Super Admins seven days before each due date, on the due date and on the final day of the 10-day grace period. After grace, the installment is marked defaulted and remains visible as outstanding; a later verified receipt can settle it.
- The monthly payment schedule does **not** extend or shorten the existing subscription period, change plan entitlements, or unpublish a business. Existing plan expiry continues independently.
- Owner sees the schedule read-only in My Payments. Admin sees the schedule in Finance → Plan assignment history and continues recording actual receipts through the existing immutable ledger.
- Private installment table remains deny-all to direct clients. Admin configuration is a Super Admin-authorized SECURITY DEFINER RPC; Owner schedule remains inside the existing Owner-identity-checked payment-history RPC.
- Migrations applied: `20261204111323_phase4_admin_configured_monthly_installment_schedules`, `20261204111856_phase4_consolidate_monthly_schedule_into_finance_rpc`, and `20261204112358_phase4_require_future_monthly_installment_due_date`. Schedule setup uses the existing protected `admin_record_plan_installment` RPC; the internal helper is private and not directly executable by clients. The final migration enforces a strictly future first due date. Verified cron jobs: yearly 02:05 PKT and monthly 02:10 PKT; the first migration also re-established the missing yearly cron.
- Controlled rollback-only SQL tests passed for schedule creation, equal split/final-paisa rounding, future-date/count/duplicate/plan/payment guards, reminder deduplication, 10-day grace/default and later-receipt recovery. GitHub CI and exact Cloudflare Pages deployment passed for the latest application commit. Admin/Owner manual UI acceptance remains pending.



## Designated monthly-schedule UI test record — 4 December 2026

- Owner selected the existing `Test Business Awais` record (`test-business-awais-x1z`) for the remaining Admin/Owner monthly schedule UI acceptance.
- Live inspection: business status is `archived`; an active Owner account is linked; there is currently no Finance plan assignment, no receipt and no installment for this business. Global Finance ledger is also empty (0 assignments, 0 receipts, 0 installments).
- Do not unarchive/publish the business, change its plan period, create a receipt, or fabricate a payment as part of this test selection. The monthly schedule RPC requires an existing genuine initial receipt and an outstanding balance. Once an actual payment is received and independently verified, create the explicitly approved test assignment using that verified amount, then complete the Admin/Owner UI checks. Until then, manual acceptance remains blocked.

## Backend and security

- Private plan assignments snapshot monthly/yearly billing cycle at assignment time.
- Private installment rows are RLS-enabled, deny-all to direct clients and accessed through the existing Owner payment-history RPC and trusted database functions.
- Receipts remain append-only; installment status is recalculated from net receipts and append-only receipt adjustments.
- Owner schedule data is included in the existing owner payment-history response after active Owner identity validation; no new public Owner RPC was retained.
- Existing six-argument Owner RPC clients remain compatible through default monthly billing on the updated seven-argument function.
- Yearly cron: hello-sadiqabad-yearly-installments, daily 02:05 PKT. Monthly Admin-configured schedules use hello-sadiqabad-monthly-installments, daily 02:10 PKT. Reminder events are deduplicated through private plan lifecycle events.
- Security Advisor after the final migration: 19 existing authenticated-callable SECURITY DEFINER warnings, 3 existing RLS-enabled/no-policy INFO findings and the existing leaked-password-protection warning remain. The monthly schedule helper is private, revoked from client roles, and no new public RPC was added.

## Implementation and release evidence

- Supabase migrations: 20261204104731 phase4_yearly_billing_and_installment_lifecycle; 20261204104811 phase4_harden_yearly_billing_and_owner_schedule; 20261204105503 phase4_yearly_rpc_null_input_validation.
- Application commits: ae43faab5130ba545307788287c73190b1ef24b7 (Owner comparison/yearly selection) and 121b2196893c38d11946d688e044dfc4103deb0e (refresh schedule after Admin activation).
- Final main commit 4cfb300707470bf1e8659045cd8e7d1923fd30bc; CI run 47320622513 passed TypeScript, automated tests, production build and Edge Function checks.
- Cloudflare Pages deployment 2f76f793-ea5d-48f5-b6f7-f707ac4902ec succeeded for the exact commit with canonical alias https://hellosadiqabad.com.
- No yearly Owner payment or live assignment has been submitted during implementation.
- [x] Owner manually confirmed the six comparison UI/monthly-yearly selection tests passed on 4 December 2026.
- [x] Controlled rollback-only tests passed for yearly request/Admin approval, 40/30/30 receipt allocation, Owner-scoped schedule, reminder delivery/deduplication, no early downgrade and post-grace default with listing preserved.
- [x] Controlled rollback-only tests passed for Free 10/7/3/1 reminders, Owner/Admin notifications, reminder deduplication, seven-day grace and safe suspension with business/Owner data retained.
- [x] All temporary test Auth users, businesses, submissions, receipts, installment rows, notifications and lifecycle events rolled back; verified zero leftovers.
- [x] Admin-configured monthly installment backend, Admin Finance configuration UI and Owner My Payments read-only schedule display implemented; all three monthly migrations applied.
- [ ] Final Phase 4 regression and acceptance.

## Manual acceptance

See the Phase 4 section in docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md. Never submit a real payment solely to test this workflow.


## Owner-directed manual acceptance deferral — 4 December 2026

- Owner has requested that Admin/Owner monthly-schedule UI testing and final Phase 4 regression be deferred until all planned Owner Portal and public-side store features are implemented.
- Do not create a fabricated receipt, temporary Finance assignment or schedule fixture during this development period. Keep `Test Business Awais` archived and unchanged.
- Keep Phase 4 marked incomplete; return to its combined manual acceptance checklist during the final testing window, using only a genuine verified initial payment if a live schedule scenario is required.
