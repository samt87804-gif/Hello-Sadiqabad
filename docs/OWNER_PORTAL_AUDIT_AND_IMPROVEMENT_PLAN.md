## Owner-confirmed backlog additions and manual acceptance — 16 December 2026

- [x] Owner confirmed that the manual tests for removing Owner Public Profile self-service passed. Record this UI change as owner-accepted; Admin controls and public visitor profile remain.
- [ ] Remove the Owner-facing Orders section, navigation entry, read-only order archive/page and any remaining Owner-only order links. Preserve all other useful Owner modules (Products, Offers, Customer Book, Expenses, Analytics, Reviews, Inquiries, Notifications, subscription Finance, plans and account features). Do not change public WhatsApp-only product enquiry behavior.
- [ ] Owner clarified that the currently saved order records were test orders, not genuine customer orders. Before any database deletion, inspect and report the exact scoped records and dependencies; keep them untouched until the Owner explicitly confirms deletion. No bulk deletion, Customer Book cleanup, payment-evidence deletion or audit-history deletion is authorized by this backlog note.
- [ ] Update Offer moderation so the pending `owner_offer` request card itself displays the associated private poster preview and relevant offer details. Admin must be able to approve or reject the offer and its poster together in one decision; remove the separate second poster-approval step only after a secure atomic finalization/cleanup path is verified. Keep the poster private until approval and preserve existing WebP compression, R2 capability, byte/MIME/signature validation, entitlement and same-business checks.
- [ ] Show each moderation request's exact submission date and time (not date-only), consistently formatted in Pakistan Standard Time (UTC+05:00). Use the authoritative server-created timestamp; do not trust a client timestamp.
- [ ] Existing combined Income & Expense register, customer-wise Udhar Book and missing product WhatsApp CTA diagnosis remain in the backlog as previously recorded.
- Manual acceptance for the Owner Public Profile navigation change is confirmed passed by the Owner on 16 December 2026.


### Owner Public Profile self-service retirement — implementation status (16 December 2026)

- [x] Removed the Owner Public Profile destination from desktop/mobile Owner navigation.
- [x] Legacy `/owner/public-profile` redirects to `/owner`; no Owner settings component is loaded.
- [x] Preserved public visitor route `/owner-profile/:ownerId`.
- [x] Verified Admin profile management remains in Growth & Ops (enable profile, choose field visibility, save privacy settings) and Admin Owner Registration review.
- [x] Added regression coverage for retired Owner self-service, retained public route and retained Admin controls.
- [x] GitHub CI run `49748241769` passed TypeScript, automated tests, production build, dependency gate and Edge Function checks for exact commit `3f21ea70a9e4d048fb3f6c4a0c88cc4bee8d8e9a`.
- [x] Cloudflare Pages production deployment `94907449-cb3a-45a2-a3b0-fb11c91b41f0` succeeded for the exact commit and assigned canonical `https://hellosadiqabad.com`.
- [x] Owner manual acceptance passed: Owner confirmed all tests on 16 December 2026. No database, RLS, Auth, profile rows, photos or visibility flags were changed.


## Owner clarification — preserve useful modules; Admin-only public profile control — 16 December 2026

- Owner confirmed that the WhatsApp-only order retirement must not remove other useful Owner Portal capabilities. Keep existing business/profile, catalogue, Offers, Customer Book, Expenses, analytics, reviews, inquiries, notifications, plan/payment and account features. Historical orders remain read-only; no historical records are deleted.
- Owner requested removal of the Owner-facing **Public Profile** settings destination. The Owner navigation no longer exposes it, and the legacy `/owner/public-profile` URL redirects to the Owner dashboard. This is a UI-only retirement: no Owner profile, business, photo, public profile row, visibility flag, or history is deleted or changed.
- Keep the public `/owner-profile/:ownerId` visitor route. Admin-only visibility and profile management remain in Admin → Owners / Growth & Ops and Admin Owner Registration review; Admin controls are not removed.
- Requested future finance capabilities: a combined Income & Expense register and a separate customer-wise Udhar Book. The existing Expenses page is Premium-gated and does not currently constitute an income ledger; Customer Book is contact/order-history CRM, not an Udhar ledger. These additions need a feature-specific workflow/data design before implementation. Do not repurpose or overwrite Customer Book or existing Finance/payment history.
- Public product WhatsApp CTA manual acceptance is still pending: Owner reports it is not visible on the product page. No entitlement or WhatsApp validation has been bypassed. Diagnose against the actual product URL and business's verified number, `whatsapp_enabled` setting and effective plan feature before changing behavior.

## Public Business Ownership Claim — approved scope — 11 December 2026

- A separate feature plan is maintained at `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.
- This work is a public listing-to-Owner onboarding path, not a redesign of Owner Portal navigation or existing Owner capabilities.
- Only published businesses with no linked owner can be claimed. Admin reviews identity, contact details, the linked business and a private R2 profile-photo preview.
- Approval uses the existing ownership finalizer, activates the same email/password account, stores the photo in the private `profiles.avatar_url` field and `owner_public_profiles`, and keeps all public visibility flags disabled by default.
- Existing invitation-based Owner registration and Add Business-linked registration remain separate and preserved.
- Implementation is committed to main, CI and Cloudflare Pages production deployment have passed, and live Supabase schema/functions are verified. Manual acceptance remains pending and must be confirmed by the Owner; do not infer manual completion from CI or deployment.


## Cross-workstream audit — Owner Portal simplification — 9 December 2026

- Current OwnerNav contains five headings and 20 destinations. On mobile, opening the menu expands all five groups and all destinations into a multi-column menu; desktop shows the full grouped sidebar.
- Dashboard combines KPIs, business finances, engagement, recent orders, payment activity, customer insights and repeated quick actions. Store Orders includes KPI panels, advanced filters, bulk fulfilment and exports. The capability is valuable, but common tasks compete with advanced controls.
- Recommended direction: keep all current capabilities and plan gates, reduce first-level navigation to a small number of task-oriented areas, surface common actions first, and progressively reveal advanced analytics, filters, exports and operational tools.
- Product ordering, unified moderation and the full phased workflow are tracked in `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.
- Phase 0 audit only; no Owner UI, routes, data or entitlements changed. Phase 1 implementation needs separate Owner approval.

## Owner Edit Listing — unsaved draft preservation — 9 December 2026

- [x] Root cause identified: the Owner Portal lifecycle resync emits a wildcard data-change event when a tab becomes visible; `OwnerListing` responds by reloading data, and `OwnerShell` replaced the entire editor subtree with a loading skeleton. This unmounted `ListingEditor` and discarded React-held unsaved values.
- [x] `OwnerShell` now supports keeping the existing page content mounted during background refresh. Only Owner Edit Listing opts into this behavior; its initial loading state still shows a skeleton until the business is available.
- [x] Existing `ListingEditor` state remains in memory during tab switching/background refresh. It still resets when the selected business ID changes, preventing one business draft from carrying into another. No local/offline storage is used for private Owner form data.
- [x] Added source-contract regression coverage for mounted editor behavior and business-scoped reset behavior.
- [x] GitHub CI run #2933 (`48262937870`) passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function type-check for current `main` commit `3740a1f52f7fd53fd0c9b65a1fb723c52c76c844`.
- [x] Cloudflare Pages deployment `808d237a-6517-4710-9e6e-723b83ad9392` succeeded for that exact commit; canonical alias `https://hellosadiqabad.com` is assigned.
- [ ] Owner browser manual acceptance pending.
- No database, migration, RLS, Auth, business record, image-upload or SEO changes.

