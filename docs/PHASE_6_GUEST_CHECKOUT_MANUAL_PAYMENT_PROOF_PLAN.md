# Phase 6 — Guest Checkout & Manual Payment Proof Implementation Plan

## Cleanup worker failure-path orchestration tests — 6 December 2026

- [x] Extracted the claimed-item cleanup loop into a dependency-injected helper used by the production Edge Function; authorization, Vault token validation, single-use R2 capabilities, bucket scope, media endpoint and database RPC contracts remain unchanged.
- [x] Added five automated tests covering successful deletion, non-success media response, thrown network failure, capability-issuance failure and failed database completion. These tests use synthetic in-memory dependencies only; no production R2 object, evidence row, order, cron setting or secret is changed.
- [x] Local isolated Node test run passed all 5 cases; exact-main GitHub CI run `47622743387` passed TypeScript, all automated tests, production build, dependency advisory gate and all Edge Function type checks for commit `5b436c7ad8ea3f1d0df751505d7f94fb5d713b73`.
- [x] Cloudflare Pages deployment `8548b262-6d6b-4c91-bf92-80277be8d832` succeeded for that exact commit with canonical alias `https://hellosadiqabad.com`.
- [x] Supabase cleanup Edge Function is ACTIVE v2 with `verify_jwt=false` (unchanged custom Vault-token authentication); deployed `index.ts`, `cleanupBatch.ts` and shared R2 capability helper match GitHub `main` byte-for-byte.
- [x] Production smoke invocation through the existing Vault-authenticated pg_net route returned HTTP 200: `claimed=0, deleted=0, retry_scheduled=0`. Live cleanup queue had zero rows and cron remained active at 02:00 UTC; no production evidence or R2 objects were changed.
- [x] This cleanup-worker integration gate was subsequently closed: the deployed worker handled the controlled media 503, scheduled retry, then deleted the synthetic private R2 object. See the 6 December cleanup-worker failure/retry and final acceptance entries below.


## Latest checkpoint — Owner Orders UI manual acceptance and exact fixture cleanup — 6 December 2026

- [x] Owner confirmed all new Owner Orders UI desktop/mobile tests passed: ten-column table, all four order searches, customer/phone search, payment and fulfilment filters, newest/oldest sorting, View Order detail, eight-event timeline, private proof screenshots, Verify, Reject with reason, complete fulfilment progression, responsive mobile sheet, internal scrolling, close/Escape, focus trap/restoration and no page-wide horizontal overflow.
- [x] Owner confirmed Admin → Finance → Store Orders (Read-only) regression passed: updated statuses visible and Verify/Reject/fulfilment mutation controls absent.
- [x] Removed exactly the four synthetic UI orders, four item rows, four evidence rows, one issued order-scoped capability, exact inactive/soft-deleted synthetic product and four exact private R2 WebP objects.
- [x] Post-cleanup database counts verified zero for the four orders, four items, four evidence rows, scoped capabilities and exact product. R2 prefix listing returned no objects.
- [x] Test Business Awais remained published on Basic with original Owner link and unchanged business updated_at. Audit log records were preserved.
- [x] Owner Orders desktop/mobile, Admin read-only, and deployed cleanup-worker R2 deletion-failure/retry acceptance subsequently passed. The live guest checkout/proof/Owner journey and exact cleanup are also closed in the final 6 December entry. Only separate production-launch approval remains pending; checkout remains locked.


## Latest Owner acceptance and Orders UX requirements — 6 December 2026

### Owner-confirmed manual acceptance

- [x] Owner confirmed the Test Business Awais Owner workflow passed: opened Store Orders, viewed both synthetic QA proof screenshots, verified `QA-PH6-AWAIS-VERIFY-20261205`, rejected `QA-PH6-AWAIS-REJECT-20261205` with a reason, and advanced the verified order through Accepted → Processing → Ready → Out for Delivery → Completed.
- [x] This acceptance covers Owner-side private proof preview, payment Verify/Reject and the tested fulfilment path.
- [x] Super Admin read-only interface and both private proof previews were separately accepted earlier.
- [x] Re-opened Admin → Finance → Store Orders (Read-only) after Owner actions. Owner confirmed both updated payment/fulfilment statuses were visible and Verify/Reject/fulfilment mutation controls remained absent.
- [x] Removed only the two exact synthetic QA orders, their two evidence rows and two item snapshots, the exact inactive synthetic product, five order-scoped expired/consumed preview capabilities, and the two exact private R2 WebP objects. Database verification returned zero QA orders/items/evidence/product/capability rows; both exact R2 object prefixes returned empty.
- [x] Confirmed Test Business Awais remains published on its existing Basic plan with the same Owner link and unchanged business updated_at. The business, Owner account, plan and unrelated data were preserved.
- [x] Owner Orders desktop/mobile acceptance, Admin read-only regression and deployed R2 deletion-failure/retry integration all passed. The later live guest checkout/proof/Owner journey also passed and its QA fixtures were cleaned. Production launch approval remains separate.



**Synthetic fixture cleanup evidence — 6 December 2026:** QA orders `QA-PH6-AWAIS-VERIFY-20261205` (payment `verified`, fulfilment `completed`) and `QA-PH6-AWAIS-REJECT-20261205` (payment `rejected`, fulfilment `cancelled`) were removed only after Owner and Admin manual acceptance. Exact R2 keys were deleted and both per-order prefixes re-listed as empty. Post-cleanup DB counts: orders 0, items 0, evidence 0, synthetic product 0, order-scoped R2 capabilities 0. Test Business Awais remained published/Basic with its original Owner ID and unchanged `updated_at`.

### Temporary synthetic fixtures for Owner Orders UI acceptance — 6 December 2026

Four synthetic-only fixtures were prepared on the explicitly approved Test Business Awais, manually accepted by Owner, and then cleaned. Exact cleanup counts and R2 absence are recorded in the latest checkpoint above.

| Order | Payment | Fulfilment | Evidence | Timeline |
|---|---|---|---|---:|
| QA-PH6-UI-HISTORY-20261206 | Verified | Completed | Verified WebP | 8 events |
| QA-PH6-UI-REJECT-20261206 | Rejected | Cancelled | Rejected WebP with synthetic reason | 4 events |
| QA-PH6-UI-PENDING-20261206 | Pending verification | Pending | Submitted WebP | 2 events |
| QA-PH6-UI-REJECT-ACTION-20261206 | Pending verification | Pending | Submitted WebP | 2 events |

- Synthetic inactive/soft-deleted product ID: 9a600000-0000-4000-8000-000000000001. It is not publicly listed.
- Four private R2 WebP objects are each 408 bytes (source PNG 769 bytes; 47% smaller), with image/webp metadata.
- Exact object prefix: store-order-evidence/a483c7b6-0eae-4172-b724-56279216da51/
- One preview capability was issued during Owner manual testing; it was removed during exact cleanup.
- Test Business Awais remains published on Basic; Owner link and business updated_at are unchanged.
- [x] After manual acceptance, removed only these four orders, their four item/evidence rows, the exact synthetic product, one issued capability and the four exact R2 objects. Verified zero leftovers. Preserved the business, Owner, Basic plan and all unrelated data.

### Owner manual acceptance for the deployed UI

1. Open Owner Portal → Store Orders and verify the desktop/tablet table headers and rows.
2. Search by all three order numbers, customer name and synthetic phone; test separate payment/fulfilment filters and newest/oldest sorting.
3. Open each View Order popup. Verify customer/address, item snapshots, totals, payment method/status, transaction reference, private WebP screenshot and chronological timeline.
4. Confirm the completed fixture shows all eight events; rejected fixture shows the exact rejection reason; pending fixture shows submitted proof and only valid payment/fulfilment actions.
5. On QA-PH6-UI-PENDING-20261206, Verify payment and advance through Accepted → Processing → Ready → Out for Delivery → Completed. This changes only the synthetic fixture.
6. On QA-PH6-UI-REJECT-ACTION-20261206, Reject the submitted proof with a clear synthetic reason; confirm that reason and timestamp appear in the new timeline.
7. Test narrow mobile cards, near-full-height popup, internal scrolling, no page-wide horizontal overflow, close button, Escape, focus trap and focus restoration.
8. Recheck Admin → Finance → Store Orders (Read-only): updated statuses must appear and mutation controls must remain absent.
8. Owner confirmed all manual acceptance tests passed; exact temporary fixtures were then cleaned and verified absent.

### Owner Orders interface — implementation increment 1 deployed; manual acceptance passed

The existing Owner Store Orders inbox/detail is being improved additively. Existing capabilities and order/payment business rules must remain intact.

**Implementation increment 1 — deployed on 6 December 2026:**
- [x] Desktop/tablet headed table with the agreed ten columns and a View Order action.
- [x] Mobile order cards with labelled fields, touch-friendly controls and no page-wide horizontal overflow by design.
- [x] Accessible detail popup/mobile sheet with semantic title/description, Escape handling, focus trap/restoration and internal scrolling.
- [x] Detail sections for customer/address, item price snapshots, totals, payment reference/proof, allowed actions and chronological timeline.
- [x] Server-side order search by order number/customer/phone, separate payment and fulfilment filters, newest/oldest sorting and bounded pagination.
- [x] Existing public.audit_logs lifecycle events reused; Owner detail RPC returns only order/business-scoped workflow events. No duplicate event table was created.
- [x] New payment rejection decisions persist the rejection reason in the append-only audit event; older events can fall back to the still-retained evidence reason. Unknown actor attribution remains unknown.
- [x] Owner private proof preview now supports submitted, verified and rejected evidence while preserving the single-use private capability flow.
- [x] Added automated history presentation tests and rollback-only database tests for event chronology, rejection reason, actor attribution, search, sort direction and cross-business denial.
- [x] Owner desktop/mobile authenticated manual acceptance and Admin read-only regression passed; exact synthetic fixtures were cleaned afterward.

#### 1. Orders list: clear headed table

- Desktop/tablet wide layout uses a real table with a visible header row and aligned order rows.
- Columns: **Order #, Customer, Order Date/Time, Items, Total, Payment Method, Payment Status, Fulfilment Status, Last Updated, Actions.**
- Dates display consistently in Pakistan Standard Time while authoritative UTC timestamps remain stored.
- Status labels are distinct and accessible; colour is never the only signal.
- Every row has a clear **View Order** action that opens the detail popup without unexpected navigation.
- Add search by order number/customer/phone; separate payment and fulfilment filters; newest/oldest sorting; bounded pagination/loading for large histories.
- Include deliberate loading, empty, error and refresh states. A failed request must never appear as an empty order list.
- Customer phone/address are visible only in authenticated business-scoped Owner view or authorized Admin read-only inspection. Never expose in public APIs, analytics, logs, offline cache or URL query strings.

