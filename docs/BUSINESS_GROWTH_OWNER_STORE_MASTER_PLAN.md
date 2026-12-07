## Owner Store Notifications & Reminders — acceptance checkpoint — 8 December 2026

- [x] Business-aware Owner Store notifications and per-business preferences are implemented and deployed; Owner confirmed the supplied nine-step manual checklist passed.
- [ ] Supplementary internal-link target and explicit no-outbound-customer-message/Guest-Checkout-lock checks remain pending. No customer messaging integration or checkout launch change is authorized by this work.
- See `docs/OWNER_STORE_NOTIFICATIONS_PLAN.md` for approved timing, security boundaries and evidence.

---

## Owner Customer Book — Repeat order-history indicators — Owner acceptance PASS — 8 December 2026

- [x] Owner confirmed all six manual tests passed: first recorded order, repeat customer, correct linked-order count, cross-business isolation and mobile layout.
- [x] Reuses the existing business-scoped Customer Book. No schema/RLS change or real customer/order data mutation was made.
- [ ] Final combined code/test CI status remains unverified; production deployment is confirmed.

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

## Owner Store Orders — Bulk fulfilment acceptance — 8 December 2026

- Owner confirmed all nine manual checks passed using two existing orders: selection/count, target status, confirmation summary, resulting statuses, each order's audit history, unchanged payment status/evidence, and responsive mobile controls.
- Bulk updates use the existing Store Orders entitlement and Owner/business authorization; no separate notification or duplicate-customer subsystem was added by this feature.
- Application commit `5ce2b15d6b6ca8081b9835ea11ae0ede61a90f9` is deployed successfully to the canonical Pages alias through deployment `1ffc48ab-c42d-49ce-94ae-e95a4baaee0c`. GitHub CI run `47899624435` was queued at the latest check and must be rechecked before recording CI pass.
- Next Store Orders follow-ups remain notification/reminder behavior and duplicate/repeat-customer indicators. The live notifications schema is currently account-scoped and lacks business/source/schedule fields; design an additive, business-authorized contract before implementing business-specific alerts or scheduled reminders.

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
# Hello Sadiqabad — Business Growth, Owner Operations & Online Store Master Plan

**Status:** Owner-approved planning baseline — 4 December 2026. Documentation only; no application code, database, Auth, RLS, Cloudflare or production settings changed by this plan commit.  
**Repository:** `samt87804-gif/Hello-Sadiqabad` — `main` only  
**Production:** https://hellosadiqabad.com  
**Timezone:** Pakistan Standard Time (UTC+05:00)

## Owner-approved two-plan subscription direction — 7 December 2026

The Owner has replaced the former Free/Basic/Premium product model with **exactly two plans: Free and Premium**. This policy supersedes older three-tier planning tables and prices wherever they conflict.

- **Free:** Rs. 0; includes every capability explicitly classified as Free.
- **Premium:** all paid features and paid entitlements; there is no intermediate Basic tier.
- **Initial Premium catalogue values:** Rs. 749 per month and Rs. 7,190 per year. These are initial Admin-configurable values, not permanent code constants.
- **Admin pricing control:** an authorized Super Admin manages current Premium monthly and yearly prices in Admin Panel. Save validated PKR amounts centrally. Public plan cards, Owner Plan & Payment, Admin assignment/review screens and new assignment calculations must all read the same authoritative current catalogue. Do not keep separate hard-coded copies.
- **Price history:** preserve effective dates and immutable assignment/receipt price snapshots. A price edit applies only to new assignments/renewals from its explicit effective time; never silently reprice an active subscription or rewrite historic Finance records.
- **Feature classification:** re-audit the entitlement matrix. Every explicitly Free capability stays Free; all capabilities that were paid (including former Basic-only and shared Basic/Premium capabilities) belong to Premium unless the Owner separately approves a different classification. Remove Basic gates rather than leaving a hidden third tier.
- **Billing:** retain existing verified yearly installment/reminder/grace and payment-verification safeguards unless a later Owner-approved policy changes them. Payment submission never equals verified payment.
- **Expiry/downgrade:** when Premium expires/defaults, effective entitlements fall back to Free while preserving business, Owner, product, order, customer and financial data.
- **Compatibility:** inspect live plan codes, Admin Finance assignments, subscription snapshots, receipts, renewal/upgrade paths, lifecycle jobs, RPCs, public plan display and all Owner/Admin entitlement checks before changing behavior. Use a backwards-compatible, auditable transition.
- **Existing Basic subscriptions — live audit 7 December 2026:** 0 Basic businesses and 0 Basic plan assignments. No active Basic subscriber transition is currently required. Preserve the 3 completed historical Basic upgrade submissions unchanged; no Basic new request, assignment or renewal is allowed.
- **Release gate:** this planning change does not activate subscriptions or change checkout launch locks.

This direction was directly requested by the Owner on 7 December 2026. Documentation/design is approved; implementation and production cutover remain pending.

## Owner Dashboard manual acceptance update — 6 December 2026

- [x] Owner confirmed all 12 manual tests for Owner Dashboard Business Management Center increment 2 passed: KPI periods/arithmetic, financial chart/CSV, Customer Book, Expenses, server-priced manual cash Orders, cash-due and edit/archive restrictions, business isolation, desktop/tablet/mobile and Admin read-only regression.
- [x] Dashboard increment 2 manual acceptance is complete. See `docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md` for implementation and release evidence.
- Guest checkout remains independently locked; this acceptance does not authorize checkout launch or subscription activation.

## Owner Business Management System extension — 6 December 2026

- The Owner has now approved the complete connected Business Management System scope in `docs/OWNER_BUSINESS_MANAGEMENT_SYSTEM_MASTER_PLAN.md`. That document is the detailed functional checklist and phase execution plan for Orders, Inventory, CRM, accounting, returns/refunds, suppliers, automation, reports and future ERP.
- Existing Phase 7 Premium operations/accounting bullets are expanded by the new master plan; do not build duplicate Store Orders, Customer Book, Expenses, analytics, Finance, media or notification systems.
- Phase 1 increment 1 navigation grouping is implemented, regression-tested, CI-passed and Pages-deployed on commit `c24a0e325e28ad714081f34add99b3c8af8400ae`; Owner visual acceptance remains pending. Continue the documented Phase 1–10 sequence. Automated/security checks run during development; integrated Owner manual acceptance follows the build. Current plan entitlements, historic Finance snapshots and checkout launch lock remain unchanged unless separately approved.

## 1. Purpose and authority

This plan consolidates the Owner's requirements and confirmed decisions for performance, Owner account operations, business contact controls, subscription policy, paid business storefronts, order/payment handling, and customer engagement.

It is an umbrella plan, not permission to implement every phase in one release. Implementation must proceed phase-by-phase after rereading the current repository source, relevant active feature plans, live schema/migration ledger, RLS, tests and deployment configuration. This plan does not supersede:
- `docs/PROJECT_WORKING_RULES.md` (permanent rules);
- `docs/OFFLINE_FIRST_IMPLEMENTATION_PLAN.md` (offline cache architecture);
- `docs/OWNER_DIRECT_REGISTRATION_ACTIVE_IMPLEMENTATION_PLAN.md` and `docs/OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md` (Owner account and portal workflows);
- `docs/ADMIN_FINANCE_AND_PLAN_ASSIGNMENT_IMPLEMENTATION_PLAN.md`, `docs/OWNER_FINANCIAL_PROFILE_AND_PAYMENT_HISTORY_PLAN.md`, and `docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md` (existing plan/finance ledger);
- `docs/ADVANCED_ANALYTICS_IMPLEMENTATION_PLAN.md` (site-wide analytics);
- `docs/DOMAIN_SECURITY_SEO_MASTER_PLAN.md` (technical/local SEO);
- `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md` (media storage lifecycle).

Where a legacy plan or implementation conflicts with a newly owner-approved policy below, do not silently overwrite history or existing production behavior. Record the exact conflict, inspect affected records and code, and design a backwards-compatible transition before implementation.

## 1.1 Owner-directed implementation order — 4 December 2026

The Owner has explicitly directed that **Phase 1's remaining performance/offline work must be the final implementation phase**. Keep the original phase numbers for traceability, but execute the remaining work in this order: **Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7 → Phase 8 → Phase 9 → Phase 1**. Do not resume Phase 1's remaining tasks between these phases unless the Owner changes this order. Previously completed Phase 1 slices remain deployed and are not rolled back. Standing SEO duties for each newly approved/published business and any separately authorized SEO maintenance continue throughout; this sequencing instruction does not suspend them.

## 2. Owner-confirmed decisions

### 2.1 Public website performance and offline use
- Public category and business-profile routes must render useful content quickly; target: useful initial content within approximately 1 second on a normal supported connection, and instant display from a verified local cache on repeat/offline visits where data exists.
- Do not flash an incorrect empty state such as “No category” while category data is still loading. Use a real loading/skeleton state until the initial source is resolved.
- Cache only public, anonymous-RLS-approved data. Keep private Owner/Admin/auth/session/financial/customer/submission data out of local caches.
- When connectivity is absent or severely limited, show the last successfully saved public snapshot with a visible stale/offline indicator. On reconnection, fetch current server data and atomically replace the snapshot only after successful validation.
- Admin changes to published business data must invalidate or refresh the affected public snapshot safely. Never report stale data as current.

**Existing source of truth:** the offline-first plan already specifies IndexedDB public snapshots, Cache Storage for assets, atomic replacement, offline progress/freshness indicators and online-only writes. Extend that plan; do not build a second cache system.