---

## Owner Store Notifications & Reminders — manual acceptance — 8 December 2026

- [x] Owner confirmed the supplied nine-step manual checklist passed: legacy notifications remain visible, all five business-specific defaults are ON, saved preference persistence works after refresh, a second business retains independent settings, English/Urdu controls display, existing Read/Unread/Mark All Read work, and mobile layout passes.
- [ ] Supplementary notification-link destination and explicit no-outbound-customer-message/Guest-Checkout-lock checks were not part of the Owner's reported checklist and remain pending.
- Application CI run `47907409494` passed and exact Pages deployment `93d9fc6a-f37b-4d20-a9f0-ecbed4e06089` succeeded for application commit `9b3b3193c1f1a4e779f3324f30f6eb4eaa3b8303`.

---

## Customer Book — Repeat order-history indicators — Owner acceptance PASS — 8 December 2026

- [x] Owner confirmed all six manual tests passed, covering first recorded order, repeat customer, correct linked-order count, isolation between businesses and responsive mobile labels.
- [x] The feature reuses the existing Premium-only, authenticated and business-scoped Customer Book. No schema/RLS change or customer/order data mutation was made.
- [ ] CI for the final combined code/test tree remains unverified; production deployment is confirmed.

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
- Automated unit tests cover bulk input count, duplicate IDs, allowed status list and decision-reason validation. Exact Cloudflare Pages deployment for application commit `5ce2b15d6b6ca8081b9835ea11ae0ede61a90f9` succeeded (deployment `1ffc48ab-c42d-49ce-94ae-e95a4baaee0c`, canonical alias assigned). GitHub CI run `47899624435` was still queued at the latest check; do not mark CI passed until its conclusion is verified.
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

## Portal session recovery and re-login — 7 December 2026

- [x] Identified false-positive suspension wording: the route guard receives `isActiveUser=false` both for a genuinely inactive account and when Auth profile/permission hydration fails closed after a temporary verification error.
- [x] Updated the guard to use neutral “Portal Access Needs Verification” wording, avoiding an unsupported claim that Super Admin suspended the account.
- [x] Added **Login Again / دوبارہ لاگ اِن کریں** to the unverified/inactive screen and role-mismatch screen. It signs out the stale client session and routes to `/login` with the current protected path in the `next` parameter; successful login can return to that route. Existing sign-in checks still reject genuinely inactive accounts.
- [x] Added a focused static regression test for the recovery control and route preservation.
- [x] GitHub CI run `47890037409` passed TypeScript, full automated tests, production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function typecheck.
- [x] Cloudflare Pages deployment `6ac16d6a-8714-47b4-b61e-e0b7a1909d3b` succeeded for exact application commit `d42781c640b58b2dbcea04be62e7eab9427ecef5`, canonical alias `https://hellosadiqabad.com`.
- [x] Owner manual acceptance: Owner confirmed all six supplied stale-session recovery tests passed for Super Admin and Owner Portal, including Login Again and successful return to the intended portal route.
- No database/Auth settings/RLS/permission policy/user record was changed.

---

## Portal session recovery and re-login — 7 December 2026

- [x] Identified false-positive suspension wording: the route guard receives `isActiveUser=false` both for a genuinely inactive account and when Auth profile/permission hydration fails closed after a temporary verification error.
- [x] Updated the guard to use neutral “Portal Access Needs Verification” wording, avoiding an unsupported claim that Super Admin suspended the account.
- [x] Added **Login Again / دوبارہ لاگ اِن کریں** to the unverified/inactive screen and role-mismatch screen. It signs out the stale client session and routes to `/login` with the current protected path in the `next` parameter; successful login can return to that route. Existing sign-in checks still reject genuinely inactive accounts.
- [x] Added a focused static regression test for the recovery control and route preservation.
- [ ] TypeScript, complete automated tests, production build, CI and exact Cloudflare Pages deployment.
- [x] Owner manual acceptance: Owner confirmed all six supplied stale-session recovery tests passed for Super Admin and Owner Portal, including Login Again and successful return to the intended portal route.
- No database/Auth settings/RLS/permission policy/user record was changed.

---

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

## Owner Dashboard Business Management Center — manual acceptance passed — 6 December 2026

- [x] Owner confirmed all 12 manual tests passed for Dashboard increment 2: Today/7D/30D/90D KPIs, collected Sales/Orders/Expenses/Active Customers, interaction arithmetic excluding Profile Views, financial chart/CSV, Customer CRUD, Expense CRUD, server-priced manual cash Orders and Cash Due, edit/archive restrictions, cross-business isolation, desktop/tablet/mobile responsiveness, and Super Admin Store Orders read-only regression.
- [x] Exact implementation and release evidence is tracked in `docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md` and `docs/NEW_CHAT_HANDOFF.md`.
- [x] Owner manual acceptance is complete for this increment. This does not unlock guest checkout, activate subscriptions, or accept unrelated Phase 6 gates.

## Phase 1 — Owner Global Search implementation — 7 December 2026

- Added a shared debounced Global Search UI for the selected Owner business, including Store Orders' separate shell.
- Results navigate to the existing Orders, Customers, Products or Expenses module with the search term prefilled. Product search does not change plan-limit counts; expense global search clears the default 30-day date filter.
- The server-side search RPC revalidates active Owner/business ownership and effective plan. Free returns no store results; Basic searches Orders/Products; Premium searches all four modules.
- Result projection is limited to ID/type/title/subtitle. Contact details, addresses, private notes, order/payment amounts, payment state and proof are excluded. Results are bounded to 5 per module and 20 total; query length is 2–80 characters.
- Automated tests cover destination mapping, minimal-field normalization, invalid rows and result bounds. Live migration `20261206195430` applied. GitHub CI `47694626607` passed all jobs and Cloudflare Pages deployment `ec1faed8-8cc1-449e-94e3-58f0c61eacd2` succeeded for the exact application commit and production alias. Logged-in Owner production behavior remains pending manual acceptance.
- Known follow-up: existing Customers/Expenses and Store Orders RPCs do not all enforce the approved plan matrix themselves. This search increment does not change existing CRUD access; record and review entitlement hardening separately before final system release.
- Owner manual acceptance remains deferred until the integrated Business Management System build is complete.

---

# Owner Portal — Audit & Improvement Implementation Plan

**Status:** Owner approved the full roadmap on 27 November 2026. Phase 0 manual acceptance is now complete after Owner confirmed the Business Field Approval queue displays the four active requests. Phase 1 technical implementation is deployed and awaits its specific Owner manual acceptance. Phase 3E Reviews/Inquiries filters are implemented on `main` and Cloudflare Pages build/deployment is verified on the canonical production domain; GitHub Actions status is unverified and Owner acceptance is pending. Work is performed directly on `main` under `docs/PROJECT_WORKING_RULES.md`.

## Working agreement