#### 2. View Order popup / responsive detail sheet

- View Order opens an accessible modal on desktop and a comfortable full-height or near-full-height bottom sheet on mobile.
- Include clear order heading/number, close control, keyboard Escape, sensible focus management, and focus restoration to the invoking row action.
- Sections: customer and delivery details; item/variant/quantity and immutable price snapshots; subtotal/fees/total; payment method/status; private proof preview and transaction reference where applicable; fulfilment status and currently valid actions; complete activity history.
- Verify/Reject controls appear only for eligible pending-verification payments. Rejection requires a reason. Payment review stays separate from fulfilment.
- Fulfilment actions must be limited to transitions offered by the existing server state machine and its payment/COD gates. A screenshot/reference never means payment is verified.
- On mobile, stack sections vertically, use touch-friendly controls, wrap long values and keep the timeline readable without page-wide horizontal scrolling.
- Respect safe areas and viewport height; scroll content inside the popup and prevent background interaction while it is open.

#### 3. Permanent order activity history / timeline

- Every order detail displays a chronological timeline from placement to latest state.
- Required events: order placed/created; payment proof/reference submitted; payment Verified or Rejected (with rejection reason); each valid fulfilment transition (Accepted, Processing, Ready, Out for Delivery, Completed); cancellation; and any other supported terminal outcome.
- Each event displays event label, authoritative date/time and verified actor attribution. Show rejection reason where present. Unknown historic actors remain unknown; never guess.
- Event timestamps and actor identity are server-derived/validated, never trusted from browser input. History is append-only and cannot be edited/deleted by Owner or Admin read-only users.
- Reuse the existing order audit/event source if it captures the lifecycle. Before implementation inspect live schema, migrations, RPCs and every event writer. If an event is missing, propose a narrow additive, RLS-protected, server-written extension; do not create a duplicate event system or rewrite historic records.
- Cover both payment and fulfilment state machines while preserving their separation. Order Date/Time and Last Updated derive from authoritative stored timestamps, not client clocks.
- Timeline queries are business/order scoped and bounded/paginated where appropriate; no cross-business orders or private evidence leakage.

#### 4. Mobile, accessibility and performance acceptance

- Test common narrow mobile widths plus tablet/desktop breakpoints. No clipped buttons, overlapping status labels, unreadable headings or page-wide horizontal overflow.
- At narrow widths, convert table rows to labelled responsive order cards (or equivalent compact layout) preserving all key information and View Order action; do not merely shrink desktop text.
- Use semantic table markup on desktop, labelled fields on mobile, semantic dialog title/description, keyboard navigation, visible focus, adequate contrast and screen-reader-friendly statuses.
- Keep list queries lean. Load item details, private proof and timeline only when a row is opened. Reuse scoped APIs/RPCs; avoid N+1 requests.
- Add automated tests for event ordering, unknown actors, rejection reason, cross-business isolation, unauthorized access, pagination/filter behavior, modal open/close and responsive rendering where supported.
- Manual acceptance includes desktop/mobile Owner views and Admin read-only regression. Device/browser acceptance remains pending until Owner confirms.

#### 5. Security and compatibility guardrails

- Preserve Owner business scope, active Owner checks, Supabase RLS, server-derived actors/timestamps, private R2 capability flow and Admin read-only enforcement.
- Never expose payment screenshots publicly or cache order/customer/history data offline.
- Preserve existing orders and state machines. This is an additive history/presentation enhancement, not a checkout rewrite.
- Do not unlock guest checkout, activate subscriptions or begin the four-business paid-plan test as part of this UI work.
- Before implementation inspect current Owner/Admin components, data projections, event schema/writers, RPC authorization, migrations, RLS and tests. Review live migration history before any additive migration.

### Implementation sequence

1. [x] Inspect existing event/audit schema and order creation, proof submission, payment review, fulfilment and cancellation writers.
2. [x] Map stored events to the required timeline; identify missing event types without changing historic rows.
3. [x] Design Owner table, server-side search/filters/sorting/pagination and narrow-screen card layout.
4. [x] Implement accessible View Order modal/sheet with lazy-loaded detail and timeline.
5. [x] Reuse existing server-written audit events and add only missing rejection-reason persistence; preserve RLS and append-only history.
6. [x] Add automated history presentation tests; rollback-only database tests passed for history, actor, rejection reason, search, sorting and cross-business denial. GitHub CI passed TypeScript, automated tests, production build and Edge Function checks.
7. [ ] Owner must manually confirm desktop/mobile UI and Admin read-only regression after deployment.
8. [x] Commit directly to main and verify exact-commit CI and Cloudflare production deployment.
9. [ ] Provide desktop/mobile manual test steps and wait for Owner confirmation before marking UI acceptance complete.

**Deployment checkpoint:** App commit 32a969356ba96f7743a33b20a2cdd2391cec43b9; CI run 47565480168 succeeded; exact Cloudflare Pages deployment 129cda20-6ef8-4dfe-b1e4-f2aa94287320 succeeded with canonical alias https://hellosadiqabad.com.

**Database migrations applied:** 20261205201749_phase6_owner_store_order_history_search, 20261205201843_phase6_owner_order_sort_direction_fix, 20261205202118_phase6_owner_history_query_validation_and_proof_preview, 20261205202814_phase6_order_history_legacy_rejection_reason. Rollback-only SQL verification passed before applying each migration.

**Status:** Increment 1 is implemented, committed and deployed. Authenticated browser acceptance is pending. Guest checkout remains locked.

---

## Historical implementation and verification record

## Owner-directed verification deferral — 5 December 2026

- Owner directed that the live binary WebP upload verification be skipped for now. This is deferred, not passed; do not add a bypass or weaken the one-time upload capability/security checks.
- Read-only production inspection confirmed the evidence cleanup cron job is active at 02:00 UTC. Its latest recorded pg_cron execution (5 December 2026 02:00 UTC) is marked succeeded; this confirms the scheduled SQL job ran, not that the Edge Function completed an R2 deletion.
- Evaluated the exact deployed retry-backoff expression for attempts 1–8: 2, 4, 8, 16, 24, 24, 24, 24 hours. The formula is confirmed; no real R2 deletion failure/retry was induced.
- Source review confirms the cleanup worker claims due evidence, attempts a capability-scoped private R2 delete, schedules retry on failure, and reclaims rows stuck in deleting for over 15 minutes. This remains source-level review, not a live failure-path integration test.
- Owner/Admin browser workflows and manual acceptance remain pending. Checkout stays locked.

- Documentation commits: feature-plan `a37b9a9934aefe0d314d1d174d84b80c80432585`, handoff `34625867fb21b6c9eb11f52b2b5c237c6f154e90`, roadmap `1bd5655e4efe2b7df9af8f66753296137ef4a6ac`. Latest docs commit CI run `47513287780` passed both build and Edge Functions jobs; exact-commit Pages deployment `6a1976fa-0412-4c4d-afdc-4945977ecb33` succeeded with canonical alias.


**Project:** Hello Sadiqabad  
**Repository:** `samt87804-gif/Hello-Sadiqabad`  
**Branch:** `main` only  
**Owner approval:** Explicitly approved 4 December 2026.  
**Status:** Increment 1–4 Owner/Admin implementation is deployed. Phase 6 migration history is reconciled and the forward-only phone-validation fix is applied. The rollback-only guest-order test matrix now passes, including valid Pakistani E.164 numbers. Phase 6 final verification continues: live R2 proof integration, authenticated Owner/Admin browser verification and Owner manual acceptance remain pending. The database proof state-machine rollback test and CI media API unit tests have passed. The latest CI and exact Pages deployments have passed. Checkout stays locked.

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

- [x] Add Product Detail Add to Cart with active variant selection and quantity controls, plus the /cart route, without changing existing WhatsApp inquiry/share behavior.
- [x] Keep cart scoped to one business; sessionStorage contains only business/product/variant IDs, slugs and quantities. Customer name, phone, address and guest checkout credentials are not persisted offline.
- [x] Implement server-authoritative order creation: validate published business, active Owner, effective product entitlement, active product/variant, current prices, quantity bounds, active city area and enabled payment method; COD additionally validates Owner settings, home delivery, delivery area and minimum basket; snapshot item names/variant labels/unit prices and totals.
- [x] Generate a 256-bit guest access token in the client; Edge Function stores only its SHA-256 hash. Never use an order number alone as authorization.
- [x] Add business-scoped idempotency and HMAC IP/phone rate limits; reject replays with changed request/token data.
- [x] Keep payment and fulfilment states separate. Manual methods start at awaiting_proof; COD starts at cash_due; neither is marked paid at placement.
- [ ] Complete successful synthetic order/replay/COD/variant integration rehearsal inside rollback-only transactions and verify the full enabled endpoint. Do not create real production orders for testing.

### Increment 3 — Manual payment evidence and Owner verification

- [x] Require both a non-empty transaction reference and one successfully uploaded screenshot for Bank Transfer/JazzCash/Easypaisa proof submission; upload UI is implemented after order confirmation.
- [x] Re-encode JPG/PNG/WebP/AVIF to WebP before upload, reject if processed image is not smaller, enforce 15 MB original/8 MB compressed limits, and upload only to private R2 through short-lived single-use order-bound capabilities.
- [x] Confirm uploads by inspecting the private R2 object and matching exact WebP MIME and byte size before payment moves to pending_verification. Retry checks existing private object and avoids duplicate evidence.
- [x] Provide Owner-only private evidence preview endpoint through a short-lived read_private capability after active Owner and exact business ownership checks; preview requests are audited.
- [x] Add Owner-only Verify/Reject database action; only the authenticated active Owner of the exact business can set payment Verified or Rejected. Rejection requires a reason; repeated same decision is idempotent.
- [x] Keep payment and fulfilment states separate; append audit events for proof upload start/submission, Owner preview, Owner decision and cleanup.
- [x] Implement the Owner-approved 180-day evidence retention cleanup: daily 02:00 UTC pg_cron job, Vault-held cron token and publishable key, retry-safe private R2 deletion, evidence metadata deletion and preserved audit history. Abandoned upload objects are also cleaned after 10 minutes.
- [x] Connect Owner preview and Verify/Reject actions to the Owner order inbox UI (Increment 4; deployed).
- [x] Set retention_delete_after to 180 days after completion/cancellation from the authorized fulfilment transition RPC (Increment 4; live rollback-only test passed).
- [ ] Complete successful synthetic proof upload/confirm/Owner review/cleanup integration rehearsal in rollback-only transactions. No real production orders or evidence for testing.

