## Active increment — Offer poster duplicate-approval protection and replacement recovery — 17 December 2026

- Production trace confirmed the cause of the missing public poster: the Admin Offer decision was submitted twice while the first request was still running. The first request published the object and committed the Offer; the second stale request retried the same object after private cleanup, then the old copy-failure handler consumed a `delete_public` capability against the already-published destination. The audit log and R2 capability records confirm the first DB approval and the later public rollback. The affected poster's private and public delete operations both completed; its original image bytes cannot be reconstructed from the database row alone.
- Admin Moderation Queue now guards each submission with an immediate in-flight ref and disables both Approve/Reject buttons while the decision is running.
- Added private `private.offer_poster_review_locks` with RLS enabled and no client policies/grants. Service-role-only claim/release RPCs serialize each pending Offer poster review; the atomic finalizer requires the active lock and releases it on success. Expired locks allow recovery after an interrupted request.
- `review-business-media` Edge Function v20 is ACTIVE with JWT verification enabled. It rejects an active duplicate lock, treats a completed approval idempotently, detects an existing destination object, and never deletes a potentially shared public object from the copy-failure path.
- Admin → Moderation Queue → Offer Posters now includes already-published posters and offers **Unpublish & allow replacement**. This uses the existing secure media finalizer and removes the old public URL/asset state so an Owner can upload a replacement.
- Owner → Offers → Edit Offer now exposes a replacement-poster picker when the Offer has no public poster. Upload uses the existing mandatory image pipeline: convert to WebP, resize, compress, require the processed file to be smaller than the original and no larger than 5 MB, then submit privately for Admin review. Existing Offer fields are not resubmitted by the separate replacement-poster action.
- Recovery for the affected Offer: Admin unpublishes its broken poster from the Offer Posters tab; Owner edits that Offer and submits the original image again; Admin approves the replacement in the standalone Offer Posters queue. Do not delete the Offer or any historical media/database records.
- Live migration ledger version: `20261217082538` (`20261217082538_offer_poster_review_lock.sql`). The lock table has RLS enabled, zero client policies, anon/authenticated SELECT=false and service_role SELECT=true. Both lock RPCs are service-role-only. Security advisor showed only the expected INFO notice for a private RLS table with no policies; no new authenticated SECURITY DEFINER exposure.
- Supabase `review-business-media` v20 ACTIVE; `verify_jwt=true`.
- GitHub main latest commit: `7af6150da6cc3b50d1bbea128f8fdf508ae648b4`. CI #3185 passed: 368 TSX tests + 132 Node tests (500 total), TypeScript, dependency gate, production build and Edge Function checks.
- Cloudflare Pages production deployment `fe6e9424-e27b-409f-b4d5-48e7f55e1178` is ACTIVE for the exact commit; `hellosadiqabad.com` remains an assigned project domain.
- Owner manual acceptance for duplicate-click prevention, public poster display and replacement recovery is pending. Use only clearly labelled `[TEST]` Offers for the new approval tests; no real customer data is required.
- Rollback: first redeploy the previous Edge Function and revert the UI changes; only then drop the lock RPCs/table and restore the previous private finalizer from migration `20261216085516`. Do not remove the lock table while v20 is serving requests.

## Active moderation increment — Offer poster one-decision review and PKT timestamps — 16 December 2026

- Pending `owner_offer` submissions now load the associated private poster asset and show its preview beside the Offer details on the same Admin card.
- Approve/Reject on the pending Offer card processes Offer fields and the attached poster in one action. A service-role-only database RPC applies the submission decision and media status in one transaction; it independently rechecks the actor's moderation permission, business ownership, published status, active plan entitlement, media linkage and exact public URL.
- The Edge Function checks private R2 object bytes, size, MIME and WebP signature before promotion. If the database transaction fails, the public copy is rolled back or queued for cleanup. Rejection keeps the poster private and queues the existing cleanup job. The poster is never publicly linked before the combined approval succeeds.
- The separate Offer Posters tab remains only for standalone poster uploads on already-approved Offers; posters attached to a pending Offer are reviewed on their parent request card and are excluded from the standalone queue.
- Moderation cards now show server-created date and time (seconds included) in PKT across Submissions & Claims, Pending Reviews, standalone Offer Posters, and Business Field Approval submissions/media.
- Applied live migrations: `20261216085118`, `20261216085135`, `20261216085516`. Supabase `review-business-media` is ACTIVE v18. Live grants confirm only service_role can execute the combined RPC; authenticated/anon cannot.
- Owner-facing success message now clarifies that Offer fields and the attached poster share one Admin decision. Regression tests added. GitHub CI #3178 (`49759863493`) passed TypeScript, 498 automated tests (366 TSX + 132 Node), dependency gate, production build and Edge Function checks for exact source commit `820e6d8261aff8700604c2a2a8157be6ee37b5d0`. Cloudflare Pages deployment `f364ec2f-338d-4142-bcec-24ed2699e796` succeeded for that exact commit and assigned `https://hellosadiqabad.com`. Owner manual acceptance for this increment is pending.

## Owner-confirmed implementation — Orders hidden and Product WhatsApp CTA fix — 16 December 2026