- Keep this checklist current as work proceeds; tick only tasks implemented and verified.
- Explain every completed change in practical Roman Urdu: what changed, why it helps, how it works, and exact Owner actions.
- Preserve all existing Owner/Admin workflows, records, approvals, RLS and image-compression safeguards.
- Existing Supabase project only. Reconcile live migration history before any schema change; never replay the baseline.
- Do not call a feature complete based only on a green build. Track CI, deployment, endpoint checks and Owner manual acceptance separately.

## Phase 0 — Security: private Admin notes

**Goal:** Owners must never be able to read internal Admin notes attached to their own submissions. Admin review must continue working.

- [x] Re-read canonical working rules, roadmap, handoff, Owner Portal source and live RLS/grants.
- [x] Confirmed `authenticated` has table-wide SELECT on `public.submissions`, including `admin_note`; Owner RLS permits reading the Owner's own eligible submissions.
- [x] Applied additive Admin-only note-reader RPC to the existing Supabase project. Live migration version: `20261126202451` (`owner_submission_private_notes_rpc`). It checks Super Admin or `moderation.review`, uses a fixed empty search path, and is not executable by anon.
- [x] Updated Owner submission query to stop requesting `admin_note`.
- [x] Updated Business Field Review Admin queue to load prior private notes through the permission-checked RPC; generated database types updated.
- [x] Commit the application/RPC migration and verify GitHub CI + Cloudflare Pages deployment (commit `2d3f306839e17500abaa5f2b6bd7216bcdfc2330`; CI run `45890993686` succeeded; Cloudflare Pages deployment `7bf8e537-e786-4688-a283-8d0c16dbd355` build/deploy succeeded).
- [x] Apply additive privilege migrations `20261126202642` and `20261126202723`: removed table-wide SELECT, granted only required non-private columns, and removed `assigned_to` SELECT.
- [x] Verify live grants: authenticated table-wide SELECT is false; `admin_note` and `assigned_to` SELECT are false; required safe columns remain selectable.
- [x] Rollback/auth simulation: non-Admin private-note RPC call is denied; simulated Super Admin can retrieve the note result through the protected RPC without exposing note text in the test output.
- [x] Owner manually confirmed My Businesses request history/statuses load and private Admin notes are not exposed in Owner Portal.
- [x] Owner manually confirmed My Payments history and Plan details still load.
- [x] Owner confirmed Admin → Business Field Approval displays the four active request cards after Refresh (27 November 2026). This closes the previously reported empty-queue visibility acceptance.
- [x] Owner manual acceptance for Phase 0 recorded on 27 November 2026. Previous-note content itself could not be demonstrated because live records contain no non-null legacy `admin_note`; private-note access remains protected by the Admin-only RPC and column grants.

**Important migration note:** The repository contains a later-timestamped financial-profile migration file while the live ledger already records that feature under earlier versions. That file must not be replayed. The notes RPC and access restrictions are recorded as live migrations `20261126202451` (`owner_submission_private_notes_rpc`), `20261126202642` (`restrict_owner_submission_private_note_select`) and `20261126202723` (`restrict_submission_assignment_column_select`). Keep each repository migration file aligned to the exact live version; do not replay the unmatched financial migration.

## Phase 1 — Data correctness

- [x] Count both `new` and `in_review` Owner business requests in the pending-review summary; added a regression test.
- [x] Pending-review summary now uses a separate exact count query scoped to the signed-in Owner and the same six Owner-visible submission types; it is independent of the 20-row request-history page. Demo mode counts the full matching set. Added a regression test with 28 Owner requests, including pending rows beyond the first 20, plus other-owner, wrong-type and final-status exclusions.
- [x] Set `handled_by` only when an inquiry is marked `handled`; marking it `read` no longer assigns the current user as handler. Demo and live API paths match; added regression assertions.
- [x] Added regression tests for pending-review counting and inquiry handler tracking.
- [x] CI and production deployment verified: commit `b63a8a4a42a6dffd90f435e7ae1bb8e0d002015b`, CI run `45891440166`, Pages deployment `54bea682-bd88-4285-8daf-c9b60d59ae8b`.
- [ ] Owner manual test of pending-review count and inquiry read/handled workflow.

### Phase 1 count accuracy follow-up — implementation awaiting CI/deployment

- Owner approved the narrow correction on 27 November 2026.
- The counter now queries the exact count of rows for the signed-in Owner, limited to the existing Owner-visible request types and statuses `new` / `in_review`; it no longer derives the summary from the first 20 history rows.
- Existing history pagination and Load older requests behavior are unchanged. Demo mode applies the same Owner/type/status filters across all in-memory submissions.
- Regression coverage creates 28 matching Owner requests with pending rows only beyond the first 20, and verifies other-owner, correction-type and rejected rows are excluded.
- No schema, RLS, permissions, submission records or migration changes are included. Follow-up commit `251ca5b8c15d285daef86696b9b8b37b5cde1b67` corrected a test-only missing type import. GitHub Actions CI run `45911463787` passed TypeScript, automated tests, production build and Edge Function typecheck. Cloudflare Pages production deployment `06180522-7bd2-4592-ab49-3471600c9017` passed build and deploy. Owner manual acceptance is still pending.

## Phase 2 — Owner experience

- [x] Add per-notification read/unread actions and use stored `link_path` only for safe internal Owner Portal navigation; added regression tests for the path guard and demo read/unread behavior.
- [x] Show Urdu notification title/body when Urdu is selected, falling back to English when Urdu text is empty.
- [x] Add per-item and mark-all loading states plus success/error feedback for notification actions.
- [x] Load the current unread notification count on My Payments instead of hard-coding zero.
- [x] Replace the long horizontal mobile navigation strip with a compact collapsible menu; all existing destinations and sign-out remain available.
- [x] Add an honest empty state when no real search-attribution terms are available; no fabricated metrics.

## Phase 3 — Reliability and scale

- [x] Prevent stale business-scoped data from appearing after switching selected businesses: clear stats/offers/products immediately and discard results from superseded requests.
- [x] Sequence overlapping Owner data loads; invalidate in-flight requests on dependency changes/unmount, ignore stale responses/errors, and clear business-scoped state before/at selection changes.
- [x] Reduce unnecessary cross-page notification fetching: Owner pages now request only the unread count for the navigation badge; the full notification rows load only on Owner Portal → Notifications. Dashboard's full reviews/inquiries data remains intact for accurate aggregate counts.
- [x] Reviews and Inquiries use server-side pages of 20; My Businesses request history uses pages of 20 with Load older requests. Existing records and order are preserved.
- [x] Owner confirmed all Phase 3D unread-badge manual tests passed on 27 November 2026 (badge decreases on Read, increases on Unread, and stays consistent on Dashboard/My Payments).

## Phase 4 — Business listing management

- [x] Replace the hard-coded offer expiry default with a date 30 calendar days after today's Pakistan-local date; existing start/end-date validation remains enforced.
- [x] Phase 4B Owner gallery management designed and implemented with mandatory smaller WebP compression, plan limits, private upload, Admin approval, Owner removal requests and serialized publication; see `docs/OWNER_GALLERY_MANAGEMENT_PLAN.md`.
- [x] Owner confirmed all gallery upload/approval/rejection/removal manual tests passed on 27 November 2026.
- [x] Added a dedicated Owner Portal → Photo Gallery page at `/owner/gallery`, reusing the same R2 gallery manager in both the standalone page and Edit Listing → Preview. CI and Pages deployment passed on 30 November 2026.
- [ ] Owner manual acceptance of the new standalone Photo Gallery page remains pending; use the numbered checklist in `docs/OWNER_GALLERY_MANAGEMENT_PLAN.md`.