### Increment 4 — Owner order operations and Admin read-only inspection

- [x] Add Owner order inbox/detail with customer, items, totals, method, payment state and fulfilment state scoped to the Owner's own business.
- [x] Allow only valid fulfilment transitions; do not let fulfilment actions verify payment.
- [x] Add Super Admin read-only dashboard inspection for Owner/business orders and payment records, with clear view-mode banner and server-enforced no-write behavior.
- [x] Audit Admin inspection access and prevent impersonation or write-capable Owner sessions.

### Phase 6 verification and acceptance

- [x] Rollback-only SQL tests for Owner list/detail, cross-Owner isolation, payment Verify/Reject, manual-payment fulfilment gates, COD cash receipt, 180-day retention and Super Admin read-only list/detail restrictions.
- [x] Guest-order rollback-only tests passed after the forward fix: valid Pakistani E.164 phone, server-side price/variant snapshots, same-payload replay, changed-payload conflict, disabled method, invalid phone, unknown product, invalid/missing variant, duplicate cart lines, COD minimum, configured/unconfigured COD areas, COD fee and initial payment states. All fixtures rolled back.
- [x] GitHub CI media API unit tests passed for capability-scoped upload, MIME/signature spoofing rejection, private reads, no-store behavior and scoped object operations (run 47481208157).
- [x] Rollback-only database proof lifecycle test passed: guest token binding, upload initiation, private object-key/content-type/size binding, simulated consumed upload capability, confirmation/replay, Owner verification, fulfilment, 180-day retention and cleanup metadata deletion. This is a database state-machine test only; no R2 image object was uploaded or deleted.
- [ ] Live R2 upload/inspection, real object size/signature verification, Owner/Admin private preview, actual R2 deletion/retry, browser WebP compression/re-encode and end-to-end capability replay remain pending.
- [x] TypeScript, unit tests, production build, Edge Function checks and exact-commit GitHub CI (run 47415132009; 272 + 69 automated tests passed).
- [x] Live schema/RLS/privilege checks and Supabase issue/advisor review. All three private order/evidence tables have RLS and no anon/authenticated direct SELECT/INSERT/UPDATE. Owner RPCs are authenticated-only; Admin inspection RPCs are service_role-only.
- [x] Exact-commit Cloudflare Pages deployment (deployment 65c93cf9-ac80-4c56-811b-718179271092) succeeded for commit 0c4f3a8a1fd590d2c340d21652297ccbd5662119 and canonical alias https://hellosadiqabad.com. Authenticated Owner/Admin browser behavior remains unverified.
- [x] No production customer/business test orders. Rollback-only fixtures left zero Auth users, businesses, orders, items or payment evidence.
- [ ] Provide numbered Owner manual test steps after all automated blockers are resolved. Manual acceptance remains pending until the Owner confirms.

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


## Increment 2 cart UI and launch-safety checkpoint — 5 December 2026

- [x] Product Detail now offers variant selection, quantity controls and Add to Cart; /cart displays refreshed catalogue prices, quantities, removal and one-business cart contents.
- [x] Cart persists only product IDs, variant IDs, slugs and quantities in sessionStorage. Checkout customer fields remain in component memory only; /cart is noindex,nofollow.
- [x] Public checkout configuration reads only RLS-visible enabled payment methods, COD settings and eligible areas. UI shows account details only for enabled methods and applies COD area/minimum/fee rules for display; the server remains authoritative.
- [x] Added frontend API integration for create-guest-store-order and client-side high-entropy guest token/idempotency generation. Customer order placement is intentionally locked in the UI until payment-proof and Owner order-management increments are complete.
- [x] Added a separate server-side launch lock to create-guest-store-order; Supabase Edge Function version 5 is ACTIVE and returns a closed response while the lock is false. This prevents direct API callers from creating orders before the complete workflow is ready.
- [x] UI commit 41c0b7e3975e190706ed8ca1438936e2f73d6037 passed CI run 47408488368 and Pages deployment b443e1d1-f17c-4468-973e-735a2f842062 succeeded. Latest launch-lock commit 2519feb43e6b7b27fdc0ceb8e8d38e5d5b77614a passed CI run 47408603614 and Pages deployment 6f6dc3c7-1d16-4a4f-88bf-91dc86ef8300 succeeded with canonical alias https://hellosadiqabad.com.
- [x] No production order/customer/payment records were created; private order and item table counts remain zero.
- [ ] Keep checkout disabled until Increment 3 private payment proof and Increment 4 Owner/Admin order operations are implemented and verified. Only then enable the frontend and server launch flags together.


## Increment 3 payment proof backend, upload UI and retention checkpoint — 5 December 2026

- [x] Added private store_order_payment_evidence metadata table with RLS, no anon/authenticated table access and service_role-only data access. Private R2 objects are stored under store-order-evidence/{business_id}/{order_id}/{evidence_id}.webp.
- [x] Guest proof initiation requires order ID, 256-bit guest access token, non-empty transaction reference and compressed WebP byte size. SQL verifies the token hash, manual payment method, order state, reference format and 1–8 MB evidence size.
- [x] Store Cart order-success UI now requires transaction reference plus screenshot for manual methods. It uses the existing compressImageFile helper to re-encode accepted image types to WebP, blocks if compression does not reduce size, caps original at 15 MB and compressed image at 8 MB, then uploads through the existing one-time private R2 capability path.
- [x] Confirmation checks a consumed order-bound upload capability, inspects the private R2 object and matches exact content type/size before moving payment to pending_verification. Retry checks whether the private object already exists and reissues a capability only when needed.
- [x] Owner preview action validates JWT, active Owner profile and exact business ownership; it issues a single-use read_private capability and audits the preview request. Object key is not returned to the browser.
- [x] Owner review RPC allows only the active authenticated Owner of the order's business to Verify or Reject submitted evidence. Rejection requires a short reason. Only this action can set payment_status to verified; fulfilment remains separate.
- [x] Evidence retention: Vault stores the cleanup token and publishable key; pg_cron job hello-sadiqabad-store-payment-evidence-retention runs daily at 02:00 UTC. Cleanup claims expired rows with SKIP LOCKED, deletes private R2 objects through delete_private capabilities, removes evidence metadata only after deletion succeeds, retries failures with backoff, and records audit history. Orphan upload_pending/expired objects older than 10 minutes are also reclaimed.
- [x] Manual cleanup invocation through pg_net returned HTTP 200 with claimed=0, deleted=0, retry_scheduled=0. Invalid guest proof input returned HTTP 400 as expected. No order/evidence/item rows exist in production.
- [x] Live migration ledger: 20261204193433_phase6_store_payment_proof_pipeline, 20261204193533_phase6_store_payment_proof_rpc_grants, 20261204193831_phase6_store_payment_evidence_retention, 20261204193934_phase6_schedule_store_payment_evidence_cleanup, 20261204194018_phase6_cleanup_orphan_payment_proof_uploads.
- [x] Supabase Edge Function store-payment-proof version 4 and cleanup-expired-store-payment-evidence version 1 are ACTIVE. GitHub CI run 47410981170 passed. Exact Pages deployment e9a79e38-aacf-4a66-8374-9bad18d2233c succeeded for commit 1893b5d0aa0dc93880e3327b9545951e3dcfa876 with canonical alias https://hellosadiqabad.com.
- [ ] Owner order inbox must surface submitted evidence, preview it through the Owner capability endpoint and provide Verify/Reject actions; do this in Increment 4.
- [ ] Set each evidence row's retention_delete_after to order completed/cancelled time + 180 days when the Owner fulfilment transition RPC is implemented in Increment 4. Until then no submitted evidence rows can be created because checkout remains launch-locked.
- [ ] Successful end-to-end proof upload and Owner review remains unverified; no production order or evidence has been created. Manual acceptance remains deferred until Phase 6 is complete.



## Increment 4 Owner/Admin order interfaces — implementation checkpoint (5 December 2026)

- [x] Live Supabase schema confirms the three private order/evidence tables have RLS enabled; anon and authenticated have no direct SELECT privileges. Service-role access is available for server-side operations.
- [x] Live public RPC grants confirm Owner order list/detail, payment review, fulfilment update and COD cash-received operations are executable by authenticated users only; Admin list/detail RPCs are service_role-only.
- [x] Existing production RPCs provide business-scoped Owner list/detail, audited Owner proof review, valid fulfilment transitions, 180-day evidence retention deadline assignment on completion/cancellation, and COD cash-received recording only after completed fulfilment.
- [x] Super Admin Edge Function `admin-store-order-inspection` v1 is ACTIVE with JWT verification. It validates the active Super Admin profile, restricts requests to list/detail actions, and returns no write operation. Admin proof preview is separately authorized by `store-payment-proof`.
- [x] Added Owner Orders page, Owner navigation/route, server-backed order list/detail, private evidence preview, Verify/Reject controls, valid fulfilment transitions and COD cash receipt action.
- [x] Added Super Admin Store Orders navigation/page with a visible read-only banner, server-side list/detail inspection and private proof preview; no payment or fulfilment mutation controls are exposed.
- [x] Added pure transition-policy tests for manual payment gating, cancellation restrictions and COD cash-receipt eligibility.
- [ ] Exact-commit TypeScript, unit tests, production build, dependency gate and Edge Function CI.
- [ ] Exact-commit Cloudflare Pages deployment and canonical alias verification.
- [ ] Rollback-only end-to-end tests for valid order/replay/COD/variant, proof upload/confirmation, Owner Verify/Reject, fulfilment/retention and Admin read-only restrictions.
- [ ] Production endpoint/browser verification. Do not create real customer orders or payment evidence.
- [ ] Owner/Public manual acceptance remains deferred until the final Phase 6 verification phase.

**Migration-ledger reconciliation — resolved 5 December 2026:** The repository now contains one exact source file for each of the ten Phase 6 migration-ledger entries, using the live version prefixes. Each source file was compared byte-for-byte with the corresponding supabase_migrations.schema_migrations.statements content. The two Owner/Admin ledger entries (20261204194902 and 20261204195021) contain identical SQL and are represented by two separate versioned files. No SQL was reapplied and no production database state changed during this reconciliation. Do not replay or reapply these historical migrations.