- [x] Owner confirmed all manual tests for Owner Public Profile self-service removal passed.
- [x] Removed the Owner-facing Orders navigation item and page route. Legacy `/owner/orders` now redirects authenticated Owners to `/owner`; the Owner Portal no longer exposes the read-only archive.
- [x] Historical order, order-item, Customer Book, payment, notification and audit records remain untouched in the database. No database migration or deletion was performed.
- [x] Diagnosed why the public Product page hid WhatsApp: `hydratePublicBusinessRows()` loaded the business's `plan` row but failed to populate `effective_features`. ProductDetail correctly checks `effective_features.whatsapp`, so the CTA was suppressed even for eligible businesses.
- [x] Corrected public business hydration to resolve the effective plan (including expired Premium fallback to Free) and expose its features/limits to the Product page. Pakistani mobile validation and the plan entitlement gate remain intact; no entitlement bypass.
- [x] Automated tests, TypeScript, production build, dependency gate and Edge Function checks passed in GitHub CI run `49750451532` for exact commit `dab07d544b14acc0d916a6f6c9145c6b040cd419`.
- [x] Cloudflare Pages production deployment `cd9e0c6d-ca2c-466d-bd61-128464a61a19` succeeded for the exact commit; canonical alias `https://hellosadiqabad.com` is assigned.
- [x] Owner manually confirmed all Orders removal and Product WhatsApp CTA tests passed on 16 December 2026.
- Offer poster one-decision moderation and exact PKT timestamps are now the active increment above. Combined Income & Expense register and customer-wise Udhar Book remain pending.

## Owner-confirmed backlog additions and manual acceptance — 16 December 2026

- [x] Owner confirmed that the manual tests for removing Owner Public Profile self-service passed. Record this UI change as owner-accepted; Admin controls and public visitor profile remain.
- [x] Removed the Owner-facing Orders section, navigation entry and page route; `/owner/orders` redirects to `/owner`. All other useful Owner modules remain.
- [x] Owner explicitly instructed that saved order records remain in the database. No order or related history records were deleted or changed.
- [x] Pending Offer request card shows its private poster and offer details; a single Admin decision approves/rejects the Offer and poster through a transactionally finalized service-role RPC. Standalone uploads to already-approved Offers remain in the separate legacy poster queue.
- [x] Moderation submission/media cards show exact server-created date/time in PKT; no client timestamps are used.
- [ ] Existing combined Income & Expense register, customer-wise Udhar Book and missing product WhatsApp CTA diagnosis remain in the backlog as previously recorded.
- Manual acceptance for the Owner Public Profile navigation change is confirmed passed by the Owner on 16 December 2026.

# Owner Portal, Moderation & Product Ordering Simplification Plan

**Owner request:** 9 December 2026  
**Repository:** `samt87804-gif/Hello-Sadiqabad`  
**Branch:** `main` only  
**Status:** Planning and read-only source audit recorded. No application code, database, customer/order data, Auth, RLS, storage or production behavior changed by this planning update.

## 1. Goal

Make the existing Hello Sadiqabad business workflow feel like one simple, connected system:

**Owner creates a complete product → Admin reviews one complete request → approved product appears publicly → customer places an order → order is saved privately for the Owner → customer can open the Owner's WhatsApp with a prepared order message.**

Simplify the Public Business Profile and Owner Portal without removing useful capabilities. Keep advanced functionality available through clear grouping and progressive disclosure rather than exposing every control at once.

## 2. Non-negotiable safeguards

- Preserve the existing per-business product catalogue, product detail URLs, product variants, approved product photos, offers, cart/store checkout, Guest Store Orders, Owner Store Orders, Customer Book and existing notification/finance workflows. Reuse their APIs, RPCs and data where suitable; do not create duplicate systems.
- The Centralized Shopping Marketplace was explicitly cancelled on 8 December 2026. This plan is for buying directly from one business's own product page only. It does not authorize a cross-business catalogue, cart, marketplace or delivery network.
- Never bypass Admin approval for Owner-submitted product, image, offer or correction changes. Public reads must continue to expose approved/published data only.
- Every image path must resize, re-encode and compress before upload; block upload unless the processed image is strictly smaller than the original. Validate actual bytes/MIME/signature server-side.
- Keep pending media private. Reuse the existing single-use upload capability, private R2 storage, moderation/finalization and cleanup lifecycle. Never accept a client-supplied public image URL as proof of approval.
- Preserve Auth, business ownership, server-side authorization, RLS, RPC grants, plan entitlements, rate limits, audit history and privacy. No service-role credentials in the browser.
- Customer/order/payment/evidence data remains private and business-scoped. Do not cache it offline or queue submissions offline.
- Order creation must be server-authoritative, idempotent and online-only. The server rechecks published business, product/variant ownership and current prices/eligibility; never trust client totals.
- WhatsApp redirection happens only after the server confirms the order was saved. Opening WhatsApp only prefills a message; it does not send it. The customer must press Send.
- Payment verification remains separate from order creation and fulfilment. Manual customer payments require both transaction reference and screenshot; submission alone is not verification.
- No destructive data changes, broad refactors, schema changes or entitlement changes without a reviewed phase plan and required explicit approval.

## 3. Current source audit — verified on GitHub main

### 3.1 Public Business Profile and product pages

- The public business profile already contains business identity, verification, hours, contact/actions, location/map, products, offers, services, photos/gallery, videos, reviews, sharing/favourites and other existing capabilities.
- The profile already limits the initial product list and provides View All / Show Less. Product cards link to individual canonical `/product/{slug}` pages.
- The product detail page already displays product photos, bilingual details, variants/prices, business return link, share/copy and a WhatsApp inquiry action when the business's WhatsApp settings and entitlement allow it.
- The current product detail page's purchase interaction is Add to Cart. It does not yet provide the requested single-product Buy Now form and post-order WhatsApp handoff.
- Existing profile navigation and repeated actions have already received several UX refinements. Do not assume the whole profile needs a redesign; first identify any remaining confusing, duplicate or hard-to-find steps.

### 3.2 Owner product editor and photos

- The current product editor submits product details and variants through the existing Owner content request workflow. It has an image URL field.
- Product photo upload is currently a separate Owner Product Photos manager. It uses compressed WebP, private R2 upload capability, a separate media request and separate Admin moderation.
- This separation is the main workflow complexity reported by the Owner: product details and the primary image can become separate approval tasks.
- Product limits are already plan-based and server-enforced. The Owner UI counts active products and pending new-product requests when calculating available capacity.
- The Owner UI calculates capacity using active products plus pending new-product requests, but the live `private.submit_owner_content_request` duplicate guard rejects every second pending new product because all new requests have an empty product ID. The active-product trigger enforces active count only and does not reserve pending capacity. Phase 1 must correct the server-side guard and add concurrency-safe reservations; do not rely on the React counter.