## Phase 5 — Optional Owner profile improvements

- [x] Evaluated Owner profile photo and notification preference controls. Neither is added in this phase: there is no existing persisted preference model, and profile-photo support would need a separately approved upload, mandatory compression, private review and publication lifecycle. No new personal data fields or upload routes were introduced.
- [x] My Payments now shows an actionable load error with Retry, retains already-loaded history if a refresh fails, ignores stale overlapping reload responses and disables refresh/correction actions while busy.
- [x] Payment correction submission has an immediate in-flight guard to prevent rapid duplicate submissions; receipt data remains read-only until Admin approval.
- [x] Owner Profile now shows request-history loading/error states and a Retry action; profile approval submission stays disabled until existing request history is loaded successfully, preventing an unnoticed duplicate pending request.
- [x] Profile approval and password update buttons show busy states and block repeat submissions while their requests are in flight.
- [x] Owner confirmed Profile and My Payments manual tests passed on 27 November 2026 (loading/retry and busy/duplicate-submit behavior).
- [ ] If Owner wants profile photos or saved notification preferences later, request separate scope approval before design/implementation.

### Phase 3D — notification overfetch reduction (implemented, deployed and Owner-manually accepted)

- Added `fetchUnreadNotificationCount`: live Supabase requests return only an exact count of the signed-in Owner's unread notifications; demo mode calculates the same count locally.
- Shared Owner Portal pages now fetch only that count for the navigation badge instead of downloading every notification row. The Notifications page alone fetches full notification content. My Payments also uses the lightweight count.
- Added a regression test for unread count changes when a notification is marked read. Existing per-notification read/unread, safe internal links and Owner notification list remain unchanged.
- Dashboard full reviews/inquiries datasets were deliberately preserved because Dashboard totals depend on them. No migration, RLS/grant change, notification mutation or user-data change was made.
- API commit `4bde7385f1b0936e40543125963c9f5cd8d5df6c`; Owner UI commit `08e6a06d277e224a656d1cb25692f63d1f675313`; regression test commit `fad60e254f66c8b8783245b1e132bf42a6fd6cdb`.
- Cloudflare Pages production deployment `f4095c61-159d-4489-b4d7-02b2b0d46a9b` succeeded; canonical alias `https://hellosadiqabad.com` is attached.
- Owner explicitly confirmed all unread-badge tests passed on 27 November 2026: marking Read decreases the badge, marking Unread increases it, and Dashboard/My Payments remain consistent. This is Owner-reported acceptance.
- GitHub Actions status for the added regression test remains unverified because the connected commit-status check returned no statuses; do not claim CI passed.


### Phase 3E — Reviews and Inquiries status filters (implemented and Pages-deployed; GitHub CI status unverified; Owner acceptance pending)

- Owner Reviews now has All / Replied / Not replied filters. Replied state is based on a non-empty `owner_reply`; only approved public reviews remain eligible, as before.
- Owner Inquiries now has All / New / Read / Handled filters using the existing inquiry status values.
- Filters are applied in the Supabase query before the existing 20-row pagination, so matching older records are not missed. Demo mode applies the same filter before pagination.
- Changing a filter resets the list to its first page; Load more continues within that filter. Existing sort order, owner-selected business scope, reply editing, inquiry actions and Dashboard aggregate loaders remain unchanged.
- No schema migration, RLS/grant change, new data field or existing-record mutation was introduced.
- Commits: API `dc68cdd464c3523b38d351c5763a4679ddf1e323`; Owner page wiring `41781e579de653626105c3974c74d3046aad96a1`; filter controls `36408b907bdfa10244dbb0ad72922ad20e89abd4`; initial regression tests `f4869d72cffd5c995d73d33f545644b37747eaac`; expanded 63-row filtered-pagination regression tests `4590ce4ee79ffd0d534ce76ccfe6c669993b0ef5`.
- Cloudflare Pages production deployment `a9db5c36-39db-47f4-a73c-6ef67a69d5e5` succeeded for test commit `4590ce4`; all stages passed and canonical alias `https://hellosadiqabad.com` is attached. This deploy includes the filter UI and server-side query changes.
- GitHub combined commit status returned no statuses for the test commit; automated test execution is not claimed. Pages `npm run build` passed, but it does not substitute for the separate automated test suite.
- [ ] Owner manual acceptance of all four filter choices, correct results and Load more pagination.

## Phase 6 — Final verification and release

- [x] GitHub CI run `45902085685` passed TypeScript typecheck, automated tests, production build and Supabase Edge Function typecheck for Phase 5 commit `f4a211284354ec4d02f1894e0ff9bc8049235a11`.
- [x] Verified GitHub Actions CI run `45902085685` and matching Cloudflare Pages production deployment `cb4d87a5-9254-44b7-9761-c0dfaf5cebc3` for Phase 5 commit `f4a211284354ec4d02f1894e0ff9bc8049235a11`.
- [x] Owner confirmed the Phase 5 Profile/My Payments checks passed on 27 November 2026.
- [x] Owner confirmed the deployed public gallery `Close / بند کریں` button test passed; mobile/desktop confirmation is recorded as Owner-reported, not independently browser-tested.
- [x] Updated this plan, `PROJECT_ROADMAP.md` and `docs/NEW_CHAT_HANDOFF.md` with Owner acceptance and the next safe roadmap task.
- [x] Owner confirmed Phase 3D notification badge behavior passed on 27 November 2026.
- [ ] Continue remaining Phase 3D search/filter audit; preserve Dashboard aggregate accuracy, notification privacy and existing pagination.


## Phase 0 release evidence

- Application commit: `2d3f306839e17500abaa5f2b6bd7216bcdfc2330`.
- GitHub Actions CI: run `45890993686`, completed successfully. TypeScript typecheck, automated tests, production build and Edge Function typecheck passed.
- Cloudflare Pages: deployment `7bf8e537-e786-4688-a283-8d0c16dbd355`, production build and deploy stages succeeded for the same commit; canonical domain alias is present.
- Supabase live migrations: `20261126202451`, `20261126202642`, `20261126202723`.
- Post-migration permission check: authenticated has no table-wide SELECT on `public.submissions`; SELECT on `admin_note` and `assigned_to` is false; required safe columns remain selectable.
- Supabase security advisor still reports the generic authenticated SECURITY DEFINER warning for this new RPC. This is intentional: it is the only Admin read path for private notes, checks Super Admin / `moderation.review` inside the function, and non-Admin denial was tested. Other existing security/performance advisor findings remain separately tracked; no broad security relaxation was made.
- Remaining acceptance: signed-in Owner/Admin browser testing by the Owner. No authenticated browser session was used by the assistant.


## Phase 1 release evidence

- Commit: `b63a8a4a42a6dffd90f435e7ae1bb8e0d002015b`.
- GitHub Actions CI run `45891440166` passed: TypeScript, automated tests (including the new pending-count and inquiry-handler regression tests), production build and Edge Function typecheck.
- Cloudflare Pages deployment `54bea682-bd88-4285-8daf-c9b60d59ae8b` succeeded for the same commit.
- Owner manual acceptance remains pending.


### Phase 2 database hardening