**Launch safety:** Keep both the frontend checkout submission flag and `create-guest-store-order` server launch lock closed. Enable neither until the final verification phase passes all automated, security, endpoint and Owner acceptance gates.


## Final verification blocker — guest-order phone validation and migration history (5 December 2026)

**Resolved 5 December 2026:** The live `private.create_guest_store_order` function was updated by forward-only migration `20261205045226_phase6_fix_guest_order_phone_regex`. Only its phone-validation expression changed to `'^[+]923[0-9]{9}

**Launch safety:** The frontend checkout lock and server-side `create-guest-store-order` launch lock remain closed. The active Edge Function source was checked and `STORE_CHECKOUT_LAUNCH_ENABLED` is still `false`; this fix does not expose public order creation.

**Migration source/ledger reconciliation — resolved:** The ten Phase 6 source files now use the exact versions recorded by the live ledger: 20261204191302, 20261204191432, 20261204191716, 20261204193433, 20261204193533, 20261204193831, 20261204193934, 20261204194018, 20261204194902, and 20261204195021. Each repository SQL file matched the exact applied SQL stored in the corresponding live migration record. The two Owner/Admin entries were identical in the live ledger and are now separately represented. The initial settings migration 20261204185326 was already aligned. This work was source-control-only; no migration was replayed or applied. The repository still intentionally has historical baseline differences outside Phase 6; do not run a broad db push, migration repair, or baseline rewrite as part of this task.

**Read-only verification:** The corrected Edge Function/client validation, current live SQL function and repository migration source were compared. A rollback-only guest-order attempt failed at the SQL phone check; the transaction rolled back. Post-test counts are zero for synthetic Auth users, synthetic businesses, orders, order items and payment evidence. No live database change was made.

**Supabase issue review:** Security, performance and health checks completed. Current warnings include leaked-password protection disabled, 19 authenticated SECURITY DEFINER function warnings, one duplicate index on `public.offers`, and six multiple-permissive-policy findings. The new private order/evidence tables and Admin inspection RPCs were not identified as findings. Do not change unrelated existing policies/functions as part of this fix.

**Next step:** Complete private proof upload/confirmation, image validation/compression, Owner Verify/Reject, cleanup retry and private capability tests. Then verify authenticated Owner/Admin production journeys and provide numbered Owner/Public manual acceptance steps. Keep checkout locked until every automated, security, endpoint and Owner acceptance gate passes.
` (two literal backslashes). PostgreSQL therefore does not match a normal phone such as `+923001234567`. The Edge Function normalizes and validates the same number correctly using `/^[+]923[0-9]{9}$/`, but the database RPC then rejects it with `Invalid checkout details` (SQLSTATE 22023). The DB order phone CHECK constraint expects the normal `+923...` format. The SQL expression should be aligned with the Edge Function using `'^[+]923[0-9]{9}$'` (no backslash escape required).

**Impact:** If the launch lock were opened, standard Pakistani guest checkout submissions would be rejected at the database layer. The frontend checkout lock and server-side `create-guest-store-order` launch lock are both still closed, so no customer order could be created through the public checkout.

**Migration source/ledger mismatch:** Live Supabase ledger versions for Phase 6 guest checkout are `20261204191302` (`phase6_guest_store_order_creation`), `20261204191432` (`phase6_fix_guest_order_phone_validation`) and `20261204191716` (`phase6_public_order_rpc_wrapper`); repository files currently use the different prefixes `20261205010000`, `20261205011000` and `20261205012000`. The Owner/Admin source also consolidates two live ledger entries (`20261204194902`, `20261204195021`) into one differently versioned file `20261205030000`. Do not run `supabase db push` or reapply/rename these migrations blindly. Reconcile the exact historical source files and versions first, then add a new forward-only migration for the phone regex correction.

**Read-only verification:** The corrected Edge Function/client validation, current live SQL function and repository migration source were compared. A rollback-only guest-order attempt failed at the SQL phone check; the transaction rolled back. Post-test counts are zero for synthetic Auth users, synthetic businesses, orders, order items and payment evidence. No live database change was made.

**Supabase issue review:** Security, performance and health checks completed. Current warnings include leaked-password protection disabled, 19 authenticated SECURITY DEFINER function warnings, one duplicate index on `public.offers`, and six multiple-permissive-policy findings. The new private order/evidence tables and Admin inspection RPCs were not identified as findings. Do not change unrelated existing policies/functions as part of this fix.

**Next authorized work required:** Reconcile Phase 6 migration history in GitHub, create a new forward-only SQL migration using the correct phone pattern, apply it only after source/ledger alignment, and rerun the complete guest-order rollback-only test matrix. Keep checkout locked until that and private-proof end-to-end verification pass.


## Phase 6 migration source/ledger reconciliation — 5 December 2026

- [x] Read the live Supabase migration ledger and repository migration tree; scoped reconciliation to Phase 6 only. The project has known historical baseline differences outside this phase; those older files/versions were not changed.
- [x] Read the exact SQL statements stored in supabase_migrations.schema_migrations for all ten Phase 6 entries and compare them byte-for-byte with the existing repository SQL. All ten contents matched exactly; the defect is the migration filename/version mapping, not missing SQL.
- [x] Restored the nine previously shifted Phase 6 migration files to the exact live ledger version prefixes:
  - 20261204191302_phase6_guest_store_order_creation.sql
  - 20261204191432_phase6_fix_guest_order_phone_validation.sql
  - 20261204191716_phase6_public_order_rpc_wrapper.sql
  - 20261204193433_phase6_store_payment_proof_pipeline.sql
  - 20261204193533_phase6_store_payment_proof_rpc_grants.sql
  - 20261204193831_phase6_store_payment_evidence_retention.sql
  - 20261204193934_phase6_schedule_store_payment_evidence_cleanup.sql
  - 20261204194018_phase6_cleanup_orphan_payment_proof_uploads.sql
  - 20261204194902_phase6_owner_orders_admin_readonly.sql
  - 20261204195021_phase6_owner_orders_admin_readonly.sql
- [x] The two Owner/Admin migration ledger entries contain identical SQL; both exact applied versions are represented separately in the repository.
- [x] The original settings migration 20261204185326_phase6_store_settings_and_cod_configuration.sql was already correctly versioned.
- [x] No historical migration was re-run, no supabase_migrations ledger row was modified, and no production schema/data changed during reconciliation.
- [ ] CI for the reconciliation commit and the follow-up forward-only phone-regex migration remain pending.
- [ ] Valid Pakistani E.164 guest-order SQL validation remains blocked until the forward-only function correction is applied and verified.
`; the existing table CHECK constraint was already correct and was left unchanged. The Edge Function's own normalization/validation remains aligned.

**Impact:** If the launch lock were opened, standard Pakistani guest checkout submissions would be rejected at the database layer. The frontend checkout lock and server-side `create-guest-store-order` launch lock are both still closed, so no customer order could be created through the public checkout.

**Migration source/ledger reconciliation — resolved:** The ten Phase 6 source files now use the exact versions recorded by the live ledger: 20261204191302, 20261204191432, 20261204191716, 20261204193433, 20261204193533, 20261204193831, 20261204193934, 20261204194018, 20261204194902, and 20261204195021. Each repository SQL file matched the exact applied SQL stored in the corresponding live migration record. The two Owner/Admin entries were identical in the live ledger and are now separately represented. The initial settings migration 20261204185326 was already aligned. This work was source-control-only; no migration was replayed or applied. The repository still intentionally has historical baseline differences outside Phase 6; do not run a broad db push, migration repair, or baseline rewrite as part of this task.

**Read-only verification:** The corrected Edge Function/client validation, current live SQL function and repository migration source were compared. A rollback-only guest-order attempt failed at the SQL phone check; the transaction rolled back. Post-test counts are zero for synthetic Auth users, synthetic businesses, orders, order items and payment evidence. No live database change was made.

**Supabase issue review:** Security, performance and health checks completed. Current warnings include leaked-password protection disabled, 19 authenticated SECURITY DEFINER function warnings, one duplicate index on `public.offers`, and six multiple-permissive-policy findings. The new private order/evidence tables and Admin inspection RPCs were not identified as findings. Do not change unrelated existing policies/functions as part of this fix.

**Next step:** Complete private proof upload/confirmation, image validation/compression, Owner Verify/Reject, cleanup retry and private capability tests. Then verify authenticated Owner/Admin production journeys and provide numbered Owner/Public manual acceptance steps. Keep checkout locked until every automated, security, endpoint and Owner acceptance gate passes.
` (two literal backslashes). PostgreSQL therefore does not match a normal phone such as `+923001234567`. The Edge Function normalizes and validates the same number correctly using `/^[+]923[0-9]{9}$/`, but the database RPC then rejects it with `Invalid checkout details` (SQLSTATE 22023). The DB order phone CHECK constraint expects the normal `+923...` format. The SQL expression should be aligned with the Edge Function using `'^[+]923[0-9]{9}$'` (no backslash escape required).

**Impact:** If the launch lock were opened, standard Pakistani guest checkout submissions would be rejected at the database layer. The frontend checkout lock and server-side `create-guest-store-order` launch lock are both still closed, so no customer order could be created through the public checkout.

**Migration source/ledger mismatch:** Live Supabase ledger versions for Phase 6 guest checkout are `20261204191302` (`phase6_guest_store_order_creation`), `20261204191432` (`phase6_fix_guest_order_phone_validation`) and `20261204191716` (`phase6_public_order_rpc_wrapper`); repository files currently use the different prefixes `20261205010000`, `20261205011000` and `20261205012000`. The Owner/Admin source also consolidates two live ledger entries (`20261204194902`, `20261204195021`) into one differently versioned file `20261205030000`. Do not run `supabase db push` or reapply/rename these migrations blindly. Reconcile the exact historical source files and versions first, then add a new forward-only migration for the phone regex correction.

**Read-only verification:** The corrected Edge Function/client validation, current live SQL function and repository migration source were compared. A rollback-only guest-order attempt failed at the SQL phone check; the transaction rolled back. Post-test counts are zero for synthetic Auth users, synthetic businesses, orders, order items and payment evidence. No live database change was made.

**Supabase issue review:** Security, performance and health checks completed. Current warnings include leaked-password protection disabled, 19 authenticated SECURITY DEFINER function warnings, one duplicate index on `public.offers`, and six multiple-permissive-policy findings. The new private order/evidence tables and Admin inspection RPCs were not identified as findings. Do not change unrelated existing policies/functions as part of this fix.