### 3.3 Admin Moderation Queue

- The current Moderation Queue has separate tabs/filters for submissions, reviews and offer posters.
- Owner products/services/offers share a filter group; corrections, claims, plan upgrades, free trials, reports and broken-image reports have other filters.
- Product photo approvals are handled through a separate media review flow; offer posters also have a separate tab.
- New business registration is currently routed to the dedicated Business Field Review flow.
- Existing card actions call different secure review functions/RPCs. Some decisions (payment verification, trial eligibility, business field review, reviews and media promotion) have special validation and must not be replaced by a generic unrestricted approve action.

### 3.4 Existing order infrastructure

- Product detail already supports Add to Cart; a cart is limited to one business and up to 30 different product/variant lines.
- Phase 6 Guest Store Order creation already stores private order and item records, snapshots product/variant names and prices, validates business/area/payment method and uses an idempotency key.
- Owner Store Orders already has business-scoped listing/detail and order operations. Existing order insertion also feeds the private Customer Book synchronization.
- Existing checkout supports customer name, Pakistani phone, delivery address, area, payment method and optional delivery instructions. Existing payment/evidence verification and fulfilment safeguards remain authoritative.
- Therefore Buy Now should reuse the existing single-business order backend and Owner order views, not create a new orders table or parallel WhatsApp-only order store.

## 4. Target workflows

### Workstream A — Public Business Profile: simplify without removing useful information

1. Keep the existing canonical business route, bilingual content, SEO, structured data, map, contact actions, offers, product catalogue, services, gallery, videos and reviews.
2. Review the page as a real visitor journey on mobile and desktop: first glance → find a product/service → understand details → contact or order.
3. Keep primary actions obvious and avoid duplicate Call/WhatsApp/Directions/Share controls. Secondary information remains available through clear section navigation and progressive disclosure.
4. Ensure product cards clearly open the product detail page; product detail clearly distinguishes Buy Now from Add to Cart and inquiry.
5. Do not hide important verified business facts or make unsupported availability, delivery, price, stock or service claims.
6. Record each discovered confusing step with the actual page/control and a proposed before/after. Do not redesign based only on assumption.

**Acceptance:** a visitor can find the relevant section, open a product, understand its price/variant and reach the correct action without duplicate or ambiguous CTAs; English/Urdu RTL and mobile/desktop remain usable.

### Workstream B — One complete Owner Product submission, including its image

1. Put the primary product image picker directly inside the Add/Edit Product form. Owner chooses the image while entering product details; no separate detour to another screen is needed for the primary image.
2. Show an immediate local preview, replace/remove controls, clear upload progress and a simple compression/validation error.
3. Process the selected image before upload: allow only supported raster formats; resize/re-encode to the established WebP limits; enforce size/dimension limits; block if output is not strictly smaller.
4. Upload the processed bytes to private R2 through the existing single-use capability. The resulting private media reference is attached to the same product submission; it is not publicly readable yet.
5. Submit one complete `owner_product` request containing the product fields, variants, price/SEO fields and primary-image reference. Do not create a second Admin approval task for that primary image.
6. Owner sees one product request card/status: Pending, Approved or Rejected, with the product name and image thumbnail. If rejected, show the Admin note and a simple Edit & Resubmit action.
7. Admin approval validates the complete request and private image bytes, then atomically creates/updates the product and promotes its primary image. Public product/profile/sitemap reads see it only after the full approval succeeds.
8. Rejection, abandoned uploads and failed finalization must safely clean up private media or enter a retryable cleanup queue. Never leave a publicly accessible orphan image.
9. Existing additional-photo limits and moderation remain compatible. The first increment should bundle the primary image only; any additional gallery-photo bundling must be explicitly scoped and must not silently remove plan limits.

**Multiple pending products:** allow Owners to submit more than one independent new product request without waiting for the previous request to be approved, as long as plan capacity allows. Reserve capacity server-side across active products and all pending new-product requests to prevent oversubscription. A pending edit to an existing product should be serialized per product (or detect conflicts) so two edits cannot overwrite each other. Use idempotency for retries; do not block the entire catalogue because one request is pending.

**Acceptance:** create two separate product requests with distinct images before either is approved; both appear independently in Owner status and Admin inbox; approving one publishes only that product and its image; rejecting the other leaves no public image; plan limits and duplicate protection still hold.

### Workstream C — Unified Admin Request Inbox with complete cards

1. Introduce one clear **All Requests** inbox/count so Admin can see every pending work item in one place.
2. Aggregate existing request sources in the UI rather than merging unrelated tables or weakening their RLS. Include, where applicable: new business applications, Owner product/service/offer requests, product images, offer posters, business corrections/phone suggestions, claims, reports/broken images, review moderation, plan/payment requests and Premium trial requests.
3. Each card must identify request type, business, Owner/reporter where authorized, submitted date, current status, full submitted details and current-versus-proposed values where relevant.
4. Product cards show the entire product payload plus primary image preview, variants and price. The Admin should be able to approve/reject the complete product in one decision; the image is included in that same decision.
5. Offer cards show title, dates, terms, discount, linked products and available poster context. Correction cards show current → proposed values. Reports show the report and relevant public record. Private data is shown only to authorized Admins.
6. Use simple filters/search (All, Products, Offers, Corrections, Media, Reports, Reviews, Accounts/Payments) and clear counts. Filters must not hide pending work from the All view.
7. Use one card layout and consistent action placement, but route decisions to each existing type-specific secure RPC/Edge Function. Do not create a generic client-side status update.
8. A single Approve/Reject action is appropriate for a complete product, offer or ordinary correction request. Preserve extra confirmation/evidence steps where required: payment must be verified against actual receiving account and required evidence; new business review must retain its required field/security checks; free trial eligibility must be checked; product media must be validated and promoted server-side; review decisions remain their own moderation action.
9. Show a success result only after the server action succeeds. Refresh the inbox and keep an auditable decision note/actor/timestamp.
10. Dedicated detail screens may remain for complex reviews, but the inbox card must expose the full summary and a direct action/open-review route; no request should become undiscoverable because it lives in a separate tab.