- Live migration `20261126203248` (`restrict_notification_updates_to_read_flag`) revokes table-wide notification UPDATE from `authenticated` and grants UPDATE only on `is_read`.
- Existing RLS remains in force: users can update only their own notification rows. The existing mark-all-read RPC changes only `is_read` and remains compatible.


## Phase 2 release evidence

- App commit: `1cc43f63c1499308fbe417dd08509fb0e8ccfcb5`.
- GitHub Actions CI run `45892045086` passed: TypeScript, automated tests (including safe-link and per-notification read/unread tests), production build and Edge Function typecheck.
- Cloudflare Pages deployment `d788df3a-58a0-489f-9f47-e535c83601d9` succeeded for the same commit.
- Supabase migration `20261126203248` restricts authenticated notification UPDATE to `is_read`; RLS still limits rows to `auth.uid()`. Verified table-wide UPDATE false, `is_read` UPDATE true, `title_en` and `link_path` UPDATE false. Existing mark-all-read RPC passed a rollback/authenticated-role check.
- Owner manual acceptance remains pending.


### Phase 3A — reliability release pending

- Updated `useOwnerPortalData` with a request sequence guard and cleanup invalidation. Older requests cannot overwrite newer selected-business data or show stale errors.
- Business-specific analytics, offers and products clear immediately when the selected listing changes or a reload starts; they remain empty if the new listing's data fails to load.
- Remaining Phase 3 work: reduce unnecessary cross-page fetching and add server-side pagination/filtering for reviews, inquiries and request history.


### Phase 3A release evidence

- Commit: c2902820e052e9df1cefc34568ce153a1f5f2843.
- GitHub Actions CI run 45892395019 passed.
- Cloudflare Pages deployment d85a8d11-4fe5-4908-98c1-534a175091f6 succeeded for the same commit.

### Phase 3B — implementation pending CI

- Owner pages now fetch only the datasets used by that screen; shared business list and unread notifications remain available for navigation.
- Reviews and Inquiries screens fetch 20 records at a time for the selected business and offer a Load more control. Dashboard full engagement data remains unchanged so its counts are not silently under-reported.
- Added demo-mode regression coverage for page boundaries, has-more state and duplicate-free concatenation.
- Request history still shows the most recent 50 records; pagination for that history remains a separate follow-up.


### Phase 3B release evidence

- Commit: 93f414bc5a745f00a3d08453421a15893702cd5e.
- GitHub Actions CI run 45893377773 passed: TypeScript type check, automated tests, production build and Edge Function type check.
- Cloudflare Pages deployment 3d9864f2-ae0c-4238-8b23-64614921e1c4 succeeded for the same commit.
- Owner manual acceptance remains pending.


### Phase 3C — Owner request history pagination (implemented, CI-passed and deployed)

- My Businesses request history now fetches 20 newest Owner submissions per request and offers Load older requests when another page exists.
- Existing request rows and status meanings are preserved; records are appended without duplicate IDs. No submissions are modified.


### Phase 3C release evidence

- App commit: 44fee047542dc1c1735e891b4ded48ecbb39121a.
- GitHub Actions CI run 45893853551 passed: TypeScript, automated tests, production build and Edge Function typecheck.
- Cloudflare Pages deployment 984fd83b-5b23-4aed-a659-942c50480be2 succeeded for the same commit.
- An initial CI run for commit b164654cf2c07f5ed4f6d58a99f64dcfc9b75737 caught a missing test import; the import was corrected in 44fee047 and the full CI passed. No production data was changed.


### Phase 4A — offer expiry default (implemented, CI-passed and deployed)

- New Owner offers now default to 30 days from the current Pakistan-local date instead of a fixed 2027 date. Editing an existing offer continues to preserve its saved dates.
- Added tests for normal month rollover and leap-year date arithmetic. Existing validation still prevents an end date before the start date.


### Phase 4A release evidence

- Commit: d6700c75b7626c597ec57bc0969c0e117231c5c0.
- GitHub Actions CI run 45894239701 passed: TypeScript, automated tests (including date-default boundary/leap-year tests), production build and Edge Function typecheck.
- Cloudflare Pages deployment 99e9d170-37a8-487c-a31b-7186ca455f3e succeeded for the same commit.

### Owner manual feedback — Phase 0 partial acceptance (27 November 2026)

- Owner confirmed the Owner request history loads, request statuses are visible and private Admin notes are not shown in the Owner Portal.
- Owner confirmed My Payments payment history and Plan details still load as before.
- Admin Business Field Approval / Previous note check is blocked: Owner reports no cards visible. Live read-only checks show 2 new + 2 in_review new-business submissions and 26 pending field rows. Authenticated Super Admin simulation can read these rows. There are 13 completed new-business submissions, which are not shown in the active queue unless media/invitation work remains. None of the 17 new-business submissions currently has a non-null legacy admin_note, so there is no existing Previous note content to display.
- Correct menu destination is Admin → Business Field Approval, not Admin → Moderation Queue. If the correct page still appears empty after Refresh, collect a screenshot including heading and any toast/error. Do not alter data to manufacture a test record.
- Phase 0 remains partially accepted, not fully accepted, until the Admin queue visibility check is resolved.


## Phase 5 release evidence — Profile and My Payments reliability

- Commit: `f4a211284354ec4d02f1894e0ff9bc8049235a11` (`Improve Owner profile and payment request feedback`).
- GitHub Actions CI: run `45902085685` passed TypeScript typecheck, automated tests, production build and Supabase Edge Function typecheck.
- Cloudflare Pages production deployment: `cb4d87a5-9254-44b7-9761-c0dfaf5cebc3` succeeded for the same commit; canonical alias `https://hellosadiqabad.com` is attached.
- No database migration, payment receipt, profile record, approval request or existing user data was changed.
- Owner/device manual acceptance remains pending. Test steps: Owner Portal → My Payments: refresh history; if a load error is shown, Retry should work and existing data should remain visible. Open a receipt correction form, submit once and verify the button stays disabled until completion; pending correction should prevent another request. Owner Portal → Profile: request history should show loading/error and Retry; approval request should remain unavailable until history is loaded; submit a valid profile change request and verify one pending request appears; password update should show an in-progress state and prevent repeat clicks. Do not submit a real financial correction or change account details solely for testing unless using an appropriate test account.


## Business Field Approval queue visibility — diagnostic checkpoint (27 November 2026)