**Next authorized work required:** Reconcile Phase 6 migration history in GitHub, create a new forward-only SQL migration using the correct phone pattern, apply it only after source/ledger alignment, and rerun the complete guest-order rollback-only test matrix. Keep checkout locked until that and private-proof end-to-end verification pass.


## Phase 6 migration source/ledger reconciliation — 5 December 2026

- [x] Read the live Supabase migration ledger and repository migration tree; scoped reconciliation to Phase 6 only. The project has known historical baseline differences outside this phase; those older files/versions were not changed.
- [x] Read the exact SQL statements stored in supabase_migrations.schema_migrations for all ten Phase 6 entries and compare them byte-for-byte with the existing repository SQL. All ten contents matched exactly; the defect is the migration filename/version mapping, not missing SQL.
- [x] Restored the nine previously shifted Phase 6 migration files to the exact live ledger version prefixes:
  - 20261204191302_phase6_guest_store_order_creation.sql
  - 20261204191432_phase6_fix_guest_order_phone_validation.sql
  - 20261204191716_phase6_public_order_rpc_wrapper.sql
  - 20261204193433_phase6_store_payment_proof_pipeline.sql
  - 20261204193533_phase6_store_payment_proof_rpc_grants.sql
  - 20261204193831_phase6_store_payment_evidence_retention.sql
  - 20261204193934_phase6_schedule_store_payment_evidence_cleanup.sql
  - 20261204194018_phase6_cleanup_orphan_payment_proof_uploads.sql
  - 20261204194902_phase6_owner_orders_admin_readonly.sql
  - 20261204195021_phase6_owner_orders_admin_readonly.sql
- [x] The two Owner/Admin migration ledger entries contain identical SQL; both exact applied versions are represented separately in the repository.
- [x] The original settings migration 20261204185326_phase6_store_settings_and_cod_configuration.sql was already correctly versioned.
- [x] No historical migration was re-run, no supabase_migrations ledger row was modified, and no production schema/data changed during reconciliation.
- [ ] CI for the reconciliation commit and the follow-up forward-only phone-regex migration remain pending.
- [ ] Valid Pakistani E.164 guest-order SQL validation remains blocked until the forward-only function correction is applied and verified.


## Forward-only guest-order phone validation fix — 5 December 2026

- [x] Applied migration `20261205045226_phase6_fix_guest_order_phone_regex` to the existing Supabase project. It replaces only the function body of `private.create_guest_store_order` and changes the phone regex to `^[+]923[0-9]{9}$`.
- [x] Added the exact applied SQL source as `supabase/migrations/20261205045226_phase6_fix_guest_order_phone_regex.sql`; the file is taken from the applied migration ledger statement.
- [x] Verified the live function now contains the corrected expression. Its `SECURITY DEFINER`, empty `search_path`, and execute grants remain unchanged: anon=false, authenticated=false, service_role=true.
- [x] Full rollback-only guest-order test matrix passed after the live migration: valid Pakistani number, server-calculated variant price and immutable line snapshot, idempotent replay, changed-payload conflict, disabled method, malformed phone, unknown product, invalid/missing variant, duplicate lines, COD minimum, configured/unconfigured COD area, delivery fee and unpaid initial states.
- [x] A second rollback-only invalid-input suite passed for malformed phone, unknown product and missing required variant.
- [x] All synthetic records were rolled back. Verified zero synthetic Auth users, businesses, orders, items and payment evidence remain.
- [x] Confirmed `create-guest-store-order` Edge Function remains ACTIVE at version 5 and its server launch lock remains `false`. A production POST smoke test with an empty body returned HTTP 503 and `Guest checkout is not open yet.` as expected; no order was created. The StoreCart frontend launch lock is also `false`.
- [x] Supabase security/performance/health advisor checks completed. Existing warnings remain: leaked-password protection disabled, 19 authenticated SECURITY DEFINER findings, one duplicate Offers index and six multiple-permissive-policy findings. No unrelated warning was changed.
- [x] GitHub Actions CI run 47481087675 passed for exact main commit c26da4d25ce9f8da7e1f63efd36c7dc7d36e6c5d: dependency audit gate, TypeScript, 272 + 69 automated tests, production build and Edge Function type-check. The earlier run 47481065330 was superseded/cancelled when the newer run started; the final exact-commit run passed.
- [x] Cloudflare Pages deployment ebc9f45d-eb12-40bf-b000-c9fbeefd4d8d succeeded for phone-fix source commit aa5991f7b0728fa6f0799d3986524d7534a6882d with canonical alias https://hellosadiqabad.com.
- [x] Cloudflare Pages deployment a62d7d98-9a02-4ff2-ba2d-fb846a8ffb3f succeeded for exact main commit c26da4d25ce9f8da7e1f63efd36c7dc7d36e6c5d with canonical alias https://hellosadiqabad.com.
- [ ] Private proof upload/confirmation, image-signature/compression, Owner Verify/Reject, cleanup retry, private capability, authenticated Owner/Admin browser and Owner manual acceptance remain pending.


## Payment-proof database lifecycle verification — 5 December 2026

- [x] Rollback-only SQL test created a synthetic guest manual-payment order, initiated proof metadata with a 64-character guest-token hash, and verified the object key remained bound to that order/evidence ID with `image/webp` content type and the exact expected size.
- [x] Wrong guest token was rejected; test harness catches the function's not-found response without exposing order details.
- [x] Simulated a consumed, private, single-use upload capability row with matching object key, MIME type, size and workflow metadata, then confirmed proof submission. The order moved to `pending_verification`; repeated confirmation returned the idempotent replay response.
- [x] Authenticated Owner verified the submitted evidence, advanced fulfilment through valid states to completed, and the database assigned the approved 180-day evidence retention deadline.
- [x] Rollback-only cleanup success path claimed expired evidence and removed only its metadata while preserving the verified order payment state.
- [x] All synthetic Auth users, businesses, orders, items, evidence rows and proof capabilities rolled back; post-test counts are zero.
- [ ] **Live R2 integration is still unverified:** the test inserted a synthetic consumed-capability record to exercise database transitions; it did not upload a binary WebP image, inspect a real R2 object, issue an Owner/Admin preview to a browser, or delete a real R2 object. Do not describe the proof workflow as end-to-end passed.
- [ ] Cleanup failure/backoff retry against an actual R2 delete remains pending. A rollback-only test attempt was blocked by the tool safety gate before execution; no production change occurred.


## Production checkout launch-lock smoke test — 5 December 2026

- [x] Called the live `create-guest-store-order` Edge Function with an empty JSON body and the project's public API key through the database HTTP queue. It returned HTTP 503 with `Guest checkout is not open yet.`.
- [x] This verifies the server-side launch lock is enforced before order validation/creation. No order or customer data was submitted.
- [x] Confirmed deployed Edge Function version 5 matches the GitHub `main` source and contains `STORE_CHECKOUT_LAUNCH_ENABLED = false`. The StoreCart frontend also contains `STORE_CHECKOUT_LAUNCH_ENABLED = false`.
- [x] Post-test counts remain zero for synthetic Auth users, businesses, orders, order items, payment evidence and guest proof capabilities.


## Live Cloudflare R2 bucket CRUD smoke test — 5 December 2026

- [x] Confirmed the existing private bucket `sadiqabad-media-private` exists in the configured Cloudflare account (APAC location, Standard storage class). Its managed `r2.dev` endpoint is disabled and it has no custom domains; no public bucket exposure was enabled.
- [x] Confirmed the `store-payment-proof/` prefix contained no existing objects before this isolated smoke test.
- [x] Uploaded a uniquely named synthetic 64-byte WebP test object under `__hello-sadiqabad-phase6-verification/` directly through the Cloudflare R2 API; listed metadata reported exact key, 64-byte size and `image/webp` content type.
- [x] Read the object back and verified its 64-byte body begins with the RIFF/WEBP signature; deleted the same test object and verified a subsequent GET returned 404. No existing object was overwritten or deleted.
- [ ] **Application-level R2 integration remains unverified:** this direct bucket CRUD smoke test did not exercise the Pages media binding, single-use capability consumer, `/api/media/upload`, private preview endpoint, or the payment-proof Edge Function against a real synthetic order.
- [ ] Browser WebP compression/re-encode, authenticated Owner/Admin private preview, payment-proof upload/confirmation and application cleanup retry/backoff remain pending. Keep checkout locked.

- [x] Production `GET https://hellosadiqabad.com/api/media/health` returned HTTP 200 with `storage=ready` and `authorization=ready`. This confirms the live Pages media Worker sees both configured R2 bindings and the expected public Supabase authorization configuration; it does not exercise a capability-scoped object operation.
- [x] Documentation checkpoint commit `2e6f56597f3296217f504c9d00dd231cff6f91c5` passed GitHub CI run `47509034200` (TypeScript, automated tests, production build, Pages Function syntax and Supabase Edge Function type-check). Cloudflare Pages deployment `24414ee2-61f3-49b6-80ce-37f8c7b85755` succeeded for that exact commit; canonical alias remains `https://hellosadiqabad.com`.


## Production media endpoint authorization smoke tests — 5 December 2026

- [x] Production POST without a media capability to `/api/media/upload`, `/api/media/private`, and `/api/media/ops` returned HTTP 401 with the expected missing-capability errors. No capability token was supplied and no R2 object was created.
- [x] Live Supabase Edge Function versions are ACTIVE: `store-payment-proof` v5, `cleanup-expired-store-payment-evidence` v1, and `consume-r2-media-capability` v1. Their deployed `index.ts` sources were compared with GitHub `main` and matched exactly.
- [ ] These negative authorization checks do not replace a valid capability-scoped WebP upload, confirmation, Owner/Admin preview, or cleanup failure/retry test. Those end-to-end steps remain pending; checkout stays locked.
- [x] CI run `47509134106` passed for exact commit `d3ce444bee8f6cf8a7dbec1046eee6d040f8488b`; Pages deployment `84f9eec2-91e8-48fd-83b9-8a944e549bd4` succeeded for that exact commit with canonical alias.


## Live capability-scoped R2 private operations — 5 December 2026