**Acceptance:** Admin can see every pending request in All Requests; each type has a complete, understandable card; product + primary image approve/reject together; filters/counts work; all existing specialized permission and validation checks remain intact.

### Workstream D — Product page Buy Now → saved order → WhatsApp handoff

1. Add a clear **BUY NOW** action on the existing canonical product detail page. Keep Add to Cart as a separate optional action; do not replace the existing cart.
2. Buy Now opens a focused, bilingual checkout form for one selected product/variant and quantity. Collect the existing checkout-required customer details: name, Pakistani mobile, delivery address, delivery area, available payment method and optional delivery instructions. Clearly explain any required field.
3. Show a server-verifiable order summary: product/variant, quantity, current price, delivery fee if applicable and total. The server recalculates and validates all amounts; client values are display-only.
4. Include a concise privacy notice and explicit confirmation that the customer's submitted order/contact details will be stored for this business and placed into a prefilled WhatsApp message. Do not silently send messages or expose order data publicly.
5. Submit to the existing secure Guest Store Order creation path with a fresh idempotency key. Persist the order and item snapshot first. If the server fails or the browser is offline, do not open WhatsApp and do not claim an order was placed.
6. After confirmed creation, show the order number and open the business's verified, enabled WhatsApp number with a URL-encoded prefilled message containing: order number, business/product link, product/variant, quantity, unit price, subtotal, delivery fee/total, customer name/phone, delivery area/address, selected payment method/status and delivery instructions where supplied.
7. The WhatsApp page must open with the message in its text composer only. The customer reviews it and manually presses Send. Never claim that WhatsApp sent/delivered the message.
8. If WhatsApp is disabled, invalid or not entitled, do not fabricate a number or silently drop the order. Show the saved order number and a clear fallback state; decide whether Buy Now is available in this case during the read-only implementation audit.
9. If WhatsApp cannot open (popup/navigation blocked), retain the successful order confirmation and provide a safe manual **Open WhatsApp / Copy message** retry without creating a duplicate order.
10. Keep manual payment proof upload and review separate. Never treat a WhatsApp message, order submission or customer screenshot as payment verification. Existing transaction reference + screenshot requirement remains.
11. Reuse Owner Store Orders and existing private Customer Book synchronization. Do not add a parallel customer/order table. New order and customer data must remain private, business-scoped and excluded from public offline snapshots.
12. Preserve one-business cart rules, current plan entitlement checks, rate limits, order idempotency, status transitions, cancellation, payment verification, audit and retention behavior.

**Acceptance:** a public customer can select a product/variant, submit valid details once, receive an order number, see the order in the correct Owner's Store Orders/Customer Book, and open WhatsApp with the exact saved order summary prefilled; no duplicate order is created by retrying the WhatsApp step.

### Workstream E — Owner Portal: simple surface, advanced capability underneath

Use a focused workspace with a small number of top-level destinations and progressive disclosure. Proposed information architecture (labels can be refined after a read-only navigation audit):

- **Home:** pending requests, new orders, today's activity and a small set of useful next actions.
- **Business:** business profile, hours, location and public information.
- **Products & Offers:** products, product images, variants and offers in one grouped area.
- **Orders & Customers:** Store Orders and Customer Book, with plan-gated tools clearly explained.
- **Growth:** analytics, reports, QR/share and other promotional tools.
- **Account & Plan:** Owner profile, plan/payment, notifications and account settings.

Design rules:
1. Keep a visible business selector when an Owner manages multiple businesses; every count, list, action and draft must remain scoped to the selected business.
2. Put the most common tasks first. Use one obvious Add Product flow and one obvious View Orders action.
3. Hide advanced fields behind optional sections (e.g. SEO, variants, advanced offer terms), without removing their capability.
4. Show plan limits before the Owner starts a task, explain why a locked feature is unavailable, and never make a locked control look broken.
5. Show one concise status for every submission/order and a clear next step. Avoid duplicate status panels or repeated navigation entries.
6. Use consistent page titles, save/submit buttons, confirmations, empty states, loading states and bilingual labels.
7. Keep private unsaved form data in the existing in-memory/session behavior; do not add offline persistence or browser storage for private Owner/customer/payment data without separate approval.
8. Preserve global search and advanced tools where useful, but do not make every advanced control a permanent top-level navigation item.
9. Do not remove Owner capabilities simply to make the menu shorter. Group them, use contextual actions and progressive disclosure.
10. Keep mobile navigation, keyboard access, screen-reader labels and Urdu RTL as first-class acceptance criteria.

**Acceptance:** an Owner can identify the selected business, add a product with an image, check its approval status, open orders and reach core business tasks without navigating through unrelated modules; advanced tools remain discoverable.

## 5. Delivery phases and order

