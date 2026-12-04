# Phase 6 — Guest Checkout & Manual Payment Proof Implementation Plan

**Project:** Hello Sadiqabad  
**Repository:** `samt87804-gif/Hello-Sadiqabad`  
**Branch:** `main` only  
**Owner approval:** Explicitly approved 4 December 2026.  
**Status:** Increment 1 deployed; Increment 2 secure order-creation backend deployed. Public cart/checkout UI and successful-order integration verification remain in progress.

## Goal

Enable a customer to order an eligible published business's priced products without creating an account, choose an Owner-enabled manual payment method or COD, and submit a secure payment reference plus screenshot for manual transfers. Owners manage orders and explicitly verify payments. Super Admin can inspect Owner order/payment dashboards in a clearly labelled read-only mode without impersonation or write access.

## Mandatory business and security rules

- Guest checkout; no customer account is required.
- A cart/order belongs to exactly one business. Never combine products from different businesses in one order.
- Server/database recomputes product, active variant and order totals from current approved rows. Never trust client-supplied price, business owner, plan, delivery fee, payment status or actor ID.
- Only active products/active variants belonging to a published business with an effective product entitlement may be ordered. Products without a valid price cannot be checked out. Phase 7 stock/inventory is out of scope; do not imply stock reservation or availability.
- Collect only necessary guest data: customer name, Pakistani contact number and fulfilment address/area; email is not required. Do not cache order or payment submissions offline or queue them.
- Owner enables/disables Bank Transfer, JazzCash and Easypaisa independently and controls the payment details shown to customers.
- COD is available only when enabled by the Owner. Enforce the configured delivery fee, minimum order and allowed delivery areas on the server.
- For manual transfer, transaction reference **and** screenshot are both mandatory before proof submission is accepted.
- A customer-submitted reference or screenshot never verifies payment. Payment remains Pending until the authorized Owner explicitly verifies after checking the receiving account.
- Payment state and fulfilment/order state are separate state machines.
- Payment evidence is private R2 media only. Browser uploads must re-encode to WebP and block if the processed image is not smaller than the original. Validate bytes, MIME/signature, size, one-time capability, order binding and replay protection server-side.
- Keep customer/order/evidence data out of public APIs, analytics, logs, offline snapshots, and public share/crawler metadata.
- Public checkout and proof endpoints need server-enforced IP/session/phone-based abuse limits, idempotency/duplicate protection, generic public errors and bounded request sizes.
- Owner and Admin actors come from verified server context. Audit order creation, payment-proof submission, Owner payment decisions, fulfilment changes and Admin inspection.
- Admin inspection is Super Admin-only, read-only, visibly labelled, non-impersonating and audited.
- Preserve all existing Finance subscription assignments, receipts and adjustments. Store orders are not subscription Finance receipts.
- No automatic payment gateway, refunds, stock/inventory, SKU or Phase 7 accounting is included.

## Initial production discovery — 4 December 2026

- Live schema and migration ledger were inspected on the existing Supabase project `efwohfzqitevkuybnyif`. Latest applied migration: `20261204175626_owner_optional_content_removal_increment_3`.
- No dedicated order, cart, store-payment or customer-order tables exist in the live database. Existing subscription Finance tables/workflows are separate and must not be reused for customer orders.
- Existing public product catalogue is `business_products` with `business_product_variants`; product prices may be nullable, products are plan-gated, and active product/variant RLS is already in place.
- One active product row was observed in the live database. This is inventory metadata only; no customer or business record was changed.
- Cloudflare Pages production project `hello-sadiqabad` has both `MEDIA_PRIVATE` and `MEDIA_PUBLIC` R2 bindings. Existing single-use R2 capability and private-media read flows can be extended; existing upload Worker validates JPEG/PNG/WebP signatures and private reads are no-store.
- Existing image helper `compressImageFile` already creates WebP and refuses output that is not smaller than the source.
- Existing `check_rate_limit(text,integer,integer)` RPC is available for bounded server-side rate limits.
- Current main baseline: `165a25f16427cc902994114bd40d5b10fa95dd9a`; GitHub CI run `47394410311` passed; matching Pages deployment `52643289-8f80-4372-b430-cedcbe6fa17b` succeeded and carries the canonical `https://hellosadiqabad.com` alias.
- Existing Supabase advisor baseline includes 19 authenticated SECURITY DEFINER warnings, one duplicate Offers index and three multiple-permissive-policy findings, plus leaked-password protection disabled. These are pre-existing and must not be misreported as Phase 6 regressions.