### 2.2 Owner account creation and access
- Admin can create an Owner for an existing published business with Owner name, phone, email and an Admin-set temporary password, then link the Owner to the business.
- Account becomes active only through the authorized Admin workflow. The Owner can log in and manage all businesses linked to the same account, switch the active business, and submit additional business/listing requests.
- One Owner may have multiple linked businesses; inspect and reuse the current relationship model before schema changes.
- Admin sets the temporary password and shares it with the Owner through WhatsApp as a manual Admin action. Handle the password only through the authenticated Admin form and server-side Supabase Auth; never store plaintext in application tables, submissions, audit logs, analytics, browser storage or message history. The new account must have `must_change_password=true` and force an immediate password change on first login. Show/reveal the temporary password only once to the authorized Admin after successful provisioning, with a copy action; do not automatically send it through a messaging integration. The Admin is responsible for sending it to the verified Owner contact.
- Owner can submit a password-change request from Owner Portal settings; Admin approval must not reveal or handle the new password. The Owner completes the reset in their own authenticated session.

### 2.3 Existing business WhatsApp control
- Admin can manually enable/disable WhatsApp contact for an existing published business.
- Admin can set a dedicated WhatsApp number or choose “same as primary phone”.
- New Free-plan listings already support WhatsApp under the current entitlement; preserve that behavior and do not introduce a second WhatsApp implementation.
- Public button appears only when enabled and a valid Pakistani mobile number is available.

### 2.4 Authentication abuse protection
- Five consecutive failed login attempts trigger a 15-minute lock.
- Repeated failures use progressive cooldown, enforced server-side (not only in the browser).
- Authorized Super Admin can reset a lockout. Reset reason is optional.
- Every lock/reset action is auditable. Do not expose whether an email exists in public login error messages. Avoid permanent account lockout that attackers could use for denial of service.

### 2.5 Owner online status
- Owner presence is based on an authenticated heartbeat.
- Show Online while a valid heartbeat is recent; mark Offline after 2 minutes without heartbeat.
- Show last-seen date/time in PKT.
- Do not expose private presence to public visitors or unauthorized staff. Presence is operational data and must be permission-checked.

### 2.6 Central Admin WhatsApp contact
- Add a floating Admin WhatsApp contact action on public pages and Owner Portal.
- Default Admin WhatsApp number: `03283212342`; Admin can change it in Admin Settings.
- Responsive desktop/mobile placement; avoid covering page content, navigation, form controls, cookie/install prompts or important CTAs. Respect safe areas and keyboard/screen-reader access.
- Use a validated number and safe WhatsApp URL construction; do not hardcode the number in multiple components.

### 2.7 Plans, pricing and validity policy — superseded by the two-plan decision above

The current target catalogue is Free and Premium only. Follow the complete two-plan policy at the beginning of this document. The former three-tier price/matrix below is historical and must not be used for new plan requests, assignments, renewals or public comparison.

Preserve all existing Finance history, assignment snapshots, receipts and active contracts. Current production values and legacy plan codes must be read from live sources before implementation. No existing Basic assignment is to be automatically converted, cancelled, repriced or downgraded until the Owner confirms its transition.

The previously approved Free validity/reminder/grace behavior and paid yearly 40/30/30 installment, reminder and grace behavior remain unchanged unless separately amended. Expired Premium entitlements fall back to Free while preserving records and publication as permitted.


### 2.7A Owner-requested Premium free-trial policy — 7 December 2026

The Owner has requested an application-based **one-month Premium free trial for eligible Free-plan Owners**. This is an approved product requirement to add to the subscription roadmap; it is **not implemented or active yet**.

Required behavior:
- A currently eligible Free-plan Owner can submit a trial application from the Owner Portal. The application itself must not grant Premium access.
- The trial countdown starts only when the authorized approval/activation workflow records the server timestamp. Store an immutable start and end timestamp; calculate remaining time from the server, not the browser clock.
- Duration is one calendar month in the Asia/Karachi business context, with a deterministic end timestamp and clear display of the exact expiry date/time.
- At expiry, if no paid subscription has become effective, the effective plan automatically falls back to Free. Premium-only controls and RPCs must be denied server-side immediately after expiry, even if a scheduled reminder/worker is delayed.
- Preserve all Owner, business, product, customer, order, inventory and financial records. Expiry changes entitlements only; it must never delete or overwrite records or historic subscription/Finance snapshots.
- A later paid Basic/Premium assignment restores the entitlements included in that paid plan and makes existing retained data available subject to that plan's access rules.
- Keep an auditable lifecycle record for application, decision, approver, activation, start/end, expiry, cancellation/revocation and any paid conversion. Prevent duplicate/replayed applications and concurrent trial activation.
- Show application state, approval outcome, remaining countdown and expiry/upgrade guidance in Owner Portal; provide authorized Admin review and operational visibility.
- Enforce eligibility, one-time use, Owner/business scope and trial-vs-paid precedence in database/RPC authorization. Never trust client timestamps or client-supplied plan codes.
- Trial must not create a paid receipt, payment obligation, discount against historic receipts, or alter existing plan prices/assignments. Existing subscriptions and immutable Finance history remain unchanged.

**Policy decisions to confirm before implementation:** recommended default is one trial per Owner account, attached to exactly one selected eligible business, with Admin approval before activation. The Owner confirmed on 7 December 2026 that a multi-business Owner's trial applies to exactly one selected business only. Application approval mode and repeat-trial eligibility remain unconfirmed and must not be silently assumed. The one-month duration and automatic Free fallback are Owner-requested requirements.

### 2.8 Product/store plan matrix — two-plan target

| Capability | Free | Premium |
|---|---:|---:|
| Active products | Not included | 80 |
| Photos per product | Not included | 5 |
| Custom variants | Not included | Yes |
| Product public page and share link | Not included | Yes |
| WhatsApp product inquiry | Existing Free contact entitlement retained | Yes |
| Offers | Not included | 10 |
| Video URLs | Not included | 2 |
| Video providers | — | YouTube, TikTok, Facebook |
| Product inventory | Not included | Full |
| Order management | Not included | Full |
| Sales dashboard | Free dashboard features only | Advanced |
| Customer records | Not included | Yes |
| Expenses/profit accounting | Not included | Yes |
| Product view/conversion analytics | Free analytics only | Advanced |
| Business QR | Existing Free entitlement retained pending audit | Included |
| Review/reply management | Existing Free entitlement retained pending audit | Included |

All former paid Basic-only and shared Basic/Premium store capabilities are consolidated into Premium. Re-audit current source entitlements before implementation and preserve explicitly Free features. No future store feature should be advertised as available until implemented and verified.

- No direct video file uploads; only validated video URLs. Embed safely using allowlisted providers and privacy-conscious loading.
- Premium inventory includes stock quantity, SKU, low-stock threshold/alerts, out-of-stock state, stock adjustments/history, cost price, selling price and calculated gross profit.
- Premium accounting includes manual expenses, sales/income reporting and clear distinction between gross sales, verified payments, refunds/adjustments (if ever approved), expenses and profit. Do not label order totals as cash received.
- Free receives only its existing explicitly Free business/dashboard capabilities; it must not expose Premium store/customer/accounting controls as functional.
- Offer posters and any future uploaded media remain subject to Admin approval and mandatory image compression.
- Each product and offer has a stable public, indexable URL with accurate title/description, canonical, Open Graph/Twitter metadata, image preview and relevant structured data. Share previews must work for WhatsApp/Facebook crawler requests without exposing private/draft content.


### 2.9 Checkout, payments and order verification
- Guest checkout; customer does not need an account.
- Owner configures available payment methods and account details (bank transfer, JazzCash, Easypaisa) and may enable/disable each method.
- Customer submits **both** a transaction ID/reference and a screenshot as mandatory payment evidence for manual transfer.
- Order payment status must never become **Verified** until the Owner has reviewed the evidence and explicitly verifies it.
- Owner can mark payment status after checking their receiving account. Keep payment status distinct from order fulfilment status.
- COD is available only when Owner enables it. COD configuration supports delivery charge, minimum order amount and delivery areas.
- Never claim a payment was received based only on a screenshot/reference or customer submission. Do not integrate an automatic payment gateway as part of this scope.
- Store transaction evidence securely with strict access controls and retention policy. It must not be public, cached offline, or exposed in public product/order APIs. Validate and compress uploaded screenshots according to the mandatory image-upload rule; use private media access.
- Admin can inspect Owner dashboards and payment records in a strictly read-only, clearly labelled Admin view mode to detect suspicious activity. It must not impersonate the Owner or allow writes. Enforce Super Admin permission server-side and audit access.

### 2.10 Owner and Admin operational features
- Admin Owners page links to Owner profile and linked businesses. Selecting a business provides **Show Business Dashboard**.
- Admin dashboard view is read-only across all Owner dashboard sections, including order/payment records, and clearly displays the Owner/business being inspected.
- Owner dashboard includes inventory, orders, customers, sales, income, expenses and reports according to plan entitlements.

#### Owner Dashboard reporting experience — approved scope

- The Owner landing dashboard should act as a practical business workspace for listing performance, store activity, payments, orders, customer insights, reviews, inquiries and reports.
- Reuse existing analytics sources and scoped order/payment records; do not create duplicate counters or infer full-range totals from a limited recent-order sample.
- Basic and Premium capabilities must follow the approved plan features. Existing Premium analytics_full is the gate for advanced customer insight until a more specific entitlement is approved.
- Show verified electronic payments and COD cash received separately from pending verification, COD cash due, rejected payments and gross order value. Never label order value as collected income or profit.
- Owner reports must use explicit date windows, bounded/server-aggregated data, Pakistan-time presentation where applicable and safe CSV exports. Private customer phone/address are excluded from analytics and default exports.
- Admin business inspection remains read-only, with no payment or fulfilment mutation controls.
- Active implementation plan: docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md.

- Business audit metadata: creation date/time in PKT, creating Admin name, last update date/time, last editor name, plus append-only history for material changes. Do not trust client-supplied actor identities; derive them server-side.

### 2.11 Customer engagement and measurement
- Custom QR code for each business, resolving to its canonical public business URL. Preserve existing QR/legacy slug behavior and do not invalidate printed codes.
- Review management: customers can submit reviews under the existing moderation policy; Owner can reply/manage replies only within approved permissions. Never create fake/incentivized reviews or allow Owners to edit customer review text/ratings.
- Extend existing business visitor analytics and existing advanced analytics; do not build duplicate analytics tables or counters. Add product views, product shares, WhatsApp inquiries, add-to-cart/checkout/order conversions and offer engagement where privacy-safe and measurable.
- Clearly define event deduplication, bot/social-crawler exclusion, attribution and conversion denominators. Do not fabricate historical views/conversions.