- Re-read the canonical `docs/PROJECT_WORKING_RULES.md`, roadmap, handoff, active Owner Portal plan and the current Admin queue, Admin route, permission and migration sources before continuing. Permanent rules remain unchanged: direct `main` workflow, narrow backward-compatible changes, no unapproved schema/data changes, and no Owner acceptance claim without Owner confirmation.
- Read-only live Supabase checks (including a transaction-scoped authenticated Super Admin simulation) confirm **4 active new-business submissions** are visible under RLS: 2 `new` and 2 `in_review`. The same simulated role can read **39 field-review rows** attached to these active submissions, including **26 pending** rows. The `submissions` and `business_field_reviews` SELECT policies permit Super Admin / `moderation.review`; required submission columns are selectable while private `admin_note` and `assigned_to` remain non-selectable directly. No production rows, statuses, notes, accounts or media were changed.
- Source inspection confirms the active queue query selects `new` and `in_review` submissions, the route is `/admin/business-review`, and the component is gated by `moderation.review` (Super Admin passes this permission check). The separate Moderation Queue is not the correct page.
- Likely failure path identified: before commit `8cc2e5027c1fd8ef613141550e40df0c39f3551c`, any error in optional media, linked Owner-request, private-note RPC or signed-preview loading aborted the entire queue load. The narrow diagnostic change makes those dependent loads non-blocking and displays warnings; required submission/field-review failures now show a visible error and Retry. This is a plausible cause, **not yet a proven root cause**, until the live Admin page is checked.
- Commit `8cc2e5027c1fd8ef613141550e40df0c39f3551c` is on `main`. Cloudflare Pages production deployment `4a8d53e3-5550-43c6-93b0-1b55343a5a75` completed all stages successfully and is attached to `https://hellosadiqabad.com`. The connected GitHub status/workflow lookup returned no CI run/status, so automated CI is **unverified**; do not claim it passed.
- Owner manual acceptance is still pending. Next: Super Admin (or staff with `moderation.review`) → Admin → Business Field Approval → Refresh. Expected: four active request cards. If an optional warning appears, cards should still display. If the page remains empty or a required error appears, send a screenshot showing the page heading, all warning/error text and the Refresh result. No dummy submissions should be created.
- Existing records contain no non-null legacy `submissions.admin_note` among the 17 new-business submissions, so a prior-note preview cannot be confirmed from current legacy data. Phase 0 remains partially accepted until the queue is visible and Owner confirms the manual check.
- Other Owner Portal acceptance remains open: Phase 3E Reviews/Inquiries filters and Load more; Phase 1 pending count/inquiry handled workflow; Phase 2 notifications/mobile navigation/analytics empty state; Phase 3B Reviews/Inquiries pagination; Phase 3C My Businesses request-history pagination; Phase 4A offer date behavior. Do not mark these owner-tested without explicit confirmation.


## Owner confirmation — Phase 0 complete (27 November 2026)

- Owner explicitly reported **test pass** after signing in as Super Admin, opening Admin → Business Field Approval and refreshing; the four active request cards were visible.
- This resolves the prior queue-visibility blocker. Combined with the previously confirmed Owner request history/statuses, private Admin-note non-disclosure, My Payments history and Plan details, Phase 0 manual acceptance is complete.
- Existing production data has no non-null legacy `submissions.admin_note` among the 17 new-business submissions, so actual Previous note text could not be demonstrated; no note was created or changed just for testing. Admin-only note access remains protected.
- Next in documented order: Phase 1 manual acceptance — pending-review count and inquiry Read/Handled behavior. Do not change real customer inquiry state solely for testing; use an appropriate test inquiry or an existing inquiry that is genuinely ready to be handled.


## Phase 1 audit finding — pending-review count is page-limited (27 November 2026)

- During source audit after Phase 0 acceptance, found `OwnerBusinesses` loads only the first 20 submissions initially via `fetchOwnerSubmissionsPage(user.id, 0, 20)`.
- The “Requests awaiting review” summary currently calls `countOwnerRequestsAwaitingReview(requests)` on that in-memory first page. Therefore, when an Owner has more than 20 requests, pending `new` / `in_review` requests on older pages are omitted until Load older requests is used; the displayed count can be understated.
- Proposed narrow remedy (awaiting Owner approval): add an Owner-scoped exact-count query for allowed submission types and statuses `new` / `in_review`, preserving existing RLS and pagination. Demo mode should count the full Owner request set. No schema change, existing record mutation or workflow replacement is needed.
- [ ] Owner approval required before implementing this accuracy fix. After approval, add regression coverage for more than 20 submissions and verify CI/production deployment.
- Phase 1 inquiry handler behavior remains separately awaiting Owner manual acceptance: Read must not set `handled_by`; Handled should set the current Owner as handler.


### Phase 1 exact-count release evidence

- Implementation commit: `e98caf117daa8365c5bb341d3fcd8495838cb4d3`.
- Follow-up test-import correction and documentation commit: `251ca5b8c15d285daef86696b9b8b37b5cde1b67`.
- GitHub Actions CI run `45911463787` passed: TypeScript typecheck, automated tests, production build and Supabase Edge Function typecheck. The first run `45911358060` caught a missing test-only type import; the follow-up run is fully green.
- Cloudflare Pages production deployment `06180522-7bd2-4592-ab49-3471600c9017` completed successfully for the follow-up commit.
- No schema migration, RLS/grant/permission change, existing-record mutation or data migration was performed.
- [ ] Owner manual acceptance: verify My Businesses pending count and inquiry Read/Handled behavior. The exact count is independent of the 20-row history page; loading older history must not change the summary count.


## Owner invitation and password setup follow-up — 27 November 2026

- Production logs show the Owner profile self-edit trigger can fail with `permission denied for schema private` because it calls the private Super Admin helper from an invoker-context trigger. The fix keeps the approval guard and lets the trigger check the JWT role under a tightly scoped SECURITY DEFINER trigger function; private schema usage is not granted to authenticated users.
- The Owner invitation function no longer overwrites `full_name` / `phone` when an Auth user already has a profile. It inserts only when absent, then updates only role/activation flags if required.
- The Reset Password page establishes a valid Supabase session from invite/recovery token hashes, PKCE codes, or access/refresh tokens before enabling password Save.
- Verification and Owner acceptance are tracked in `docs/OWNER_INVITATION_AND_ADMIN_MODERATION_FIX_PLAN.md`; do not claim success until a fresh owner-authorized invitation is accepted and password sign-in is confirmed.


### Release evidence — invitation/password follow-up (27 November 2026)

- Main commit `eaf7379319d21c8fefadba85a7f9e6ef001b6bea`; CI run `46001682834` passed; Pages deployment `ff61c63d-5b7d-4863-a19b-05d286953667` succeeded.
- Live migration `20261127124555` repairs the profile trigger without granting authenticated users private-schema access.
- Owner invitation and Owner registration Edge Functions deployed (versions 2 and 7).
- Transaction-scoped test confirms an Owner self-edit receives the intended approval-required error and is rolled back. No Owner account or production record was changed.
- [ ] Owner must still verify a real authorized invitation, password save and Owner Portal sign-in.


## Phase 4 — Owner Dashboard, Analytics & Reports — 6 December 2026

- [x] Owner directly authorized an improved desktop/mobile Owner landing dashboard with analytics, reports, payments, orders and customer information.
- [x] Added the dedicated plan docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md; increment 1 reuses the existing dashboard stats source and business-scoped Owner Store Orders RPC without a new table or analytics counter.
- [x] Dashboard increment 1 includes effective business/plan status, 7/30/90-day engagement KPIs, a professional responsive SVG chart, engagement CSV report, latest-five orders, latest-five payment-status snapshot, Premium analytics_full customer insight sample, profile health, action centre and quick links.
- [x] Latest-five snapshots are labelled as such. Order value is not called income or cash received. Store payments remain separate from subscription Finance history. CSV exports omit customer phone/address and neutralize formula-leading cells.
- [x] Exact-main CI passed (run 47572692597) and exact Cloudflare Pages production deployment succeeded (901acb82-74dc-46a7-98a7-c2b402d4592a; canonical alias assigned).
- [ ] Owner desktop/mobile manual acceptance remains pending.
- [x] Full-range server-side financial reporting and the private Customer Book are delivered in increment 2 with live business-scoped RPCs, RLS and direct-table access withheld.
- Guest checkout remains locked and no paid plan/subscription was activated by this dashboard task.