## Implementation increments

### Increment 1 — Owner store/payment and COD configuration

- [x] Add business-scoped Owner settings for enabled Bank Transfer, JazzCash, Easypaisa and COD methods.
- [x] Store only the account details required for a customer to make a manual transfer; expose only enabled methods on a published business through RLS.
- [x] Add COD delivery fee, minimum order and allowed delivery-area configuration.
- [x] Derive Owner/business authorization from the active session and exact business ownership; audit changes.
- [x] Add Owner UI, input validation and automated tests for cross-Owner access, invalid phone/account fields, disabled methods, invalid area IDs and negative/invalid amounts.

### Increment 2 — Guest cart and order creation

- [ ] Add product-detail add-to-cart and checkout entry points without changing existing WhatsApp inquiry/share behavior.
- [ ] Keep cart scoped to one business and do not persist private checkout/customer data offline.
- [ ] Create orders through a server-authoritative transaction: validate published business, product entitlement, active product/variant, current prices, quantity bounds, delivery and payment method; snapshot immutable order item names/variant labels/unit prices and totals.
- [ ] Generate a non-guessable guest order-access token; store only a secure hash. Never use an order number alone as authorization.
- [ ] Add idempotency and IP/phone/session rate limits; prevent replay and duplicate orders.
- [ ] Keep payment Pending/unpaid and fulfilment status separate at order creation.

### Increment 3 — Manual payment evidence and Owner verification

- [ ] Require both a non-empty transaction reference and one successfully uploaded screenshot for Bank Transfer/JazzCash/Easypaisa proof submission.
- [ ] Use compressed WebP → private R2 → short-lived, single-use order-bound capability. No public URL or anonymous direct object access.
- [ ] Provide Owner-only private evidence previews through a short-lived read capability after exact business ownership checks.
- [ ] Owner explicitly chooses Verify or Reject after reviewing evidence; only the verified Owner action can set payment Verified.
- [ ] Keep payment and fulfilment states separate; add append-only audit events and replay-safe decisions.
- [ ] Define and enforce evidence retention/deletion after the Owner confirms the retention period below. Until confirmed, do not deploy automatic evidence deletion or indefinite-retention claims.

### Increment 4 — Owner order operations and Admin read-only inspection

- [ ] Add Owner order inbox/detail with customer, items, totals, method, payment state and fulfilment state scoped to the Owner's own business.
- [ ] Allow only valid fulfilment transitions; do not let fulfilment actions verify payment.
- [ ] Add Super Admin read-only dashboard inspection for Owner/business orders and payment records, with clear view-mode banner and server-enforced no-write behavior.
- [ ] Audit Admin inspection access and prevent impersonation or write-capable Owner sessions.

### Phase 6 verification and acceptance

- [ ] Rollback-only SQL tests for RLS/ownership, price snapshots, cross-business isolation, idempotency, rate limits, COD rules, invalid products/variants, payment transitions, evidence binding and Admin read-only restrictions.
- [ ] Automated tests for missing/forged reference, missing screenshot, invalid image signature, oversized image, compression-not-smaller, duplicate/replayed proof, cross-business access and private evidence leakage.
- [ ] TypeScript, unit tests, production build, Edge Function checks and exact-commit GitHub CI.
- [ ] Live migration/schema/RLS/privilege and Supabase advisor review.
- [ ] Exact-commit Cloudflare Pages deployment and production endpoint verification.
- [ ] No production customer/business test orders. Use synthetic fixtures inside explicit rollback transactions only.
- [ ] Provide numbered Owner manual test steps. Manual acceptance remains pending until the Owner confirms.

## Owner-confirmed decision — evidence retention (5 December 2026)

The Owner approved the recommended **180-day retention period after an order is completed or cancelled**. Once Increment 3 creates the private evidence metadata and R2 object lifecycle, implement a logged cleanup job that deletes the private screenshot object and its evidence metadata after 180 days while preserving order/payment audit history. Do not delete evidence before the retention deadline; cleanup must be retry-safe and auditable.

## Explicitly out of scope