## 3. Workstreams and execution order

Each phase is a separate implementation task. Re-read the active documents and inspect current source before beginning each phase. A phase may be split further if the audit finds risk or the change is too large.

### Phase 0 — Repository and production discovery (read-only audit completed 4 December 2026)
- [x] Reconcile this plan against the current main source, live schema, RLS, Auth flows, plan flags, Finance ledger, product/offer tables and analytics.
- [x] Inventory Owner-to-business relationships and verify the one-to-many model; live aggregate shows 11 linked Owners, each currently with one business.
- [x] Inventory Admin settings, WhatsApp fields, business audit metadata, QR, reviews/replies, product/offer/order tables and analytics events.
- [x] Identify existing features to reuse: Owner multi-listing manager, password-change workflow, Finance ledger, review replies, business QR, public analytics and R2 capability media.
- [x] Record conflicts: current Rs. 700/Rs. 1,500 pricing, current gallery/video/offer entitlements, hard-coded two-product cap, absent store order/inventory schemas and migration-ledger divergence.
- [x] No test records or production business data were created or changed during this read-only audit.
- [x] Audit note saved: [docs/BUSINESS_GROWTH_PHASE_0_READ_ONLY_AUDIT.md](BUSINESS_GROWTH_PHASE_0_READ_ONLY_AUDIT.md).
- [ ] Production browser performance timings remain unmeasured; capture them during the approved Phase 1 baseline.

### Categories first slice — Owner acceptance (4 December 2026)
- [x] Owner manually confirmed Categories loading/search/empty-state tests passed.
- [x] Exact code commit `ffffb3eada4e3b9501634da10cdbdbadd6ad50dc` passed GitHub CI run `47202155333` (TypeScript, automated tests, production build and Edge Function checks).
- [x] Cloudflare Pages production deployment `29bbf7da-c6fa-4583-9006-6ee983fccb59` succeeded for that exact code commit; canonical `https://hellosadiqabad.com` alias was confirmed.

### Business Profile query optimization — implementation checkpoint (4 December 2026)
- [x] Online profile lookup queries only the requested published business by canonical slug; it no longer downloads the complete published directory to locate one listing.
- [x] Verified legacy URLs resolve by their pre-verified stable database ID and still require `status='published'`; the page redirects to the current canonical slug as before.
- [x] Related listings are limited server-side to at most three rows for the profile route; no full-directory filter is performed.
- [x] Primary and related business rows are hydrated together. Only the relevant category, area, plan, active-offer and approved-review rows are fetched.
- [x] Product and public Owner-profile support requests now run in parallel.
- [x] Offline behavior continues to read the existing public offline snapshot and derive related listings from that same public snapshot; no private data is cached.
- [x] Added tests for direct lookup of a unique verified legacy slug and safe rejection of ambiguous/unknown aliases.
- [x] GitHub CI run `47203635820` passed TypeScript, automated tests, production build and Edge Function checks for exact commit `83b4c946ceb420d145bf6624a7d0784d4a12819d`.
- [x] Cloudflare Pages production deployment `e6c7927b-7d59-48b1-b02b-26354ab2f753` succeeded for that exact commit; canonical `https://hellosadiqabad.com` alias confirmed.
- [x] Owner manually confirmed all canonical/legacy profile, content and related-listing tests passed (4 December 2026).
- [ ] Browser-based production behavior and numeric performance timings were not independently measured in this checkpoint.
- [x] No database schema, RLS policy, Auth setting, production record, offline snapshot format, R2 object or Cloudflare configuration was changed.

### Phase 1 — Public performance and offline correctness
**Implementation checkpoint — 4 December 2026**
- [x] Categories route now distinguishes initial loading, genuine empty/search-no-match state and request failure; it shows skeletons until the first request resolves and exposes retry on failure.
- [x] Category listing counts now request only `category_id,tags` from published businesses instead of loading the complete business directory plus offers/reviews/plans merely to calculate counts. Offline/demo mode continues using the existing public directory source.
- [x] Added unit coverage for primary-category counts, tag counts, duplicate category tags and malformed tags.
- [x] GitHub CI passed for implementation commit `ffffb3eada4e3b9501634da10cdbdbadd6ad50dc` (build and edge-functions jobs).
- [x] Cloudflare Pages production deployment `29bbf7da-c6fa-4583-9006-6ee983fccb59` succeeded for exact code commit `ffffb3eada4e3b9501634da10cdbdbadd6ad50dc`; canonical domain alias confirmed.
- [x] Owner manually confirmed Categories loading/search/empty-state tests passed (4 December 2026); see acceptance checkpoint below.
- [x] Business Profile now loads one published business by canonical slug (or verified legacy stable ID), fetches at most three related listings, and hydrates only the relevant categories/areas/plans/offers/reviews.
- [x] Profile and related-listing rows are hydrated together; product and public Owner-profile support requests run in parallel.
- [x] First persisted cache-first route slice implemented for Business Profile and Category Detail using the existing IndexedDB snapshot; cached content is displayed before server revalidation with a visible stale-data notice.
- [x] Successful public business revalidation refreshes already-cached rows only when media URLs are unchanged; changed/new media waits for the full offline download. Server-confirmed unpublished listings are evicted from the local public snapshot.
- [x] Category/area public taxonomy refresh is written as one serialized snapshot mutation. Full-package timestamp/content version are preserved during partial refreshes.
- [ ] Extend cache-first behavior to remaining public routes and implement full-package automatic refresh after version changes/reconnect; test interruption, stale tabs/workers and storage quota.
- [x] No database schema, RLS, Auth, business records, offline snapshot format or Cloudflare configuration was changed in this checkpoint.

- [ ] Continue `docs/OFFLINE_FIRST_IMPLEMENTATION_PLAN.md`; no second cache implementation.
- [x] Profile data waterfall reduced: primary and related business rows are fetched directly and hydrated together; products and public Owner profile load in parallel. Numeric mobile timing and image-transfer baselines remain unmeasured.
- [ ] Remove transient incorrect empty states; gate empty messages on resolved data/error state.
- [ ] Implement/verify cache-first public snapshot rendering with visible freshness and safe background refresh.
- [ ] Add narrowly scoped public-cache invalidation for Admin edits to published businesses; preserve previous verified snapshot on failed refresh.
- [ ] Test slow/absent network, reconnect, interrupted refresh, stale worker/open tabs, browser storage quota and private-data exclusion.
- [ ] Verify meaningful content timing on representative mobile devices; report measured results rather than promise a fixed 1-second result across all networks.

### Phase 2 — Owner account provisioning and login security
- [x] Extend the existing Owner activation/registration workflow rather than adding a parallel Auth system.
- [x] Admin creates an active Owner account for an existing published, currently unassigned business; duplicate email is rejected without altering an existing Auth account.
- [ ] Manually verify one Owner can manage multiple linked businesses and submit a new business request.
- [x] Implement Admin-set temporary credentials, one-time Admin reveal/copy, first-login password change and preserve the separate Admin-approved Owner password-change request workflow.
- [~] Login-attempt cooldown/lockout intentionally skipped by explicit Owner direction (4 December 2026). It is not implemented; no Supabase plan upgrade, billing change or bypassable gateway-only workaround was made. Reopen only if the Owner requests it.
- [x] Add authenticated Owner presence heartbeat, 2-minute stale threshold and permission-checked PKT last-seen display. Migration and JWT-protected Edge Functions are active; CI and exact Pages deployment passed. Owner confirmed all applicable manual acceptance tests passed on 4 December 2026.
- [ ] Complete separate Phase 2A negative/returning-user checks for duplicate-email rejection, inactive-account handling and the normal later Admin-approved password-change workflow. Phase 2B-2 presence manual acceptance is passed; login-attempt lockout/reset is intentionally skipped by Owner direction.

### Phase 2A — Admin Owner provisioning and first-login password checkpoint (4 December 2026)
- [x] Admin → Owners now offers **Create Owner Account** for published businesses with no linked Owner.
- [x] Form requires Owner name, valid Pakistani mobile, email, 12–128 character temporary password, selected published business and Admin confirmation that identity/business authority was verified.
- [x] Server rechecks published status and unassigned ownership atomically, validates the Owner mobile and identity confirmation, activates the profile, sets `must_change_password=true`, and records `owner.account_provisioned` without storing the plaintext password.
- [x] Temporary password appears only in the post-success confirmation, with a copy action and a WhatsApp compose link that deliberately excludes the password. Admin shares the password manually.
- [x] First-login password change now bypasses the separate approval only while `must_change_password=true`, records an audit event and clears the flag after the password update. Subsequent Owner password changes still require an approved request.
- [x] GitHub `main` code commit: `59ca839ab1eade29670c88b6485546e0cba1472f`; CI run `47223412330` passed TypeScript, 69 automated tests, production build and Edge Function type-check.
- [x] Cloudflare Pages production deployment `bb8cc9cd-4212-4d7b-ac57-67b1ab0ed319` succeeded for the exact code commit.
- [x] Supabase Edge Functions deployed ACTIVE with `verify_jwt=true`: `admin-create-user` v8 and `complete-owner-password-change` v2.
- [x] No database migration, RLS policy change, Auth setting change, existing business assignment or production test record was created/changed by this implementation.
- [x] Owner manually confirmed the Create Owner Account screen, eligible published/unassigned dropdown, required fields and identity verification (4 December 2026).
- [x] Owner manually confirmed actual Owner account creation, business assignment, temporary-password reveal/copy and first-login password replacement (4 December 2026).
- [ ] Duplicate-email rejection and the normal later Admin-approved password-change workflow remain separate pending negative/returning-user checks.
- [x] Phase 2B-2 Owner presence manual acceptance: Owner confirmed all applicable Owner/Admin tests passed on 4 December 2026. Release commit `b9a442287cbbee1058f1fe6a999eac429f5fab74`; CI run `47300359972` passed; Pages deployment `8811099c-7582-4d84-951a-9be3c299dbb0` succeeded for the exact commit and canonical alias.
- [~] Phase 2B-1 login-attempt lockout was skipped by explicit Owner direction on 4 December 2026. No Supabase billing/plan change and no weaker bypassable gateway were introduced. See `docs/OWNER_LOGIN_ABUSE_PROTECTION_PLAN.md` for the platform capability findings.