## Phase 5 — Owner Dashboard Business Management Center increment 2 — 6 December 2026

- [x] Owner requested Today/7D/30D/90D KPI cards, Today comparisons, financial reporting, quick actions and Owner CRUD for Orders, Customers and Expenses.
- [x] Dashboard KPI definitions are explicit: collected Sales by PKT paid_at for Verified/Cash Received only; Orders by PKT created_at; Expenses by PKT expense_date; Total Interactions excludes Profile Views.
- [x] Add financial chart/CSV, Active Customers count, Today comparisons, and quick actions for Add Order, Customers and Expenses.
- [x] Add private Customer Book and Expense Register with create/search/edit/soft-archive.
- [x] Add manual cash Order create/edit/soft-archive. Server recalculates product/variant prices. Manual orders start Cash Due; cash receipt is blocked until completion. Guest orders cannot be edited/archived by these Owner CRUD RPCs.
- [x] Six live Supabase migrations are source-controlled for the Owner Business Management Center; rollback-only tests passed for CRUD, server pricing, order lifecycle, cash-receipt guard, guest-order protection and cross-business denial.
- [x] Exact-main CI passed (run 47576794657) and Cloudflare Pages production deployment 5953a6c5-7a10-4294-8582-9f9ec585cd1e succeeded for commit 1b214573ef1cf22b3cbf5030c5c3924a05e123d5.
- [ ] Owner manual desktop/tablet/mobile acceptance pending.
- Guest checkout remains locked. No subscription/plan activation, payment gateway or inventory/stock changes.
- Active plan: docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md.



## Owner Business Management System — complete approved scope and next implementation sequence — 6 December 2026

- [x] Owner requested the full connected Business Management System described in `docs/OWNER_BUSINESS_MANAGEMENT_SYSTEM_MASTER_PLAN.md`; all listed Orders, Inventory, Customers/CRM, Hisab Kitab, connected automation, reports, responsive UI, security and future ERP capabilities are retained in a dedicated checklist.
- [x] Current Owner Dashboard increment 2, Customer Book, Expenses, manual cash Orders and Store Orders are existing foundations; extend them rather than replace them.
- [x] Planning distinguishes existing implementation from future work and records dependencies, data/security invariants, plan entitlements, financial definitions and policy checkpoints.
- [ ] Next: Phase 1 Business Management Center foundation. Manual integrated acceptance remains for after the system is built; automated tests and security checks remain mandatory during each phase.


## Business Management Center — Phase 1 navigation increment — 6 December 2026

- [x] Existing Owner navigation grouped into Business Management, Business Profile, Store Setup, Engagement and Account on desktop/mobile. All 20 existing destinations, active-route behavior, notification badge and sign-out are preserved.
- [x] Added automated route-retention/responsive-landmark regression test. CI run `47686167077` passed; exact Pages deployment `2dc6144d-57f4-4d34-a47f-c35dd302fd50` succeeded for commit `c24a0e325e28ad714081f34add99b3c8af8400ae`.
- [ ] Owner desktop/mobile visual acceptance pending. New module screens and the rest of Phase 1 remain unimplemented.


## Business Management Center — selected-business context increment — 6 December 2026

- Added the shared OwnerBusinessContext header to the existing Owner shell and Store Orders. It identifies the active business, category/area, listing status and plan, and presents a switcher for multi-business Owners.
- Owner workspace selection now follows one tested priority: valid route-selected business, valid current selection, valid persisted selection, then the first business returned by the Owner-authorized listing query.
- Store Orders now restores and saves the same per-Owner active-business preference used by the other Owner workspace pages. Existing request sequence guards continue to discard stale order/detail responses after switching.
- Automated unit coverage added for the selection resolver. No database, RLS, Auth, subscription, financial or customer data changed.
- Owner desktop/mobile visual acceptance is pending with the integrated Business Management System acceptance run.

- Verification evidence: exact-main commit `b2b7482d0f8f238e2c5e00c550f4e516ff1873e9`; GitHub CI run `47687301666` passed TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck. Cloudflare Pages production deployment `7c286524-fa78-47ed-8d13-04be6ac026ac` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Production Owner UI and device behavior remain unverified pending the integrated manual acceptance run.


## Business Management Center — Owner Alerts & Notifications increment — 7 December 2026

- Enhanced the existing Owner Notifications page with bilingual search across title/message, read/unread/all filtering, notification-type filtering, result counts, clear filters and an honest no-match state. Existing safe-link handling, realtime refresh and server-backed read/unread operations are preserved.
- Renamed only the navigation label to Alerts & Notifications; the existing `/owner/notifications` route is unchanged.
- Live schema audit confirmed `public.notifications` is Owner-account scoped and has no `business_id`, due date, schedule or source-record reference. Current mark-read RPC updates only rows for `auth.uid()`. The inbox therefore remains account-wide; no client-side business filter or invented association was added.
- Automated pure-filter tests added. No database/RLS/Auth, business/customer/order/financial data, entitlement or checkout change. Integrated Owner manual acceptance remains pending.

- Verification evidence: exact application commit `7a3b36d4a979abcaf147fe49c7e35cde25dfcbca`; GitHub CI run `47692191371` completed successfully (TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck). Cloudflare Pages production deployment `abc2189e-94c1-4349-8f7f-f12f7de509d1` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Authenticated Owner inbox behavior and responsive device acceptance remain unverified pending integrated manual testing.


## Owner Store plan-entitlement hardening and Basic manual orders — 7 December 2026

- Basic Owners enter customer name/mobile on the manual order form; the server creates/matches a private customer identity and links the order. Premium saved-customer selection remains available.
- Customer Book and Expenses are Premium-only in UI and server RPCs. Store Orders remain available to active Basic/Premium. Expired plans fall back to Free. Basic dashboard shows simple collected-sales/order totals only.
- Four additive migrations applied: `20261206202248`, `20261206202342`, `20261206202428`, `20261206202713`. Public wrappers are SECURITY INVOKER; private helpers enforce active Owner, business ownership and effective plan. Anonymous execute is denied.
- No existing business/customer/order/expense/Finance rows, subscription history, RLS policies or checkout flags were modified. No test customer records were created.
- [x] CI and exact Pages deployment verified. GitHub CI run `47697932505` passed both jobs: TypeScript, all automated tests (including the entitlement contract suite), production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function typecheck. Cloudflare Pages deployment `012e7d55-3c20-47f9-890d-afffb0445f38` succeeded for exact main commit `1fe8ffb1b7fabf274c99c3ed970e8cde23e1a2ab`; deploy stage is `success` and the canonical `https://hellosadiqabad.com` alias is assigned.
- [ ] Integrated Owner manual acceptance remains deferred until the full Business Management System build.


## Owner Store Orders — Phase 2 date-range filter increment — 7 December 2026

- Implemented PKT calendar-date range filters in Store Orders. `From date` is inclusive at 00:00 Asia/Karachi; `To date` is inclusive through the end of that local date, implemented as an exclusive next-day boundary in SQL.
- Filters run in the server-side Owner order query before pagination and combine with existing business scope, search, payment/fulfilment filters and sort order. Empty dates preserve existing all-date behavior.
- Client rejects malformed dates and reversed ranges; SQL validates the range and rechecks active Owner/business ownership plus Basic/Premium entitlement through the public invoker wrapper.
- Automated tests added for valid partial/full date ranges, invalid dates and reversed ranges. Owner manual acceptance remains deferred until integrated Business Management System completion.