| Phase | Scope | Exit condition |
|---|---|---|
| 0 — Read-only workflow audit | Trace current product submission RPCs, image upload/finalization, pending-request guards, Moderation sources, checkout form, WhatsApp business field, Owner nav and plan gates. Confirm current live schema/migration ledger and RLS before any DB proposal. | A verified before/after design, data-flow diagram and risk list; no code/data change. |
| 1 — Product form + bundled primary image | Inline picker/preview/compression, one private media reference in one product submission, atomic approval/rejection/cleanup, multiple pending products with server capacity guard. | Automated tests, secure media verification, Owner/Admin test plan. |
| 2 — Unified Admin inbox | All request sources visible in one inbox; complete type-aware cards; product+image single decision; existing specialized secure handlers retained. | Every request type mapped to a card/action and permission test. |
| 3 — Buy Now order handoff | Product detail form, existing order RPC reuse, idempotent confirmation, private Owner order visibility, WhatsApp prefill after save. | End-to-end tests including failed/offline order, retry, WhatsApp unavailable and duplicate prevention. |
| 4 — Owner Portal simplification | Navigation grouping, home/action center, product/order shortcuts, progressive disclosure and responsive bilingual polish. | Core Owner tasks tested on mobile/desktop; no capability or permission regression. |
| 5 — Public profile complexity pass | Evidence-based review of remaining clutter/duplicate actions and customer journey; implement only specific approved fixes. | Clear visitor path and unchanged verified profile/SEO behavior. |

Phases may be split into narrow increments. Before each implementation phase, reread the latest project rules, handoff, roadmap, this plan and relevant source/migrations/RLS. The user must explicitly approve each new implementation task unless the current request clearly authorizes that specific phase.

## 6. Required technical review before implementation

- Map every current request type to its source table/view, read policy, server decision function, audit event and UI. Identify sources not currently loaded by the ModerationManager.
- Trace `submit_owner_content_request`, product approval persistence, product photo request/finalizer, offer poster queue and cleanup jobs. Decide how one product submission safely references one pending primary image without exposing private media.
- Verify whether any database constraint/RPC blocks multiple pending new products. Preserve per-plan capacity and add concurrency-safe reservations if needed.
- Verify live Supabase migration ledger and actual production schema; repository migration history is not sufficient by itself.
- Trace the exact public WhatsApp number source, entitlement and validation. Confirm whether existing Guest Store Order creation can be reused for single-product Buy Now and how its guest access token is handled without leaking it into WhatsApp or public logs.
- Verify Owner Store Orders list/detail, Customer Book insert synchronization, payment-evidence flow and notification behavior.
- Review all Owner routes/navigation and plan gates before changing information architecture.
- Define rollback/recovery for any additive schema/storage changes. No migration is approved by this planning document.

## 7. Explicitly out of scope

- Centralized/multi-business marketplace, cross-business cart, shared delivery network or marketplace commission.
- Replacing existing Cart, Guest Store Orders, Owner Store Orders, Customer Book, Finance or subscription systems.
- Automatic WhatsApp sending, WhatsApp API integration, customer marketing/broadcast messages or background messaging.
- Unverified inventory/stock, delivery promises, payment verification or automatic payment capture.
- Removing Admin moderation, publishing pending content, weakening RLS/Auth or exposing private order/customer data.
- Changing existing business/product canonical URLs, SEO schema, public business facts or plan prices without separate review and approval.

## 8. Planning status and manual acceptance

- [x] Read current master instructions and canonical `docs/PROJECT_WORKING_RULES.md`.
- [x] Read current `docs/NEW_CHAT_HANDOFF.md`, `PROJECT_ROADMAP.md`, Owner Portal audit, Business Growth master plan and related Public Profile/Product plans.
- [x] Read current Owner product editor, product-photo manager, Moderation Queue, Product Detail page, Guest Store Order function and relevant migration source.
- [x] Record existing systems to reuse and key workflow complexity.
- [x] Create this cross-workstream plan and link it from continuity documents.
- [x] Owner approved the umbrella plan and authorized Phase 0 read-only audit on 9 December 2026.
- [x] Phase 0 read-only source, live schema, RLS, migration, moderation, media, ordering and Owner navigation audit completed on 9 December 2026; findings recorded below.
- [x] Owner explicitly approved Phase 1 implementation on 9 December 2026. Approval is limited to the Phase 1 product form + bundled primary image + one-decision Admin product review + multiple pending products with server-enforced plan capacity.
- [x] Phase 1 Owner product form, compressed private primary-image upload, submission-scoped media association, single Admin product+image decision, rejection/rollback cleanup, and server-side pending-product capacity reservation implemented in main and live migrations (9 December 2026).
- [x] Static source and live migration-ledger review confirms migrations `20261209145731_owner_product_pending_capacity` and `20261209151149_owner_product_submission_primary_image` are applied; implementation commit `9ba556576b8f0f2f864d0c14cb4f4df44db1cbf5`.
- [x] Initial CI run `48337219726` exposed two stale source-contract assertions (old R2 cleanup ternary and old offer-path interpolation). Both assertions were updated to match the current implementation without changing runtime code. Final CI run **#2985** (`48388470564`) passed TypeScript, all automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function type-check for exact `main` commit `ddfeacbc1110b1f3622f530e298c4297b2220c4d`.
- [x] Cloudflare Pages deployment `10935743-ce76-412a-912f-18500ab02c7b` completed successfully for exact `main` commit `ddfeacbc1110b1f3622f530e298c4297b2220c4d` and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Supabase production Edge Functions deployed from current main source and read back for verification: `create-business-media-upload` v13 and `review-business-media` v15; both remain `ACTIVE` with `verify_jwt=true`, and both include the submission-scoped product-image workflow plus the shared R2 capability helper.
- [ ] Production product submission/approval/rejection journey and Owner/Admin manual acceptance remain pending.

**Phase 1 implementation is present in main and its two migrations are present in the live Supabase ledger. Automated verification passed on CI run #2985. The two stale source-contract assertions were corrected in test-only commits; no runtime behavior was changed by those fixes. No real Owner/business/customer/order test data was created. Production browser behavior and Owner/Admin manual acceptance remain pending.**


## Phase 0 — Read-only audit findings (9 December 2026)