- [x] Created a unique 64-byte synthetic WebP object in the private bucket and inserted short-lived test capability rows containing only SHA-256 token hashes and explicit `phase6_live_r2_capability_test` metadata.
- [x] Production `/api/media/ops` consumed an `inspect_private` capability and returned HTTP 200 with the exact object key, 64-byte size, `image/webp` content type and ETag.
- [x] Replaying the same capability returned HTTP 404 (`Media operation permission is invalid or expired`), confirming one-time consumption through the deployed Supabase capability consumer.
- [x] Production `/api/media/private` consumed a `read_private` capability and returned HTTP 200, `image/webp`, exact `Content-Length: 64`, and `Cache-Control: private, no-store, max-age=0`.
- [x] Production `/api/media/ops` consumed a separate `delete_private` capability and returned HTTP 200; direct R2 GET then returned 404.
- [x] Deleted every synthetic capability row and verified zero remain; listed the verification prefix and confirmed it is empty. No order, business, Owner, guest or customer records were created or changed.
- [ ] Valid `/api/media/upload` binary WebP request through a single-use upload capability, guest proof create/confirm, authenticated Owner/Admin preview, retention cleanup Edge Function retry/backoff, and browser compression remain pending. This live test covers inspect/read/delete only; checkout remains locked.


## Phase 6 — compression and upload guard regression coverage (5 December 2026)

- [x] Added five Node tests for the existing payment-proof image compressor: WebP re-encoding/downscaling, strictly smaller output, unsupported/oversized input rejection, missing canvas context, unavailable `createImageBitmap`, and bitmap cleanup. These are deterministic mocked-browser unit tests; they do not count as a physical-browser/device test.
- [x] Extended production media upload handler tests with five rejection cases: declared byte-count mismatch (before capability consumption), no overwrite of an existing object, capability expected-size mismatch, missing R2 binding (fail-closed), and oversized body (before capability consumption).
- [x] Exact code commit `7c1309d0d80654e35a84e44ba38f00abf8e02b4e` passed GitHub Actions CI run `47511331699`: dependency audit gate, TypeScript, automated tests, production build and Supabase Edge Function type-check.
- [x] Cloudflare Pages deployment `e1c17466-b5d2-4376-b9fd-b7bb9b2ed9d2` succeeded for that exact commit with canonical alias `https://hellosadiqabad.com`.
- [ ] Live binary POST through production `/api/media/upload` with a valid one-time upload capability remains unverified: available connected request tools can send JSON but cannot issue the required raw binary request to the public Pages endpoint. Do not bypass the endpoint or weaken capability validation. The real production inspect/read/delete paths are verified separately.
- [ ] Guest proof create/confirm on a synthetic isolated order, authenticated Owner/Admin preview, real cleanup Edge Function failure/retry/backoff, and physical browser compression/upload remain pending. Keep checkout locked.


## Safe verification checkpoint — 5 December 2026

- [x] Ran a rollback-only synthetic database test for the payment-evidence cleanup failure path. The fixture used a clearly labelled draft business, synthetic order and synthetic evidence row inside one transaction; no real customer/business record was used.
- [x] Forced six cleanup failures through the live database claim/finish functions. Verified retry delays of 2, 4, 8, 16, 24 and 24 hours; a record is not immediately reclaimed before its retry time.
- [x] Verified the 15-minute stale-deleting recovery path by aging the synthetic row 16 minutes and confirming it was reclaimed. This was a database-state test, not an induced failure against a real R2 object or the deployed cleanup Edge Function.
- [x] Rolled back the complete fixture transaction. Follow-up read-only counts confirmed zero matching synthetic business, order and evidence rows remain.
- [x] Live RLS is enabled on private.store_orders, private.store_order_items, private.store_order_payment_evidence and public.r2_media_capabilities. Anonymous direct execute is denied for Owner/Admin order RPCs. Owner list/detail/review/fulfilment RPCs require authenticated execution; Admin list/detail and Admin proof lookup RPCs are service-role-only.
- [x] Reviewed deployed Owner/Admin interfaces and server code. Owner Orders is Owner-role protected; Admin Store Orders is Super-Admin-only, visibly read-only, and exposes no payment/fulfilment mutation controls. Owner/Admin proof preview functions independently verify active role and business/order scope.
- [x] Live Edge Functions store-payment-proof v5, cleanup-expired-store-payment-evidence v1 and admin-store-order-inspection v1 are ACTIVE. Their deployed entrypoint source matches GitHub main byte-for-byte. Admin inspection has verify_jwt=true; cleanup uses its separate private 64-hex Vault token check.
- [x] Reconfirmed frontend and server guest-checkout launch flags are both false; deployed create-guest-store-order v5 matches the current source. Checkout remains locked.
- [ ] Actual R2 deletion failure/retry through the deployed cleanup Edge Function remains unverified. The rollback-only test verifies database retry scheduling/recovery only.
- [ ] Authenticated Owner/Admin production browser workflows and Owner manual acceptance remain pending. No browser session or authenticated test account was used in this verification.
- [ ] Live binary WebP upload remains deferred by Owner instruction; it was not attempted. Do not bypass upload capability checks or unlock checkout.
- No application code, production business/customer/order data, RLS, permissions, Auth settings or storage objects were changed by this checkpoint.

## Owner manual interface acceptance — 5 December 2026

- [x] Owner confirmed: signed in with an Owner account, opened Owner Portal → Store Orders, and verified the page displayed its empty state without an error.
- [x] Owner confirmed: signed in as Super Admin, opened Admin → Finance → Store Orders (Read-only), verified the read-only banner, and confirmed Verify, Reject, Cancel and fulfilment-update controls are absent.
- [ ] This acceptance covers the Owner/Admin page access, empty-state and read-only UI only. It does not verify a real order, binary proof upload, private proof preview, payment review or fulfilment workflow.
- [ ] Live binary WebP upload remains deferred; checkout remains locked. Actual cleanup worker R2 failure/retry and full authenticated order/proof journey remain open.

## Live binary WebP upload verification resumed — 5 December 2026

- [x] Owner explicitly approved resuming live binary WebP upload verification on 5 December 2026. The prior deferral is lifted for testing only; this does not authorize opening guest checkout.
- [x] Re-read the production upload handler, capability consumer, proof Edge Function, and browser image compressor from current `main`. The upload handler checks image MIME/signature, enforces a 10 MiB request ceiling, consumes the single-use capability, matches content type and exact expected byte count, refuses overwrites, and writes only to the capability-selected R2 bucket. The payment-proof browser path re-encodes to WebP and blocks when output is not smaller than the original.
- [x] Existing GitHub CI run `47554190860` passed for exact main commit `01c7bc5d8b996b3f338404304fc485cef4fbef47`; both build and Edge Function jobs succeeded. Exact Cloudflare Pages deployment `8fa78be1-74a3-4f9d-862d-7d0edc3a6cb4` succeeded for that commit with canonical alias `https://hellosadiqabad.com`.
- [x] Verified deployed Supabase Edge Functions `store-payment-proof` v5 and `cleanup-expired-store-payment-evidence` v1 are ACTIVE and match current `main`; `consume-r2-media-capability` v1 is ACTIVE and its source also matches current `main` byte-for-byte.
- [ ] **Live binary POST remains blocked in this session:** available connected tools can call the Cloudflare API and Supabase SQL/Edge Function management, but do not provide an arbitrary raw-binary HTTP client to the public Pages endpoint or an authenticated browser session. The binary POST to `/api/media/upload` was not attempted through a bypass, no temporary test endpoint was deployed, and no capability token or test record was created.
- [ ] Physical-browser image compression and valid one-time-capability upload through the deployed Pages handler remain pending. This requires a controlled browser/raw-binary test path; do not expose a capability token in chat, bypass the upload handler, or weaken authorization.
- [x] Both frontend and server guest-checkout launch locks remain false. Checkout stays closed until every Phase 6 gate passes.


## Temporary Super Admin private WebP upload harness — 5 December 2026

- [x] Owner approved a temporary, Super-Admin-only browser test screen so the production Pages binary upload handler can be exercised without opening guest checkout.
- [x] Added a narrowly scoped action to the existing JWT-verified Admin site-media capability issuer. The test action requires an active `super_admin` result from the canonical `my_permissions` RPC; staff permissions are not sufficient.
- [x] Test capabilities are private-bucket only and scoped to `phase6-upload-test/{super_admin_user_id}/{uuid}.webp`; server-side cleanup refuses keys outside the caller's own exact test prefix. Upload, inspect and delete each use independent five-minute single-use capabilities.
- [x] Browser test re-encodes the selected image to WebP, blocks non-smaller output, uploads the binary through the production `/api/media/upload` handler, checks exact private object key/size/MIME through `/api/media/ops`, then deletes the object. A page-hide best-effort cleanup and an explicit cleanup retry are provided.
- [ ] GitHub CI, deployed function source, Pages deployment and Owner's browser run remain pending until this commit is validated.
- [ ] Owner must run the test once in a real Super Admin browser session and confirm the PASS message. This is upload-path acceptance only; guest order proof confirmation, Owner/Admin proof preview, cleanup worker failure/retry and remaining Phase 6 gates are still separate.
- Checkout frontend/server launch flags remain false. Do not enable checkout or start the four-business paid-plan test until all Phase 6 gates are complete.


### Temporary Phase 6 upload harness — CI and deployment checkpoint — 5 December 2026

- [x] GitHub CI run `47555595965` passed for main commit `4e4001a15a2e8de18c378148fa7b89624981b98d`: TypeScript, all automated tests, production build and Edge Function type-check succeeded.
- [x] Supabase `create-admin-site-media-upload` deployed as ACTIVE version 3 with `verify_jwt=true`; deployed `index.ts` and the new scoped-key helper match current GitHub `main` byte-for-byte.
- [x] Cloudflare Pages deployment `65f7582d-d6a3-49fd-ac5e-e9a38a434271` succeeded for exact main commit `4e4001a15a2e8de18c378148fa7b89624981b98d`, with canonical alias `https://hellosadiqabad.com`.
- [x] Reconfirmed frontend and server guest-checkout launch flags remain false.
- [ ] No production browser binary upload has yet been performed in this session. Owner's browser run is still required; do not mark live upload as passed until Owner confirms the PASS screen and successful cleanup.
- Temporary test UI and server action must be removed after Owner confirms successful test. Checkout and the four-business paid-plan test remain on hold until all Phase 6 gates pass.


## Owner-confirmed temporary upload test and harness removal — 5 December 2026

- [x] Owner shared the production Super Admin browser screenshot showing the explicit PASS result: WebP compression, production capability upload, private R2 metadata verification and temporary object deletion all succeeded. Screenshot showed original 2,496.6 KB and compressed WebP 71.0 KB.
- [x] Owner explicitly confirmed all manual tests passed. Record this as accepted for the isolated browser upload/verify/delete path only.
- [x] Removed the temporary Admin navigation item, lazy route/component, test-only server actions, scoped test-key helper and its dedicated test file. The existing Admin site-media upload action remains restricted to its original purpose and authorization flow.
- [ ] Verify removal CI, exact Pages deployment, and deployed Supabase function source. Checkout remains locked; the upload harness acceptance does not complete the guest checkout/payment proof workflow.