- Phase 7 inventory, SKU, stock thresholds, overselling controls, customer CRM, expense/income and profit accounting.
- Automatic payment gateway integrations, card storage, refunds/chargebacks automation.
- Public exposure or offline caching of customer/order/payment evidence.
- Replacing existing subscription Finance records or payment workflows.
- Any destructive migration or bulk modification of existing production data.


## Increment 1 implementation and verification — 4 December 2026

- Code commit: `0ceb84d99af17bdd21aedc7fbd671fe7652afd4d`; migration file is aligned to the actual Supabase ledger version `20261204185326_phase6_store_settings_and_cod_configuration`.
- Supabase migration applied successfully. It adds only the three store-settings tables, RLS policies and the Owner-scoped save RPC. It does not create order/payment records or alter subscription Finance.
- Owner Portal now includes **Store Settings** for Bank Transfer, JazzCash, Easypaisa and COD. COD delivery fee, minimum order and active city delivery areas are configured per business.
- GitHub CI run `47402274153` passed TypeScript, unit tests, security gate and production build.
- Exact application commit Cloudflare Pages deployment `6dc6adc5-6fca-4e22-a3a1-32beb06f25cd` succeeded and serves `https://hellosadiqabad.com`.
- Rollback-only SQL rehearsal and synthetic fixture checks passed for Owner save/read, cross-Owner denial, invalid delivery-area rejection, enabled/disabled method visibility and audit creation. All fixtures rolled back; post-test settings, method, area, audit, synthetic Auth and business row counts are zero.
- Post-migration RLS/privilege checks: all three tables have RLS and two policies each; anon has SELECT only, authenticated cannot directly INSERT/UPDATE; public Owner-save RPC is executable by authenticated only. Existing Supabase warning baseline remains 19 authenticated SECURITY DEFINER warnings; no new public SECURITY DEFINER warning was introduced.
- Owner manual UI acceptance is deferred until the complete Phase 6 feature set is ready. Do not mark this increment manually accepted yet.


## Increment 2 backend implementation checkpoint — 5 December 2026

- [x] Added private store_orders and store_order_items tables with RLS enabled, no anon/authenticated table privileges, and service-role-only database access.
- [x] Added the server-authoritative order transaction. It checks the published business, active Owner, effective product entitlement, active product/variant, server-side prices, quantity bounds, valid city area, and enabled payment method. COD additionally requires Owner-enabled COD, home delivery, allowed delivery area and minimum basket value; only COD receives the configured COD delivery fee.
- [x] Added immutable product/variant name and unit-price snapshots, separate fulfilment/payment states, guest token hash only, business-scoped idempotency and conflict rejection.
- [x] Added a public Data API wrapper that is executable only by service_role; anonymous and authenticated clients cannot invoke the database transaction directly.
- [x] Added and deployed create-guest-store-order Edge Function (Supabase version 4, verify_jwt=false with publishable-key, origin, body-size, input, HMAC IP/phone rate-limit and high-entropy guest-token checks).
- [x] Added migrations 20261205010000_phase6_guest_store_order_creation, 20261205011000_phase6_fix_guest_order_phone_validation, and 20261205012000_phase6_public_order_rpc_wrapper; all are applied to the live ledger as versions 20261204191302, 20261204191432, and 20261204191716 respectively.
- [x] Verified database grants: anon/authenticated cannot execute either order RPC; service_role can. Both private order tables have RLS enabled and no anon/authenticated SELECT access.
- [x] Verified invalid checkout input is rejected by the public wrapper. Production order and item row counts remain zero.
- [x] GitHub CI run 47406703952 passed TypeScript, automated tests, production build and Edge Function type-check.
- [x] Exact-commit Cloudflare Pages deployment for c9eeeefa7c31dab952035cad8374987563c912dd succeeded as deployment dc5f7882-477f-4f68-aeb4-a94371c97f6b with canonical alias https://hellosadiqabad.com.
- [ ] Product-detail Add to Cart, one-business cart, checkout form and client integration with the Edge Function.
- [ ] Successful synthetic order/replay/COD/variant integration rehearsal inside rollback-only transactions. No real production orders are permitted for testing.
- [ ] Production endpoint behaviour and full customer checkout journey remain unverified; no manual acceptance is requested yet.