### Phase 3 — Admin business controls and global contact
**Status:** Implementation committed to `main`, live schema applied, Pages deployment successful, and Owner manual acceptance confirmed passed on 4 December 2026.
- [x] Add Admin WhatsApp enable/disable and number/same-as-phone controls for existing businesses.
- [x] Reuse the current Free WhatsApp plan entitlement and strict Pakistani mobile-number validation. Existing non-empty numbers are preserved; public WhatsApp actions require a valid mobile number and the Admin enable flag.
- [x] Add configurable Admin WhatsApp contact setting (default `03283212342`); the existing live setting was verified and Admin Settings now validates changes.
- [x] Add responsive floating contact action to public and Owner routes. Owner confirmed mobile/desktop/RTL placement and no-obstruction checks passed on 4 December 2026.
- [x] Add private, immutable-creator/latest-editor actor/time metadata. Backfill uses `businesses.created_by` and the latest `audit_logs` UPDATE actor only; unknown history remains NULL. Metadata table is RLS-protected and not readable by anon/public or writable by authenticated clients.
- [x] Migrations `20261204090102_phase3_business_whatsapp_and_audit_metadata` and `20261204091050_phase3_audit_metadata_reconcile_from_reliable_events` applied. Current metadata rows: 566 total; creator actor/time is known for 545 records and unknown for 21; latest meaningful update actor/time is known for 555 and unknown for 11. Backfill uses only audit-log INSERT events and UPDATE events with changed-field evidence.
- [x] Application code commit `5397bf66dd60bd196907d1fc3909b7f805d3f80f`; nullable audit-time type alignment commit `1790374ce72479a3e3e7a2438292a979cec71e1f`; final CI run `47304254271` passed TypeScript, automated tests, dependency audit gate, production build and Edge Function type-check. Application Pages deployment `1176f331-1395-4f8d-9870-e9189fcde168` succeeded for release commit `38855d21771b044abbd99667b91cc4a7c5a31e67` and canonical alias.
- [x] Supabase Security Advisor checked after migration: the new metadata table has RLS enabled, anon SELECT is denied, authenticated clients have SELECT only through the Admin/staff policy, and authenticated writes are denied. The new capture trigger function is not among the advisor findings. Existing project-wide warnings remain: 19 authenticated-callable SECURITY DEFINER RPCs and leaked-password protection disabled; not changed in this Phase 3 scope.
- [x] Owner manual acceptance passed on 4 December 2026: all seven supplied tests passed, covering per-business WhatsApp enable/disable, same-as-primary behavior, Pakistani mobile validation, configurable global contact, blank-setting hide behavior, mobile/desktop/RTL layout, audit actor/time display and Owner permission regression.

### Phase 4 — Subscription pricing and lifecycle policy

**Owner decision confirmed — 4 December 2026 (PKT):** New pricing and Free validity policy are to take effect immediately on 4 December 2026, not 1 January 2027. The Owner explicitly instructed that every currently published business missing `published_at` must receive a publication date of 4 December 2026 and start its six-month Free validity from that date. Do not substitute `created_at`.

**Owner-approved prices and validity**
- Free: Rs. 0; six calendar months from the verified/backfilled publication date.
- Basic: Rs. 500/month or Rs. 4,500/year.
- Premium: Rs. 1,200/month or Rs. 9,999/year.
- Free expiry reminders: 10, 7, 3 and 1 day(s) before expiry; then a 7-day grace period; unpublish after grace without deleting business data.
- Yearly paid schedule: 40% at activation, 30% due one month later, 30% due two months later. Each missed instalment receives 10 days' grace; after grace, remove paid entitlements while retaining publication on Free entitlements and preserving all data.
- Monthly instalments are allowed only where Super Admin explicitly configures them for the individual assignment.
- New prices apply immediately to new assignments/renewals from 4 December 2026. Existing assignment snapshots and receipt history must not be repriced.

**Cleanup scope confirmed by Owner**
- All 5 existing Finance assignments, all 6 receipts (gross Rs. 2,900) and their 2 linked reversal/adjustment rows are identified by the Owner as test data and approved for cleanup.
- All 5 currently published Basic/Premium businesses are identified by the Owner as test businesses.
- Live dependency audit found these five businesses collectively reference 1 product, 1 ad, 185 business events, 26 daily statistics rows, 5 media-asset rows, 1 image-change request, 2 SDK Jobs rows, 4 submissions and 1 Owner registration request. Business deletion cascades several of these records; two SDK Jobs foreign keys use ON DELETE RESTRICT. The safer default is to archive/unpublish the test listings and preserve dependent operational history. Do not hard-delete business rows or linked history unless the Owner separately confirms that exact cascade impact.
- The linked Owner Auth accounts are outside the approved business/Finance cleanup scope and must not be deleted.

**Implementation checkpoint — discovery**
- [x] Re-read canonical rules, handoff, roadmap, umbrella plan, Finance plan, Owner financial history plan, payment acceptance checklist, live schema/migrations, Finance RPCs, immutable triggers and expiry cron.
- [x] Confirmed 566 published listings at audit snapshot: 561 Free, 2 Basic, 3 Premium; 460 missing publication dates.
- [x] Confirmed Finance test ledger dependencies: 5 assignments, 6 immutable receipts, 2 append-only adjustments; no payment-correction requests reference these receipts.
- [x] Confirmed current catalog labels Free as "Free forever", Basic Rs. 700/month and Premium Rs. 1,500/month. Prices are hard-coded in Admin assignment, Owner request submission/approval and Owner payment UI in addition to `plans.price_note`.
- [x] Confirmed current daily expiry cron runs at 02:00 PKT and only downgrades expired paid plans/expires offers; it has no Free validity/grace/reminder or scheduled yearly instalment lifecycle.
- [ ] Complete approved test Finance cleanup using a narrowly scoped, recoverable operation while retaining normal append-only protections.
- [ ] Archive/unpublish the five confirmed test Basic/Premium listings without cascading deletion of their dependent operational history; preserve their linked Auth accounts.
- [ ] Backfill `published_at` to 4 December 2026 (PKT start of day) for all remaining published businesses where it is NULL; verify the resulting count and six-month expiry date.
- [ ] Introduce effective-dated monthly/yearly price configuration and immutable assignment billing-cycle/price snapshots.
- [ ] Update Admin assignment, Owner plan cards/request flow, payment confirmation and approval validation to use the new monthly/yearly prices.
- [x] Implement yearly Owner billing selection, 40/30/30 installment snapshots and schedule generation in the existing immutable Finance ledger. Final main commit `4cfb300707470bf1e8659045cd8e7d1923fd30bc` passed CI `47320622513` and Pages deployment `2f76f793-ea5d-48f5-b6f7-f707ac4902ec` succeeded with canonical alias. Owner manual acceptance remains pending.
- [x] Implement due reminders 7 days before, on due date and on the final day of the 10-day grace period; after grace, paid entitlements return to Free while the listing/data are preserved. Daily job is scheduled at 02:05 PKT; real boundary behavior still requires rollback-fixture testing.
- [ ] Implement Admin-configured monthly installment schedules per assignment.
- [ ] Implement Free 6-month expiry, 10/7/3/1 reminders, 7-day grace and safe unpublish; retain all business data/media.
- [ ] On paid expiry/default, preserve publication on Free entitlements and preserve all business/product/order/customer/financial data.
- [ ] Test PKT date boundaries, duplicate reminder prevention, delayed cron runs, partial receipts, waivers, renewals, grace periods, legacy snapshots and append-only receipt protections.
- [x] Automated checks, exact CI and Pages deployment passed for Owner yearly plan comparison/selection UI commit `ae43faab5130ba545307788287c73190b1ef24b7`.
- [x] Controlled rollback-only tests passed for yearly approval, receipt allocation, Owner schedule, reminder delivery/deduplication, 10-day grace/default, plus Free 10/7/3/1 reminders, seven-day grace and safe suspension. All test-only rows were rolled back and zero leftovers were verified.
- [ ] Owner manual acceptance of plan-benefit comparison, monthly/yearly selection, savings, annual initial payment and installment display.

#Active subscription UI/billing feature plan: `docs/PHASE_4_SUBSCRIPTION_BILLING_AND_OWNER_PLAN_COMPARISON_PLAN.md`.

## Phase 5 — Store foundation and public product pages
- [ ] Audit/reuse current Owner product, offer, media, approval and public sharing modules.
- [ ] Define product, variant, product-photo, offer, stock and order data model with owner isolation and Admin moderation where existing policy requires.
- [ ] Enforce active product/photo/video/offer limits server-side from effective plan flags; UI locking is not security.
- [~] Implement public SEO-indexable product and offer pages with stable canonical URLs and social preview metadata. Product detail pages are deployed; Offer detail pages are implemented and deployed in commit `bd4952524f1eea82a35e54ef57b2bfa2359e519a` (CI `47354421681`, Pages deployment `4ccfccd7-9c9f-46f4-b9eb-970bac009f4e`). Positive Offer production verification awaits a real approved Offer; live offers count is zero.
- [x] Implement product/offer-specific WhatsApp inquiry messages and canonical share actions.
- [x] Add product/offer image uploads only through the approved compressed media pipeline and current R2 lifecycle; no direct storage bypass.
- [~] Verify public crawlers expose only published/approved product/offer data. Automated tests cover published and unpublished Offer visibility; positive real-Offer production verification remains pending.