**Audit result:** Existing systems are reusable, but the current product-image and Admin queue separation is real. The multiple-pending-product request is blocked server-side despite the Owner UI calculating capacity for multiple pending requests. No application code, live data, schema, RLS, Auth, storage objects or production behavior was changed during this audit.

### A. Product request and primary image

- Owner `ProductCatalogueManager` currently has a plain image URL state/field, but the form explicitly says product images are managed by Admin. There is no primary image file picker in the product form.
- Each existing product card mounts a separate `OwnerProductPhotoManager`. It compresses JPG/PNG/WebP/AVIF to WebP (maximum 1600px, 5 MB), blocks if the result is not strictly smaller, uploads through a single-use private R2 capability, and creates a separate `business_media_assets` moderation record.
- The product-photo upload capability requires an existing `product_id`; the request RPC locks and checks that existing product. The current database constraint `business_media_assets_product_link_check` also requires `product_id` for pending product media. This prevents attaching a pending primary image to a product that has not yet been created.
- Owner submission RPC explicitly rejects a new or changed `image_url` with “Product images are managed by Admin”. Product `photo_urls` are protected by a database trigger and can only be changed through the approved media workflow.
- Admin `approve_submission` already applies a product's details and variants in one database transaction, but it does not approve/promote a product photo as part of that decision. Product media is reviewed separately in Business Field Approval.
- **Safe design direction:** use a submission-scoped private media asset (similar to the existing offer-poster preapproval pattern), with no public URL before approval. Extend the upload authorization and media constraints narrowly; validate private bytes/MIME/signature; then orchestrate one Admin action that creates/applies the product and publishes its image together. If the database finalization fails after the R2 public copy, roll back/delete the copied object. Rejection/abandoned upload must clean private media. Do not let a browser write `image_url` or `photo_urls` directly.

### B. Multiple pending product requests — confirmed server-side blocker

- Owner UI calculates `active products + pending new product requests` against the plan limit, so it can display capacity for more than one pending new product.
- Live `private.submit_owner_content_request` locks the business row, then rejects another pending request when the same type and `coalesce(payload.id,'')` match. All new products have no product ID, so every pending new-product request for that business collides with the same empty ID. In practice only one new product request can wait for approval at a time.
- The active-product database trigger separately locks the business row and enforces the active product limit, but counts active products only; it does not reserve capacity for multiple pending new products.
- **Safe design direction:** remove only the “same empty ID” collision for distinct new product submissions, retain one pending edit per existing product, and add a concurrency-safe server-side reservation count for active products plus pending new-product requests under the business-row lock. Keep the existing plan limit authoritative; do not rely on the React counter alone.

### C. Admin moderation coverage

- The Moderation Queue currently has separate tabs for Submissions & Claims, Pending Reviews and Offer Posters.
- Its “All” submission filter covers open non-business submissions only. New business applications are directed to Business Field Review; reviews and offer posters have separate tabs; business/product media is reviewed in Business Field Approval.
- Product/service/offer submission cards share a generic payload renderer. It shows fields but does not provide a dedicated complete product card with a private primary-image preview. Correction cards do show current → proposed values.
- Product photos and other media are shown in the separate Business Field Approval media review area. Offer posters have a separate `OfferPosterReviewQueue`.
- The offer-poster database path already supports an image attached to a pending offer submission, but the separate Offer Poster Review query selects only assets whose `offer_id` is already linked. Therefore the poster still gets its own later Admin decision after the offer is approved.
- **Safe design direction:** build one All Requests inbox as a UI aggregation of existing secure sources. Use complete type-aware cards and a single decision for ordinary product/offer/correction requests, but continue calling each existing secure type-specific RPC/Edge Function. Keep extra verification for payments, business field approval, media byte validation/promotion, trials and public reviews. Do not merge tables or weaken RLS just to make one screen.

### D. Public product purchase and existing order infrastructure

- Product Detail already has product photos, descriptions, variants, current price display, quantity selection, Add to Cart, WhatsApp inquiry, Call and Share. It has no Buy Now checkout action.
- Existing guest checkout is reusable: the `create-guest-store-order` Edge Function applies rate limits, validates customer/order input, uses an idempotency key and request hash, and calls a server-authoritative database RPC.
- The database rechecks published business and active Owner, effective store entitlement, business-scoped active product/variant and current price, delivery area, selected payment method and COD rules. It writes private `store_orders` and item snapshots.
- A private after-insert trigger synchronizes the order customer into the business-scoped Customer Book and another trigger creates the Owner order notification. Owner Store Orders already reads the same private order records and is Premium-gated in the UI.
- The guest Edge Function returns a guest access token to the browser. That token must remain private and must never be included in a WhatsApp message, analytics or public URL.
- Product Detail already validates the public WhatsApp number, the business `whatsapp_enabled` setting and effective-plan WhatsApp entitlement.
- **Safe design direction:** add a single-product Buy Now form that reuses the guest-order backend. Save first; only after confirmed success open the validated business WhatsApp with an encoded order summary prefilled. The customer manually presses Send. A blocked WhatsApp popup must not create another order; retain the order number and offer retry/copy.

### E. Owner Portal complexity

- Current Owner navigation has five headings and 20 destinations across Business Management, Business Profile, Store Setup, Engagement and Account. Mobile displays all destinations in a multi-column expanded menu; desktop shows the grouped sticky sidebar.
- The Owner dashboard combines business KPIs, finances, engagement trends, latest orders, payment activity, customer insights and multiple quick actions. Store Orders includes advanced filters, KPI panels, bulk fulfilment, export, payment evidence and detailed order workflows.
- **Finding:** the portal is capable but exposes many destinations and advanced controls at once. Simplify the first-level navigation and common task paths; keep advanced features in grouped/contextual sections and progressive disclosure. Do not delete capabilities, entitlements or security checks.