### Temporary upload harness retirement — verified — 5 December 2026

- [x] Removal commit `fb5ae727e53195109e1684c103412bba5fecc7bc` passed GitHub CI run `47556209536`: TypeScript, automated tests, production build, Pages Function syntax and Supabase Edge Function type-check all passed.
- [x] Exact-commit Cloudflare Pages deployment `042489ad-709d-41e1-9f9e-01d86316c0b2` succeeded and carries canonical alias `https://hellosadiqabad.com`.
- [x] Supabase `create-admin-site-media-upload` is ACTIVE v4, `verify_jwt=true`; deployed entrypoint matches main byte-for-byte and contains no temporary Phase 6 test action/helper import.
- [x] Temporary Admin tab, route/component, helper and dedicated tests are removed. Existing Admin site-media upload flow remains.
- [x] Owner's manual browser upload/verify/delete acceptance recorded above. Checkout remains locked.


## Deployed cleanup worker — synthetic real-R2 deletion test — 5 December 2026

- [x] Created one clearly labelled synthetic draft business, synthetic order, synthetic submitted evidence row and a unique 64-byte WebP object in the existing private R2 bucket. No real Owner, business, customer or order data was used.
- [x] Invoked the deployed `cleanup-expired-store-payment-evidence` Edge Function through the same private Vault-token-authenticated pg_net route used by the scheduled job. Function returned HTTP 200: `claimed=1, deleted=1, retry_scheduled=0`.
- [x] Verified Cloudflare R2 GET for the exact synthetic object returned 404 after worker execution.
- [x] Removed the exact synthetic evidence/order/draft business and its test capability row. Follow-up counts are zero for all four fixture types.
- [x] Cleanup Edge Function is ACTIVE v1 and its deployed entrypoint matches current main byte-for-byte. Existing daily cron remains active at 02:00 UTC.
- [ ] This verifies actual deployed worker → capability issuance → production Pages private-R2 delete → DB completion success path. It does **not** verify a forced R2 deletion failure through the worker; retry/backoff remains proven only at the database function level (2/4/8/16/24/24-hour schedule and stale-deleting recovery).
- [ ] Authenticated Owner proof-preview/review and Admin read-only inspection browser journeys remain pending; no authenticated Owner browser session was available here. Checkout remains locked.


## Test Business Awais — Owner/Admin browser acceptance fixtures — 6 December 2026

- [x] Owner explicitly authorized using the existing `Test Business Awais` and its active Owner account for this controlled test. Business status, plan, ownership, public listing fields and Owner account were left unchanged.
- [x] Verified the business is published, on its existing Basic plan, linked to an active Owner profile, and has no existing product rows or store orders before test setup.
- [x] Added one clearly labelled synthetic product fixture with `is_active=false` and `deleted_at` set, so it cannot appear as a public product. It exists only to satisfy the immutable order-item product FK and will be removed during fixture cleanup.
- [x] Created two synthetic bank-transfer orders, each with one synthetic order-item snapshot, fake customer details and a distinct TEST order number: `QA-PH6-AWAIS-VERIFY-20261205` and `QA-PH6-AWAIS-REJECT-20261205`.
- [x] Uploaded two valid 58-byte WebP test images to the existing private R2 bucket under exact order/evidence-scoped keys. R2 GET confirmed both objects exist. Evidence rows are submitted/pending-verification and contain synthetic transaction references only.
- [ ] Owner browser acceptance pending: open Owner Portal → Store Orders as the Owner of Test Business Awais; view both private screenshots; Verify the VERIFY order; Reject the REJECT order with a reason; advance the verified order through accepted → processing → ready → out_for_delivery → completed; cancel the rejected test order only if the UI offers the valid pending→cancelled transition.
- [x] Super Admin browser acceptance: Owner confirmed all Admin → Finance → Store Orders (Read-only) tests passed, including both private screenshot previews; the read-only interface exposes no payment/fulfilment mutation controls. Admin acceptance does not imply Owner-side payment or fulfilment acceptance.
- [ ] After Owner acceptance, re-open the Admin read-only view to confirm updated statuses. Then remove only the two exact synthetic evidence/order/item rows, the exact inactive synthetic product, and the two exact private R2 objects; verify zero fixture leftovers. Do not delete or change the Test Business Awais business, its plan, Owner account or existing data.
- [ ] This fixture setup does not exercise guest checkout/order creation or the actual guest proof upload endpoint because both checkout launch locks remain false. It specifically enables authenticated Owner/Admin order review and private screenshot preview acceptance.


## Private payment proof preview method fix — 6 December 2026

- [x] Owner screenshot confirmed Admin read-only order detail loaded, but clicking View private screenshot returned a generic preview failure.
- [x] Traced the exact request contract: Cloudflare Pages `/api/media/private` explicitly permits the capability-protected private read on **POST**; GET deliberately returns HTTP 401. Other existing private-media preview callers also use POST.
- [x] Fixed the shared `fetchPrivateStoreProofObjectUrl` helper to POST the one-time `X-Media-Capability` header. Both Owner and Admin preview flows share this helper; no RLS, capability scope, bucket visibility, or read-only permissions were changed.
- [x] Added automated tests asserting POST + capability header + WebP blob URL and rejection of a non-success response.
- [x] Exact-main CI passed for app fix commit `fc9658f4bcf6dbfdb7538f0c597d3debde6625a0`; matching Cloudflare Pages production deployment `cbee8bfc-aee7-44b7-af18-8d8c7ffb948f` succeeded with canonical alias.\n- [x] Owner confirmed Admin read-only preview retest passed for both synthetic proof screenshots.\n- [ ] Owner-side preview, Verify/Reject and fulfilment workflow remains pending. Synthetic fixtures remain isolated until that acceptance and subsequent cleanup.
- Checkout frontend/server launch flags remain false.


## Owner manual cash-order and business-management guardrails — 6 December 2026

- [x] Owner manual cash orders are a separate Owner operation; they do not enable guest checkout.
- [x] New Owner manual orders start Cash Due. Server rejects marking cash received during creation; the existing cash-receipt action requires completed fulfilment.
- [x] Owner edit/archive RPCs are restricted to owner_manual orders. Guest-submitted orders cannot be edited/archived through these RPCs.
- [x] Manual order edit/archive remains locked after evidence submission/review, cash receipt or fulfilment progress. Archive is soft and audit/evidence history is preserved.
- [x] Owner Customer Book and Expense Register are private business-scoped modules; they do not alter guest checkout gates.
- Active dashboard plan: docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md.


- Owner Dashboard/Customer/Expenses/manual-order code is deployed, but its new Owner manual acceptance is separate from Phase 6 guest checkout gates and remains pending.

## Deployed cleanup worker failure/retry integration — 6 December 2026

- [x] Added a temporary, service-role-only, exact-evidence-ID QA claim RPC. It required the linked order number and transaction reference to begin `QA-PH6-CLEANUP-`, required the exact order/business/evidence-derived private R2 object key, and only claimed due retention or due-retry states. No ordinary evidence could be selected by this helper.
- [x] Added temporary failure injection in the existing private media operations endpoint. It was activated only by a short-lived capability issued by the authenticated cleanup worker with the explicit QA marker and exact matching business/order/evidence object key. Ordinary media requests and the normal cleanup queue were unchanged.
- [x] Deployed cleanup Edge Function v3 and production Pages media endpoint. A synthetic QA order, customer and submitted evidence row were created only under Test Business Awais; a small synthetic private WebP object was placed under its exact evidence key.
- [x] First deployed worker invocation returned HTTP 200 with `claimed=1, deleted=0, retry_scheduled=1`. The exact evidence row moved to `delete_retry` with one delete attempt and a scheduled backoff. This verifies the deployed worker handled the media endpoint's controlled 503 failure and persisted retry state.
- [x] For immediate test completion only, the exact QA row's `next_delete_at` was moved to now. The second deployed worker invocation returned HTTP 200 with `claimed=1, deleted=1, retry_scheduled=0`; the actual private R2 object was deleted through the normal single-use capability and media operations path.
- [x] Removed the exact synthetic QA order, customer and evidence. Verified zero QA orders, evidence rows, customer rows, temporary helper functions and exact R2 object prefix contents. The system audit event recording evidence deletion was preserved. Test Business Awais remained unchanged.
- [x] Removed the temporary QA branch from the deployed cleanup Edge Function (now ACTIVE v4) and the temporary failure-injection branch from the media endpoint. Added forward-only migration `20261206110350_phase6_remove_qa_cleanup_claim`; its source filename matches the live migration ledger. The original temporary-helper migration remains in history, followed by its explicit removal migration.
- [x] Normal authenticated cleanup-worker smoke after removing the QA path returned HTTP 200 with `claimed=0, deleted=0, retry_scheduled=0`. The daily 02:00 UTC cron remains active.
- [x] Final cleanup code commit `4990994d0ba750ef7ff8805cab356069543884f9` passed GitHub CI run `47641764233` (TypeScript, automated tests, production build, Pages Function syntax and Edge Function checks). Exact-commit Pages deployment `6e264ab6-72c5-487a-9aba-75215c15c414` succeeded with canonical alias `https://hellosadiqabad.com`.
- [ ] Guest checkout remains locked. This test closes the deployed cleanup worker failure/retry integration gate only; final Phase 6 launch-gate review and explicit launch approval are still required.

## Public cache/session reliability — Owner browser acceptance — 6 December 2026

- [x] Owner explicitly confirmed all manual tests passed for the previously affected public routes: Homepage, Search and SDK Jobs. This closes the requested browser acceptance for the public expired-session/cache reliability fix.
- [x] The earlier test instructions specifically required testing without clearing browser cache first; Owner's "All test pass" confirmation is recorded against that public-route acceptance.
- [ ] Separate authenticated Owner/Admin portal regression and installed PWA/mobile update acceptance are not implied by this confirmation and remain separate only if required by the relevant release checklist.
- [x] Public cache/session code commit `c1e43e668279962d77edc04356a86ecebea9f073`, CI run `47640016600`, and exact Pages deployment `42cef916-468d-4e04-9141-5ad6bce25a5f` remain the implementation evidence.

## Final gate audit — 6 December 2026