### Phase 6 — Guest checkout and manual payment proof
- [ ] Build guest checkout with minimal necessary customer data and abuse/rate-limit controls.
- [ ] Implement Owner-configurable bank/JazzCash/Easypaisa methods and COD settings.
- [ ] Require transaction reference **and** screenshot for manual transfer submission.
- [ ] Keep payment status Pending until Owner explicitly verifies; maintain distinct order fulfilment status.
- [ ] Add private evidence storage, authorization, audit history, retention and deletion policy.
- [ ] Add delivery fee, minimum order and service-area validation for COD.
- [ ] Add Admin read-only Owner dashboard inspection, including payment records, without impersonation or write capability.
- [ ] Test forged references, missing screenshot, wrong Owner, cross-business order access, duplicate submission, invalid COD area, private evidence leakage and read-only Admin enforcement.

### Phase 7 — Premium operations and accounting
- [ ] Basic order management and basic sales summary.
- [ ] Premium inventory, SKU, stock thresholds, adjustments/history, out-of-stock, cost/selling price and profit.
- [ ] Premium customer records and manual expense/income tracking.
- [ ] Reconcile orders, fulfilment, payment verification, gross sales, actual receipts, expenses and profit.
- [ ] Enforce feature entitlements in database/server and preserve data when plan downgrades/expiry occurs.
- [ ] Test concurrency/overselling, stock adjustment audit, arithmetic, refunds policy (not included unless separately approved) and export privacy.

### Phase 8 — QR, reviews and analytics enhancements
- [ ] Audit current business QR generator and legacy slug resolution; preserve printed QR compatibility.
- [ ] Extend existing review workflow for Owner replies/moderation without allowing review manipulation.
- [ ] Extend existing advanced analytics for product views, shares, inquiries and conversions; keep Admin-only analytics permission.
- [ ] Define events, deduplication, bot filtering, privacy and retention; no fabricated backfill.
- [ ] Test event accuracy and Owner/Admin business scoping.

### Phase 9 — SEO, release and ongoing maintenance
- [ ] Apply the mandatory new-business SEO checklist whenever a business/product/offer is approved or published.
- [ ] Audit sitemap inclusion, canonical/indexability, unique metadata, structured data, internal links, image alt text, page performance and social previews.
- [ ] Update SEO work log with verified facts and measured outcomes; do not promise ranking/indexing.
- [ ] Complete automated tests, TypeScript, production build, CI, migration/RLS checks, exact Pages deployment verification and production smoke tests.
- [ ] Provide numbered Owner manual acceptance steps; wait for confirmation before marking Owner acceptance passed.

## 4. Cross-cutting security and data rules

1. Supabase Auth remains the identity provider. Never store plaintext passwords or expose service-role credentials.
2. Existing RLS, moderation, role/permission checks and server-side validation remain in force. Do not broaden grants as a shortcut.
3. Derive Owner and Admin identities from authenticated server context; never trust client-supplied owner/admin IDs or actor names.
4. Keep Owner/Admin/customer/order/payment evidence/analytics private. No private data in public APIs, offline caches, public logs or social previews.
5. Enforce plan entitlements server-side, including active limits and expiry. Hiding a button is not authorization.
6. Preserve immutable finance receipts and append-only adjustments. Only verified actual receipts count as received income.
7. Every image upload path—including product images, offer posters and payment screenshots—must resize/re-encode/compress and block if output is not smaller than source. Private evidence must additionally remain private.
8. Validate external video URLs and embed providers; do not upload videos.
9. Rate-limit public checkout, login and event ingestion; protect against duplicate orders and replay.
10. Keep an audit trail for account provisioning, lock resets, business edits, plan changes, order/payment status changes, stock adjustments and Admin read-only inspection.
11. No destructive data migration or storage deletion without a documented backup/recovery plan and explicit Owner approval.
12. Preserve PKT display and store timezone-aware timestamps consistently; use server timestamps for audit records.

## 5. Rollback and recovery principles

- Prefer additive schema and feature flags. Roll back UI/entitlements independently where possible.
- Do not drop columns/tables or delete products/orders/receipts/media as part of a feature rollback.
- Price rollback affects only future assignments; historic snapshots and receipts remain intact.
- If a new paid feature is disabled, preserve its data and keep it inaccessible according to entitlement policy; do not purge it.
- For order/payment issues, retain audit/evidence and reconcile manually; never silently mark payment verified.
- For cache issues, keep last known-good public snapshot and version service-worker caches safely; never wipe user storage as a shortcut.
- Before each production migration, inspect live migration ledger and schema, prepare rollback SQL/forward-fix plan and verify RLS/privileges.

## 6. Definition of done

A phase is not complete merely because code exists or build passes. Record separately:
- [ ] Implemented
- [ ] Automated tests passed
- [ ] TypeScript and production build passed
- [ ] GitHub CI passed for exact commit
- [ ] Supabase migration/RLS verification passed (if applicable)
- [ ] Cloudflare Pages deployment succeeded for exact commit
- [ ] Production endpoint/browser behavior verified
- [ ] Owner manual acceptance confirmed

## 7. Current status and next action

- [x] Owner requirements and key business decisions consolidated.
- [x] Transaction ID and screenshot are both mandatory; Owner verification is required before payment becomes Verified.
- [x] Phase 0 repository/live production discovery completed and documented in `docs/BUSINESS_GROWTH_PHASE_0_READ_ONLY_AUDIT.md`.
- [x] Owner explicitly approved Phase 6 Guest Checkout & Manual Payment Proof implementation on 4 December 2026. Active scope and staged acceptance criteria are recorded in `docs/PHASE_6_GUEST_CHECKOUT_MANUAL_PAYMENT_PROOF_PLAN.md`.

**Next active work:** Phase 6 Guest Checkout & Manual Payment Proof, explicitly approved by the Owner on 4 December 2026. Increment 1 store settings, Increment 2 order backend/cart UI, and Increment 3 private proof upload/Owner decision backend plus scheduled 180-day evidence cleanup are deployed. Next implement Increment 4 Owner order inbox/detail, private proof preview and Verify/Reject UI, fulfilment transitions with retention deadline assignment, then Super Admin read-only inspection. Checkout remains launch-locked in frontend and server until the final end-to-end verification. Phase 5 product/offer implementation remains deployed; combined Owner/Public manual acceptance stays deferred until the planned Owner Portal and public-side feature set is implemented. Phase 1's remaining performance/offline work stays deferred until after Phases 2–9.


### Public cache-first route slice — implementation checkpoint (4 December 2026)

- [x] Business Profile now reads the verified IndexedDB public snapshot first and renders saved profile/related-listing content while the normal published-only Supabase lookup revalidates it.
- [x] Category Detail now reads saved public categories, areas and matching published-business results first, then revalidates through the existing public Supabase reads.
- [x] Cached-data notice is shown while a saved copy is being displayed or the browser is offline; successful online revalidation clears the notice.
- [x] Successful profile reads update only already-cached public rows whose media URL fingerprint is unchanged. New/changed media is not written into the snapshot until the full offline image download succeeds.
- [x] A successful public lookup confirming a business is no longer published removes that listing from the local public snapshot. Network errors do not evict cached data.
- [x] Snapshot mutations (full package save, business refresh, taxonomy refresh and local unpublish eviction) are serialized to prevent concurrent partial writes from overwriting each other.
- [x] Added storage tests for text refresh without advancing full-package freshness, changed-media protection, concurrent profile/taxonomy refresh and local unpublish eviction.
- [ ] GitHub CI for the new implementation is not yet available in the connected workflow lookup; do not mark TypeScript/tests/CI passed until an exact-commit run is confirmed.
- [ ] Cloudflare Pages deployment for the final implementation commit is still in progress at this documentation checkpoint; verify the exact commit and canonical alias before release.
- [ ] Owner manual cache-first acceptance, throttled-network behavior, offline route rendering, reconnect freshness and device/worker edge cases remain pending.
- [x] No Supabase schema, RLS, Auth, business record, private data, R2 object, Service Worker cache policy or Cloudflare configuration was changed.

- [x] Follow-up safety refinement: user-initiated offline snapshot removal is serialized with refresh operations; regression test covers refresh/removal overlap so a cleared package cannot reappear.
- [x] GitHub CI run `47208985396` passed for deployed main commit `c4c8dd4e9ef26de61d46fbd7fb20aef4c4e9f5ba`: Edge Function checks, dependency audit gate, TypeScript, automated tests and production build.
- [x] Cloudflare Pages production deployment `df7aa298-46ef-4df1-92bf-fdce487203fe` succeeded for exact main commit `c4c8dd4e9ef26de61d46fbd7fb20aef4c4e9f5ba`; canonical alias confirmed.


### Phase 1 progress update — 4 December 2026

- [x] Automatic full-package refresh owner manual acceptance: user confirmed all manual tests passed on 4 December 2026.
- [x] GitHub CI run `47215360602` passed for main commit `ce70cb5b90bde07fe15e394d9562c208abd9df6a`.
- [ ] Exact Cloudflare Pages deployment and production behavior verification for automatic refresh remain pending.
- [x] Categories cache-first implementation and automated CI completed for code commit `c48bbd735e5d5acc78e8c862310b2a071af2271b`.
- [ ] Categories Pages deployment and Owner manual acceptance remain pending.
- **Next safe action:** verify the exact Categories deployment, then obtain Owner manual acceptance before continuing the next public route slice.

## Phase 2B — Owner presence implementation & login-lockout platform gate (4 December 2026)