### F. Public Business Profile complexity

- Current profile already has conditional section navigation for About, Offers, Services, Products, Photos, Videos, Hours, Reviews and Contact/Location.
- It initially shows four products and offers View All / Show Less. Product cards lead to canonical product detail pages.
- The read-only code review did not identify a single critical structural defect requiring a wholesale profile redesign. The remaining concern is content richness/long-page density, which should be assessed against the Owner's still-pending Phase 5 mobile/desktop manual acceptance. Prefer targeted improvements backed by an observed confusing step.

### G. Live Supabase / security baseline checked (read-only)

- Connected project `efwohfzqitevkuybnyif` is `ACTIVE_HEALTHY` on PostgreSQL 17.11.
- Live migration ledger currently ends at `20261207213924 owner_offer_preapproval_poster_upload`, matching the latest relevant migration found in the current repository.
- RLS is enabled on the reviewed product, variant, submission, media, offer and private order/customer tables.
- Private `store_orders`, `store_order_items` and `business_customers` have no direct `anon`/`authenticated` table grants or policies; the service role is used by server-side workflows. Public product reads remain restricted to active products of published businesses with an effective plan that enables products.
- Owner submission and guest-order creation remain behind their existing server-side ownership/validation paths. No security policy or privilege was changed.

### Phase 0 exit decision

1. Reuse the current order, Customer Book, Owner Store Orders, product variant, SEO and media capability systems; do not build duplicate stores/orders.
2. Phase 1 must solve two linked product issues together: submission-scoped primary image + one-click Admin approval, and multiple pending new products with server-enforced plan-capacity reservations.
3. Phase 1 should be split into narrow implementation increments: (a) DB/media contract and secure approval design; (b) Owner form/upload integration; (c) Admin complete product card and atomic approval/rejection/cleanup. Do not publish an incomplete increment.
4. Phase 2 can then aggregate request sources into one inbox; Phase 3 can add Buy Now using the already existing order infrastructure.
5. **Phase 1 approval status:** Owner gave separate explicit approval on 9 December 2026. This authorizes only Phase 1 (product form + bundled primary image + one-decision product approval/rejection/cleanup + multiple pending products with server-enforced plan reservations). Phases 2–5 remain unapproved and out of scope.



## Phase 1 — approved implementation and production retry fix (9–10 December 2026)

**Authorization:** Owner explicitly approved Phase 1 on 9 December 2026. Approval remains limited to the product form, bundled primary image, one-decision Admin product moderation, multiple pending products and server-enforced plan capacity.

### Implemented baseline
- [x] Owner product form supports optional primary-image selection and preview; images are re-encoded to WebP, max 1600px / 5 MB, and upload is blocked unless output is smaller than the original.
- [x] Primary image is uploaded privately through a single-use R2 capability and associated with the same product submission.
- [x] Admin product card supports one product + primary-image decision; existing additional-photo manager remains separate.
- [x] Multiple pending new-product requests use stable request keys and server-side active + pending capacity reservations under the business-row lock.
- [x] Migrations `20261209145731_owner_product_pending_capacity` and `20261209151149_owner_product_submission_primary_image` are applied to the existing Supabase project.
- [x] Cloudflare Pages and Supabase media Edge Functions were previously deployed for the Phase 1 implementation; see `docs/NEW_CHAT_HANDOFF.md` for exact historical deployment/CI evidence.

### Production retry failure — confirmed 10 December 2026
- [x] Production logs confirmed repeated HTTP 400 errors from `submit_owner_content_request` with `Product request key has already been used for different product details`.
- [x] Read-only database inspection confirmed recent product submissions already exist with status `new`; the Admin RPC returns all submissions to authorized moderation users. One request had a pending private image asset; two image-required requests had no attached asset. No production rows were changed during diagnosis.
- [x] Root cause: the live RPC removed `request_key,id,image_url,primary_image_asset_id,primary_image_public_path` from the stored JSONB value but removed only `request_key` from the retry value. The Owner API always includes `image_url: null`, so otherwise identical retries compared unequal.
- [x] Additive migration `20261210075523_fix_owner_product_submission_retry_idempotency.sql` applied to live Supabase; ledger version `20261210075523`; live function read-back confirms symmetric comparison.
- [x] Regression test passed in GitHub CI #2998 (`48499777246`) for exact commit `62feffa579662e7f01f8b65b29e4a1332cafe3f5`; TypeScript, all automated tests, Edge Function checks and production build passed.
- [x] Cloudflare Pages deployment `6f7eb114-9abf-4811-a9d6-f7219b93e428` succeeded for exact commit `62feffa579662e7f01f8b65b29e4a1332cafe3f5`; canonical alias `https://hellosadiqabad.com` assigned. Live pending request inventory remained unchanged after migration.
- [ ] Owner/Admin manual confirmation that pending requests are visible in Admin queue and retry attaches missing private image.
- [ ] Owner/Admin manual acceptance pending; existing submissions and media must remain untouched until the Owner's test/decision.

**Admin queue location:** `admin_moderation_submissions()` returns all submissions for authorized moderation users. Product requests appear in **Admin → Moderation Queue → Submissions & Claims**; use All or **Owner Content**. Business Field Approval is a separate workflow.


- [x] Repository migration path is `supabase/migrations/20261210075523_fix_owner_product_submission_retry_idempotency.sql`, matching live Supabase migration ledger version `20261210075523`.
- [x] Final path-corrected main commit `05d0df875c40182adeea625d915cb9dc92ff59b7`: GitHub CI #3000 (`48500221786`) passed both jobs — TypeScript, automated tests, dependency advisory gate, Edge Function type-check and production build.
- [x] Cloudflare Pages deployment `7de2083b-e782-42b8-909c-2f75f977ab65` succeeded for exact commit `05d0df875c40182adeea625d915cb9dc92ff59b7`; canonical alias `https://hellosadiqabad.com` assigned.