- [x] Owner confirmed the public cache/session reliability browser tests passed for Homepage, Search and SDK Jobs on the previously affected browser without clearing cache first. This acceptance is recorded separately above.
- [x] Owner Orders UI and Admin read-only acceptance, including desktop/mobile behavior, proof preview, Verify/Reject, fulfilment progression and updated read-only statuses, is recorded as passed in the latest Owner acceptance sections. Exact synthetic fixtures and their private R2 objects were removed; subsequent live DB checks found zero QA order/evidence/item rows and zero active R2 media capabilities.
- [x] Deployed cleanup worker failure/retry integration is verified: controlled failure scheduled retry, second invocation deleted the synthetic private R2 object, temporary QA code/RPC were removed, cleanup Edge Function is ACTIVE v4 and deployed source matches GitHub main. Daily cleanup cron remains active at 02:00 UTC; live evidence queue currently has zero rows.
- [x] Current deployed Edge Functions match GitHub main byte-for-byte: `create-guest-store-order` ACTIVE v5, `store-payment-proof` ACTIVE v5, and `cleanup-expired-store-payment-evidence` ACTIVE v4. The guest-order and payment-proof functions retain their current unauthenticated invocation configuration with their own server-side input/token protections; no secrets are exposed.
- [x] Both checkout launch locks remain false in current frontend and deployed server source. A live server smoke request returned HTTP 503 with `Guest checkout is not open yet.`; no order was created.
- [x] Exact main documentation commit `bd800a24ce28e408c5ca6aa9b185f672b12c296c` passed GitHub CI run `47657511655` (TypeScript, automated tests, production build, Pages Function syntax and Supabase Edge Function type-check). Exact-commit Pages deployment `15a24b53-dcd2-4e35-b051-f5d2e5a096e3` succeeded with canonical alias `https://hellosadiqabad.com`.
- [ ] **One launch-critical end-to-end gate remains:** exercise the actual guest order creation → guest-token-bound payment proof initiation → compressed WebP upload through the production media capability endpoint → proof confirmation/replay protection → Owner review using a newly created synthetic QA order. Existing rollback-only DB lifecycle tests and isolated Super Admin upload harness do not, by themselves, prove this entire guest-facing path as one live journey.
- [ ] Do not unlock guest checkout, activate paid plans/subscriptions or announce launch until the remaining synthetic guest-facing journey is verified and the Owner gives separate explicit production-launch approval.

## 2026-12-06 — Controlled Super Admin QA harness (manual acceptance pending)
- GitHub CI run `47681469111` passed for code commit `5f6ef5de97f9f78083a3b96c9a5cb8ee453c7e1b`; includes TypeScript, Edge Function type-check, automated tests (including four Phase 6 QA regression tests), and production build.
- Anonymous RLS verification returned zero visible QA product/payment-method rows. Execute privileges verified: anon/authenticated cannot execute either QA wrapper; service_role can.
- Live DB state: one inactive QA product, one disabled fake bank-transfer method, zero QA orders and zero payment-evidence rows.
- Cloudflare Pages production deployment `b9533d6f-ba7e-4341-a5a7-6c29ec16def6` succeeded for the same code commit.

### Implemented and verified
- Added temporary Super Admin-only screen at `/admin/phase6-qa`. It creates one synthetic PKR 1 bank-transfer guest order for the existing `Test Business Awais` fixture and keeps the guest access token in page memory only.
- The public frontend checkout lock remains `false`; the server-side `STORE_CHECKOUT_LAUNCH_ENABLED` constant also remains `false`. The QA path is a separate request mode and requires a valid authenticated, active `super_admin` profile. It is restricted server-side to the exact test business/product and has a per-admin rate limit.
- Added inactive QA product and disabled fake bank-transfer method. Product is inactive and payment method is disabled outside the QA transaction. The SQL wrapper temporarily enables both only within the same transaction while calling the existing `private.create_guest_store_order`; other sessions cannot see those temporary states.
- The QA helper was exercised in a rollback-only transaction. It returned a valid synthetic order result, restored product/payment configuration before returning, and rollback left zero QA orders/evidence. No persistent order was created by this check.
- Browser QA screen reuses the existing `compressImageFile` WebP re-encode/size guard, guest proof upload capability, media upload endpoint, and confirmation RPC. It confirms the proof twice and expects the second confirmation to be a replay.
- Supabase migration history: `20261206174120_phase6_guest_checkout_qa_harness`, `20261206174300_phase6_fix_qa_product_visibility_guard`.
- `create-guest-store-order` is ACTIVE v6; deployed source matches GitHub main. The Edge Function still has `verify_jwt=false` as before, but the QA mode independently validates the Bearer JWT and active Super Admin role. Public checkout remains locked.
- GitHub CI run `47681469111` passed for code commit `5f6ef5de97f9f78083a3b96c9a5cb8ee453c7e1b`.
- Cloudflare Pages production deployment `b9533d6f-ba7e-4341-a5a7-6c29ec16def6` succeeded for the same commit.

### Manual acceptance still pending
1. Super Admin opens `/admin/phase6-qa`, creates the synthetic guest order, chooses a harmless test screenshot, and runs compression/upload/confirmation. Expected: proof status `pending_verification`, compressed WebP smaller than original, replay protection PASS.
2. [x] Owner opened the private proof preview, verified payment, and completed the fulfilment workflow.
3. [x] Existing Admin read-only order inspection was previously accepted; no QA write controls were added.
4. [x] Owner explicitly confirmed all manual tests passed.

### Cleanup plan — required after manual review
1. Use the existing payment-evidence cleanup worker/capability path to delete the exact QA R2 object; verify the object is absent.
2. Delete only the QA evidence row, its order items, and the exact QA order (customer marker `QA PH6 Synthetic Guest`, business `Test Business Awais`); retain audit logs.
3. Delete the inactive QA product and disabled fake payment method.
4. Remove the temporary QA RPCs with a forward-only migration.
5. Remove the temporary Edge Function QA branch, API helper, Admin QA component, nav item and route.
6. [x] Both public checkout locks remain closed; zero QA DB/R2 leftovers were verified; retirement CI and exact deployment passed.

**Resolved 6 December 2026:** Super Admin browser invocation, actual private R2 upload/read/delete, Owner preview/review/verification/fulfilment, and user manual acceptance all passed. No production checkout launch is authorized.


## Phase 6 — live guest checkout/payment-proof acceptance and QA retirement — 6 December 2026

### Owner-confirmed end-to-end acceptance
- [x] Owner explicitly confirmed all manual tests passed: Super Admin synthetic guest order creation; guest-token-bound payment-proof upload; WebP compression; proof confirmation; duplicate-confirmation replay protection; Owner private preview; Owner payment verification; and fulfilment completion.
- [x] Evidence ID `c6729be0-db6f-437a-b3b4-a9694c26ff86` was checked in the live database. Its status was `verified`; linked guest order `HS-261206-03311E00` was PKR 1, payment `verified`, fulfilment `completed`. Uploaded proof was `image/webp`, 44,278 bytes.
- [x] Owner reported `Replay protection: PASS` and `PASS: WebP upload, proof confirmation aur duplicate-confirmation replay protection verify ho gayi.` This closes the previously outstanding full guest-facing end-to-end gate.

### Exact QA cleanup — verified
- [x] Marked only the exact synthetic evidence row eligible for immediate retention cleanup; the existing deployed cleanup worker was invoked through the same Vault-authenticated path used by the scheduled job.
- [x] Worker response: HTTP 200, `claimed=1, deleted=1, retry_scheduled=0`. This used the existing single-use delete capability and production private media operations endpoint.
- [x] A fresh one-time private inspect capability against the exact former object key returned HTTP 404, `Private image was not found`; the synthetic R2 WebP object is absent.
- [x] Removed the exact synthetic evidence row, order item, guest order, synthetic customer, inactive QA product, disabled fake bank-transfer method and all capabilities for the exact QA object. Verification returned zero for every corresponding row/capability.
- [x] Retained system audit logs. The existing Test Business Awais record, Owner account, plan, listing and unrelated business data were not changed.

### Temporary QA harness retirement
- [x] Removed the temporary Super Admin QA component, navigation item, Admin route, API helper and dedicated harness test.
- [x] Removed the QA-only branch from `create-guest-store-order`; its normal server launch guard still returns HTTP 503 while `STORE_CHECKOUT_LAUNCH_ENABLED=false`.
- [x] Dropped the service-role-only QA RPC wrappers using forward migration `20261206180222_phase6_remove_guest_checkout_qa_harness`; matching migration source is committed under `supabase/migrations/`.
- [x] Replaced the harness test with `scripts/phase6-qa-retirement.test.mjs`, which protects the closed checkout guard and ensures temporary QA entry points remain absent.
- [x] CI run `47682764071` passed Edge Function type-check, TypeScript, automated tests and production build for main commit `65660c9207dc2013de5c40bba59c155ba2ce2479`.
- [x] `create-guest-store-order` is ACTIVE v7; deployed entrypoint matches GitHub main. Its existing `verify_jwt=false` invocation configuration is unchanged.
- [x] Exact-commit Cloudflare Pages deployment `c982adf4-40ef-4ab1-a966-c4cd8a0116a6` succeeded for commit `65660c9207dc2013de5c40bba59c155ba2ce2479`, with canonical alias `https://hellosadiqabad.com`.
- [x] Live guest-order smoke request after Edge Function v7 returned HTTP 503 `Guest checkout is not open yet.`; no new order was created.

### Final launch gate
- [x] Final read-only launch-gate audit confirms StoreCart frontend and server launch flags remain false; live guest-order endpoint returns HTTP 503 while closed.
- [x] Test Business Awais remains published on its Basic plan; no temporary store settings, delivery areas, payment methods, QA products/orders/evidence/capabilities or QA RPCs remain.
- [x] Guest-order Edge Function v7, payment-proof v5 and cleanup worker v4 are ACTIVE and match GitHub main; daily cleanup cron remains active at 02:00 UTC. No RLS/auth policy or subscription/plan setting was changed during QA retirement.
- [x] Full synthetic guest order → guest-token proof initiation → compressed WebP upload → confirmation/replay protection → Owner preview/review → payment verification → fulfilment completion is accepted.
- [x] Temporary QA data, configuration, private R2 object, capabilities, RPCs and UI/code paths are cleaned.
- [x] Public guest checkout remains locked; no paid-plan/subscription activation or production launch was performed.
- [ ] Final production launch decision and explicit owner approval remain separate. Do not change frontend/server checkout locks or activate paid plans until that separate approval is received.

**This section supersedes the earlier “manual acceptance pending” and “cleanup required” checklist for the 6 December controlled QA harness.**