- Owner presence is being implemented as an independent slice while the login-lockout hook is blocked by the current Supabase Free plan.
- Live schema migration: 20261204084101_owner_presence_foundation. It adds only public.owner_presence(user_id,last_seen_at), enables RLS, denies anon/authenticated access and grants server-side service-role access.
- Owner heartbeat is JWT-authenticated, derives the Owner ID from the verified session, and runs every 45 seconds only while the Owner session is active and the tab is visible/online.
- Admin presence reads are server-side and require an active Super Admin or active staff member with owners.create. UI derives Online from a heartbeat newer than 2 minutes and formats last-seen in PKT.
- Edge Functions owner-presence-heartbeat v1 and get-owner-presence v1 are deployed ACTIVE with JWT verification.
- No existing Owner/business records were modified; no heartbeat rows were seeded for testing.
- Login lockout is intentionally not implemented yet: official Supabase documentation gates Password Verification Attempt Auth Hook to Teams/Enterprise, while the current organization is Free. The default token endpoint rate limit is IP-based and shared with refresh-token grants; lowering it globally risks breaking sessions. A custom gateway alone is bypassable through the public Auth endpoint.
- Next: verify final Pages deployment and run manual presence acceptance. Obtain Owner decision on Supabase plan upgrade vs. best-effort login mitigation before resuming 2B-1.



## Phase 4 — Production implementation checkpoint (4 December 2026)

**Owner-approved policy:** effective immediately 4 December 2026 PKT. Free validity is six calendar months from publication. Basic is Rs. 500/month or Rs. 4,500/year. Premium is Rs. 1,200/month or Rs. 9,999/year. Free reminders at 10/7/3/1 days, followed by 7-day grace and unpublish. Yearly collection is 40/30/30 with due dates one and two months after activation and 10-day grace per missed instalment. Monthly instalments only when Admin explicitly configures them for an individual assignment.

**Implemented and verified in production database**
- [x] Archived all five Owner-confirmed test Basic/Premium businesses without deleting their business rows, media, operational history, linked Owner accounts or Auth accounts.
- [x] Removed exactly five Owner-confirmed test Finance assignments, six receipts (Rs. 2,900 gross collections) and two linked reversal adjustments. Verified all three Finance ledger counts are zero.
- [x] Backfilled all 460 previously missing publication timestamps among published listings to 4 December 2026 00:00 PKT before archiving the five test paid-plan businesses. The remaining 457 published Free listings received the same transition timestamp. Verified zero published listings remain without `published_at`.
- [x] Updated live plan catalogue notes: Free for 6 months from publication; Basic Rs. 500/month and Rs. 4,500/year; Premium Rs. 1,200/month and Rs. 9,999/year.
- [x] Updated Admin plan assignment UI and Owner payment UI to show the approved new **monthly** prices.
- [x] Updated Admin assignment RPC, Owner plan request RPC, Owner payment approval RPC and Finance trigger validation to use Rs. 500 Basic / Rs. 1,200 Premium for new monthly assignments. Existing Finance assignment snapshots/receipts outside the explicitly identified test rows are not repriced.
- [x] Added the six exact applied production migrations to `supabase/migrations/` so repository migration files match the live Supabase migration ledger:
  - `20261204101423_phase4_apply_new_catalog_backfill_and_test_cleanup`
  - `20261204101615_phase4_update_monthly_plan_prices_and_validation`
  - `20261204101650_phase4_align_owner_payment_approval_with_new_monthly_prices`
  - `20261204104731_phase4_yearly_billing_and_installment_lifecycle`
  - `20261204104811_phase4_harden_yearly_billing_and_owner_schedule`
  - `20261204105503_phase4_yearly_rpc_null_input_validation`
- [x] Verified live counts after migration: 561 published Free listings, 5 archived test paid listings, 0 Finance assignments, 0 receipts, 0 receipt adjustments, 0 published rows with missing publication date.
- [x] GitHub CI run `47314651929` passed for main commit `c025252bcfa24184178fa52fa23ffde9605c630b`.
- [x] Final application main commit `4cfb300707470bf1e8659045cd8e7d1923fd30bc` passed CI `47320622513`; Cloudflare Pages deployment `2f76f793-ea5d-48f5-b6f7-f707ac4902ec` succeeded for the exact commit with canonical alias `https://hellosadiqabad.com`.
- [x] Owner manually confirmed all four initial-slice tests passed on 4 December 2026: Admin monthly prices, Owner monthly prices, archived test listings absent from public search, and zero Finance assignments/receipts. This does not accept yearly billing or lifecycle automation.
- [x] Yearly Owner billing cycle selection, 40/30/30 installment schedule, 7-day/due-day/grace-final-day reminders and 10-day grace/default are implemented. Controlled rollback-only yearly lifecycle tests passed.
- [x] Free six-month expiry reminders, 7-day grace, safe suspension and deduplicated Owner/Admin notifications are implemented. Controlled rollback-only tests passed for 10/7/3/1 reminders, grace and suspension with data retained.
- [ ] Monthly Admin-configured installment scheduling is not implemented yet.
- [ ] Owner manual acceptance of the new plan comparison/yearly selection UI remains pending; Admin-configured monthly installments per assignment are not implemented yet.

**Important:** Do not describe Phase 4 as complete. Monthly pricing is manually accepted; yearly billing and Free lifecycle automation are implemented and rollback-tested. Owner acceptance of the new comparison UI and Admin-configured monthly installments remain active work.


### Phase 4 Free lifecycle automation — 4 December 2026

- [x] Added protected `businesses.free_plan_started_at`; existing 561 published Free listings were anchored to their verified/backfilled `published_at` timestamps. New Free publications initialize the clock automatically. Paid expiry begins a fresh Free clock at downgrade, preserving publication on Free entitlements.
- [x] Extended the existing daily `hello-sadiqabad-expire-plans` cron function (02:00 PKT) to generate deduplicated Owner + Super Admin notifications at 10/7/3/1 days before Free expiry.
- [x] After six calendar months plus seven full grace days, the same scheduled job changes an expired Free listing from published to suspended. Business, Owner, media and dependent operational data are retained.
- [x] Added private RLS-protected `private.plan_lifecycle_events` for per-business event deduplication; no anon/authenticated access is granted.
- [x] Live verification: 561 published Free listings have a Free clock; zero published Free listings lack a clock; existing cron job remains active at `0 21 * * *` UTC.
- [x] Controlled rollback-only tests passed for yearly reminder delivery/deduplication, 10-day grace/default and Free 10/7/3/1 reminders, seven-day grace and safe suspension. All temporary fixture records were rolled back; zero leftovers verified.
- [x] Yearly billing selection and 40/30/30 installment schedule, due reminders and 10-day grace/default are implemented. Admin-configured monthly installments remain pending.
- [x] Exact latest application main commit `4cfb300707470bf1e8659045cd8e7d1923fd30bc`: CI run `47320622513` passed; Pages deployment `2f76f793-ea5d-48f5-b6f7-f707ac4902ec` succeeded with canonical alias https://hellosadiqabad.com.
- [x] Free reminder/unpublish boundary behavior passed controlled rollback-only fixture tests; no fixture data remains.
- [ ] Yearly billing selection and 40/30/30 installment schedule, paid due reminders/10-day grace and Admin-configured monthly installment schedules remain unimplemented.



## Phase 5 — plan-based product entitlement checkpoint (4 December 2026)

- [x] Added the owner-approved active-product matrix to the live plan catalog: Free 0, Basic 10, Premium 80.
- [x] Replaced the database-wide hard-coded two-product trigger with a server-enforced active-product limit derived from the effective plan. Hidden products do not consume active slots; edits to an already-active product remain possible when a plan is later downgraded.
- [x] Public product reads now require a published business and a positive effective-plan product entitlement. Owner management retains access to its own hidden products; public profile and offline-package reads are active-only and plan-gated.
- [x] Owner Products UI reads the active plan limit, counts active products and reserves slots for pending new-product approval requests. Existing product records and Admin approval flow are preserved.
- [x] Existing product fetch hard-caps of two were removed; public fetch is bounded to the Premium maximum and Owner management fetch remains bounded separately.
- [x] Live Supabase migration applied: `20261204114938` (`phase5_plan_based_active_product_entitlements`). Rollback-only SQL tests passed for Basic 10/11, Premium 80/81 and Free 0-active behavior; all fixture rows and temporary plan changes were rolled back.
- [x] Product variants implemented with English/Urdu labels, optional price override (blank inherits base product price), availability toggle and Admin approval. Maximum 30 variants per product is a technical payload-safety cap; SKU and stock are intentionally deferred to Phase 7.
- [x] Multiple product photos implemented through compressed WebP → private R2 → Admin approval → public R2; Basic allows 2 and Premium 5 per product, Free allows 0. Owner upload/removal history, Admin moderation, product deletion safeguards and public Business Profile rendering are included.
- [x] Stable product detail pages, canonical SEO metadata, crawler social previews, Product/BreadcrumbList JSON-LD, WhatsApp inquiry, share/copy links and dynamic sitemap entries are implemented. Product slugs are generated, globally unique and immutable; Owner can optionally provide approved SEO title/description.
- [~] Advanced offers and product linking are implemented in two increments. Migration `20261204130455` adds offer discount/terms/SEO fields, immutable slugs and same-business product links; migration `20261204134129` adds moderated offer posters. Existing Owner submission/Admin approval is preserved. Basic/Premium receive one poster per approved offer; Free receives none. The Owner editor sends offer changes through the existing workflow; poster upload occurs only after approval and uses compressed WebP → private R2 → Admin moderation → public R2. CI `47347292187`, Cloudflare Pages deployment `4d9b461f-cb72-4cb1-b6f8-b45282f31241` and Edge Functions upload v10/review v13 are verified for commit `3e58418ae1a91df8932109fa5404312c51d50499`. Remaining: public offer detail pages, crawler/social previews, sitemap, WhatsApp/share, offer-specific production route verification and full acceptance. See `docs/PHASE_5_ADVANCED_OFFERS_AND_PRODUCT_LINKING_PLAN.md`.
- [ ] Combined Owner/Public manual acceptance is deferred by Owner until the full planned feature set is ready.


## Phase 5 — product variants checkpoint (4 December 2026)