### Scope boundary
Phase 3 Buy Now/checkout is superseded by the Owner's 15 December 2026 WhatsApp-only decision; do not reintroduce cart, checkout or order forms. Phase 2 All Requests inbox, Phase 4 Owner Portal redesign and Phase 5 Public Business Profile redesign remain unapproved and out of scope.


## Owner decision — WhatsApp-only product enquiries and order-system retirement — 15 December 2026

- Owner explicitly chose a WhatsApp-only product enquiry workflow: remove Add to Cart, cart, checkout, Buy Now and customer order forms. Product detail retains approved images, bilingual product information, price/variants, canonical URL and sharing; the primary action opens the business WhatsApp chat with the exact prefilled text “Mujhe is product ke baare mein mazeed info chahiye”, product title, short details and canonical URL. The customer still presses Send.
- Product Detail no longer offers a phone-call CTA; it shows the business WhatsApp contact when the existing number validation, whatsapp_enabled setting and plan entitlement permit it. Existing checks validate Pakistani mobile format and business configuration; they do not prove WhatsApp account ownership by OTP.
- Owner order creation and order-management workflows are retired. Existing order/customer/payment/history data must remain intact. The Owner can view historical order summaries in a read-only archive; Owner order write RPC access is revoked while read-only queries remain available. No historical row, Customer Book row, payment evidence, notification or audit entry is deleted or rewritten.
- Guest checkout was already launch-locked; this change does not unlock it. Public cart route/provider are removed. Owner dashboard no longer fetches or displays recent-order, payment-snapshot and buyer-insight panels. Store payment setup is removed from Owner navigation/routing; Customer Book, Expenses, subscription Finance and product catalogue remain separate.
- Rollback is reversible: restore the Owner RPC grants, restore the prior application commit/route and re-enable cart/provider only through a separately reviewed release. Database records remain untouched.
- [x] Application changes and both migrations committed to main; live ledger versions are 20261215135313 and 20261215135650.
- [x] GitHub CI #3127 (run 49556731173) passed TypeScript, automated tests, Edge Function checks, dependency gate and production build for implementation commit f9885c018f26121dacad80e222c98b6fc1bf574e.
- [x] Cloudflare Pages production deployment b10a0f1a-f5bf-43b0-afa5-31bd4d685722 succeeded for exact implementation commit f9885c018f26121dacad80e222c98b6fc1bf574e.
- [x] Live RPC grants verified: Owner mutation RPCs are denied to authenticated; read-only order query remains allowed. Order rows/items/Customer Book counts remain 1/1/1. The one-minute order-reminder cron job is absent.
- [ ] Production browser behavior and Owner manual acceptance.


## Additional order-reminder retirement — 15 December 2026

- [x] Live cron audit found owner-store-order-notification-reminders running every minute; migration 20261215135650 unscheduled it.
- [x] Verified the named cron job is absent and the existing order, order-item and Customer Book records remain 1/1/1.
- [x] Rollback is documented: recreate the same named job with its original one-minute schedule and command. No notification history or order rows were deleted.


## Owner clarification — preserve useful modules; Admin-only public profile control — 16 December 2026

- Owner confirmed that the WhatsApp-only order retirement must not remove other useful Owner Portal capabilities. Keep existing business/profile, catalogue, Offers, Customer Book, Expenses, analytics, reviews, inquiries, notifications, plan/payment and account features. Historical orders remain read-only; no historical records are deleted.
- Owner requested removal of the Owner-facing **Public Profile** settings destination. The Owner navigation no longer exposes it, and the legacy `/owner/public-profile` URL redirects to the Owner dashboard. This is a UI-only retirement: no Owner profile, business, photo, public profile row, visibility flag, or history is deleted or changed.
- Keep the public `/owner-profile/:ownerId` visitor route. Admin-only visibility and profile management remain in Admin → Owners / Growth & Ops and Admin Owner Registration review; Admin controls are not removed.
- Requested future finance capabilities: a combined Income & Expense register and a separate customer-wise Udhar Book. The existing Expenses page is Premium-gated and does not currently constitute an income ledger; Customer Book is contact/order-history CRM, not an Udhar ledger. These additions need a feature-specific workflow/data design before implementation. Do not repurpose or overwrite Customer Book or existing Finance/payment history.
- Public product WhatsApp CTA issue was traced to missing `effective_features` in `hydratePublicBusinessRows()`: ProductDetail's existing entitlement check therefore evaluated false. Hydration now supplies the effective plan and features (including expired Premium fallback to Free). Pakistani mobile validation and entitlement gating remain enforced. Owner must retest a published eligible product page after deployment.


### Owner Public Profile self-service retirement — implementation status (16 December 2026)

- [x] Removed the Owner Public Profile destination from desktop/mobile Owner navigation.
- [x] Legacy `/owner/public-profile` redirects to `/owner`; no Owner settings component is loaded.
- [x] Preserved public visitor route `/owner-profile/:ownerId`.
- [x] Verified Admin profile management remains in Growth & Ops (enable profile, choose field visibility, save privacy settings) and Admin Owner Registration review.
- [x] Added regression coverage for retired Owner self-service, retained public route and retained Admin controls.
- [x] GitHub CI run `49748241769` passed TypeScript, automated tests, production build, dependency gate and Edge Function checks for exact commit `3f21ea70a9e4d048fb3f6c4a0c88cc4bee8d8e9a`.
- [x] Cloudflare Pages production deployment `94907449-cb3a-45a2-a3b0-fb11c91b41f0` succeeded for the exact commit and assigned canonical `https://hellosadiqabad.com`.
- [x] Owner manual acceptance passed: Owner confirmed all Public Profile removal tests on 16 December 2026. No database, RLS, Auth, profile rows, photos or visibility flags were changed.