## Owner Store Orders — PKT quick date presets — 7 December 2026

- Added Today, Yesterday, Last 7 days and Last 30 days shortcuts to the existing custom PKT date range filters.
- Preset calculation uses Asia/Karachi calendar dates and the existing server-side inclusive date range. Deterministic unit tests cover date rollover.
- No schema, RLS, Auth, customer/order/financial data or checkout settings changed. GitHub CI `47705197195` passed and Pages deployment `029a604e-aeeb-4b24-8495-17c385a3d615` succeeded for exact commit `3a96e3215a71e4a3e098b00cbfa6e73c22d7f805`; integrated Owner manual acceptance remains deferred until the complete Business Management System is ready.


## Owner Store Orders — KPI dashboard — 7 December 2026

- Added the Orders Overview to Store Orders with server-side full-range counts for total/new/processing/ready/out-for-delivery/delivered/cancelled and separate payment-pending/payment-rejected/cash-due counts.
- Counts use the selected business and inclusive PKT date range, ignore list pagination/search/status filters, and exclude soft-archived orders. Payment and fulfilment counts intentionally overlap and are not revenue.
- Live additive migration `20261207010000_owner_store_order_kpis`; public wrapper is SECURITY INVOKER, private helper validates active Owner/business, Basic/Premium plan guard retained, anon execute denied. Automated response-contract tests added.
- [x] GitHub CI run `47706543454` passed for application commit `d5224f9b8cbb367523bb4570872263fa02cc75e3`; Cloudflare Pages deployment `978fe5cf-5c26-42ca-a311-2da6db7cb814` succeeded for exact latest main/docs commit `cd56fbdf112b39e04f136dab50269a2f252ed7ff` with canonical alias assigned.
- [ ] Integrated Owner manual acceptance remains deferred until the complete Business Management System is ready.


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

- Added an Owner-only private notes panel to existing Order Details. Notes are append-only, server-stamped, limited to 3–1000 trimmed characters and reloaded after successful save.
- Live migration `20261207130000_owner_store_order_internal_notes` creates a private-schema table with RLS enabled, no direct table access for anon/authenticated/service_role, immutable update/delete trigger and guarded SECURITY DEFINER private helpers. Public add-note RPC is SECURITY INVOKER and enforces the existing Basic/Premium order entitlement. Anonymous execute denied.
- Private note body is not copied into the general audit log; only note ID/length and business/order context are logged. Admin read-only order inspection and public/customer responses do not include notes.
- Customer delivery instructions and Owner-to-customer messaging are not implemented in this increment. No operational order/customer/payment data was created or changed. CI and exact-commit deployment passed: run `47708239040`, commit `fe92cfa699a484fe2e06da8ba7d97ca704a37e04`, Pages deployment `befc5708-a8da-4c6a-9f13-6b6b421e2742` (canonical alias assigned). Rollback-only synthetic immutability test passed; live note table contains zero rows. Owner manual acceptance remains pending.


## Owner Store Orders — cancellation reasons and failed delivery attempts — 7 December 2026

- Implemented in application source: cancellation now requires an Owner-entered 3–500 character reason; the reason is persisted with the order and included in the immutable audit timeline. Existing historical cancelled orders remain readable with a null reason; no historical data was backfilled.
- Added a separate failed-delivery-attempt action available only while an order is Out for delivery. Outcomes are Customer unavailable, Address issue, Customer requested reschedule, or Other; a 3–500 character note is required. Each event receives a server-side attempt number, actor and timestamp and appears in the Owner timeline. The order remains Out for delivery; no customer notification is sent.
- Payment verification/fulfilment separation, existing cancellation payment restrictions, active Owner/business ownership and Basic/Premium entitlement wrappers remain enforced. The old two-argument fulfilment RPC remains backward-compatible for non-cancellation transitions; cancellation through that old signature is rejected because it cannot supply a reason.
- Live additive migrations applied: `20261206233844_owner_store_order_cancellation_and_delivery_attempts` and corrective `20261206233940_fix_store_delivery_attempt_event_id_type`. New public RPCs deny anon execution; public wrappers are SECURITY INVOKER and private implementations SECURITY DEFINER. RLS/privileges and server-side validation were retained.
- Application automated tests added for cancellation reason validation, failed-delivery outcome/note validation and timeline rendering. GitHub CI run `47717698938` passed (TypeScript, automated tests, production build, dependency gate, SDK syntax and Edge Function typecheck). Cloudflare Pages deployment `ec6668e0-b015-47a6-8e07-c9d6ef565ce5` succeeded for exact application commit `0f1462b17f5b674afcfb8000d19bb74b0b0963bb` and assigned the canonical `https://hellosadiqabad.com` alias. Owner-authenticated production behavior and manual acceptance remain pending. Owner integrated manual acceptance remains deferred until the complete Business Management System is ready.
- No real order, customer, payment, inventory or financial record was created or modified for testing. Rollback is additive: revert the app commit and, if required, drop the new RPCs/trigger/function and the newly added nullable `cancellation_reason` column only after confirming no release uses them; do not delete audit events or historical order data.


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

## Owner Premium Products, Analytics and Offer Poster follow-up — 8 December 2026

- [x] Corrected Products plan data wiring so the Owner Add Product control receives the current plan limit.
- [x] Replaced the basic Analytics presentation with a Premium report using the existing business-scoped data source: KPIs, engagement chart, search terms, daily breakdown and CSV export.
- [x] Owner can attach a poster while creating an Offer. The image is compressed, uploaded privately, and remains unpublished until the parent Offer is approved and Admin separately approves the poster.
- [x] Added a dedicated Admin Offer Posters review queue with private preview and explicit approve/reject actions.
- [x] CI passed; production Pages deployment succeeded; Supabase upload issuer deployed at Edge Function version 11.
- [ ] Owner/Admin manual acceptance for these three fixes remains pending.


## Owner-requested Product, Moderation & Portal Simplification — 9 December 2026

- Cross-workstream requirements and phased acceptance criteria are now tracked in `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.
- Read-only source audit identified the split between the Owner product editor's image URL field and the separate Product Photos manager/moderation flow; target design bundles the primary image with the complete product request using the existing compressed private-R2 capability lifecycle.
- Multiple pending new-product requests should remain possible within server-enforced plan capacity. Preserve capacity reservations and idempotency; serialize conflicting edits to the same existing product.
- The Admin Moderation Queue should become one All Requests inbox with full type-aware cards, but must keep existing type-specific secure RPC/Edge Function decisions and extra payment/business/media checks.
- Buy Now should reuse existing Guest Store Order creation, private Owner Store Orders and Customer Book synchronization. WhatsApp is opened only after server-confirmed order creation and remains unsent until the customer presses Send.
- Owner Portal simplification is an information-architecture/progressive-disclosure effort, not a removal of advanced features or a replacement of existing modules.
- [ ] Implementation has not started; Owner plan review and Phase 0 read-only audit sign-off remain pending.
- No code, migration, RLS, Auth, storage or production data changed in this plan update.