- [x] Added `business_product_variants` with composite product/business ownership FK, unique case-insensitive names per product, optional non-negative price override, Urdu label, visibility and sort order. Parent product deletion cascades variants.
- [x] Owner variant create/edit/hide/remove is submitted as part of the existing `owner_product` request; Admin approval atomically applies the parent product and its complete variant set. Omitting a variant from an approved replacement removes only that product's omitted variants.
- [x] Server validation enforces a maximum of 30 variants per product, unique names, bounded labels, non-negative numeric price overrides, valid visibility/order and product-scoped variant IDs.
- [x] RLS permits read-only Owner/Admin review and public reads only for active variants on active products belonging to published businesses with a positive effective product entitlement. Direct authenticated writes are revoked; writes occur only through the existing security-definer approval workflow.
- [x] Public profile cards and offline public-package reads include active variants; Owner management can read hidden variants. Variant price overrides display independently; blank values inherit the product's base price.
- [x] Live migration applied: `20261204120015_phase5_product_variants`. Rollback-only SQL tests passed for create, update/replacement, duplicate-name rejection, negative-price rejection, delete cascade and direct-write privilege denial. All fixture requests/products/variants and audit/notification effects were rolled back.
- [x] Product photos use the compressed private-R2 → Admin approval → public-R2 lifecycle; product detail URLs, WhatsApp product inquiry/share and the advanced offer editor/product links are implemented. Moderated offer posters are also deployed. Public offer detail URLs, crawler/social previews, offer sitemap and offer-specific WhatsApp/share remain pending under Increment 3.


### Phase 5 deployment verification — 4 December 2026

- Product variant code committed directly to `main`: `893151a5552cd6137b5d40bb24de47edcae4ba4a`.
- GitHub CI run `47330581327` passed Edge Function type-check, dependency security gate, TypeScript type-check, automated tests and production build.
- Cloudflare Pages deployment `56b31da5-7636-4a08-bc3f-4fea728dca26` succeeded and received the canonical `https://hellosadiqabad.com` alias.
- Owner deferred manual UI acceptance until the complete planned Owner/Public feature set is ready. Production browser behavior has therefore not been manually accepted.


## Phase 5 — moderated product photos checkpoint (4 December 2026)

- [x] Added `business_products.photo_urls` for approved public image URLs and `business_media_assets.product_id` for the existing private moderation records. Existing logo, cover and gallery media rows/workflows remain unchanged.
- [x] Effective plan limits are stored in `plans.limits.product_photos`: Free 0, Basic 2 and Premium 5 photos per product. The upload Edge Function performs early checks and the database RPC re-checks capacity while locking the product row, including pending and published media reservations.
- [x] Owner uploads accept JPG/PNG/WebP/AVIF originals up to 15 MB, re-encode to WebP (1600px maximum dimension, 5 MB output maximum), and block upload unless the result is smaller than the original. The browser receives only short-lived single-use private R2 capabilities.
- [x] New product media is private until Admin approves it in Admin → Business Field Approval → Business & Product Photo Reviews. Admin preview uses one-time private-read capabilities; approval validates actual bytes, MIME and image signature before R2 promotion.
- [x] Product photos publish to `businesses/{business_id}/products/{product_id}/{asset_id}.webp`. A service-role-only finalizer atomically updates photo URLs, status and audit history. Owner removal requests set `removal_requested`; Admin unpublishes and the public file is deleted. Failed public cleanup can be retried from Admin.
- [x] Owner Product deletion now uses an audited soft-delete: `is_active=false` plus `deleted_at`, so public profile/detail/sitemap reads hide it immediately while product, variants, linked order history and media audit rows remain preserved. Deleted products cannot be reactivated or edited by later approval writes. The original hard-DELETE guard for live product photos remains; direct Owner removal of individual pending/published product-photo objects is tracked in `docs/OWNER_CONTENT_SELF_DELETION_PLAN.md`.
- [x] Public Business Profile cards render approved product photos from the product row. Offline public product records naturally include only approved URLs; private asset rows remain inaccessible to anonymous clients.
- [x] Live migrations applied: `20261204121102_phase5_product_photos_moderated_r2`, `20261204121700_phase5_fix_product_photo_finalizer_plan_lookup`, `20261204121751_phase5_lock_down_product_media_trigger_function` and `20261204122006_phase5_protect_product_photo_urls`. The private guard trigger prevents authenticated Owner/Admin clients from setting or changing public photo URLs directly; only the approved service-role media finalizer can do so.
- [x] Rollback-only SQL verification passed: Basic two-photo cap and third-photo rejection, capability-bound owner submission, pending-photo product-delete guard, Admin publish, Owner removal request, Admin unpublish, rejection, terminal audit-row preservation on product deletion, plan matrix and function/table privilege checks. Synthetic business, product, capability, asset, audit and status changes were all rolled back; no persistent test rows remain.
- [x] Code commit `9e9447037addcbcd08ee994bd9a4c1f3e15bc3fe` is on main; GitHub CI run `47333574716` passed Edge Function type-check, TypeScript, automated tests, dependency gate and production build.
- [x] Supabase Edge Functions deployed and verified active with JWT required: `create-business-media-upload` version 9 and `review-business-media` version 12.
- [x] Cloudflare Pages deployment `fd9e7bf2-7799-44a8-86b1-20ecb207bdb6` succeeded for the same commit and has canonical alias `https://hellosadiqabad.com`.
- [ ] Production Owner/Admin browser behavior and manual acceptance remain deferred until all planned Owner Portal and public-side features are implemented.
- [ ] Owner/Admin UI manual acceptance remains deferred until all planned Owner Portal and public-side features are implemented, per Owner instruction.
- Active implementation plan: `docs/PHASE_5_PRODUCT_PHOTOS_IMPLEMENTATION_PLAN.md`.


## Phase 5 — product detail pages checkpoint (4 December 2026)

- [x] Added immutable global product slugs in `business_products.slug`, generated from sanitized product name plus an eight-character product UUID suffix. Existing product slugs were backfilled. Slugs remain stable when product names change.
- [x] Added optional Owner SEO fields `meta_title_en` (120 characters) and `meta_description_en` (160 characters), validated by the existing Owner submission RPC and saved only through Admin approval.
- [x] Added canonical public route `/product/{slug}`, linked from public Business Profile product cards and Owner Product Catalogue.
- [x] Product detail page shows approved photos, bilingual name/description, active variants/prices, seller profile, eligible WhatsApp inquiry, call and share/copy link. It does not imply inventory, stock, ratings, reviews or checkout.
- [x] Added shared Product SEO metadata/JSON-LD helper. Product schema includes real price data and active variants only; no invented availability or ratings. BreadcrumbList links Home → Business → Product.
- [x] Added crawler-only Cloudflare Pages metadata handler for canonical, Open Graph, Twitter and JSON-LD. Product URLs not publicly available return HTTP 404 with noindex. Metadata lookup uses only the publishable key and public RLS.
- [x] Added active public product slugs to dynamic sitemap and product detail route classification to frontend/server analytics allowlists and Admin report filters.
- [x] Live migrations applied: `20261204123056_phase5_product_detail_slugs_and_seo_metadata` and `20261204124311_phase5_product_page_analytics_type`.
- [x] Rollback-only SQL tests passed for slug generation, immutable slug after product name change, SEO metadata save through Admin approval, overlong metadata rejection, product analytics event recording and Admin product page-type report filtering. All fixture products/submissions/events were rolled back.
- [ ] GitHub CI, Cloudflare Pages deployment and production read-only verification remain pending for the product detail implementation.
- [ ] Owner/Admin/browser manual acceptance remains deferred until all planned Owner Portal and public-side features are implemented, per Owner instruction.
- Active implementation plan: `docs/PHASE_5_PRODUCT_DETAIL_PAGES_PLAN.md`.


## Owner Dashboard Business Management Center increment 2 — 6 December 2026

- Owner dashboard periods: Today, 7D, 30D, 90D with Collected Sales, Orders, Expenses, Profile Views, Calls, WhatsApp, Directions, Shares and Total Interactions.
- Collected sales are recognized only for verified/cash-received payments by PKT paid_at; pending/rejected proof and cash due are excluded. Orders use created_at; expenses use expense_date.
- Financial report includes sales-vs-expenses chart and CSV export; customer contact details are excluded from financial export.
- Owner quick actions and private Customer Book/Expense Register provide create, search, update and soft archive.
- Owner manual cash orders use active catalog products with server-side price calculation. New manual orders start Cash Due; cash receipt is permitted only after completion.
- Only Owner-created manual orders may be edited/archived. Guest orders, paid/proof-submitted orders and fulfilment-started orders remain protected. All archive actions preserve audit/history.
- Admin Store Orders remains read-only. No guest checkout unlock, subscription/plan activation, payment gateway or stock/inventory changes.
- Active implementation plan: docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md.


- Verification status: exact-main CI run 47576794657 passed; Cloudflare Pages deployment 5953a6c5-7a10-4294-8582-9f9ec585cd1e succeeded for source commit 1b214573ef1cf22b3cbf5030c5c3924a05e123d5. Owner manual acceptance remains pending.


## Owner Business Management Center — shared business context checkpoint — 6 December 2026

- Owner Portal and Store Orders now share a selected-business context component. Active business identity, category/area, listing status and plan are visible on the workspace; the switcher appears when multiple Owner-linked businesses exist.
- The same validated per-Owner selection preference is restored across existing Owner modules and Store Orders. This is UI context only and does not grant access: server RPCs/RLS remain the authorization boundary.
- No plan entitlements, Finance assignments/receipts, business/customer/order records or checkout launch settings were changed. Manual visual acceptance remains pending.

- Verification evidence: exact-main commit `b2b7482d0f8f238e2c5e00c550f4e516ff1873e9`; GitHub CI run `47687301666` passed TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck. Cloudflare Pages production deployment `7c286524-fa78-47ed-8d13-04be6ac026ac` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Production Owner UI and device behavior remain unverified pending the integrated manual acceptance run.


## Owner Business Management Center — Alerts & Notifications checkpoint — 7 December 2026

- Existing account-level Owner notifications are now searchable in English/Urdu and filterable by read state and notification type. Read/unread controls, mark-all-read, safe links and realtime refresh remain on the existing implementation.
- Live `public.notifications` has no business foreign key or reminder scheduling/source fields; no selected-business relationship is inferred. Business-specific alerts and scheduled reminders remain a separate planned contract, requiring additive schema/RLS/RPC design before implementation.
- No business/customer/order/financial data, subscriptions or checkout flags changed. Manual integrated acceptance pending.

- Verification evidence: exact application commit `7a3b36d4a979abcaf147fe49c7e35cde25dfcbca`; GitHub CI run `47692191371` completed successfully (TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck). Cloudflare Pages production deployment `abc2189e-94c1-4349-8f7f-f12f7de509d1` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Authenticated Owner inbox behavior and responsive device acceptance remain unverified pending integrated manual testing.


### Phase 2 implementation checkpoint — Store Orders date filtering — 7 December 2026

- Added inclusive Asia/Karachi date filters to the Owner Store Orders list, applied server-side before pagination.
- GitHub `main` application commit `615617190985fd7d1b8d839475aa0ce58e0b2068`; CI run `47703441463` passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Edge Function typecheck.
- Cloudflare Pages deployment `1d5fca61-a546-4253-8139-602518f89e04` succeeded for the exact commit; canonical production alias is assigned.
- Live additive Supabase migration ledger version `20261206211855`; anonymous EXECUTE denied and authenticated EXECUTE granted for the Owner wrappers. Existing seven-argument RPC remains for backward compatibility.
- Logged-in Owner production behavior remains unverified; integrated manual acceptance stays deferred until the full system build.


## Owner Store Orders — PKT quick date presets — 7 December 2026

- Store Orders custom From/To date filters now have Today, Yesterday, Last 7 days and Last 30 days shortcuts.
- Presets use Asia/Karachi calendar dates and reuse the existing server-side date-range query; custom date selection remains available.
- Automated date-preset coverage added. No live database schema/data, subscriptions, RLS, Auth or checkout flags changed. GitHub CI `47705197195` passed and Pages deployment `029a604e-aeeb-4b24-8495-17c385a3d615` succeeded for exact commit `3a96e3215a71e4a3e098b00cbfa6e73c22d7f805`; Owner manual acceptance remains deferred until the integrated system build is ready.


## Owner Store Orders — operational KPI dashboard — 7 December 2026

- Added server-side counts for order fulfilment lifecycle and separate payment states in the dedicated Store Orders module.
- These are operational counts only, not financial revenue reporting; the existing Owner Dashboard financial rules remain authoritative (verified electronic payments and COD cash received only count as collected sales).
- KPI totals are full-range server aggregates, selected-business scoped, date-filtered by PKT calendar days and independent of list pagination/search/status filters.
- Live additive migration `20261207010000_owner_store_order_kpis`; SECURITY INVOKER public wrapper and private Owner/business authorization helper; no subscription, Finance receipt/assignment, customer/order/payment data or checkout lock changed. GitHub CI `47706543454` passed for app commit `d5224f9b8cbb367523bb4570872263fa02cc75e3`; Pages deployment `978fe5cf-5c26-42ca-a311-2da6db7cb814` succeeded for exact docs commit `cd56fbdf112b39e04f136dab50269a2f252ed7ff`.


### Phase 2 increment — Advanced Store Orders filters — 7 December 2026

- [x] Extended the existing server-side Owner Store Orders query with customer name/mobile, product/variant name, delivery area/address, Online customer vs Owner manual source, and minimum/maximum order-total filters.
- [x] All filters combine with existing business scope, payment/fulfilment status, general search, inclusive PKT date range and stable paginated results. Filtering is applied before pagination; KPI aggregates remain independent of list filters.
- [x] Added client-side amount-range validation and database-side validation for source, amount bounds, search lengths and reversed ranges. Existing 9-argument and 7-argument RPC signatures remain intact; the new 15-argument overload is SECURITY INVOKER at the public boundary and delegates to the private Owner/business-authorized helper. Anonymous execution is denied.
- [ ] Separate delivery-method filter remains pending: the verified live order schema has no delivery-method column. Area/address search is available and is not represented as a delivery-method filter.
- [x] GitHub CI and exact-commit Cloudflare deployment verified. No order/customer/payment/financial records or checkout settings were changed.
- [x] Final application commit: `af88a757df0231bcdb6781f6ae4bf84ab84b91ad`; GitHub CI run `47707495830` passed Edge Function typecheck, SDK Jobs syntax, dependency advisory gate, TypeScript, automated tests and production build. An initial amount-regex test failure was corrected in the follow-up commit before final acceptance.
- [x] Cloudflare Pages deployment `fe3d8e04-0933-418c-88eb-4295a6ce7cf8` succeeded for that exact final commit; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Owner integrated desktop/mobile manual acceptance remains deferred until the full Business Management System is ready.



## Owner Store Orders — private internal notes increment — 7 December 2026

- Implemented private Owner-only append-only internal notes in Order Details. Note body remains outside general audit details and is excluded from Admin read-only and customer/public responses.
- Live additive migration `20261207130000_owner_store_order_internal_notes` applied; private table RLS enabled and direct grants denied; immutable trigger installed. Public add-note RPC is SECURITY INVOKER with the existing Basic/Premium entitlement gate; private helper revalidates active Owner/business ownership.
- UI validation and automated unit coverage added for trimmed 3–1000 character notes. GitHub CI `47708239040` passed for exact commit `fe92cfa699a484fe2e06da8ba7d97ca704a37e04`; Cloudflare Pages deployment `befc5708-a8da-4c6a-9f13-6b6b421e2742` succeeded for the same commit. Rollback-only synthetic immutability test passed; live note table has zero rows. Owner manual acceptance remains pending. Customer delivery instructions/customer messaging remain a distinct pending workflow.


## Owner Store Orders — cancellation reasons and failed delivery attempts — 7 December 2026

- Implemented in application source: cancellation now requires an Owner-entered 3–500 character reason; the reason is persisted with the order and included in the immutable audit timeline. Existing historical cancelled orders remain readable with a null reason; no historical data was backfilled.
- Added a separate failed-delivery-attempt action available only while an order is Out for delivery. Outcomes are Customer unavailable, Address issue, Customer requested reschedule, or Other; a 3–500 character note is required. Each event receives a server-side attempt number, actor and timestamp and appears in the Owner timeline. The order remains Out for delivery; no customer notification is sent.
- Payment verification/fulfilment separation, existing cancellation payment restrictions, active Owner/business ownership and Basic/Premium entitlement wrappers remain enforced. The old two-argument fulfilment RPC remains backward-compatible for non-cancellation transitions; cancellation through that old signature is rejected because it cannot supply a reason.
- Live additive migrations applied: `20261206233844_owner_store_order_cancellation_and_delivery_attempts` and corrective `20261206233940_fix_store_delivery_attempt_event_id_type`. New public RPCs deny anon execution; public wrappers are SECURITY INVOKER and private implementations SECURITY DEFINER. RLS/privileges and server-side validation were retained.
- Application automated tests added for cancellation reason validation, failed-delivery outcome/note validation and timeline rendering. GitHub CI run `47717698938` passed (TypeScript, automated tests, production build, dependency gate, SDK syntax and Edge Function typecheck). Cloudflare Pages deployment `ec6668e0-b015-47a6-8e07-c9d6ef565ce5` succeeded for exact application commit `0f1462b17f5b674afcfb8000d19bb74b0b0963bb` and assigned the canonical `https://hellosadiqabad.com` alias. Owner-authenticated production behavior and manual acceptance remain pending. Owner integrated manual acceptance remains deferred until the complete Business Management System is ready.
- No real order, customer, payment, inventory or financial record was created or modified for testing. Rollback is additive: revert the app commit and, if required, drop the new RPCs/trigger/function and the newly added nullable `cancellation_reason` column only after confirming no release uses them; do not delete audit events or historical order data.


## Owner Store Orders — customer delivery instructions — 7 December 2026

- Added optional customer-provided delivery instructions (up to 500 trimmed characters) to the guest checkout data path. This is distinct from Owner private notes and future Owner-to-customer messages.
- Live migration `20261207091424` adds the private order field and backward-compatible RPC overload. Owner detail can read it; public and Admin inspection projections do not expose it; audit logs omit the text.
- Edge Function version 8 deployed with the existing JWT verification setting and checkout launch lock unchanged. GitHub CI run `47788174478` passed; Cloudflare Pages deployment `8fd400d8-f569-4a90-8244-900af6358fba` succeeded for commit `0d19f021a4db909c51ca42431b5c8b2942e26017`.
- No historical order backfill or real order/customer data testing. Guest checkout remains locked, so live end-to-end submission remains pending. Owner manual acceptance stays deferred until the integrated system build.


## Owner Store Orders — reasoned Accept/Reject — 7 December 2026

- Added separate `rejected` fulfilment status, distinct from cancellation and payment-proof rejection. Both acceptance and order rejection require a 3–500 character reason.
- Rejection is terminal and server-side validated; pending verification, verified payment or received COD cash prevents order rejection/cancellation. Payment state is never silently altered.
- Owner decision history records the decision reason, from/to status, Owner actor and server timestamp. Owner detail shows the reason; Admin read-only list recognises Rejected.
- Dashboard includes Rejected Orders KPI. Existing 2/3-argument RPCs retained for compatibility but cannot bypass the mandatory reason for accept/reject. Anonymous execution denied; Owner/business/plan checks preserved.
- Live migration `20261207092246`; CI `47789904482` passed; Cloudflare Pages deployment `b530a708-965e-4fdc-b476-8c36ee0a8570` succeeded for commit `8ae4d2921e1f02072464dc4585ebcd8ea712363c`.
- No real order/customer/payment records were modified. Owner manual acceptance is deferred until the integrated BMS is complete. Guest checkout remains locked.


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
- [ ] Duplicate order, CSV/PDF reports, bulk updates and notification indicators remain pending.

