## Active increment — Owner registration photo recovery and Add Business password visibility — 31 December 2026
- [x] Fixed Admin private-photo preview to use the same-origin `/api/media/private` route; removed Admin replacement-photo controls/actions. Original-photo and identity verification gates remain.
- [x] GitHub CI #3199 passed TypeScript, automated tests, dependency gate, production build and Edge Function checks for exact app commit `25d3b8492e773943e09ad7ee998d1e227188126c`.
- [x] Cloudflare Pages production deployment `79d268d0-52d4-468d-9e27-3f46047833b9` succeeded for the exact app commit; canonical `https://hellosadiqabad.com` remains assigned.
- [x] Supabase `manage-owner-registration` v21 ACTIVE with `verify_jwt=true`; live source read-back confirms same-origin private preview and no Admin replacement actions.
- [ ] Production browser photo rendering and Owner manual acceptance remain pending.

- [x] Read-only production diagnosis confirmed the current pending direct-Owner request has a saved photo path but its original private R2 object is missing; the request and inactive Auth account were preserved.
- [x] Implemented an Admin-only replacement photo workflow for the same pending request. It verifies Admin permission, business eligibility, compressed WebP bytes, actual absence of the old object, and compare-and-swap updates only the photo path.
- [x] Added independent show/hide controls to Add Business Password and Confirm Password fields. Default remains masked; form reset hides both. No Auth or submission semantics changed.
- [ ] GitHub CI and production deployment verification.
- [ ] Owner manual acceptance: Admin replacement-photo upload and preview, approval remains gated by photo + identity verification, Reject remains available, valid existing photo cannot be overwritten; Add Business password visibility on desktop/mobile.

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

## Owner-confirmed implementation — Orders hidden and Product WhatsApp CTA fix — 16 December 2026

- [x] Owner confirmed all manual tests for Owner Public Profile self-service removal passed.
- [x] Removed the Owner-facing Orders navigation item and page route. Legacy `/owner/orders` now redirects authenticated Owners to `/owner`; the Owner Portal no longer exposes the read-only archive.
- [x] Historical order, order-item, Customer Book, payment, notification and audit records remain untouched in the database. No database migration or deletion was performed.
- [x] Diagnosed why the public Product page hid WhatsApp: `hydratePublicBusinessRows()` loaded the business's `plan` row but failed to populate `effective_features`. ProductDetail correctly checks `effective_features.whatsapp`, so the CTA was suppressed even for eligible businesses.
- [x] Corrected public business hydration to resolve the effective plan (including expired Premium fallback to Free) and expose its features/limits to the Product page. Pakistani mobile validation and the plan entitlement gate remain intact; no entitlement bypass.
- [x] Automated tests, TypeScript, production build, dependency gate and Edge Function checks passed in GitHub CI run `49750451532` for exact commit `dab07d544b14acc0d916a6f6c9145c6b040cd419`.
- [x] Cloudflare Pages production deployment `cd9e0c6d-ca2c-466d-bd61-128464a61a19` succeeded for the exact commit; canonical alias `https://hellosadiqabad.com` is assigned.
- [x] Owner manually verified the Orders menu is absent on desktop/mobile, `/owner/orders` redirects to Owner Dashboard, eligible published Product pages show WhatsApp after hard refresh, and WhatsApp opens with a prefilled message without auto-sending. Manual acceptance confirmed 16 December 2026.
- Offer moderation and exact PKT moderation timestamps are the active increment below. Combined Income & Expense register and customer-wise Udhar Book remain pending.

## Owner-confirmed backlog additions and manual acceptance — 16 December 2026

- [x] Owner confirmed that the manual tests for removing Owner Public Profile self-service passed. Record this UI change as owner-accepted; Admin controls and public visitor profile remain.
- [x] Removed the Owner-facing Orders section, navigation entry and page route; `/owner/orders` redirects to `/owner`. Preserved every other useful Owner module and all WhatsApp-only product enquiry behavior.
- [x] Owner explicitly instructed that saved order records remain in the database. No order, item, customer, payment, notification or audit rows were deleted or changed.
- [x] Pending `owner_offer` cards now load the linked private poster asset and preview it beside Offer details. Approve/Reject on that card reviews the Offer fields and poster in one action; the pending-submission poster no longer appears in the separate poster queue. The separate queue remains only for standalone posters uploaded after an Offer was already approved.
- [x] Added an atomic database finalizer for Offer + poster, called only by the authenticated Edge Function using the service-role client. It rechecks Admin/staff permission, Owner/business linkage, active plan entitlement, private R2 path, WebP metadata and expected public URL; the existing submission trigger links the asset in the same DB transaction. Failed DB finalization triggers public-object rollback; rejection keeps the poster private and queues cleanup.
- [x] Exact server-created submission/media timestamps now display date and time (including seconds) in `Asia/Karachi` on Moderation Queue submissions, pending reviews, standalone Offer Poster cards, and Business Field Approval submission/media cards. No client timestamp is used.
- [x] Added regression coverage for private Offer poster preview, combined decision, Edge Function validation/rollback, service-role-only RPC grants, PKT timestamps and Owner-facing single-decision confirmation text.
- [x] Live Supabase migration versions: `20261216085118`, `20261216085135`, `20261216085516`. Live RPC privilege check: service_role can execute; authenticated and anon cannot. Private implementation is not executable by authenticated.
- [x] Supabase `review-business-media` Edge Function deployed ACTIVE v18.
- [ ] GitHub CI #3178 (`49759863493`) passed TypeScript, 498 automated tests (366 TSX + 132 Node), dependency gate, production build and Edge Function checks for exact source commit `820e6d8261aff8700604c2a2a8157be6ee37b5d0`. Cloudflare Pages deployment `f364ec2f-338d-4142-bcec-24ed2699e796` succeeded for that exact commit and assigned `https://hellosadiqabad.com`.
- [ ] Owner manual acceptance for Offer poster combined approval/rejection and PKT timestamps is pending. Rollback is additive: revert the Owner/Admin UI/API and restore the previous `review-business-media` implementation first; only after no caller uses the new endpoint, revoke/drop the service-role RPC wrappers. No business, offer, order or media rows were deleted or bulk-mutated.
- [x] Owner manually accepted the Product WhatsApp CTA fix; the previous missing-CTA diagnosis is resolved.
- [ ] Combined Income & Expense register and customer-wise Udhar Book remain pending.
- Manual acceptance for the Owner Public Profile navigation change is confirmed passed by the Owner on 16 December 2026.

## Owner Portal clarification — retained modules and Admin-only public profile control — 16 December 2026

- [x] Retire Owner-facing Public Profile settings from navigation; legacy `/owner/public-profile` redirects to Owner dashboard.
- [x] Preserve public `/owner-profile/:ownerId` route and Admin-only profile visibility management in Growth & Ops / Owner Registration review.
- [x] Keep all other useful Owner modules. Order creation/management is retired; historical order history remains read-only and records are retained.
- [ ] Design and implement the requested combined Income & Expense register.
- [ ] Design and implement a separate customer-wise Udhar Book without repurposing Customer Book or subscription Finance.
- [ ] Resolve Owner-reported missing WhatsApp CTA after checking a real published product URL and the business's number, setting and plan entitlement.
- [x] Owner manual acceptance for the Public Profile navigation change (Owner confirmed all tests passed on 16 December 2026).
- [x] WhatsApp-only Product CTA manual acceptance passed on 16 December 2026 (eligible published product, hard refresh, prefilled WhatsApp message, no auto-send).
- [x] Remove Owner Orders section/archive; database records retained exactly as Owner requested.
- [x] Pending Offer request + private poster preview + one Admin decision implemented with a service-role-only atomic finalizer.
- [x] Exact server-created moderation date/time is displayed in PKT across the relevant request/media cards.

## Owner claim submission — 50-per-day rate limits — 14 December 2026

- [x] Raised the source-IP submission allowance to 50 requests per 24 hours.
- [x] Raised the normalized-email submission allowance to 50 requests per 24 hours.
- [x] Preserved independent private photo issuance limits: 12 per source IP per hour and 5 per business per 24 hours.
- [x] Kept origin checks, idempotency, business eligibility, compressed private-photo validation, inactive Auth, Admin approval and atomic ownership finalization unchanged.
- [x] No database/RLS/Auth change, counter reset, existing-record mutation or frontend change.
- [x] Regression assertions updated for both 50/day limits and retained photo limits.
- [x] Supabase `submit-owner-business-claim` deployed ACTIVE v13; production source read-back confirms both 50/day thresholds.
- [x] GitHub CI #3119 (`49300389039`) passed both build and Edge Function jobs for exact final main commit `fb4b4e2d6dd66461ef4701223a6e766a8dcaf32d`; Cloudflare Pages production deployment `9f8a8881-ccad-4c37-b649-afd11bfabc52` succeeded for the same commit and canonical alias is assigned.
- [x] Owner confirmed on 15 December 2026 that manual testing of the genuine Owner registration/claim journey after the 50/50 daily-limit change passed.

Plan: `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.

---

---

## Public Business Profile — Owner and contact card placement — 14 December 2026

- [x] At a glance now contains the validated business phone number(s), Call Now and WhatsApp actions; WhatsApp remains gated by existing phone validation and plan entitlement.
- [x] Side card now presents only publicly approved Owner profile photo/name/contact fields from the redacted public directory view.
- [x] Existing deferred map is directly below Owner details; Claim Business follows the map and is rendered only when `owner_id` is null.
- [x] Existing inquiry, directions, address/landmark, website/social links, correction flow, public/offline contract and claim modal are preserved.
- [x] CI #3081 passed all build and Edge Function jobs for exact application commit `f93726a89e6327ad2d9bd2fe3ddc97a2172bd1a4`; Pages deployment `357abe37-0fbe-45f3-9d7e-e468ba458c2c` succeeded for that exact commit.
- [ ] Owner manual acceptance pending for mobile/desktop, English/Urdu, owner privacy flags and linked/unlinked Claim Business behavior.

Plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`.

## Admin, Owner Claim and Public UI Reliability Fixes — 14 December 2026

- [x] Public business profile H1 moved beside the logo; desktop Portal Login/Translate header layout is deployed.
- [x] Direct Owner claim Admin card provides one-screen photo/name/phone/email review; all public visibility flags default OFF and are persisted by JWT-protected `manage-owner-registration` v19.
- [x] Production generated public-profile columns redact every unselected field; no public profile data was changed during verification.
- [x] Owner claim/photo upload functions deployed ACTIVE: photo authorization v5, claim submit v11; retryable 503 responses, same-key idempotency and fresh private-photo re-upload retry are implemented.
- [x] Admin approval v18 retries only server-declared retryable failures and reconciles saved state before success.
- [x] Sidebar badges use distinct Business Field Approval/Moderation Queue aggregate counts, permitted realtime events, focus/visibility refresh and 30-second aggregate polling; sensitive submissions remain outside Postgres Changes.
- [x] Production aggregate count read-back: Business Field Approval 18 (15 business requests + 3 standalone media), Moderation Queue 3.
- [x] Cloudflare Pages deployment `1e90fae7-047f-40a1-89e9-a57b58758488` succeeded for exact main commit `8eb2b81a83b86776e3a97a26a40c476941eee052`; canonical `https://hellosadiqabad.com` assigned.
- [x] Supabase Edge Functions ACTIVE: `create-owner-registration-photo-upload` v5, `submit-owner-business-claim` v9, `manage-owner-registration` v19.
- [ ] Latest GitHub CI/automated regression tests: GitHub CI #3071 (`49262867951`) passed for exact main commit `8eb2b81a83b86776e3a97a26a40c476941eee052`: TypeScript, Deno checks, automated tests, dependency gates and production build all passed.
- [ ] Owner manual acceptance for all five issues, including desktop 100% zoom and selected/unselected public profile fields.

Plan: `docs/ADMIN_PUBLIC_UI_RELIABILITY_FIXES_PLAN.md`.


## Owner claim reliability, photo recovery and responsive Admin review — 11 December 2026

- [x] Production diagnosis confirmed that browser-side cleanup could consume the private-photo delete capability while the submit Edge Function was still committing the request; this left Admin requests pointing at deleted R2 photos.
- [x] Confirmed retry behavior: a second submit with the same email could hit the Auth duplicate-email guard even though the first request had reached Admin.
- [x] Applied live additive migration `20261211134735_owner_claim_submission_idempotency`; UUID submission key, unique index and public insert policy guard verified.
- [x] Deployed `submit-owner-business-claim` v8 and `manage-owner-registration` v16 with cleanup-capability revocation, idempotent retry, photo failure diagnostics and explicit rejection account-lock outcomes.
- [x] Implemented responsive searchable Admin request cards, automatic private photo preview, photo retry/full-size inspection and approval gating; updated claim form to avoid client photo cleanup after submission begins.
- [x] Final frontend, tests and docs committed to main at `824bb7d2cc75ccfadf7e2294034fbd1a3e71986e`.
- [x] GitHub CI #3015 (`48796839571`) passed TypeScript, Deno Edge Function checks, automated tests and production build.
- [x] Cloudflare Pages deployment `86f48d83-723d-480f-9976-e3edabb12c11` succeeded and assigned `https://hellosadiqabad.com`.
- [x] Owner confirmed all previous manual tests passed on 14 December 2026: retry behavior, photo visibility, approval, responsive mobile/desktop, multi-applicant ownership and rejection.
- [ ] Verify exact historical missing-photo request IDs and Auth cleanup outcomes before any applicant reuses an email.
- Existing stale pending claims with missing R2 objects remain untouched and must be rejected before the applicants resubmit with fresh photos.

## Owner-approved public business ownership claim workflow — 11 December 2026

- [x] Public unowned-business claim workflow and privacy/security behavior approved by Owner.
- [x] Production audit confirmed 620 published businesses without an owner link; existing records and business listings were preserved.
- [x] Additive Supabase migrations `20261211111441_owner_business_claim_registration`, `20261211112443_allow_reclaim_after_owner_unlink` and `20261211132037_allow_multiple_business_claims` applied; live schema and indexes read back verified.
- [x] Public photo-upload and claim-submission Edge Functions deployed with multiple-applicant support; Admin management function deployed with WebP byte validation and ownership-conflict handling.
- [x] Admin registration UI shows all applicants, disables approval once a business is linked, and retains reject/review access for other applicants.
- [x] Public claim form has Show/Hide controls for Password and Confirm Password; Edge Function error bodies are surfaced to applicants and Admin.
- [x] Frontend changes, tests, migration source and documentation committed to `main` (code commit `4e8a5d1cdffc4bdfbf361bc70d43e2fd2e625e64`).
- [x] Exact-commit GitHub CI run `3007` passed, including frontend TypeScript, Deno Edge Function type-check, automated tests and production build.
- [x] Cloudflare Pages production deployment `09efce39-f0f9-4656-94d6-d713514f8893` succeeded for canonical `https://hellosadiqabad.com`.
- [x] Live Supabase migration/schema and Edge Function versions verified.
- [x] Owner confirmed the initial single-applicant public claim → Admin review → approval → Owner login/business-link workflow passed on 11 December 2026.
- [x] Follow-up implementation, automated regression tests and production deployment verified on 11 December 2026: multiple applicants may submit for one business; only one can be approved through the atomic finalizer.
- [ ] Owner manual regression acceptance: two applicants for one business, approve only the verified applicant, verify the second cannot receive ownership, and test both password visibility controls.
- [ ] Owner rejection acceptance remains pending.

Plan: `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.

## Phase 1 implementation checkpoint — Owner product submission + primary image — 10 December 2026
- [x] Owner product form, compressed private primary-image upload, submission-scoped media association, one Admin product+image decision, rejection/rollback cleanup and server-enforced pending-product capacity are implemented on main.
- [x] Existing implementation migrations `20261209145731` and `20261209151149` are applied; CI #2985 and exact Pages deployment for `ddfeacbc1110b1f3622f530e298c4297b2220c4d` were previously verified (historical checkpoint).
- [x] Read-only production diagnosis on 10 December confirmed product requests are inserted into `submissions` and the Admin moderation RPC returns all submissions.
- [x] Confirmed retry bug: JSONB idempotency comparison strips media/server fields asymmetrically, so the Owner's `image_url: null` causes an unchanged retry to fail.
- [x] Additive fix migration `20261210075523_fix_owner_product_submission_retry_idempotency.sql` applied; live function read-back confirms symmetric JSONB comparison.
- [x] CI #2998 passed all jobs for exact commit `62feffa579662e7f01f8b65b29e4a1332cafe3f5`; Pages deployment `6f7eb114-9abf-4811-a9d6-f7219b93e428` succeeded and canonical alias assigned.
- [ ] Owner/Admin manual confirmation of pending request visibility and retry/image attachment pending.
- Admin route: **Moderation Queue → Submissions & Claims** (All or **Owner Content**). Business Field Approval is not the Owner product-request queue.
- [x] Final repository migration path matches live ledger version `20261210075523`; CI #3000 passed for exact main commit `05d0df875c40182adeea625d915cb9dc92ff59b7`; Pages deployment `7de2083b-e782-42b8-909c-2f75f977ab65` succeeded with canonical alias.
- Phase 2 Unified Admin inbox, Phase 3 Buy Now/WhatsApp, Phase 4 Owner Portal redesign and Phase 5 Public Profile changes remain unapproved.

## Phase 0 audit completed — Owner Portal, Moderation & Product Ordering Simplification — 9 December 2026

- [x] Owner approved and Phase 0 read-only source/live-schema/RLS audit completed.
- [x] Confirmed product image picker is absent from the product form; product photos are separate media requests requiring an existing product ID.
- [x] Confirmed backend duplicate guard blocks multiple pending new products because all new requests share an empty payload product ID; server-side pending capacity reservations are not implemented.
- [x] Confirmed Moderation Queue All does not aggregate Business Field Review, product/business media, reviews and offer posters; specialized review sources remain separate.
- [x] Confirmed Product Detail lacks Buy Now while secure Guest Store Orders, private Owner Store Orders and Customer Book synchronization already exist.
- [x] Audited Owner navigation (5 groups/20 destinations) and dashboard/Store Orders complexity; progressive disclosure is preferred over removing features.
- [x] Audited Public Business Profile section navigation and product View All; no wholesale redesign justified by source audit alone.
- [x] Verified live Supabase project healthy, migration ledger last version `20261207213924`, and RLS/private-order access boundaries for relevant tables.
- [x] Owner separately approved Phase 1 implementation on 9 December 2026 (product form + bundled primary image + one-decision product moderation + concurrent pending products with server-enforced capacity).
- [ ] Phase 1 implementation and verification in progress; no completion/manual-acceptance claim yet.

## Owner-requested workflow simplification — 9 December 2026

- [x] Read-only audit recorded existing Public Business Profile, Product Detail, product photo upload/moderation, Admin Moderation Queue, Guest Store Orders, Owner Store Orders and Customer Book systems.
- [x] Created the cross-workstream plan: `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.
- [x] Recorded the proposed one-request product + primary image flow, multiple pending product requests within server-enforced plan capacity, unified Admin All Requests inbox, Buy Now → saved order → prefilled WhatsApp handoff, and simplified Owner Portal information architecture.
- [x] Confirmed the cancelled Centralized Shopping Marketplace remains out of scope; direct purchase is only from one business's own product detail page.
- [x] Owner plan review and Phase 0 read-only audit sign-off.
- [x] Owner separately approved Phase 1 implementation on 9 December 2026; Phase 1 is now the only active implementation scope.
- [ ] Phase 1: product form/image bundle + multiple pending product requests with server-side plan reservations (in progress).
- [ ] Unified Admin request inbox implementation.
- [ ] Product Buy Now/order/WhatsApp handoff implementation.
- [ ] Owner Portal navigation/workspace simplification.
- [ ] Evidence-based Public Business Profile complexity fixes.
- No application code, database/schema/RLS/Auth/storage, business/customer/order data or production behavior changed in this planning update.

---

## Owner Edit Listing — preserve unsaved form data on tab return — 9 December 2026

- [x] Fixed the background-refresh lifecycle so Owner Edit Listing remains mounted while its business data refreshes after returning to a Chrome tab.
- [x] Initial loading still shows the existing skeleton; background refresh keeps the current editor and unsaved values visible.
- [x] Switching to another business continues to reset the form using that business's saved values; no private Owner draft is persisted to browser storage.
- [x] Added automated source-contract regression coverage.
- [x] GitHub CI run #2933 (`48262937870`) passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function type-check for exact current `main` commit `3740a1f52f7fd53fd0c9b65a1fb723c52c76c844`.
- [x] Cloudflare Pages deployment `808d237a-6517-4710-9e6e-723b83ad9392` succeeded for that exact commit and assigned the canonical `https://hellosadiqabad.com` alias.
- [ ] Owner manual acceptance / real browser behavior confirmation pending.
- No database/schema/RLS/Auth or business data changes.

---

## Public Business Profile — Phase 4 acceptance and Phase 5 increment 1 — 9 December 2026

### Phase 4 acceptance and final trust audit

- [x] Owner confirmed Phase 4 increment 2 manual tests passed: keyboard-only focus, screen-reader map description, direct directions, Urdu RTL map, verified/unverified status and mobile/desktop. Phase 4 increments 1 and 2 are manually accepted.
- [x] Live Supabase audit: approved-only public review RLS/query, approved-only rating recalculation trigger, zero aggregate mismatches across 585 published businesses, and is_verified protected by guard_business_columns.
- [x] No database, RLS, Auth, review, rating, verification, business or customer data changed.

### Phase 5 increment 1 — SEO baseline and safe performance/accessibility fixes

- [x] Googlebot live profile response: HTTP 200, business title/description, self-canonical, Open Graph title, one LocalBusiness/BreadcrumbList JSON-LD graph and rendered H1.
- [x] robots.txt live response HTTP 200, public crawl allowed, canonical sitemap referenced.
- [x] sitemap.xml live response HTTP 200 with 713 unique URLs and 583 business URLs.
- [x] Desktop Lighthouse baseline for the sampled profile: Performance 90, Accessibility 91, Best Practices 100, SEO 100; LCP 1,454 ms, CLS 0.0036, TTFB 136 ms.
- [x] Defer Leaflet JS/CSS until the map is mounted; eager-load the above-fold cover; improve profile contact contrast, language/directions accessible names and footer touch target; add a bilingual map-load fallback.
- [x] Add regression coverage for deferred map assets, cover loading, approved-only reviews, protected verification field source and accessibility fixes.
- [x] Cloudflare Pages deployment dc7a80d5-1181-4db8-b95f-03f53566b8e9 succeeded for exact application commit b39a47555d84b90b394b69e5abbbd1f69184a24e; canonical alias assigned.
- [x] GitHub CI #2921 (48161857229) passed TypeScript, automated tests, production build, SDK Jobs syntax and Supabase Edge Function type-check for that exact application commit.
- [x] Documentation checkpoint CI #2923 (48162327147) passed for the project-doc update; Cloudflare Pages deployment 5790b229-3904-434a-b44b-11121d8a0279 succeeded and assigned the canonical alias.
- [ ] Owner manual acceptance for Phase 5 increment 1 is pending.


### Approved malformed business URL repair — 9 December 2026

- [x] Owner approval received; only the two verified published business slug values were updated. Existing business IDs and all other fields were preserved.
- [x] Added exact old-slug/stable-ID aliases and guarded crawler 301 redirects; browser routing replaces the URL with the current canonical slug.
- [x] Regression tests cover both aliases, published/unpublished behavior and unknown malformed paths.
- [x] Googlebot production checks verified both old URLs return 301 and both canonical pages return HTTP 200 with correct title, self-canonical and LocalBusiness/BreadcrumbList data.
- [x] Sitemap verified: 715 unique URLs, including all 585 published business URLs; both new slugs included and old malformed slugs excluded.
- [x] GitHub CI #2925 (`48164402617`) passed; exact-commit Pages deployment `87818fb6-a840-44e1-9163-8f4d5be8476d` succeeded.
- [x] Owner confirmed all manual tests passed on 9 December 2026: both old URLs open the correct business and change to the canonical address; both new canonical URLs open the matching businesses. Owner manual acceptance complete. No Google indexing/ranking claim.

### Open SEO/performance issues

- [ ] Lighthouse post-fix and mobile results remain pending. OpenSEO audit `2f0e3843-4212-4b17-8d5b-098616921cd7` attempted 20 mobile/desktop samples but all failed with `INSUFFICIENT_CREDITS`; do not claim a post-fix score or speed gain. Initial desktop baseline remains one profile only: Performance 90, Accessibility 91, Best Practices 100, SEO 100; LCP 1,454 ms, CLS 0.0036, TTFB 136 ms.
- [ ] Plain 50-page non-JS crawl (audit `2f0e3843-4212-4b17-8d5b-098616921cd7`) read only SPA shell (0 words/H1/links), generated 50 JavaScript-rendering warnings and 48 canonical-to-home info rows, with 0 critical issues and 665 URLs outside the sample. These are crawler-mode limitations, not proof of Google exclusion or actual page canonicals. JavaScript-rendered crawl attempt was refused for insufficient credits; rerun when credits/source are available.
- [x] Owner approved and both malformed published slugs were corrected in place: پرویز موبائل `-fja` → `parvez-mobile-shop-sadiqabad-main-fja`; فیصل موبائل `-rvi` → `faisal-mobile-shop-khalid-bazar-rvi`. Old values remain as exact stable-ID aliases; Googlebot requests return HTTP 301 to the canonical pages. Live DB audit: 585/585 published rows have valid slugs, zero leading-hyphen values. Production sitemap: 715 unique URLs, 585 business URLs; both canonical URLs included, old slugs excluded. CI #2925 passed and exact-commit Pages deployment succeeded. Owner normal-browser acceptance remains pending.
- [x] Search Console data for 8 Nov–5 Dec 2026 recorded: homepage 353/556 clicks/impressions (avg pos 2.8); /map 28/1,613 (CTR 1.74%, avg pos 7.8); Main Street area 6/256 (CTR 2.34%, avg pos 6.2); `/add-business` excluded by noindex as intended. New canonical Parvez/Faisal URLs are currently unknown to Google; too soon after 9 Dec deployment to infer a problem. Inspire and Bakhtawar canonical inspections still reflect last crawl on 8 Dec, before redirects deployed; recheck after recrawl.
- [ ] Google indexing/ranking is not established by these checks; Search Console URL Inspection remains separate.

### Owner-reported profile layout refinements — 9 December 2026

- [x] Keep the cover image at 16:9 on mobile and use a shorter 16:4 frame from the desktop breakpoint upward.
- [x] Keep the complete Home / Category / Business breadcrumb and PKT Open Now status in one clean row immediately below the cover, never over the cover image.
- [x] Avoid repeating Category, primary phone and address facts in the quick-facts area; keep category in the breadcrumb, area in quick facts, and contact/address information in the dedicated contact section. The primary phone value is rendered once as a validated clickable tel link.
- [x] Remove the duplicate mobile sticky action bar (Call, WhatsApp and Bookmark); retain the single phone link, WhatsApp and Inquiry actions in the contact section and the existing share/save/QR controls in the cover header.
- [x] Show only the first four existing published products initially. Add an accessible View All / Show Less control that expands or collapses the already-fetched catalogue; reset the expanded state when navigating to another business.
- [x] Preserve existing product query bounds, entitlement checks, product detail links, variants, prices, image fallbacks, cart/store checkout, business data, SEO and offline behavior. No database, RLS, Auth or image-upload changes.
- [x] Add regression coverage for responsive cover ratios, breadcrumb/status placement, single phone/address display, no duplicate sticky actions and four-product View All behavior.
- [x] GitHub CI run #2900 (`48143681653`) passed for exact application commit `7d16634c11bc6b6ffe58a2dd62a261ed23b1b4e3`.
- [x] Cloudflare Pages production deployment `379948c1-d71c-463c-954e-c5c65f40bbd0` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed desktop/mobile cover, breadcrumb/Open Now, duplicate-information/actions and four-products-plus-View-All checks passed in English and Urdu.
- [x] Owner confirmed gallery Lightbox open, swipe, zoom and close checks passed.
- [x] Owner confirmed deferred video/map loading, video playback and map marker checks passed.
- Latest application commit: `7d16634c11bc6b6ffe58a2dd62a261ed23b1b4e3` on main.
- No database/schema/RLS/Auth/business/customer/order/image-upload changes were made.
### Owner-reported gallery and cover fixes — 8 December 2026

- [x] Fix gallery viewer placement by rendering the Lightbox through a portal directly under `document.body`; this prevents transformed page-entry ancestors from trapping the fixed overlay and interfering with page scroll.
- [x] Add an explicit image-loading option to the shared image component. The active full-size Lightbox image now loads eagerly while normal profile/gallery thumbnails retain lazy loading and async decoding.
- [x] Change the public business cover viewing frame from fixed heights to a responsive 16:9 aspect ratio; existing source image and cover fallback behavior remain unchanged.
- [x] Add regression source-contract tests for portal rendering, eager active-photo loading, default lazy loading and the 16:9 cover frame.
- [x] GitHub CI run `48138671310` passed automated tests, TypeScript, production build and Edge Function checks for final exact commit `9702cc1c2d361f0ee447d72a71f2266e0e640b36`.
- [x] Cloudflare Pages deployment `33636654-56c6-4585-a2bf-7243319d8fe9` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed gallery Lightbox no-freeze, close/next/previous/swipe/zoom and responsive cover checks passed.
- [ ] Production browser behavior and Owner manual acceptance remain pending until Owner confirms the tests.

## Public Business Profile — Phase 3 increment 2 — 8 December 2026

- [x] Owner confirmed all Phase 3 increment 1 manual tests passed: multiple active offers and offer links, product images/cards, variant price ranges, missing images/prices, Urdu/English on mobile/desktop, product detail and existing Cart.
- [x] Owner manual acceptance for Phase 3 increment 1 recorded.
- [x] Existing gallery images already use native lazy loading and asynchronous decoding; shared component behavior and Lightbox are preserved.
- [x] Embedded video iframes now use native lazy loading and a restrictive referrer policy.
- [x] Leaflet map initialization and OpenStreetMap tile requests are deferred until the map preview approaches the viewport, with a 240px observer margin and a safe fallback when IntersectionObserver is unavailable.
- [x] Existing map provider, coordinates, marker, layout, offline public snapshot and Free/Premium visibility are preserved.
- [x] GitHub CI run `48132096844` (run #2892) passed build and Edge Function jobs for exact commit `7e676939f3a6d9c02fbcfa299610b4233c923efc`.
- [x] Cloudflare Pages deployment `ce2c1c2a-56d5-4968-a1f8-441ae6969be5` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed deferred video/map loading, video playback and map marker checks passed; increment 2 manually accepted.
- **CANCELLED — Centralized Shopping Marketplace:** do not resume or schedule without fresh explicit Owner approval. Existing individual product pages, existing Cart/store checkout and approved Owner Store Orders remain in scope only as existing workflows; no centralized cross-business marketplace.

---

## Owner decision — Centralized Shopping Marketplace CANCELLED — 8 December 2026

- [x] The separate Centralized Shopping Marketplace plan is cancelled. Do not resume, implement, or schedule that plan unless the Owner explicitly approves it again.
- This cancellation does not cancel existing individual product detail pages, existing cart/store checkout code, or approved Owner Store Orders. Preserve those existing workflows; do not expand them into a centralized cross-business marketplace.
- Public Business Profile Phase 3 is limited to presenting each business's existing published products, services and active offers. It does not authorize a new marketplace, checkout or delivery network.

---

## Public Business Profile — Phase 4 — reviews, location and trust — 9 December 2026

### Increment 1 — review, location and hours clarity

- [x] Improve approved review cards with author/date/rating hierarchy and readable comment presentation; show dated Owner responses when timestamps exist.
- [x] Remove the false 5.0 rating fallback; aggregate appears only when the stored rating is finite and the stored count is positive.
- [x] Improve address/landmark grouping and label the existing deferred map preview.
- [x] Localize Today/Closed operating-hours labels in Urdu; preserve PKT time logic.
- [x] Add source-contract regression tests for rating honesty, dated responses, location and bilingual hours.
- [x] GitHub CI run #2904 (`48155617801`) passed all required checks for exact application commit `1de7df596b3d73e4f35dcd12cacad9c565f73bbc`.
- [x] Cloudflare Pages production deployment `c8a927eb-8304-45e0-bc23-2423bc81aa60` succeeded for that exact commit.
- [x] Owner confirmed all eight manual checks passed on 9 December 2026, including reviews, rating aggregate, Owner response, address/landmark, map/directions, bilingual hours and mobile/desktop.

### Increment 2 — map directions and accessibility

- [x] Add bilingual screen-reader descriptions to the deferred map region and rendered map; keep Leaflet tiles left-to-right in Urdu RTL.
- [x] Add a contextual Google Maps directions link below the map using the existing safe directions URL and directions analytics event.
- [x] Add visible keyboard focus outlines to all profile links and buttons.
- [x] Hide decorative verification/map icons from assistive technology while preserving visible verified text.
- [x] Add source-contract regression tests for accessible map semantics, direct directions, keyboard focus and decorative icons.
- [x] GitHub CI run #2911 (`48158195019`) passed TypeScript, automated tests, production build, SDK Jobs syntax and Supabase Edge Function type-check for exact application commit `3343dfcfe6528361dc8be3834ff7eac4ebcb018a`.
- [x] Cloudflare Pages production deployment `0235fd61-abba-4516-869a-4bcf53c82872` succeeded for exact commit `3343dfcfe6528361dc8be3834ff7eac4ebcb018a`; canonical alias is assigned.
- [ ] Owner manual acceptance: keyboard-only navigation/focus, screen-reader map description, directions link, Urdu RTL map layout and verified status on mobile/desktop.

- No database, RLS, Auth, review records, moderation workflow, rating calculation, image upload, map provider, business/customer/order data or plan entitlement changes.
- Preserve verified status semantics and review moderation/rating calculations; no review submission or moderation rules changed.

## Public Business Profile — Phase 3 increment 1 — 8 December 2026

- [x] Owner confirmed Phase 2 manual acceptance.
- [x] Public profile now presents every active offer returned by the existing published-business query, including existing image, valid discount label, validity end date and canonical offer detail link where available.
- [x] Product cards now use consistent image areas, first-photo fallback, de-duplicated extra photos, active variant chips and accurate base/variant price labels; unknown or invalid prices are omitted.
- [x] Existing product/offer queries, plan entitlements, publication controls, canonical detail links, offline behavior and checkout/store workflows remain unchanged.
- [x] Added helper tests for price/discount formatting and source-contract tests for offer/product presentation.
- [x] GitHub CI run `48130130286` (run #2890) passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function type-check for exact commit `88bc8804444fc602a2ec4fbeb0b1bc9d30837e6d`.
- [x] Cloudflare Pages deployment `c880551c-3cd5-4c70-8eb7-30f99a8a3953` succeeded for that exact commit; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Owner manual acceptance for this Phase 3 increment.

---

## Public Business Profile — Phase 2 quick facts — 8 December 2026

- [x] Added bilingual first-glance business facts: PKT open status, available category/area, validated primary phone and verified address fields; missing facts are omitted.
- [x] Consolidated the existing Directions action into the quick-facts area and removed duplicate desktop/mobile Directions controls; same URL builder and event tracking retained.
- [x] Preserved existing Call/WhatsApp validation, plan entitlements, map, contact details, profile data and SEO behavior.
- [x] Added automated regression coverage for conditional facts and one Directions action.
- [x] TypeScript, automated tests, production build, dependency advisory gate and Supabase Edge Function type-check passed in GitHub CI run `48103239042` (run #2886).
- [x] Cloudflare Pages deployment `40eb354d-a0ef-4d80-a0f7-253d151a1a2b` succeeded for exact main commit `62f89ede480d5f26d635593caaf3bc01e5df443b`; canonical alias assigned.
- [x] Owner confirmed all Phase 2 manual tests passed on 8 December 2026.

---

## Public Business Profile — mobile navigation visual polish — 8 December 2026

- [x] Updated section navigation to icon-and-label touch chips inside a subtle branded panel.
- [x] Added swipe hint, horizontal scroll snapping, hidden scrollbar and improved touch target size.
- [x] Preserved conditional section visibility, anchor destinations, Urdu RTL and desktop wrapping.
- [x] GitHub CI run `48101653536` (run #2879) passed all jobs for commit `bc0e238201a0d0f9d9ee495dbcb95f767d3589c3`.
- [x] Cloudflare Pages production deployment `731d744c-3a6a-4ec5-84ef-6048173aa225` succeeded for that exact commit and assigned the canonical alias.
- [x] Owner confirmed all mobile navigation visual-polish manual tests passed on 8 December 2026.
- Active plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`.

---

## Public Business Profile UI/UX — 8 December 2026

- [x] Owner approved Phase 1 as the first priority in the new roadmap.
- [x] Read-only audit of existing profile route, public data contract, products fetch, SEO helpers, review/share components and mobile UX completed.
- [x] Added in-page navigation for available profile sections and stable section anchors.
- [x] Desktop Call Now action now requires a valid primary Pakistani phone number.
- [x] GitHub CI run `48072164898` passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function type-check.
- [x] Cloudflare Pages production deployment `1b2b2a79-4a91-4678-947a-05e48a9fc5c4` succeeded for exact main commit `6ec2030a929824fc14e5db49e8ab4177c34a85ff`; canonical alias assigned.
- [x] Owner confirmed all manual tests for the initial section-navigation/contact increment passed.
- [ ] Manual acceptance of the subsequent mobile navigation visual polish.
- Active plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`.

---

## Owner Customer Book — Repeat order-history indicators — Owner acceptance PASS — 8 December 2026

- [x] Owner confirmed all six manual tests passed: first recorded order for one linked order, repeat customer for two linked orders, correct count, cross-business isolation and mobile labels.
- [x] Acceptance recorded; implementation remains business-scoped and reuses existing Customer Book data. No database migration or production customer data mutation was required.
- [ ] CI status for the final combined implementation/test commit remains unverified; do not infer a pass from the queued earlier helper commit.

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
# Owner-approved subscription model change — 7 December 2026

- [ ] Replace the three-tier Free/Basic/Premium model with exactly **Free** and **Premium**. Free remains Rs. 0 with all Free features; Premium contains all paid features.
- [ ] Initial Premium catalogue: Rs. 749/month and Rs. 7,190/year. Super Admin manages both prices in Admin Panel; public, Owner and Admin screens and new assignment calculations use the same centrally stored current prices.
- [ ] Re-audit entitlements: preserve explicitly Free capabilities; move former Basic-only and shared paid capabilities into Premium; remove Basic from new plan comparisons, requests, assignments and renewals.
- [ ] Preserve existing Finance receipts, historic assignment snapshots and active subscription prices. Price changes are effective-dated and apply only to new assignments/renewals.
- [ ] Existing Basic subscription transition is pending Owner decision. No automatic conversion/cancellation/repricing/downgrade until confirmed.
- [ ] Retain existing yearly installment and expiry safeguards unless separately changed. No subscription activation or checkout unlock is authorized by this planning update.
- [ ] First implementation workstream: audit live subscription/Finance schema and code, all Admin/Owner/public price consumers, plan entitlement gates, RPCs, renewal/upgrade/expiry flows and legacy Basic paths; then implement with regression tests.

# Latest checkpoint — Owner Store Order Invoice Print/PDF — 7 December 2026

- Owner Store Order Details now includes **Print / Save PDF**. It opens a clean A4-friendly invoice document using the existing server-loaded order snapshot; the browser print dialog can print it or save it as PDF.
- Invoice includes the selected business's current name/address/area/phone/email only when its ID matches the order's business, customer/delivery details, order date/number, item/variant, quantity, unit price, line total, subtotal, delivery fee and order total.
- Payment status and fulfilment status are explicitly separate. Invoice does not claim unpaid/pending orders are paid, does not expose payment proof/reference, Owner-only notes, decision reasons or customer private notes, and does not mutate order/payment state.
- Dynamic text is HTML-escaped. A mismatched selected business cannot leak its contact information into another business's invoice. No schema/migration, RLS, subscription, financial ledger, checkout lock or customer/order record changed.
- Application commit: `6fe1a275c1f81de32e04898a6f9ddf8f719d5e81`. GitHub CI run `47813394672` passed both jobs: TypeScript, automated tests (including invoice content/escaping/business-isolation tests), production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function typecheck.
- Cloudflare Pages deployment `69462107-a053-4b18-8869-e4e00a628132` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`. Authenticated Owner browser/print-dialog behavior has not been manually verified.
- No real customer/order/payment/financial records were created or changed. Owner integrated manual acceptance remains deferred until the full BMS build is complete. Guest checkout remains locked.
- Duplicate Order backend/UI implemented, CI passed and exact production deployment verified for commit `50fcdfbe148bbe13b4222b5edea3c830e0f1fb6c`; Owner confirmed all manual tests passed. CSV/PDF report increment is implemented, CI passed and exact production deployment is verified for commit `f0e098f07c29fc4dfd35dd2b71c288fea4c057e1`; Owner confirmed all manual tests passed. Bulk fulfilment update implementation is underway. It copies customer/delivery and original item-price snapshots into a new Cash Due/Pending Owner Manual order, never payment evidence/status, dispatches, decisions, notes or old history. Uses server-side Owner/Premium authorization and active product/variant validation.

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

## Owner Store Orders — private internal notes increment — 7 December 2026

- [x] Added private append-only Owner notes in Order Details. Notes are scoped through the selected order's owning business, server-stamped and 3–1000 trimmed characters.
- [x] Migration `20261207130000_owner_store_order_internal_notes` applied to the existing Supabase project. Private table RLS enabled; anon/authenticated/service_role have no direct table privileges; immutable trigger prevents update/delete. Public add-note wrapper is SECURITY INVOKER, enforces Basic/Premium entitlement, and anon EXECUTE is denied.
- [x] Detail RPC returns private notes only to the active owning Owner. Admin read-only detail and customer/public flows do not receive note content. Audit log records note ID/length, not the private note body.
- [x] GitHub CI run `47708239040` passed for application commit `fe92cfa699a484fe2e06da8ba7d97ca704a37e04`: TypeScript, automated tests, dependency advisory gate, SDK Jobs syntax, production build and Supabase Edge Function typecheck.
- [x] Cloudflare Pages deployment `befc5708-a8da-4c6a-9f13-6b6b421e2742` succeeded for the exact application commit; canonical alias `https://hellosadiqabad.com` assigned.
- [x] Rollback-only synthetic trigger test confirmed internal notes reject UPDATE and DELETE. Live note table currently contains zero rows; no real order/customer data was used for testing.
- [ ] Owner manual desktop/mobile acceptance remains deferred until the integrated Business Management System is ready.
- [ ] Customer-provided delivery instructions and customer messaging remain separate pending work.

## Owner Business Management System — Phase 2 date filter increment — 7 December 2026

- [x] Add Owner Store Orders From/To date inputs with inclusive PKT calendar-day semantics and clear-date action.
- [x] Apply date filtering server-side before pagination while retaining current search/status/sort, selected-business isolation and Basic/Premium entitlement checks.
- [x] Add unit coverage for valid, partial, malformed and reversed date ranges.
- [x] GitHub CI run `47703441463` passed TypeScript, tests, build, dependency advisory gate and Edge Function checks.
- [x] Cloudflare deployment `1d5fca61-a546-4253-8139-602518f89e04` succeeded for exact commit `615617190985fd7d1b8d839475aa0ce58e0b2068`.
- [ ] Logged-in Owner production behavior and integrated manual acceptance remain pending.
- [ ] Integrated Owner desktop/mobile manual acceptance remains deferred until the complete system build.

## Owner-requested Premium free trial — 8 December 2026
- [x] Owner confirmed one approved trial per Owner account lifetime, attached to exactly one selected business; rejected applications do not consume the entitlement.
- [x] Additive live Supabase migrations `20261207204026_owner_premium_free_trial`, `20261207204103_guard_premium_trial_submission_workflow`, `20261207204653_premium_trial_pending_owner_unique_guard` and `20261207204831_premium_trial_finance_metrics_and_action_guard` applied. Private trial ledger, RLS/no-direct-access, owner/admin RPCs, dedicated submission guards and 15-minute expiry status job are active.
- [x] Server-side approval grants Premium on the selected published Free business for exactly one calendar month; the existing effective-plan logic falls back to Free after expiry without deleting any business/store/financial data.
- [x] Existing paid upgrade/payment-verification/Finance flow is reused; a verified paid Premium request during trial starts its paid period after the trial expiry. Trial approvals create no Finance receipt and are excluded from paid-subscription Finance counts.
- [x] Owner Plan & Payment UI and Admin Moderation Queue UI are deployed. TypeScript, automated tests, production build and exact Cloudflare Pages deployment pass on commit `c1b0e2418e4fdad7cb1bac033dce465dfb8f2765`.
- [ ] Owner/Admin manual acceptance remains pending. Guest Checkout remains locked; no real trial request or test Owner/business was created.

## Owner Business Management Center — Global Search implementation — 7 December 2026

- [x] Audited Owner routes, module search contracts, live schema/migrations and plan limits.
- [x] Applied additive `20261206195430_owner_global_search` migration: private, bounded, active-Owner/business-authorized search with effective-plan gating.
- [x] Added shared Owner Global Search UI to common Owner pages and Store Orders; requests are debounced and stale results/business-switch data are cleared.
- [x] Added navigation/search-term handoff to existing Orders, Customers, Expenses and Products pages, including all-date expense search and local product filtering.
- [x] Added unit tests for allowed result types, minimal response projection, destination mapping and result bounds.
- [x] GitHub CI `47694626607` passed TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck.
- [x] Cloudflare Pages deployment `ec1faed8-8cc1-449e-94e3-58f0c61eacd2` succeeded for exact commit `b06aaa287af877a7b3d1d2df8019aa11aa8f4cfd` on `main` and production alias `https://hellosadiqabad.com`.
- [ ] Logged-in Owner production behavior and manual acceptance remain pending.
- [ ] Owner manual acceptance remains pending until the integrated system build.
- Known follow-up: existing module CRUD/list RPCs do not all enforce the approved plan matrix. This increment applies plan gating to Global Search only; existing CRUD access is unchanged pending a separate entitlement-hardening review.

## Phase 6 — end-to-end acceptance, QA retirement and final launch-gate audit — 6 December 2026

- [x] Owner confirmed the full synthetic guest journey passed: Super Admin guest order creation, guest-token-bound payment proof, WebP compression/upload, confirmation/replay protection, Owner private preview, payment verification and fulfilment completion.
- [x] Evidence `c6729be0-db6f-437a-b3b4-a9694c26ff86` verified in live DB: evidence status `verified`; linked PKR 1 guest order payment `verified`, fulfilment `completed`; WebP size 44,278 bytes.
- [x] Existing cleanup worker deleted the exact private R2 object (HTTP 200, claimed 1, deleted 1, retry 0); a fresh inspect capability returned HTTP 404 for the exact object key.
- [x] Exact evidence, order item, order, synthetic customer, inactive QA product, disabled fake payment method and exact-object capabilities removed. Final counts zero; system audit logs retained.
- [x] Temporary QA Admin component/nav/route/API helper, Edge Function QA branch and old test harness removed. QA RPCs dropped by migration `20261206180222_phase6_remove_guest_checkout_qa_harness`; retirement regression test added.
- [x] GitHub CI run `47682764071` passed all jobs for commit `65660c9207dc2013de5c40bba59c155ba2ce2479`; exact Cloudflare Pages deployment `c982adf4-40ef-4ab1-a966-c4cd8a0116a6` succeeded for the same commit.
- [x] Edge Functions `create-guest-store-order` v7, `store-payment-proof` v5 and `cleanup-expired-store-payment-evidence` v4 are ACTIVE and their deployed sources match GitHub main.
- [x] Frontend and server checkout locks are both false. Live guest-order endpoint smoke returned HTTP 503 `Guest checkout is not open yet.`.
- [x] Read-only launch-gate audit: Test Business Awais remains published on its Basic plan; no store settings, delivery areas, payment methods or QA product/order/evidence/capability/RPC rows remain. Cleanup cron remains active at 02:00 UTC.
- [ ] Production launch / four-business paid-plan test is a separate decision. Do not unlock checkout or activate subscriptions until the Owner explicitly approves that launch scope.

## Phase 6 — cleanup worker failure-path automated coverage — 6 December 2026

- [x] Added a dependency-injected cleanup-batch helper used by the production payment-evidence cleanup Edge Function without changing authentication, R2 capability, private bucket or database RPC contracts.
- [x] Added five isolated tests for successful deletion, media HTTP failure, network exception, capability issuance failure and database completion failure; local isolated run passed all five.
- [x] Exact-main CI run `47622743387` passed TypeScript, automated tests, production build, dependency advisory gate and Edge Function checks for commit `5b436c7ad8ea3f1d0df751505d7f94fb5d713b73`.
- [x] Cloudflare Pages deployment `8548b262-6d6b-4c91-bf92-80277be8d832` succeeded for the exact commit; canonical alias attached.
- [x] Supabase cleanup Edge Function ACTIVE v2; deployed entrypoint, helper and shared capability helper match GitHub main byte-for-byte. Vault-authenticated production smoke call returned HTTP 200 with an empty batch (`claimed=0, deleted=0, retry_scheduled=0`).
- [ ] Actual deployed-worker forced R2 failure/retry integration remains pending; no unsafe production fault injection performed. Checkout remains locked.

## Owner Dashboard Business Management Center increment 2 — Owner manual acceptance passed — 6 December 2026

- [x] Owner explicitly confirmed all 12 manual tests passed: Today/7D/30D/90D KPIs; Sales, Orders, Expenses and Active Customers; Total Interactions arithmetic (Calls + WhatsApp + Directions + Shares, excluding Profile Views); financial chart and CSV; Customer create/search/edit/archive; Expense create/edit/filter/archive; manual Order create with server-calculated price and Cash Due; edit/archive restrictions; cross-business isolation; desktop/tablet/mobile layout; and Admin Store Orders read-only controls.
- [x] Owner manual acceptance is complete for Dashboard increment 2. The implementation, CI, deployment and live migrations remain documented in `docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md`.
- [x] This acceptance does not unlock guest checkout or activate any subscription/paid plan. Phase 6 remains a separate gated workstream.

## Owner Dashboard Analytics & Reports — increment 1 prepared for CI — 6 December 2026

- [x] Owner authorized a refreshed desktop/mobile Owner dashboard with analytics, reports, payment/order snapshots, customer insights and operational shortcuts.
- [x] Added docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md and updated Owner Portal audit and Business Growth master plans.
- [x] Increment 1 adds responsive overview, 7/30/90-day profile KPIs, professional SVG engagement trend, profile health, action centre, quick access, latest-five Owner-scoped orders and payment snapshot.
- [x] Premium customer insight is limited to the latest-five sample and existing analytics_full entitlement. Basic users see the Premium boundary.
- [x] CSV reports cover engagement totals/daily series and latest-five order summaries; customer phone/address are excluded and formula-leading text is neutralized.
- [x] No new database migration/table/counter, plan setting, checkout unlock, subscription activation or Admin write permission was introduced.
- [x] GitHub CI passed (run 47572692597): TypeScript, automated tests, production build and Edge Function checks.
- [x] Cloudflare Pages production deployment 901acb82-74dc-46a7-98a7-c2b402d4592a succeeded for exact app commit e91a949343a9066de43ab4e1dc639ace0f3bc3ba and assigned https://hellosadiqabad.com.
- [ ] Owner manual desktop/mobile acceptance is pending.
- [ ] Full-range sales/payment aggregates and a complete customer records module remain planned for a separate secured increment.

## Phase 6 — Owner Orders UI accepted; temporary fixtures cleaned — 6 December 2026

- [x] Owner confirmed all Owner Orders desktop/mobile tests passed: headed table, all four order lookups, customer/phone search, payment/fulfilment filters, newest/oldest sorting, View Order, eight-event timeline, private proof screenshots, Verify, Reject with reason, full fulfilment progression, responsive mobile sheet, internal scrolling, close/Escape, focus trap/restoration and no page-wide horizontal overflow.
- [x] Owner confirmed Admin → Finance → Store Orders (Read-only) regression passed; updated statuses appeared and mutation controls remained absent.
- [x] Removed exactly four synthetic orders, four order items, four evidence rows, one issued order-scoped capability, exact inactive/soft-deleted synthetic product and four exact private R2 WebP objects.
- [x] Verified zero DB orders/items/evidence/capabilities/product leftovers and empty R2 prefix. Audit log history was preserved.
- [x] Test Business Awais remains published on Basic with original Owner link and unchanged business updated_at.
- [x] Owner Orders UI increment 1 remains deployed from app commit 32a969356ba96f7743a33b20a2cdd2391cec43b9; CI and exact Pages deployment passed as documented below.
- [ ] Actual deployed cleanup-worker R2 deletion-failure/retry integration remains untested; retry schedule/reclaim logic passed rollback-only DB tests.
- [ ] Final Phase 6 acceptance review remains open. Guest checkout remains locked and no plans/subscriptions were activated.

## Phase 6 Admin read-only browser acceptance — 6 December 2026

- [x] Owner confirmed all Super Admin Store Orders read-only tests passed, including viewing both private WebP proof screenshots after the POST/capability-header fix.
- [x] The acceptance is limited to Admin list/detail/private-preview and read-only controls. No order payment or fulfilment state was changed as part of this confirmation.
- [x] Documentation checkpoint commit `f65884ac12730bd955072a9528d7551f1f6e61c2` passed GitHub CI run `47560754985` (build, automated tests, TypeScript and Edge Function checks); exact-commit Cloudflare Pages deployment `11cbc4bf-4ccc-4906-b751-8adcd18ef172` succeeded with canonical alias `https://hellosadiqabad.com`.
- [ ] Owner authenticated order review and fulfilment workflow remains the next manual gate. Guest checkout remains locked.

## Phase 6 Admin private screenshot preview — Owner-confirmed — 6 December 2026

- [x] Owner confirmed all Super Admin read-only order inspection tests passed, including private screenshot preview after the deployed POST/capability fix.
- [ ] Owner-side preview, Verify/Reject and permitted fulfilment workflow still require manual acceptance.
- [ ] Recheck Admin read-only statuses after Owner actions; then clean exact synthetic fixtures and verify no leftovers.
- [x] Guest checkout remains locked; no subscription plans activated.

## Phase 6 private payment-proof preview fix — 6 December 2026

- [x] Fixed shared Owner/Admin private proof preview request from GET to POST with the one-time capability header.
- [x] Regression tests cover POST method, capability header, WebP blob response and non-success response.
- [x] GitHub CI `47558783005`: build and Edge Function jobs passed for `fc9658f4bcf6dbfdb7538f0c597d3debde6625a0`.
- [x] Matching Cloudflare Pages production deployment `cbee8bfc-aee7-44b7-af18-8d8c7ffb948f` succeeded with canonical domain alias.
- [x] Deployed `store-payment-proof` Edge Function remains ACTIVE v5.
- [x] Read-only DB check: the two labelled Awais QA orders remain pending verification with one WebP evidence record each; this task made no order-state changes.
- [ ] Admin and Owner authenticated browser preview/action acceptance remains pending. Exact synthetic fixtures and R2 objects must be cleaned up after acceptance and verified absent.
- [x] Guest checkout remains locked in both frontend and server.
- Next: Super Admin re-tests private screenshot preview, then Owner completes both previews, payment Verify/Reject and allowed fulfilment tests.

## Phase 6 safe verification checkpoint — 5 December 2026

- [x] Rollback-only synthetic cleanup-failure test passed: retry delay 2/4/8/16/24/24 hours, no premature reclaim, and 15-minute stale-deletion recovery. Fixture transaction rolled back; zero synthetic business/order/evidence rows remain.
- [x] Live RLS, Owner-vs-Admin RPC grants, Super Admin role checks, audited Admin read-only interface and active Owner proof preview authorization reviewed.
- [x] Deployed payment-proof v5, cleanup v1 and Admin inspection v1 Edge Function entrypoints match GitHub main; Admin inspection requires JWT. Frontend/server checkout flags remain false.
- [ ] Actual R2 deletion failure/retry through the deployed cleanup worker, authenticated Owner/Admin browser workflows and Owner manual acceptance remain pending.
- [ ] Live binary WebP upload remains deferred by Owner instruction. Checkout stays locked.
- No application code or persistent production data changed in this checkpoint.

---


## Admin shared data request warning fix — 5 December 2026

- [x] Production log diagnosis found HTTP 300 on the shared Admin Businesses query; the dashboard-count RPC and other inspected requests were successful.
- [x] Shared business list/detail projections now use explicit live FK hints for Categories, Areas and Plans. Added regression coverage.
- [x] CI run `47514781419` passed both jobs; exact-commit Pages deployment `a40388f1-6e44-4206-8a88-eff7c6dd16ca` succeeded for main commit `451843da365cd9827da3e0a0dab5ece90a6f0757` with canonical alias.
- [ ] Authenticated Admin manual acceptance across Moderation Queue, Business Field Approval, Businesses, Data Quality and remaining tabs is pending Owner confirmation.
- No DB/RLS/permission or production data changes.
## Business Growth, Owner Operations & Store — Owner-approved planning baseline (4 December 2026)

## Owner content self-deletion — approved 4 December 2026

- [x] Owner approved direct deletion of eligible own content without Admin requests; new publication and edits still require Admin approval.
- [x] Live Supabase migration `20261204150206_owner_direct_content_deletion`: Product/Offer `deleted_at` tombstones, ownership-checked soft-delete RPCs, server-derived audit actor, idempotency and anti-reactivation guards.
- [x] Rollback-only SQL tests passed for own Product/Offer deletion, cross-Owner rejection, repeat-delete idempotency, anti-reactivation and audit rows. Synthetic fixture Auth users/businesses/products/offers and audit effects were rolled back; live records unchanged.
- [x] Owner UI/API, public crawler and sitemap changes committed in `27913a71cc847debf757f4720e74693f6d9c3ffb`; CI run `47361272385` passed `build` and `edge-functions`; exact-commit Cloudflare Pages deployment `6cf33b27-e770-440f-811a-77e4f5bd6d7c` succeeded with the canonical alias. Positive route verification and Owner manual acceptance remain pending.
- [x] Direct Owner removal of Gallery Photos, Product Photos and Offer Posters: atomic public-reference removal, audited media tombstones, private cleanup queue, R2 single-use delete capabilities and legacy Supabase Storage cleanup.
- [x] Product/Offer soft-delete also queues linked media cleanup while retaining Product/Offer records, variants, links and history.
- [x] Rollback-only synthetic SQL tests passed: own-media delete, Product/Offer cascade, public-reference removal, cross-Owner denial, idempotency, audit, cleanup-job claim/completion; all synthetic fixtures rolled back.
- [x] Migrations applied and represented in `supabase/migrations/`: `20261204171723`, `20261204172144`, `20261204172217`, `20261204172253`, `20261204173003`.
- [x] GitHub CI run `47387058665` passed build and Edge Function checks; Pages deployment `7a460c36-b40a-4521-9e58-2235658c2d72` succeeded for exact commit `fdc1ffeef71810798293abecbebc1390c0c19db1`; Supabase Edge Function `owner-delete-business-media` v2 is ACTIVE with JWT verification and exact source match.
- [x] Owner manually confirmed all six deployed Increment 2 tests passed on 4 December 2026: Gallery Photo, Product Photo and Offer Poster deletion; Product/Offer soft-delete with linked media; and cleanup retry when pending.
- [x] Owner approved Increment 3 on 4 December 2026: direct removal of saved English/Urdu services, video URLs and Facebook/Instagram/YouTube/TikTok links. Required identity/contact fields, website URL, Owner/Auth, listing and financial data remain protected.
- [x] Applied migration `20261204175626_owner_optional_content_removal_increment_3`; rollback-only synthetic SQL tests passed for Owner scope, immediate removal, pending service-request synchronization, plan downgrade, published status preservation and audit history. All fixtures rolled back; no live business content changed.
- [x] Application commit `5c6aa540c9409b65b9cb6716a984750138379095`; GitHub CI run `47392920926` passed TypeScript, automated tests, production build, dependency security gate and Edge Function checks.
- [x] Exact-commit Cloudflare Pages deployment `fed7f1d1-dd31-4c1f-a102-d190426859e0` succeeded and serves `https://hellosadiqabad.com`.
- [x] Owner manually confirmed all six supplied Increment 3 production checks passed on 4 December 2026: saved service removal/public listing/published status, social-link removal, video URL removal and pending service approval does not restore deleted content.

See `docs/OWNER_CONTENT_SELF_DELETION_PLAN.md`.


- [x] Consolidate Owner-confirmed requirements, plan matrix, subscription policy, order payment proof rules and phased implementation sequence in [docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md](docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md).
- [x] Confirmed manual order payment requires both transaction ID/reference and screenshot; order payment remains Pending until Owner explicitly verifies it.
- [x] Record future effective-dated prices: Free 6 months from publication; Basic Rs. 500/month or Rs. 4,500/year; Premium Rs. 1,200/month or Rs. 9,999/year.
- [x] Phase 0 read-only source/schema/RLS/Owner/Finance/store/analytics/R2 audit completed and documented in [docs/BUSINESS_GROWTH_PHASE_0_READ_ONLY_AUDIT.md](docs/BUSINESS_GROWTH_PHASE_0_READ_ONLY_AUDIT.md).
- [x] Confirmed current scale: 566 published businesses; 17 Owner profiles (15 active, 2 inactive); 11 linked businesses and 555 currently unassigned.
- [x] Identified category cold-load issue in the Phase 0 audit; the first Categories implementation slice now shows proper loading/error/empty states and uses a lightweight count query.
- [x] Confirmed existing systems to reuse: Owner multi-listing assignment, password-change requests, Finance ledger, business QR, Owner review replies, analytics and R2 capability uploads.
- [x] Recorded current gaps/status: Owner presence is implemented and manually accepted; login-attempt lockout is intentionally skipped by Owner direction; Phase 3 per-business WhatsApp controls, central contact and private audit metadata are implemented/deployed; product/offer checkout and inventory remain future work, with the product cap still hard-coded at 2.
- [x] Recorded subscription conflicts: production Basic Rs. 700/month and Premium Rs. 1,500/month; current Free is forever. Preserve all existing assignments and immutable receipts.
- [x] Recorded migration ledger divergence and Supabase Advisor warnings in the Phase 0 audit; do not replay baseline or make broad RLS/policy changes.
- [~] Phase 1 public performance/offline correctness — partially implemented; remaining cache-first/reconnect/offline tasks are deferred to the final implementation phase at the Owner's direction (4 December 2026). Categories loading/error/retry states and lightweight count query remain deployed; the Owner confirmed the Categories manual tests passed.
- [x] Business Profile direct published-row and related-listing query optimization; verified legacy slug fallback, bounded related rows, combined hydration, parallel product/Owner-profile requests. CI run `47203635820` passed and Pages deployment `e6c7927b-7d59-48b1-b02b-26354ab2f753` succeeded for exact code commit `83b4c946ceb420d145bf6624a7d0784d4a12819d`; Owner manual acceptance pending.
- [ ] Persisted public cache-first rendering, freshness display and safe automatic snapshot refresh after reconnect/Admin changes.
- [ ] Slow/absent network, interrupted refresh, storage quota and private-data exclusion verification.
- [~] Phase 2 — Owner provisioning and first-login primary journey implemented/deployed and Owner-confirmed manually passed. Duplicate-email and later Admin-approved password-change negative/returning-user checks remain pending. Phase 2B-2 Owner presence is deployed and Owner/Admin manual acceptance passed 4 December 2026. Phase 2B-1 login-attempt lockout was skipped by explicit Owner direction; no billing upgrade or bypassable gateway was introduced.
- [x] Phase 3 Admin WhatsApp business controls, configurable global floating contact and private business audit metadata implemented/deployed; Owner confirmed all seven manual tests passed on 4 December 2026.
- [~] Phase 4 — initial monthly-pricing slice and Owner plan comparison/yearly selection UI manually accepted. Free lifecycle and yearly 40/30/30 billing are implemented and rollback-tested. Admin-configured monthly installment scheduling is implemented, live-migrated, rollback-tested, CI-passed and deployed on exact application commit `23832982ad92417d1d87df77e86645aa012da3e2` (CI `47324920583`; Pages deployment `3a7f3bc3-3501-4ea5-ae0e-bc02c912766e`; canonical alias confirmed). Monthly Admin/Owner UI acceptance and final regression remain pending.
- [x] Four-business paid-plan safe alternative verified on 6 December 2026 using four synthetic, ownerless archived fixtures and the existing Super Admin plan-assignment RPC inside a rollback-only transaction: Basic renewal, Premium renewal, Basic-to-Premium discounted change and new Free-to-Premium assignment. Three invalid-input guards passed. No payment receipt was fabricated; post-rollback audit confirmed zero Finance assignments/receipts/installments/adjustments and zero synthetic business/audit rows. This is database-only coverage; Owner UI/manual acceptance and real four-business activation remain unaccepted and separately gated.
- [ ] Product/offer public pages, guest checkout, mandatory transaction ID + screenshot, Owner payment verification and read-only Admin dashboard inspection.
- [ ] Premium inventory/accounting, QR/review enhancements and product conversion analytics.
- [ ] SEO, CI, deployment and Owner acceptance for each authorized implementation phase.
- **Compatibility warning:** do not rewrite historic Finance receipts, existing plan assignments or active subscription prices. Current product/gallery/video limits differ from the proposed plan matrix.
- [x] Phase 2A Owner provisioning implementation commit 59ca839ab1eade29670c88b6485546e0cba1472f; GitHub CI run 47223412330 passed; Cloudflare Pages deployment bb8cc9cd-4212-4d7b-ac57-67b1ab0ed319 succeeded; Supabase functions admin-create-user v8 and complete-owner-password-change v2 are ACTIVE with JWT verification.
- [x] Owner manually confirmed actual Owner account creation, business assignment, temporary-password reveal/copy and first-login password replacement, in addition to the Create Owner form checks (4 December 2026).
- [ ] Duplicate-email rejection and normal subsequent Admin-approved password-change workflow remain pending.
- [x] Phase 2B-2 presence: migration 20261204084101_owner_presence_foundation applied; Edge Functions owner-presence-heartbeat v1 and get-owner-presence v1 ACTIVE with verify_jwt=true. CI run 47300359972 passed; Pages deployment 8811099c-7582-4d84-951a-9be3c299dbb0 succeeded for exact main commit b9a442287cbbee1058f1fe6a999eac429f5fab74; Owner/Admin manual acceptance passed 4 December 2026.
- [~] Phase 2B-1 login-attempt lockout intentionally skipped by explicit Owner direction (4 December 2026). No Supabase plan upgrade or weaker bypassable gateway was shipped.
- [x] Phase 3 Admin business WhatsApp controls, global contact setting/floating action and private audit metadata implemented/deployed. CI run 47304254271 passed; application Pages deployment 1176f331-1395-4f8d-9870-e9189fcde168 succeeded for release commit 38855d21771b044abbd99667b91cc4a7c5a31e67. Owner confirmed all seven manual tests passed on 4 December 2026.
- **Next action:** Phase 4 monthly-schedule Admin/Owner UI acceptance and final regression are deferred until the combined Owner/Public feature-testing window. Do not unarchive `Test Business Awais` or fabricate a payment. Continue Phase 5 development now; Phase 1 remains last, after Phases 2–9.
- Umbrella plan: [docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md](docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md).

- [~] Phase 5 Store foundation — product limits (Free 0, Basic 10, Premium 80), variants (up to 30 per product) and moderated product photos (Free 0, Basic 2, Premium 5 per product) are implemented in source and live schema. Product photos use compressed WebP, private R2 upload, Admin moderation, public R2 promotion, Owner removal requests and public Business Profile rendering. Migrations `20261204114938`, `20261204120015`, `20261204120333`, `20261204121102`, `20261204121700`, `20261204121751` and `20261204122006` applied; rollback-only SQL checks passed, including direct Admin URL-write denial and service-role publication. Source/docs commit `9e9447037addcbcd08ee994bd9a4c1f3e15bc3fe` is on main. GitHub CI run `47333574716` passed Edge Function type-check, TypeScript, automated tests, dependency security gate and production build. Supabase Edge Functions `create-business-media-upload` v9 and `review-business-media` v12 are ACTIVE with JWT verification enabled. Cloudflare Pages deployment `fd9e7bf2-7799-44a8-86b1-20ecb207bdb6` succeeded and received canonical alias `https://hellosadiqabad.com`. Manual Owner/Admin acceptance remains deferred. Product detail URLs, canonical metadata, crawler previews, Product/BreadcrumbList JSON-LD, WhatsApp inquiry/share, dynamic sitemap and product analytics are implemented in source and live schema. Migrations `20261204123056` and `20261204124311` applied; rollback-only SQL tests passed. Product detail pages are included in Phase 5 release commit `7c25785cda2ba4bb4b7cf4c98a8d7b07418fa14d`; GitHub CI run `47340864374` passed and Cloudflare Pages production deployment `d901c99f-6c5d-422c-aaac-ba03a6828323` succeeded with canonical alias `https://hellosadiqabad.com`. Production route read-only verification and manual acceptance remain pending. Advanced offer data model and Owner offer editor/product-linking first increment is committed in `7c25785cda2ba4bb4b7cf4c98a8d7b07418fa14`; CI run `47340864374` and Cloudflare Pages production deployment `d901c99f-6c5d-422c-aaac-ba03a6828323` passed. Offer poster media increment is implemented with one poster per approved offer on Basic/Premium, compressed WebP, private R2, Admin moderation, public promotion and Owner removal requests. Live migration `20261204134129_phase5_offer_posters_moderated_r2` applied and DB privileges verified. Commit `3e58418ae1a91df8932109fa5404312c51d50499` passed CI; Cloudflare Pages deployment `4d9b461f-cb72-4cb1-b6f8-b45282f31241` succeeded for that exact commit; Supabase Edge Functions deployed (upload v10, review v13). Separate Public Add Business smoke passed mobile/desktop and Government Jobs preview but failed an unchanged Government Schemes WhatsApp-share assertion (2 actual vs 1 expected), unrelated to this increment. Offer poster end-to-end production verification is deferred because there are no live Offer rows and no synthetic data was created. Public offer detail SEO pages are now implemented and deployed in commit `bd4952524f1eea82a35e54ef57b2bfa2359e519a`; CI run `47354421681` passed and exact-commit Cloudflare Pages deployment `4ccfccd7-9c9f-46f4-b9eb-970bac009f4e` succeeded. Positive production Offer-route verification remains pending because the live offers table has zero rows; combined Owner/Public manual acceptance remains deferred until the complete Phase 5 feature set is ready. See `docs/PHASE_5_ADVANCED_OFFERS_AND_PRODUCT_LINKING_PLAN.md`. See `docs/PHASE_5_PRODUCT_DETAIL_PAGES_PLAN.md`. Owner requested all manual testing be deferred until the full feature set is ready. See `docs/PHASE_5_PRODUCT_PHOTOS_IMPLEMENTATION_PLAN.md`.

## Free WhatsApp & Business Profile mobile UX — 3 December 2026

- [x] Free plan database entitlement features.whatsapp=true; other Free limits remain unchanged.
- [x] Public Business Profile reads the effective plan feature flag; Owner Listing Editor uses the same database feature and existing server validation.
- [x] Gallery viewer improved for mobile safe areas, dynamic viewport, swipe, tap-to-zoom, scroll lock and accessible controls.
- [x] Business Share Sheet uses a mobile bottom sheet with clearer copy-link action and larger share targets; desktop remains centered.
- [x] GitHub CI run 47074355774 passed build and edge-functions jobs; TypeScript, automated tests, production build and Edge Function checks succeeded.
- [x] Cloudflare Pages deployment 15338db2-c136-4514-bee2-1329e4845814 succeeded for exact main commit c2bd83d03af25d50c2e88b46570f8a92dd3687ca; canonical alias attached.
- [ ] Owner manual acceptance: Free WhatsApp Owner save/public button, mobile gallery swipe/zoom/close, sharing sheet and desktop/RTL regression.
- Active plan: docs/FREE_WHATSAPP_AND_BUSINESS_PROFILE_MOBILE_UX_PLAN.md.

## Free WhatsApp & Business Profile mobile UX — 3 December 2026

- [x] Free plan database entitlement features.whatsapp=true; other Free limits remain unchanged.
- [x] Public Business Profile reads the effective plan feature flag; Owner Listing Editor uses the same database feature and existing server validation.
- [x] Gallery viewer improved for mobile safe areas, dynamic viewport, swipe, tap-to-zoom, scroll lock and accessible controls.
- [x] Business Share Sheet uses a mobile bottom sheet with clearer copy-link action and larger share targets; desktop remains centered.
- [ ] CI, production deployment and Owner mobile/manual acceptance.
- Active plan: docs/FREE_WHATSAPP_AND_BUSINESS_PROFILE_MOBILE_UX_PLAN.md.

## Homepage bottom banner and website header logo uploads — 2 December 2026

- [x] Added Admin → Settings & Pages upload sections below Homepage Hero Banner for the homepage bottom banner and website header logo.
- [x] Added dedicated R2 media purposes and compression dimensions; server-side capability issuer allow-list updated.
- [x] Homepage bottom banner now reads a public setting instead of the retired hard-coded Supabase Storage URL; header reads the configurable public logo and falls back to `/site-logo.png`.
- [x] Added an additive settings-only migration; no table schema, RLS, Auth, or existing records are changed.
- [x] Supabase migration applied and both public settings rows verified.
- [x] Cloudflare Pages production build/deployment succeeded for exact `main` commit `1a377c5ac658ec526da149ce44909d137d710783` (deployment `c9c9feec-f20a-4fc0-be28-eb6235481c11`); canonical alias attached.
- [ ] GitHub CI status unavailable for the exact commit; Owner manual upload acceptance pending.
- Active plan: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`.

> **Owner acceptance audit — 26 November 2026:** This roadmap contains legacy unchecked entries. An unchecked box is not, by itself, proof that a feature is still incomplete. Do not bulk-close or bulk-reopen items. Verify old work with the owner using practical manual steps and record only the owner's explicit confirmation. The Business Registration & Admin Approval module has already been manually tested and accepted by the owner. The new monthly Owner Plan & Payment workflow is deployed but awaits owner acceptance; see `docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md`. Historical plans and audits are retained under `docs/archive/`.

# Hello Sadiqabad — Project Roadmap

## GitHub static business dataset retirement — owner-approved 2 December 2026

- [x] Owner approved removal of the public 382-record GitHub static business dataset only; demo fixtures remain in scope to preserve.
- [x] Retired five public files under `public/data/businesses/` (index + four chunks); Git history remains intact.
- [x] Public directory loader now uses only currently published Supabase business rows; it no longer falls back to crawl-only GitHub records when the database is unavailable.
- [x] Preserved 125 minimal historical slug → stable database ID mappings for legacy QR compatibility; browser and crawler resolution still requires the exact currently published Supabase row.
- [x] Offline download now receives the Supabase-only business list; changed the offline content source version so existing saved packages are prompted to refresh without deleting the old package or clearing browser storage.
- [x] Existing sitemap already reads published businesses from Supabase only; no sitemap source change was needed.
- [x] `src/lib/seedData.ts` demo fixtures and all Supabase records/schema/RLS/Auth/Storage remain untouched.
- [ ] TypeScript, full automated tests, production build, exact-commit CI and Pages deployment verification.
- [ ] Production smoke tests and Owner manual acceptance.
- Active plan: `docs/GITHUB_STATIC_BUSINESS_DATASET_RETIREMENT_PLAN.md`.


## Admin Business Field Approval queue performance and Read/Unread — 1 December 2026

- [x] Move legacy/R2 private image preview loading off the request-card critical path; R2 previews now run in small parallel batches and update progressively.
- [x] Add per-Admin persistent Read/Unread markers, automatic Read on opening a request, Mark unread action, All/Unread/Read filters and unread-first/newest-first ordering.
- [x] Apply and verify additive Supabase migration `20261201164548_admin_business_submission_read_tracking`; RLS remains scoped to the signed-in Admin with `moderation.review` or Super Admin authority. Nine historical reads with a recorded reviewer were safely backfilled.
- [x] Three focused queue helper tests passed locally; Cloudflare Pages deployment `89e362c1-8c1c-4355-a8da-f13b465f157e` succeeded for exact app commit `b843eff60b2ef241120dbeeb44d3389e8ae42118`.
- [ ] GitHub Actions CI is unverified because no commit status was returned by the connected GitHub status lookup. Owner authenticated production/mobile acceptance and before/after timing evidence remain pending.
- Historical requests opened without any recorded field decision cannot be identified retrospectively; those requests start Unread for that Admin.


This is the live application project checklist. Update it on `main` whenever a task is verified complete. A phase is checked only after implementation and verification.

**Domain, security and SEO work is tracked separately in [docs/DOMAIN_SECURITY_SEO_MASTER_PLAN.md](docs/DOMAIN_SECURITY_SEO_MASTER_PLAN.md). New-chat continuity and the website owner's Google/Supabase checklist are in [docs/NEW_CHAT_HANDOFF.md](docs/NEW_CHAT_HANDOFF.md).**

## Site-wide image reliability repair — 1 December 2026

- [x] Stop caching failed/placeholder image responses in the Pages image proxy; preserve cache for valid upstream images.
- [x] Service Worker media cache v2 no longer stores marked placeholder responses.
- [x] Apply shared image fallback to Government Schemes Admin/public, Government Jobs posters, News article images, homepage banners/header, photo lightbox/gallery, Owner product/offer/payment images, Admin campaign/advertisement and profile/review/site-settings previews.
- [x] CI run 46612781452 passed for commit `3a9b92af6f0315df00aa89094cde1ad8c891ca06`.
- [x] Cloudflare Pages deployment `a702360a-6ddc-41dd-81ea-d588096adf5d` succeeded for that exact commit; canonical production alias is active.
- [x] Shared fallback retries allowlisted R2 and legacy Supabase public image URLs through the same-origin proxy after direct delivery fails.
- [x] Owner confirmed the first-slice production manual checks passed across Government Schemes preview, Government Jobs, News, Home and Owner Portal image placements (1 December 2026). D8 upload lifecycle acceptance remains a separate checklist.
- [ ] Audit and migrate remaining direct image-rendering paths before declaring site-wide reliability complete.
- [x] Fresh main-branch audit found three remaining dynamic image placements; News listing, Admin Government Jobs preview and Admin SDK Jobs private preview have been migrated to ImageWithFallback with poster contain fit preserved.
- [x] GitHub CI 46614268330 passed both jobs for commit ab9cf5a1a316bded4a6b964e1b7d415846c1a4f6.
- [x] Pages deployment eab98f01-590f-4929-97c9-a29fdb8c4403 succeeded for the exact commit with canonical alias.
- [x] Owner confirmed the three follow-up placements passed manual checks: News listing covers, Admin Government Jobs poster preview and Admin SDK Jobs private poster preview (1 December 2026).
- [ ] Independent live R2/Supabase delivery, Service Worker v2 cache-upgrade and mobile/device checks remain pending; all-site reliability is not yet declared complete.

## Owner-approved business registration workflow redesign — 26 November 2026

- Active source of truth: [Business Registration & Admin Approval — ACTIVE Implementation Plan](docs/ADD_BUSINESS_APPROVAL_ACTIVE_IMPLEMENTATION_PLAN.md).
- Historical document retained but explicitly superseded: [docs/archive/ADD_BUSINESS_OWNER_APPROVAL_PLAN.md](docs/archive/ADD_BUSINESS_OWNER_APPROVAL_PLAN.md) — **ARCHIVED / DO NOT IMPLEMENT**. Do not follow its old workflow or create a parallel queue. Preserve compatible production functionality/data.
- [x] Owner approved one card per Add Business request, one popup with grouped collapsible sections, per-field checkboxes, section/global Select All, private Owner details, optional Send Owner Invitation Link checkbox and one Save Approval action.
- [x] Owner approved separation of Business Field Approval, Moderation Queue, standalone Owner Registration Requests, Businesses, Data Quality and Owners responsibilities.
- [ ] Phase A: audit current routes, components, API, schema/RLS, invitation and media lifecycle.
- [ ] Phase B: one-card request list and popup.
- [ ] Phase C: atomic field decisions and retryable secure invitation.
- [ ] Phase D: private media approval/promotion.
- [ ] Phase E: clarify six Admin pages and audit direct edits.
- [ ] Phase F: end-to-end QA and release.


## Owner invitation, password setup and Admin moderation reliability — 27 November 2026

- [x] Confirm production logs show Moderation Queue's direct `submissions` SELECT fails after private-column access hardening; add a Super Admin / `moderation.review`-checked reader RPC without restoring direct table SELECT.
- [x] Fix the profile self-edit trigger's private-schema permission path while retaining the Owner profile approval guard.
- [x] Make invitation provisioning insert-only for existing profiles and update only role/activation flags, preserving existing Owner names and phone numbers.
- [x] Support Supabase invite/recovery token-hash, PKCE code and access/refresh-token URL formats before enabling password save.
- [x] Add regression tests for authentication-link parsing.
- [x] CI run `46001682834` passed; Supabase migration `20261127124555` and Edge Function versions 2/7 are deployed; Pages production deployment `ff61c63d-5b7d-4863-a19b-05d286953667` succeeded for main commit `eaf7379319d21c8fefadba85a7f9e6ef001b6bea`.
- [ ] Owner manual acceptance: accept a fresh Owner invitation, set password, sign in to Owner Portal; confirm Business Field Approval invitation succeeds/retries; open Moderation Queue and confirm the red admin-data warning is absent and submissions/reviews load.

## Public Add Business opening-hours convenience — 27 November 2026

- [x] Add shared opening/closing time inputs and **Apply to All** for all seven days.
- [x] Allow independent daily time edits and an explicit **Off** option for each day.
- [x] Preserve the existing `opening_hours` JSON contract; explicitly closed days are represented by empty arrays, untouched days remain omitted, and no migration is needed.
- [x] Add validation and automated regression/browser-smoke coverage for shared-time copying and daily Off behavior.
- [ ] Owner manual acceptance on production: Apply to All, change one day, mark a day Off and back On, and submit a test request through the existing Admin review flow.

## Domain, security and SEO implementation

- Current source of truth: [Domain, Security & SEO Master Plan](docs/DOMAIN_SECURITY_SEO_MASTER_PLAN.md).
- Working mode: direct commits to `main` only; no feature branches or Pull Requests unless the owner changes this instruction.
- Owner-confirmed 17 November 2026: Supabase Auth Site URL and canonical redirect URLs saved; Google Search Console Domain property verified and DNS TXT retained in Cloudflare.
- Phase 0: Cloudflare HTTPS/TLS/CSP headers reviewed; one narrow chat API rate-limit rule active. Supabase RLS retained; public owner-profile view fixed using `security_invoker`, generated redacted columns and column-level grants. Missing owner-profile FK index added.
- Supabase leaked-password protection remains disabled because the connected organization is on the Free plan; no automatic upgrade or credential request.
- Phase 1 foundation deployed: dynamic `/sitemap.xml` returns 516 unique canonical URLs; `robots.txt` points to it; canonical/OG/Twitter metadata, Organization/WebSite, NewsArticle, LocalBusiness and BreadcrumbList schema added; search/auth/private/unknown routes are noindex.
- Targeted live browser checks passed for homepage collaboration credit/banner, sitemap, robots, search noindex, news, business and category metadata/schema, mobile business breadcrumb and News image alt text. News image alt text and visible business breadcrumbs were improved. Semantic H1 headings were added to homepage, category index, city map, offers and announcements. CI and Pages deployment succeeded; browser re-check was rate-limited. Full-site crawl and Google Rich Results Test remain pending.
- Owner-confirmed 17 November 2026: `https://hellosadiqabad.com/sitemap.xml` submitted successfully in Search Console; Google says periodic processing will follow. Processing/index coverage not yet confirmed. Owner also confirmed URL Inspection + Request Indexing submissions for the homepage and all six priority URLs (`/categories`, `/emergency`, `/map`, `/news`, `/offers`, `/announcements`) are complete. These are crawl-queue submissions only; indexing/coverage is not yet confirmed. Next: continue technical SEO audit and later review Search Console indexing results.

## Completed

- [x] Homepage hero banner
- [x] Homepage collaboration credit under the header and AP KI AWAZ × INSPIRE ACADEMY banner at the bottom; deployed and browser-verified
- [x] Owner registration request flow and Admin approval/rejection workflow
- [x] Public owner profiles with Admin-controlled field-level privacy
- [x] News Module — bilingual public feed/article pages, Admin draft/publish editor, database RLS, and production deployment verified
- [x] Enhanced Owner Portal — My Businesses management, owner-only approval/request history, secure plan-upgrade submissions, and database-enforced active-offer limits
- [x] Owner Products & Services Catalogue — bilingual owner-managed products (max 2 per business), public display on published profiles, and database/UI service limits (max 2 for owner edits)

## In progress

- [ ] Batch 5 — Read-only, Roman Urdu-first AI Chatbot: implementation is on `main` and deployed; final end-to-end live chat verification is pending.

## Search rollout — 18 November 2026

- [x] Category detail pages now include a category-scoped live business search for name, Urdu text, phone, address, area, category synonyms/tags and services.
- [x] Search uses the existing public business matcher with 300 ms debounce and request cancellation; no Supabase schema/RLS/data change was required.
- [ ] Remaining page-level search rollout is still pending.

## User-requested improvements (16 November 2026)

Batch 1 — completed (16 November 2026):
- [x] (1) Add News to the mobile bottom navigation.
- [x] (2) Support multiple images and a YouTube video URL in each News article.
- [x] (3) Standardize image-management previews as 16:9 cards with 40% image / 60% details; show name, phone and a Call action for helplines.

Batch 2 — completed (16 November 2026):
- [x] (4) Keep Admin edit sections and unsaved form state mounted when switching Admin tabs or refreshing dashboard data.
- [x] (5) Route owner-created and edited products, services and offers through database-enforced Admin approval before public display.
- [x] (6) Let owners choose which of their published businesses appear on their public owner profile, with RLS-controlled public visibility.

Batch 3 — completed (16 November 2026):
- [x] (7) Move category listing quantity to the far right of homepage and All Categories cards and make it larger/bolder.
- [x] (8) Use the supplied Hello Sadiqabad logo in the site header, favicon, Apple touch icon and installable PWA manifest.
- [x] (9) Center helpline names and phone numbers in the right 60% of 16:9 helpline cards and increase text size.

## Batch 4 — completed and deployed (16 November 2026)

### (10) Sponsor Ads enhancements
- [x] Add admin campaign summary metrics: live campaigns, pending review, impressions, clicks and overall CTR.
- [x] Add campaign search plus lifecycle-status and placement filters.
- [x] Show creative preview, sponsoring business, placement, schedule and CTR on each campaign.
- [x] Add Government Helplines and Local Authorities placements.
- [x] Render civic placements through the shared AdBanner component and respect the global ads_enabled setting.
- [x] Distinguish scheduled and date-expired campaigns without silently changing stored status.
- [x] Make campaign updates preserve live impression/click counters instead of overwriting them with stale form data.
- [x] Validate banner image HTTPS and allow only HTTPS external targets or safe same-site paths; reject protocol-relative //host redirects.
- [x] Extend the ads placement and target URL database constraints for the two new civic placements and safe internal paths.
- [x] Verify production build and deployment; click/impression tracking is wired through the existing telemetry path. Production currently has no ad campaigns, so real campaign telemetry will begin when the first campaign is activated.

### (11) Government Helplines
- [x] Preserve the existing emergency shortcodes and shared offline cache.
- [x] Add a dedicated /government-helplines page and Government category without creating a duplicate helpline table.
- [x] Add official source URL and verification timestamp to emergency_contacts.
- [x] Add Admin source URL management and require an official HTTPS source for Government-category records.
- [x] Seed six government helpline entries with linked official sources: District Control Room 0800-33444, Patrolling Police 1124, Suthra Punjab 1139, Punjab Police IGP complaints 1787, Punjab Women 1043, and LGCD 0800-02345.
- [x] Show source links and source-checked dates on public cards.
- [x] Verify production route/build and public display; Government contacts use the existing emergency-contact fetch and offline-cache path.

### (12) Local Authorities
- [x] Add public.local_authorities with bilingual names, authority type, descriptions, phones, email, address, office hours, website/map links, source URL, verified_at, sort order and active flag.
- [x] Enable RLS: anonymous visitors can read active rows only; only Super Admin can insert, update or delete.
- [x] Add updated_at and audit-log triggers.
- [x] Add public /local-authorities page with search and authority-type filters.
- [x] Add call, email, website and map actions only when a corresponding field is present.
- [x] Show official source and verification date on each authority card.
- [x] Add Super Admin create/edit/activate/deactivate management and include the records in JSON backup export.
- [x] Seed five Sadiqabad entries from official sources; omit unpublished phone/address fields rather than inventing them.
- [x] Verify production route/build, Super Admin tab wiring, RLS and public active-only visibility.

## Batch 5 — AI Chatbot (implementation deployed; final live verification pending)

- [x] Add a responsive floating chatbot to public pages; keep Admin and Owner Portal screens free of the widget.
- [x] Add a read-only `/api/chat` Cloudflare Pages Function with same-origin validation, input/history limits and best-effort per-isolate request throttling.
- [x] Connect Cloudflare Workers AI model `@cf/meta/llama-3.3-70b-instruct-fp8-fast` through the Pages `AI` binding and default AI Gateway.
- [x] Configure Workers AI bindings for both Production and Preview environments.
- [x] Read only approved public data through Supabase's publishable key and anonymous RLS: published businesses, query-matched published businesses, categories, areas, active helplines, active authorities, published news, active products/offers, current announcements and redacted public owner profiles.
- [x] Whitelist fields before sending business search results to the model; do not forward owner IDs, private profile rows, admin records or service-role credentials.
- [x] Add Roman Urdu-first instructions, prompt-injection resistance, no-action behavior and an explicit no-invention rule.
- [x] GitHub CI, automated tests, typecheck and production build passed; Cloudflare Pages production deployment succeeded.
- [ ] End-to-end live POST smoke test: verify Roman Urdu greeting, business search, helpline lookup, unknown information fallback, prompt-injection resistance and no private/Admin data disclosure.

### Batch 5 implementation notes
- No Supabase schema migration or database writes were required.
- Public directory reads use existing anonymous RLS policies and the redacted owner-profile view. That view is now `security_invoker=true` with generated public-only columns and column-level anon grants; raw phone/email and private profile fields remain inaccessible.
- The in-memory request throttle remains best-effort per Cloudflare isolate. A Cloudflare zone-level rate-limit rule is now active on POST `/api/chat`: 30 requests per 10 seconds per IP+colo, 10-second block with JSON 429; other site routes are not included.
- Workers AI is usage-based; actual inference charges depend on usage and the Cloudflare account plan.

## Batch 6 — Official Government Contacts Expansion (completed 16 November 2026)

### Government Helplines
- [x] Add Pakistan Railways Enquiry — 117, listed by the District Rahim Yar Khan official contact directory.
- [x] Add WAPDA Electricity Helpline — 118, listed by the District Rahim Yar Khan official contact directory.
- [x] Preserve all existing emergency and Government helpline entries; both additions include source URL and verification timestamp.

### Local Authorities
- [x] Add Ahmed Pur Lamma Police Station — 068-5020028.
- [x] Add Kot Sabzal Police Station — 068-5020030.
- [x] Add Bhong Police Station — 068-5020029.
- [x] Add Machka Police Station — 068-5020031.
- [x] Use the official Punjab Police Sadiqabad Circle directory as the source for all four records.
- [x] Preserve the existing five authority records; additions are separate, active records with source URL and verification timestamp.

### Verification
- [x] Verify all six new contacts are visible under the Supabase anonymous role through existing active-only RLS.

## Remaining after Batch 6
- [ ] Expand Government Helplines further only when additional numbers are confirmed by official sources.
- [ ] Expand Local Authorities further only when additional direct public contact details are officially published.

## Batch 7 — Search, Areas UI & Authority Profiles (deployed 16 November 2026; Admin acceptance pending)

### Search
- [x] Normalize search terms and searchable business text using Unicode normalization and case folding.
- [x] Search shop names, Urdu names, descriptions, addresses, categories, areas, tags and services without case-sensitive mismatch.
- [x] Apply the same normalization to search suggestions.
- [x] Add regression tests for uppercase/lowercase shop-name searches.

### Areas dropdown
- [x] Replace the native area filter with a responsive, searchable dropdown showing selected area, total available areas and matching count.
- [x] Keep all existing area slugs and search-filter URL behavior intact.

### Authority Profiles
- [x] Preserve the existing official Local Authorities office/contact directory and its data.
- [x] Add a separate Super Admin-managed Authority Profiles module for union chairmen, association leaders and government/public officers.
- [x] Support name, portrait, designation, organization, current status, authority/responsibilities, bilingual biography, contact/social links and optional source.
- [x] Let Admin select linked published businesses and independently control visibility of status, organization, authority, biography, contact and business sections.
- [x] Add public authority-profile listing and individual profile routes.
- [x] Upload portraits to the existing public storage bucket in a dedicated folder with Super Admin-only write policies.
- [x] Include authority profiles in the Admin full JSON backup and the public directory sitemap.

### Database and security
- [x] Add `public.authority_profiles` with active-only public RLS, Super Admin CRUD policies, audit/update triggers and indexes.
- [x] Add dedicated storage write policies for `authority-profiles/` in the existing public bucket.
- [x] Grant public SELECT and authenticated write privileges; explicitly revoke anon INSERT/UPDATE/DELETE and verify anon cannot write; no service-role key is used by the frontend.
- [x] Keep the existing `public.local_authorities` rows and behavior unchanged.
- [x] GitHub CI, typecheck, tests, production build and Cloudflare Pages deployment succeeded.
- [ ] Super Admin to create the first real authority profile and confirm portrait upload; no real office-holder profile was fabricated or seeded.
- [x] Add a clear desktop Civic Services menu linking separately to Local Authorities and Authority Profiles; add Authority Profiles to the public All Links footer for mobile and desktop visitors.
- [x] Add a direct public-profile preview link to each Authority Profiles Admin card.
- [x] Add an individual-profile Presentation Mode with a clean full-screen canvas, prominent portrait/name/designation, exit control and Print / Save PDF action.
- [ ] Owner / relevant office-holder to review the first genuinely sourced profile content and portrait before public publishing; no real person or biography has been invented.

## Existing functionality to preserve

- The 14 legacy imported listings with more than 2 English service entries currently have no linked owner. They were not trimmed or deleted. Admin can review them now; once a listing is linked to its owner, that owner can reduce the list to 2. Unchanged legacy arrays remain intact during unrelated owner edits; changed owner service arrays are capped at 2.
- Product catalogue starts empty; owners add and maintain their own products (up to 2 per business). Public visitors see only active products on published business listings.

- Offer limits continue to follow the configured plan values (Free 0, Basic 2, Premium 10 active offers); database enforcement now matches the active-offer count shown in the portal. A universal two-offer cap would be a separate confirmed rule change.

- Civic Announcements already exist at `/announcements`, with bilingual title/body, optional link, active date range, and Admin management permission `announcements.manage`.
- Do not replace or break Civic Announcements when adding a separate News feature unless explicitly requested.
- Keep public visibility and all approval decisions enforced by Supabase RLS/backend, not only frontend UI.

## Update rules

1. Mark a task `[x]` only after code, database/security checks (when applicable), build/tests, and deployment verification pass.
2. Keep incomplete sub-work unchecked and clearly labelled.
3. Commit roadmap updates to `main` alongside the completed task.
4. Work through user-requested improvements in batches of three; update this checklist after each verified batch and ask before starting the next batch.
5. Keep this roadmap and the active feature acceptance checklists synchronized. The duplicate ROADMAP_EXECUTION_CHECKLIST is archived for historical reference only.


## Phase 2 progress — Local SEO & directory quality (17 November 2026)

- [x] Read-only audit of live business/category/area completeness and the three supplied Excel workbooks; findings are recorded in `docs/LOCAL_SEO_DATA_QUALITY_AUDIT.md`.
- [x] Sitemap now includes category detail pages only when they have at least one published business, and area detail pages only when they have at least three published businesses. The current live-data snapshot produces 10 category detail URLs and 14 area detail URLs; no business or area records were deleted or hidden from the directory.
- [x] Add regression tests for sitemap taxonomy eligibility.
- [x] Reject blank/placeholder Pakistani phone values when creating tel: or WhatsApp links; hide invalid call actions on business cards and business profiles, including the sticky mobile action and secondary phone line.
- [x] Version the sitemap edge-cache key so the previously cached pre-filter sitemap cannot continue serving stale area URLs.
- [x] Final CI passed (run 43954510510) and Cloudflare Pages production deployment succeeded (deployment c3c0e3ba-1729-4f9b-87f8-cbca75e60ed4, commit 81e9378f681f9ad82e7af680ccf4735ad9256d6d).
- [x] Browser-render the production invalid-phone business profile: HTTP 200, correct canonical URL, no tel: link, no placeholder phone display, and no Call action.
- [x] Browser-render all six owner-submitted priority routes (/categories, /emergency, /map, /news, /offers, /announcements): each returned HTTP 200 with matching canonical, unique title/description, an H1, and index-follow robots.
- [ ] Complete the remaining full route-by-route live browser audit and Google Rich Results Test.
- [ ] Offers and announcements currently have zero active records each and are correctly omitted from the sitemap; their empty pages still declare index,follow, so consider dynamic noindex until real content is published.
- [ ] Review candidate Google Places records against current business records by place ID/address/coordinates before any import. No production import, merge, rename, or deletion has been performed.
- [ ] Resolve data-quality gaps only from verified sources or owner/business submissions; no phone, address, image, or description has been invented.


## Phase 2 continuation — Empty listing-page indexability (17 November 2026)

- [x] Add a shared robots metadata helper for client-rendered pages.
- [x] Offers route starts as `noindex,follow` and switches to `index,follow` only when active offers load; fetch failures and zero active offers remain noindex.
- [x] Announcements route follows the same pattern for the currently selected announcement set; fetch failures and empty results remain noindex.
- [x] GitHub Actions CI passed for code commit `bac9261c134bc782159db8d696026ff0979fdc4a`.
- [x] Cloudflare Pages production deployment succeeded: `017a7ca2-fe39-463d-9e46-631bba2e1fbe`.
- [x] Post-deploy browser-render checks confirmed both `/offers` and `/announcements` return HTTP 200, canonical URLs, one H1, and `noindex,follow` while their active datasets are empty.


## Search keyword and favicon improvements — 17 November 2026

- [x] Homepage now targets “Sadiqabad Business Directory” with visible bilingual H1 and natural local-service copy; title/description updated.
- [x] Category index metadata now names local shop, doctor, clinic, restaurant and pharmacy intents; category and area detail pages retain dynamic location/category titles.
- [x] Supplied logo is hosted on the site domain as favicon and social/PWA logo assets. CI run 44072068947 passed and production deployment 6202c970-d2b1-406e-a991-e5b5e736f88c succeeded.
- [x] Live homepage, favicon, site-logo and manifest checks passed on production. Google Search Console recrawl request and later keyword/index coverage review remain pending; no ranking guarantee.


## New feature — Offline-first PWA (owner-requested 17 November 2026)

- [ ] Offline-first public directory and installed PWA. Detailed scope, safeguards, phases and acceptance gates: [`docs/OFFLINE_FIRST_IMPLEMENTATION_PLAN.md`](docs/OFFLINE_FIRST_IMPLEMENTATION_PLAN.md).
- [x] Phase 0 audit and documentation plan drafted: current PWA install prompt/manifest already exist; current Service Worker only caches `offline.html`; emergency contacts have a limited local cache; complete directory data/media are not yet available offline.
- [x] Permanent owner-confirmed engineering and production-safety rules recorded in [`docs/PROJECT_WORKING_RULES.md`](docs/PROJECT_WORKING_RULES.md).
- [ ] Phase 1 core offline data package + app-shell caching + public directory offline reads + online-only write guards.
  - [x] Add the public `/offline-data` download manager and footer entry; it fetches and validates public businesses/categories/areas/emergency contacts, shows progress and estimated size, supports cancellation before activation, and preserves the previous snapshot on failure. Production route verified HTTP 200.
  - [x] Connect public business search/details, categories, areas, emergency contacts, homepage directory sections, favorites/recent lookups and related-business reads to the saved snapshot when the browser is offline. Offline public writes (reviews, inquiries, suggestions) now return a clear not-sent response; tracking is skipped and no offline queue is created. CI run 44118681086 passed; Pages deployment e3d48ab7-b202-43a2-8184-385ec0520686 succeeded; `/offline-data` browser-render verified HTTP 200.
  - [x] Add the initial conservative Service Worker runtime cache: cache SPA entry + emergency fallback, network-first navigation, cached SPA fallback for app routes, and first-use caching of fingerprinted same-origin JS/CSS. Preserve `/offline`; exclude API/function/Supabase traffic; do not force activate, claim clients or delete old caches. CI runs 44120063673 and 44120165303 passed; final Pages deployment 4c4647d1-e582-4250-8704-a258e15c3089 succeeded.
  - [ ] Browser-test Service Worker lifecycle, cache contents, offline reload/deep-links, stale chunks, update/rollback and IndexedDB transaction/quota/concurrency failures. Full offline acceptance remains pending.
  - [x] Initial IndexedDB snapshot store, explicit public-field mappers and snapshot validation added; GitHub CI (run 44112311265) and Pages deployment (6d404e0a-299b-4fb1-bb09-9891cb261cf2) succeeded.
  - [x] Strict public business-set verification and the download manager route are deployed; CI run 44114620453 passed and Pages deployment ba819f2f-2881-44d8-9606-54285abe6dbd succeeded.
  - [x] Public snapshot read adapters and offline-only API selection/write guards added in commits a0160b6, 63c60fd, ea7180e and 76805d8. CI run 44118681086 passed TypeScript, automated tests, production build and Edge Function checks. Pages deployment e3d48ab7-b202-43a2-8184-385ec0520686 succeeded; `/offline-data` returned HTTP 200 and rendered its download UI.
  - [ ] Browser-level IndexedDB transaction/quota/concurrency tests, Service Worker lifecycle/cache-content tests, offline reload/deep-link, stale-chunk/rollback and write-guard acceptance checks remain.
- [ ] Phase 2 remaining public content and cacheable media.
- [ ] Phase 3 safe updates, storage/quota handling and recovery.
- [ ] Phase 4 Android/iOS/desktop and airplane-mode acceptance testing.
- **Safety status:** Phase 1 now has an IndexedDB package, download manager, public read adapters, offline write guards and an initial conservative Service Worker shell/chunk cache. The Service Worker does not force activate, claim open clients or delete old caches; it reuses the v3 cache namespace for rollback compatibility with the currently deployed worker. Offline reload/deep-link and stale-chunk/rollback behavior remain unverified. Supabase remains authoritative online. No Supabase schema/data, user/business records or Cloudflare settings were changed.


### Offline-first Phase 1 — Service Worker initial caching (17 November 2026)

- [x] Add conservative SPA shell and first-use fingerprinted JS/CSS caching in `public/sw.js`; preserve the existing emergency fallback and keep network/API/private traffic out of cache.
- [x] Keep normal waiting-worker lifecycle: no `skipWaiting()`, no `clients.claim()`, and no old-cache deletion. Reuse current v3 cache key because the deployed previous worker deletes all other cache keys during rollback.
- [x] CI runs 44120063673 and 44120165303 passed; final production Pages deployment 4c4647d1-e582-4250-8704-a258e15c3089 succeeded.
- [ ] Browser-level offline reload/deep-link, cache inspection, stale chunk, worker update/rollback and IndexedDB quota/concurrency acceptance tests.

  - [x] Generate a build-time fingerprinted JS/CSS manifest and pre-cache the actual Vite app bundles on Service Worker install to support direct public-route offline navigation. Production manifest endpoint verified HTTP 200 with 75 assets (73 JS, 2 CSS); Pages deployment 9c5e9413-98d1-4568-9b3f-fe912c3e1638 succeeded.
  - [x] Strengthen offline package validation for malformed nested rows, business-offer ownership, emergency-contact field types and nested private fields; add regression tests.
  - [x] Show browser storage usage/quota where supported and clarify that some photos/news/live content may still need internet. Production /offline-data UI verified with Browser Rendering.
  - [ ] Resolve the independent high/critical npm audit CI gate. TypeScript, tests, production build and Edge Function checks passed on run 44143421511, but overall CI remains failed at npm audit --audit-level=high; exact advisory needs investigation before dependency changes.
  - [ ] Actual IndexedDB quota/transaction/concurrent-tab tests and real-browser Service Worker Cache Storage/offline deep-link/stale-chunk/rollback acceptance remain pending.

  - [x] Add offline readiness diagnostics for Service Worker, app shell, emergency fallback, all fingerprinted assets, native IndexedDB write/read/abort/concurrency and saved directory data.
  - [x] Production isolated-browser end-to-end download: 655 public businesses, 19 categories, 303 areas, 12 emergency contacts saved; offline public search/detail/category/area/emergency adapters passed with matching counts.
  - [x] Add regression test proving offline public reviews/inquiries/suggestions are not sent/saved and analytics telemetry creates no session or queued write.
  - [ ] Physical device airplane-mode reload/deep-link and Service Worker update/rollback acceptance remains. Online smoke checks for every public route and real quota-exhaustion testing also remain.
  - [ ] CI security audit remains blocked by GHSA-fc5q-39xc-vjpf (picomatch ReDoS through 4.0.7); npm audit offers only force-downgrading Vite to 6.2.7. Do not suppress the audit or apply a breaking downgrade; await a safe upstream fix.
  - [x] Cloudflare Pages production deployment 6d482311-18fe-47f6-bed0-382c0422dae7 succeeded for commit b80e6b470390fc80fba26c0111574a2e46c21a38.

- Additional production online smoke checks passed via Browser Rendering: home, search, a published crawl-only business profile (Shoe World), Restaurants category, Tibba Zahir Pir area, Emergency (1122/15), Local Authorities, Authority Profiles, /offline and /offline-data all returned rendered pages with expected page content. This validates key online public routes after the offline changes. A stale DB-backed static snapshot listing was correctly withheld when its live publication status could not be verified; no stale business data was force-shown.


## Mobile offline-download shortcut — 17 November 2026

- [x] Add a dedicated, clearly highlighted **Offline** destination to the persistent mobile bottom navigation so browser and installed-PWA users can reach `/offline-data` from any public route; retain the existing footer link and download workflow.
- [x] TypeScript, automated tests and production build passed; Cloudflare Pages deployment `057d8d2b-6e48-44df-acea-13974115c885` succeeded for commit `76ba1eee2e579aa9c5deaf9d5e3150185d1f1d3a`. The overall CI run `44154044236` remains blocked only by the pre-existing high-severity npm audit advisory; do not suppress or force-downgrade dependencies.
- [ ] Check the seven-item mobile navigation visually on a physical phone as part of the remaining Phase 1 device acceptance.


## Admin-only image uploads and offline media — 18 November 2026

- [x] Shared Admin upload control added to existing Admin image fields: directory cards (categories, areas, helplines), homepage hero, Authority profiles, admin-managed owner profile photo, News cover/gallery, sponsor campaigns and business gallery. Existing compressed business logo/cover upload retained.
- [x] New images are converted to WebP before upload with purpose-specific resizing; original file limit 15 MiB, compressed WebP limit 8 MiB. Existing Supabase public bucket reused; no new storage bucket or service-role credential.
- [x] Storage RLS allows 'site-media' writes only for authenticated Admin/Super Admin staff with the required permissions and own UID path; final RLS check enforces WebP MIME and <=8 MiB.
- [x] Owner image URL editing removed from business listing/product/offer forms; database triggers/RPCs reject owner attempts to change business, product or offer images while preserving existing images.
- [x] Offline download now prefetches referenced public business, product, offer, directory, hero, campaign, news and authority images into a separate Cache Storage namespace; Service Worker intercept is restricted to the public Supabase image bucket and existing same-origin Google image proxy.
- [x] TypeScript, 92 automated tests, production build and Edge Function checks passed; Cloudflare Pages deployment succeeded.
- [ ] Overall CI remains blocked only by the existing npm audit gate (3 high findings in picomatch/tinyglobby/Vite). Authenticated Admin upload, media cache count and physical-device offline reload remain unverified.


### Additional security hardening — public business submissions

- Public visitors do not have image upload or image URL fields in the Add Business form. The live approval RPC now explicitly inserts NULL for logo and cover URLs from public new-business submissions, so a crafted public payload cannot set either image. Admin adds images after approval.
- This final migration is applied as '20261117195404_public_submission_images_admin_only'. Existing businesses and image URLs were not changed.


### Verification update — 18 November 2026

- [x] TypeScript, automated tests (92 passing), production build and Supabase Edge Function checks passed in GitHub Actions run '44164115526'.
- [x] Cloudflare Pages production deployment '70ad68bf-c6b4-4505-85c4-19d07f075a2f' succeeded for commit '2aa09779c1993dd3dde4a3734e06b86e2ca23e4d'; canonical domain alias remains attached.
- [ ] Overall CI remains failed only at the pre-existing npm audit gate (3 high findings: picomatch, tinyglobby and Vite). No suppression or unsafe major-version downgrade was made.
- [ ] Authenticated Admin upload, compression-size observation, media Cache Storage count and physical-device airplane-mode/reload tests are still pending.

### Storage upload RLS correction — 18 November 2026

- [x] Investigated the actual failed upload in Supabase Storage logs: active Super Admin session and correct `site-media/<uid>/...` path; rejection occurred at `storage.objects` INSERT RLS.
- [x] Removed unreliable `metadata.mimetype` / `metadata.size` checks from `site_media_admin_insert`; retained authenticated-only access, exact bucket, `site-media` prefix, own UID folder and existing Super Admin/staff permission predicates.
- [x] Applied migration `20261117204927_fix_site_media_admin_insert_rls` and verified the live policy.
- [x] Client-side WebP conversion, resizing and 8 MiB compressed-file limit remain in `adminMedia.ts`. MIME/size are no longer independently enforced by Storage RLS.
- [ ] Owner to confirm a successful upload in the live Admin UI; then verify image URL persistence and `/offline-data` media caching. Public visitors and business owners remain unable to upload.


## Offline media polish — 18 November 2026

- [x] Preserve public category and helpline image URL mappings in the existing offline IndexedDB snapshot so their already-cached images can render on category and emergency cards without connectivity.
- [ ] Verify the new snapshot mapping path in CI and on a real browser/device with internet disabled; users with an older offline package must download the offline directory once again.


## Offline category image delivery correction — 18 November 2026

- [x] Root cause identified: direct cross-origin Supabase Storage image URLs cannot be fulfilled by the site's Service Worker while offline, even if the response was separately stored in Cache Storage.
- [x] Category and helpline cards now resolve approved public Storage images through the same-origin image proxy; offline download pre-caches those exact proxy URLs.
- [ ] Verify production deployment and fresh-download airplane-mode rendering on a real device.


## Admin Data Quality category filter — 18 November 2026

- [x] Add a category dropdown to the existing Data Quality monitor, with per-category business counts, an All Categories option, and an Unassigned Category option.
- [x] Existing issue chips, issue counts, listing cards, and CSV export now operate within the selected category scope; selecting All Categories preserves the previous overall view.
- [ ] Verify GitHub CI and Cloudflare Pages deployment before marking this UI change production-verified.
- No business records, category records, Supabase schema, RLS policies, or permissions were changed.


## Owner account listing assignment correction — 18 November 2026

- [x] Correct admin-create-user email validation to use the existing shared validator.
- [x] Show only unassigned businesses in the owner-creation listing selector and clear stale selection after a successful create.
- [x] Add server-side listing preflight, preserve race-safe conditional assignment, verify owner_id after update, and return actionable conflict errors with Auth-user rollback on failure.
- [ ] Verify Edge Function deployment, GitHub checks, Cloudflare Pages deployment and production read-only ownership state.
- No existing owner/business assignments or Supabase schema/RLS policies changed.


## Existing owner multi-listing management — 18 November 2026

- [x] Add a separate Manage Listings control to existing owner cards.
- [x] Support selecting multiple unassigned listings and retaining/removing that owner's current assignments.
- [x] Enforce authenticated admin permission and refuse listings assigned to another owner.
- [ ] Verify Edge Function deployment, GitHub CI and Cloudflare Pages release.
- No schema or existing ownership data changes required.


## Owner multi-listing assignment — database permission correction — 18 November 2026

- [x] Production logs identified the precise failure: PostgreSQL SQLSTATE 42501, `permission denied for schema private`, inside `public.enforce_business_plan_limits()` during the authenticated admin's conditional business owner_id update.
- [x] Applied additive migration `20261118100000_fix_business_plan_trigger_private_schema_permissions`: changed only this trigger function to SECURITY DEFINER, retained its empty search_path and existing super-admin/staff permission checks. No grants to private schema, RLS changes, or data changes.
- [x] Verified the function owner is postgres and SECURITY DEFINER is active.
- [x] Ran a transaction-level authenticated Super Admin update test for the exact selected MS Advertisement listing; trigger accepted the update. Rolled the transaction back and independently verified owner_id remains NULL.
- [ ] Owner to retry Manage Listings in the live Admin UI and confirm the real Edge Function request succeeds. This remains the end-to-end acceptance check.


## Inspire Business Academy listing enhancement — 18 November 2026

- [x] Updated the existing published listing (no duplicate): six-month programme, all 10 courses, Rs. 2,000 admission fee, Rs. 5,040 monthly lab charges including all courses, batch timings, facilities, location, contact details and 09:00–20:00 opening hours.
- [x] Existing listing remains Premium and Featured; homepage relevance ordering already prioritizes featured listings.
- [x] Added active categories `Computer & IT Training Institute` and `Education & Training Academy`; tagged the existing listing for both categories. Live SQL verification reports one matching listing in each category.
- [x] Updated directory category-count and search matching logic to recognize secondary category slugs stored in business tags. TypeScript, automated tests and production build passed in CI.
- [x] Confirmed Adeel Bhatti is the assigned owner account and his public profile has name/photo sharing enabled; the existing Business Profile page already displays the public owner profile and the existing Admin gallery workflow supports multiple listing photos. The two already-approved listing images (cover and logo) were added to gallery_urls without duplicating either URL.
- [ ] CI overall remains blocked at the existing npm audit gate (high dependency advisories in picomatch/tinyglobby/Vite); type-check, tests and build steps passed. Production Pages deployment and live browser category-page verification are pending until CI is green.
- Existing business record, owner assignment and public profile were preserved; no schema/RLS changes or duplicate listing created.


## Public News and Authority sharing — 19 November 2026

- [x] Add WhatsApp, Facebook, copy-link and supported native-share actions to individual News article and Authority Profile detail pages.
- [x] Add crawler-ready Open Graph/Twitter metadata responses for News and Authority detail URLs. News uses its cover image (first gallery image fallback); Authority uses the profile's own photo; existing site logo is the fallback when an image is absent.
- [x] Limit metadata lookup to published News articles and active Authority profiles using the existing public Supabase read access. No database schema, RLS, private records or existing content changed.
- [x] Production Pages deployment 891d235d-b897-4207-b4fc-008dcdcf9229 succeeded for code commit 3360b77aa8ec8c10c9c5b55b65c2000458dda3b9.
- [x] Live crawler-user-agent checks returned HTTP 200 and correct page-specific title, canonical URL and OG image for one News article and Farhan Iqbal's Authority profile using WhatsApp and Facebook user-agent strings; the latest Authority Urdu-description fallback was rechecked after deployment.
- [x] Live normal-browser rendering confirmed WhatsApp, Facebook and Copy link controls on both News and Authority detail pages. Authority profile rendering no longer waits for the optional related-business dataset; production deployment `e69db7ef-2085-4a61-bbb1-a2607f6d35b5` succeeded and the Authority route was rechecked after deployment.
- [ ] Actual WhatsApp app/device and Facebook Sharing Debugger preview checks, plus physical-device interaction checks, remain pending. Do not claim those external platform checks are complete.


## Advanced Admin Analytics — owner-approved 19 November 2026

- [ ] Advanced site-wide analytics and Live Visitors. Scope, security controls, phases and evidence checklist: [docs/ADVANCED_ANALYTICS_IMPLEMENTATION_PLAN.md](docs/ADVANCED_ANALYTICS_IMPLEMENTATION_PLAN.md).
- [x] Owner approved full analytics scope including Live Visitors; feature plan committed to main (commit b95c46279f8a36ae6e80000e65e3943afe62aebc).
- [x] Initial read-only audit confirmed existing business events, daily business stats, search logs, ad counters and Analytics tab. Existing Admin UI remains directory-focused; full site-wide visitors/sessions/live traffic are not yet implemented.
- [x] Deployed `track-event` v7 reviewed: JWT verification is off, service-role is server-side, CORS allowlist and rate limit exist, but rate-limit key is client-provided session ID; Origin is not authentication. Raw search text is stored in legacy `search_logs`. Hardening/design review remains required before extension.
- [ ] Complete Phase 0 RLS/grants/RPC and permission verification; do not make schema/function changes until the gate passes.

- [ ] Advanced site-wide analytics and Live Visitors. Scope, security controls, phases and evidence checklist: [docs/ADVANCED_ANALYTICS_IMPLEMENTATION_PLAN.md](docs/ADVANCED_ANALYTICS_IMPLEMENTATION_PLAN.md).
- [x] Owner approved full analytics scope including Live Visitors; feature plan committed to main.
- [x] Read-only audit verified legacy analytics schemas, RLS/grants, admin_analytics RPC authorization, active-staff permission helper, deployed track-event v7 and repository source/callers.
- [x] Identified repository/deployed track-event drift: deployed v7 is less strict than repository source; client-controlled session ID rate limiting is bypassable; legacy search_logs contains raw query text.
- [x] Verified Supabase Realtime has no published tables and no realtime.messages RLS policies; it is not currently a safe/proven visitor Presence transport.
- [x] Recorded initial threat model and preferred Cloudflare Durable Object ephemeral presence design in the feature plan. No application code, DB schema, Edge Function or Cloudflare config changed.
- [ ] Phase 0 remains open: inspect SPA route lifecycle/offline exclusions, compare repo migrations with live ledger, verify Cloudflare Pages/Worker binding availability and finalize event/report contracts before schema/function work.

- [x] Further Phase 0 audit: mapped React Router public/private route groups, confirmed offline mode skips telemetry and creates no event queue, and identified search/business/ad event call sites.
- [x] Read-only Cloudflare audit: production Pages project has only the existing AI binding, one unrelated Worker script and zero Durable Object namespaces. Cloudflare docs require a separate DO Worker deployment and binding to Pages; this infrastructure has not been changed.
- [ ] Analytics Phase 0 remains open pending repo migration tree parity and reviewed separate DO Worker/Pages binding deployment sequence.


## Advanced Admin Analytics — migration and deployment audit (19 November 2026)

- [x] Compare the current repository migration directory against the live Supabase migration ledger; document differences and select a safe forward-only migration path.
- Repository currently has 47 migration SQL files; live Supabase has 67 applied migration versions through `20261118091057`. Normalized name matching found 44 corresponding names, 23 live entries without a same-named repository file and 3 repository files without a same-named live entry. Some similarly named migrations have different timestamps; do not assume their SQL is identical.
- The repository's consolidated initial baseline is not the same as the production ledger's 16 individual initial migrations. Never replay the consolidated baseline or rewrite historical migration records.
- New analytics schema work, when ready, must use a new timestamped additive migration after the latest live version and be checked against actual live object names.
- Cloudflare Pages deployment for docs commit `36fd8af2757d77001192e16b48b1611fa9aab256` is now verified successful: deployment `bc218d44-5724-4f50-b6c1-83bcbe047aa6`. This is documentation-only deployment, not an analytics release.
- Advanced Analytics implementation remains not started: no analytics schema, tracker, ingestion function, Durable Object or dashboard changes have been made. Phase 0 remains open for final event/report contract and Cloudflare edge architecture review.


## Advanced Admin Analytics — Phase 1 database foundation (19 November 2026)

- [x] Additive Supabase migration `20261119140712_site_analytics_foundation`: privacy-minimized event/session tables, RLS, indexes and `admin_site_analytics_report` SECURITY INVOKER RPC.
- [x] Additive privilege hardening migration `20261119140832_site_analytics_privilege_hardening`: service_role can insert/update/read new analytics rows but cannot delete; service_role cannot execute the admin report.
- [x] Add independent weekly 90-day retention job through migration `20261119140930_site_analytics_retention_90d`; existing legacy cleanup job was not modified.
- [x] Add atomic deduplicated event/session database RPC and private gateway-token registry primitives through `20261119141643_site_analytics_ingestion_primitives`. Registry has no active token and is not used by the current collector.
- [x] Deploy new Supabase Edge Function `track-site-analytics` v1 (`verify_jwt=false`) with 4 KiB payload cap, strict event/path allowlists, sensitive-field rejection, bot filtering, HMAC visitor/session pseudonyms, HMAC edge-IP rate-limit key and atomic event RPC. Existing `track-event` v7 remains unchanged.
- [x] Verify anon cannot SELECT the new tables or execute the report RPC; verify authenticated SELECT remains subject to `analytics.view` RLS; verify service_role cannot DELETE analytics rows or execute the report RPC.
- [x] Transaction test: first event insert and duplicate suppression yielded one event row and one session page view; transaction rolled back. Rate-limit test allowed first request and denied the second at limit 1; transaction rolled back.
- [x] Simulated unrelated authenticated user denied by report RPC; simulated active Super Admin received correctly structured empty report. No test analytics rows retained.
- [ ] Complete request-level collector smoke tests and frontend integration. No public page tracker has been enabled and no analytics events are being collected yet.
- [ ] Implement Live Visitors Durable Object and secure Pages binding; current Cloudflare Pages project has no analytics binding.
- [ ] Build advanced Analytics UI and verify production data only after privacy notice and opt-out behavior are in place.
- Advisor status after migrations: one pre-existing leaked-password-protection security warning; 30 unused-index INFO notices (7 new analytics indexes are expected to be unused before ingestion); two pre-existing multiple-permissive-policy warnings on unrelated tables.


### Advanced Analytics — frontend and Admin report (19 November 2026)

- [x] Add privacy-aware client tracker with Do Not Track / Global Privacy Control and local opt-out checks, 30-day pseudonymous visitor IDs, 30-minute sessions and offline skip.
- [x] Add global SPA page-view and active-time engagement events without blocking navigation.
- [x] Add privacy-filtered search summary and business CTA/share event integration while retaining existing legacy event tracking.
- [x] Add authorized report API and Admin Analytics dashboard: summary metrics, daily views, top pages, channels, devices, search/engagement summary and CSV export.
- [x] Verify Cloudflare Pages production deployment for commit `9c04c3c5780ea5a84dc91338044c159e695c0ceb`: build and deploy stages succeeded.
- [ ] Add explicit privacy notice/controls and complete request-level collector smoke tests before enabling `VITE_SITE_ANALYTICS_ENABLED` in production. Production tracking remains disabled.
- [ ] Build Live Visitors Durable Object, authenticated admin read path and Cloudflare binding.
- [ ] Run/verify GitHub CI typecheck, automated tests and Edge Function typecheck; Pages build success alone is not a substitute.


- [x] Add public bilingual analytics opt-out control on `/privacy`, with local preference persistence and Do Not Track / Global Privacy Control enforcement.
- [x] Enable production `VITE_SITE_ANALYTICS_ENABLED=true` only after the privacy control was deployed; Cloudflare Pages deployment for commit `b0fd6d2c203a8fba8a874c7ed4ffa06ed8a600d9` succeeded.
- [ ] Verify a real browser page view and opt-out behavior end-to-end; request-level collector smoke tests remain outstanding.
- [x] Implement Live Visitors using a permission-guarded aggregate RPC over active session heartbeats; Durable Object not needed for current scale.

- [x] Add `admin_live_visitor_count()` RPC (SECURITY INVOKER; Super Admin / analytics.view; aggregate only) and Admin KPI polling every 30 seconds.
- [x] Verify anon EXECUTE is denied and simulated Super Admin can read aggregate count. No visitor-level data is exposed.


## Advanced Analytics — verified production checkpoint (19 November 2026)

- [x] Privacy-minimized event ingestion is live; production database aggregate check: 53 events/24h (20 page views, 19 search summaries, 14 engagement), 3 sessions/24h, 1 live session in the five-minute window.
- [x] Live Visitors aggregate-only RPC and KPI deployed; no visitor-level records are exposed.
- [x] Privacy opt-out/DNT/GPC controls are deployed on `/privacy`; production collection flag is enabled.
- [x] CSV spreadsheet-formula injection protection added.
- [x] Latest code commit `d7c007660890badfa9e30a13510ec8eedaa00b21`; Pages deployment `534fa136-8ad7-4af8-8f22-752028b5973a` successful.
- [x] GitHub Actions run `44551040604`: TypeScript, automated tests, production build and Edge Function type-check all passed.
- [ ] Manual browser/opt-out walkthrough and direct collector abuse tests remain outstanding.
- [ ] Custom date range, comparison periods, visible report filters, deeper content drilldowns and expanded CSV exports remain outstanding.


## Advanced Analytics Expansion — plan approved to begin (19 November 2026)

- [x] Created a historical [Advanced Analytics Expansion Roadmap](docs/archive/ANALYTICS_EXPANSION_ROADMAP.md), now archived. The active implementation source is [Advanced Analytics Implementation Plan](docs/ADVANCED_ANALYTICS_IMPLEMENTATION_PLAN.md).
- [ ] Phase 0 re-audit and P0 browser, collector-abuse and authorization verification.
- [ ] Phase 2 custom date range, period comparison, visible filters, metric glossary/freshness and filter-scoped exports.
- [ ] Phases 3–6: content/conversion funnels, audience/acquisition, alerts and advanced exports/UX.
- Existing production analytics and legacy counters remain in place; no historical backfill or visitor-level tracking is planned.

- [x] Extract shared analytics collector envelope validation and add automated tests for PII-like fields, event names, UUIDs, engagement/search bounds and content references.
- [x] Deploy `track-site-analytics` Edge Function v4; CI run `44554526513` passed app build/tests/typecheck and Edge Function Deno check.
- [x] Reverify live analytics grants/RLS: anon read/execute denied; service_role report execute/delete denied; authenticated report access remains gated by Super Admin / `analytics.view` policies.
- [ ] Direct HTTP abuse/replay/rate-limit tests, staff permission matrix and browser privacy/lifecycle walkthrough remain open.

- [x] Extract public route allowlist into shared validator and add tests excluding Admin, Owner, auth, API, unknown, query-bearing, fragment-bearing and malformed routes.
- [x] CI passed for route-validation commit `d6a9a063995d09295268148c51b05f891afa8314`; deployed collector is Edge Function v5 (ACTIVE).


## Business share cards & organic Google Search — owner-approved (19 November 2026)

- [x] Owner approved the plan. Scope is the Hello Sadiqabad business page appearing as a conventional organic Google Search result; Google Maps / Google Business Profile creation is explicitly excluded.
- [x] Phase 0 live re-audit: 397 published businesses, 375 with at least one image URL and 22 without; anon business SELECT is limited by RLS to published rows.
- [x] Added crawler-specific Cloudflare Pages route `functions/business/[slug].js`, safe SEO/JSON-LD helpers and automated tests.
- [x] GitHub Actions run `44581326800` passed typecheck, tests, build and Edge Function checks.
- [x] Pages deployment `cdf061de-6a21-4d32-8deb-ea39013c03eb` succeeded for commit `c60031040fd95f41fb3ee35afeb2e55725507a00`.
- [x] Googlebot Browser Rendering returned HTTP 200 and page-specific title, description, canonical, real cover image URL and JSON-LD for a live published listing.
- [ ] Verify post-hydration visible content, normal-browser pass-through, invalid/unpublished crawler 404, WhatsApp/Facebook/LinkedIn crawlers and actual device previews.
- [ ] Audit sitemap sample/uniqueness, submit/inspect priority URLs in Search Console, and monitor actual index coverage. Google indexing/ranking is not guaranteed.


### Business SEO/share-card verification update — 19 November 2026

- [x] Final deployed code commit `b8f0c6d3bc2135c4cc6991fcbfd6b03fcc4ef056`; CI run `44582413841` passed all jobs; Pages deployment `73868e0a-b57f-4a60-8294-d9190c23a818` succeeded.
- [x] BusinessProfile browser metadata now uses the same SEO/JSON-LD helper as the crawler handler, preventing mismatched titles and duplicate structured-data scripts after hydration.
- [x] Googlebot post-hydration check returned the real business h1 and one JSON-LD script.
- [x] WhatsApp and Facebook crawler responses returned HTTP 200 with correct OG/Twitter image/title/description/canonical tags.
- [x] Unknown slug gives 404/noindex; normal browser user-agent pass-through verified.
- [x] Sitemap XML is HTTP 200 and contains 397 business URLs; live published table has 397 unique slugs and no duplicate slugs.
- [ ] Actual WhatsApp/Facebook app previews and LinkedIn crawler check remain pending; social platform image fetch/cache behavior must be observed separately.
- [ ] Search Console URL inspection and actual Google indexing/performance remain pending.


### Mobile business share popup fix — 19 November 2026

- [x] Shared modal layout now uses viewport-safe centered sizing on mobile, constrained flex content, touch-friendly vertical scrolling and bottom safe-area padding.
- [x] Business share popup is constrained to `max-w-md`; share actions use a compact two-column mobile grid.
- [x] Changes committed directly to `main` in `6246f7a` and `af3041a`; no database, RLS, storage, business data or sharing destinations changed.
- [ ] CI, Pages deployment and narrow-device browser verification pending; do not describe the fix as live until those checks pass.


## Chatbot public knowledge collection — Part 1
**Status: implemented, CI passed, and deployed to production (20 November 2026).**

The existing `/api/chat` and Cloudflare Workers AI integration have been retained. This part adds a public-data knowledge collection and query-specific retrieval layer; it does not fine-tune or retrain the base model.

### Public sources collected
- All published businesses are searchable through the existing public `search_businesses` RPC. Each request supplies up to 12 relevant public records and the database-reported total count; category and locality filters are applied when the query identifies them.
- All active categories and areas are cached as source data; the prompt receives a relevant subset or the complete area-name index when the user asks for areas.
- Published news articles and published static pages, with full text included only when relevant to the question.
- Active government helplines, local authorities, authority profiles, visibility-approved owner public-profile fields, active products, current offers, current announcements, and an allowlist of public site settings.
- Public navigation guide for the actual app routes, including search, categories, map, favorites, offline data, news, offers, emergency contacts, government helplines, local authorities, authority profiles, and add-business.

### Data snapshot observed during implementation
| Public source | Records |
|---|---:|
| Published businesses | 397 |
| Active categories | 22 |
| Active areas | 314 |
| Published news | 2 |
| Published static pages | 8 |
| Active emergency/government helplines | 12 |
| Active local authorities | 9 |
| Active authority profiles | 2 |
| Visibility-approved public owner profiles | 3 |
| Active products for published businesses | 1 |
| Current offers | 0 |
| Current announcements | 0 |

Counts are a live snapshot and may change as public content is updated.

### Retrieval, accuracy and privacy
- Public knowledge is cached at the edge for up to 180 seconds, then refreshed from the public database. This is live retrieval, not a model-weight training operation.
- Context is compacted for the model's 24,000-token limit. News bodies, page bodies, civic details, owner profiles, business hours, media, reviews, and offers are included only when the question needs them.
- Business results are capped at 12 per request; the exact total and applied category/area scope are passed to the assistant so it can avoid presenting a partial result as the complete directory.
- English, Urdu, and Roman Urdu category/locality intent is recognized. Category terms and locality phrases are separated to avoid false matches such as “Ghalla Mandi” versus “Anaj Mandi”.
- Business social links, WhatsApp, gallery and video fields respect the public business plan visibility rules. Owner profiles use only database-redacted public fields; owner IDs are not sent to the model.
- Only public/published/active information is included. Unpublished content, admin/owner private data, credentials, internal IDs, and private account data are excluded.
- Source-load status is passed to the assistant so an unavailable source is not misrepresented as an empty directory.
- No database migration or database write was needed.

### Verification
- Added unit tests for public-field mapping, plan visibility, owner-profile redaction, category/locality matching, compact context selection, and Roman Urdu intent.
- GitHub Actions run `44600639970`: TypeScript checks, automated tests, production build, and Edge Function type-check all passed.
- Cloudflare Pages deployment `5e76f8d4-1e2c-4702-ad38-fb3ba70a33e4`: production deployment succeeded.
- Production `/api/chat` smoke test returned HTTP 200 for a restaurant-category query and returned real business links. Area-list and latest-news queries were also smoke-tested successfully against the deployed Pages build.

### Explicitly not part of Part 1
The admin “Train / Sync Latest Information to Chatbot” button and its manual full/incremental sync controls have not been added. No separate vector database, persistent training corpus, or model fine-tuning has been introduced. Those are separate later phases and remain untouched until approved.


## Chatbot public knowledge and conversation experience — Part 2
**Status: implemented, CI passed, and deployed (20 November 2026).** Full feature plan: `docs/CHATBOT_PUBLIC_KNOWLEDGE_PLAN.md`.

- Follow-up retrieval now anchors short questions such as “aur iska address?” to the prior user query; chained follow-ups retain the original topic, while unrelated questions start a new retrieval topic.
- Business search now distinguishes exact business-name lookup from category browsing. It searches a distinctive business-name token even if the business name contains category synonyms.
- Locality matching no longer selects an area merely because a business name contains a generic token such as “school”; partial locality matching requires an explicit location cue.
- Assistant HTTP(S) and Markdown URLs render as safe clickable links; unsafe schemes are not linked.
- Chat widget has a New Chat control and accessible message/loading announcements.
- Regression tests cover follow-up context, category/business-name disambiguation, locality false positives and safe links.
- GitHub Actions run `44604061079` passed TypeScript, automated tests, production build and Edge Function checks.
- Cloudflare Pages deployment `97e8efdf-a322-41bd-8949-215e2b7766ce` succeeded for commit `83e8a86777f6db361e1b5c5bb5d3b35984331da9`.
- Canonical production API smoke test returned HTTP 200 and correctly returned Al-Buraq School & Academy's public phone number `03277056075`; the follow-up address question correctly resolved to “near Kamal medical complex, Sadiqabad”.
- No database migration or private-data access was introduced. Physical mobile/device UI verification remains outstanding.

### Chatbot Part 3 — Admin-managed public knowledge refresh
**Status: implemented, CI-passed and deployed.** Details: `docs/CHATBOT_PUBLIC_KNOWLEDGE_PLAN.md`.

- Added super-admin-only Admin Portal section `/admin/chatbot-knowledge` and the “Train / Sync Latest Information to Chatbot” control.
- Added authenticated server route `POST /api/chat/sync` and status route `GET /api/chat/sync`; both validate the Supabase user and current active Super Admin profile. POST requires same-origin.
- Full refresh reloads all 12 public knowledge sources plus the published-business count. Business records themselves continue to be searched live for each visitor question.
- Refresh only replaces the versioned public cache when all required sources load and the cache write succeeds. Failed source loads preserve the previous cache.
- Added persistent run history/progress/source results in `public.chatbot_knowledge_sync_runs`, protected by RLS for active Super Admins only. Anonymous SELECT is denied; authenticated DELETE is not granted.
- Admin UI shows last successful sync, live progress, source counts/status, recent history and error details.
- Applied Supabase migrations `20261119201013`, `20261119201034`, `20261119201234` and `20261119201810`.
- GitHub Actions run `44607374336` passed TypeScript, automated tests, production build and Edge Function checks. Cloudflare Pages deployment `f59c46e9-e0e6-494f-ad41-8cd2ddcbba26` succeeded for final commit `700dc172b70624c539373ad185ba620b538dfff5`.
- Production unauthenticated GET/POST tests returned HTTP 401. Positive full sync requires the owner to use their active Super Admin session.
- Full refresh is implemented; incremental sync, vector search and model fine-tuning are not.
- Mobile/device verification remains outstanding.

## New product expansion plan — Jobs, Schemes & Owner Portal (20 November 2026)

**Owner approved 20 November 2026. Phase 0 audit/design/documentation is authorised; feature implementation and database changes are not yet authorised.** Canonical handoff, permanent-rule quick reference and full specification: [Hello Sadiqabad Master Plan & New-Chat Handoff](docs/GOVERNMENT_JOBS_SCHEMES_OWNER_PORTAL_PLAN.md).

- [ ] Phase 0 — complete the authorised audit/design: confirm scope and fields, inspect admin permissions/moderation/audit logs/schema/migration ledger/RLS/storage, prepare additive data model and UX proposal, and obtain acceptance of the design before implementation.
- [ ] Phase 1 — Government Jobs MVP: Admin-managed verified jobs, public listing/detail pages, filters, deadlines, official advertisement and apply links.
- [ ] Phase 2 — Government Schemes MVP: Punjab + Federal scheme directory, benefits, source-backed eligibility/document checklists, official application/status links, scheme phase history and anti-scam guidance.
- [ ] Phase 3 — Public Add Business + Owner Registration redesign: accessible searchable bilingual area picker for 314+ areas, no default area selection, guided form, better address/contact/location details and privacy consent.
- [ ] Phase 4 — Owner Portal improvements: visible but locked Basic/Premium benefits on Free, quota/plan clarity, guided profile completion and consistent plan enforcement through RLS/RPC.
- [ ] Phase 5 — daily-use engagement: home-page latest jobs/schemes, saved items, opt-in alerts, digest and chatbot integration after source/public-field review.

Planning baseline inspected:
- Public Add Business is src/pages/AddBusiness.tsx; it currently collects business name, category, area, phone, optional WhatsApp, address, facilities, short description and submitter contact. Area is a native select that preselects the first area.
- The active area table currently contains 314 areas.
- Owner account request is /owner-register; Owner Portal navigation is src/components/owner/OwnerNav.tsx; owner page flows are in src/pages/owner/OwnerPortalPages.tsx.
- Owner listing editor src/components/owner/ListingEditor.tsx already has a multi-step flow, LocationPicker, opening-hours editor and some plan-aware locks. Current live plans: Free, Basic and Premium; the plan table is the source of truth for limits/features.
- Public new-business requests continue through existing moderation; this plan must not bypass it.
- Initial official research sources and scam-safety requirements are recorded in the feature plan.
- Owner approved the plan and authorised Phase 0 on 20 November 2026. Next: complete Phase 0 inspection/design/documentation only. No feature code, schema migration or production data change is authorised yet; obtain explicit approval before Phase 1 implementation.


---

## Government Jobs / Schemes / Owner Portal — Phase 0 checkpoint (20 Nov 2026)

- [x] Owner approval received for Phase 0 audit, requirements and design only.
- [x] Read-only audit completed against the current `main` code and live Supabase schema, migration ledger, RLS, Storage policies, plan data, permission gates and relevant Owner/Admin flows.
- [x] Detailed findings and proposed additive architecture documented in `docs/archive/GOVERNMENT_JOBS_SCHEMES_OWNER_PORTAL_PHASE0_AUDIT.md`.
- [x] Owner accepted the Phase 0 design and authorised Phase 1 Government Jobs implementation.
- [x] Phase 1 MVP code committed; CI and Cloudflare Pages deployment passed.
- [x] Additive Government Jobs database table, RLS, grants, audit triggers and dedicated permission applied.
- [ ] Phase 1 final acceptance: owner/Admin creates and verifies initial official-source job entries; complete physical mobile/browser QA.
- [ ] Phase 2 Government Schemes — separately gated; not started.
- Existing businesses, submissions, owner registration, plans, security policies and migration history remain preserved.


## Government Jobs — Phase 1 implementation checkpoint (20 Nov 2026)

- [x] Public jobs listing and detail routes.
- [x] Admin create/edit/draft/publish/close/cancel/duplicate and re-verification workflow.
- [x] Dedicated `government_jobs.manage` permission in frontend and database permission RPC.
- [x] Public-only RLS, explicit table grants, HTTPS URL checks, publish verification gate, audit/update triggers.
- [x] Pakistan timezone deadline status helper and automated tests.
- [x] Public sitemap entries for published job content.
- [x] Live migration history recorded in `docs/GOVERNMENT_JOBS_SCHEMES_OWNER_PORTAL_PLAN.md`.
- [x] CI success and Cloudflare Pages production deploy success for commit `464691c9542ae753ec4a7b320d097b72136e13ce`.
- [ ] Add first manually verified official-source job records and perform owner-side mobile UX acceptance.
- No auto-scraping or auto-publishing. Assistant may prepare drafts only when asked; Admin controls publication.


## Government Jobs — Phase 1 final implementation delta (20 Nov 2026)

Latest implementation commit: `9e86b6505737ca5d666550e9df4b3a58566a12f7` (Admin summary fields now use multiline textareas).
- [x] English summary required for publication; optional Urdu summary shown when available.
- [x] Department and job-type filters added alongside government-level, active/archive and text search.
- [x] Upcoming status uses `application_open_at` in Asia/Karachi; expired state uses Pakistan local date.
- [x] Public navigation added to desktop header, mobile bottom navigation and footer.
- [x] Admin duplicate warning added for matching ad number or same title/department.
- [x] Bilingual summary migration applied and tracked.
- [x] Latest CI passed; latest Cloudflare Pages production deployment succeeded.
- [ ] Physical mobile/browser acceptance and first manually verified official job records.


## Government Jobs — first verified entry and poster upload delta (20 Nov 2026)

- [x] Added one currently open Federal Government vacancy from the official National Jobs Portal: Network Support Consultant, Office of the Controller General of Accounts, PPS-7, Islamabad, one vacancy, minimum five years' networking experience, closing 28 November 2026. Domicile eligibility is not stated in the portal listing; the public record explicitly tells applicants to confirm it rather than assuming Punjab eligibility.
- [x] Added optional job poster upload in Admin using the existing public Storage bucket, scoped Storage RLS policies, 5 MB client-side validation and JPG/PNG/WebP/AVIF support. Image is optional and can be added later; public detail and listing cards render it when supplied.
- [x] Added nullable `government_jobs.image_url` column and tracked migration `20261120152313_government_jobs_optional_poster_image.sql`.
- [ ] Run final CI/deployment verification and owner-side browser/mobile QA. No other feature phase is claimed complete.


## Government Schemes — Phase 2 MVP implementation (20 Nov 2026)

- [x] Owner instructed that the next work begin and continue without pausing; Phase 2 implementation authorised.
- [x] Public /government-schemes directory and /government-schemes/:slug detail pages with search, Punjab/Federal, category and intake-status filters.
- [x] Admin Government Schemes manager with dedicated government_schemes.manage permission, review queue, public correction reports and revision history.
- [x] Five official-source scheme information records seeded: Apni Chhat Apna Ghar, Asaan Karobar Card, PM Youth Business & Agriculture Loan, Benazir Kafaalat and Benazir Hunarmand.
- [x] All five schemes have intake_status='unconfirmed'; the UI does not label "Apply Now" until the official intake is verified.
- [x] RLS, explicit grants, audit triggers, append-only scheme revision snapshots, report privacy and open-intake guard applied and tracked in migrations.
- [ ] Complete real-browser and physical mobile acceptance for the public and Admin routes.
- [ ] Reverify official application availability, eligibility and fees before changing any scheme intake status to open.
- [ ] Phase 3 Public Add Business + Owner Registration UX is the next feature phase in the master plan.

### Phase 1 deployment verification update (20 Nov 2026)

- [x] Anonymous-role SQL test can read the published Network Support Consultant record; its poster field is NULL until the owner uploads an image.
- [x] Government job poster Storage INSERT/UPDATE/DELETE policies are present and restricted to the `government-jobs/<auth.uid()>/` path plus Super Admin or `government_jobs.manage`.
- [x] Supabase Security Advisor reported no new Government Jobs/Storage finding. Existing unrelated findings remain: private analytics gateway token table with no policy (INFO) and leaked-password protection disabled (WARN).
- [x] Cloudflare Pages production deployment `73263626-a9f9-43ba-a4df-f0a33dca493d` succeeded with alias `https://hellosadiqabad.com`; it includes the optional poster upload code and the latest code state before docs-only Phase 2 handoff updates.
- [ ] Physical mobile/browser acceptance remains outstanding. Web browsing tool could not fetch the production detail URL; do not claim browser rendering verified.
- GitHub combined commit status did not expose check results in this run; Pages `npm run build` succeeded. Do not mark unit tests/typecheck/CI independently passed.


### Phase 2 verification evidence (20 Nov 2026)
- [x] Supabase anonymous-role SQL returned five published scheme records.
- [x] Draft visibility test returned zero to anon; unauthorised authenticated scheme insert was rejected by RLS.
- [x] Anonymous/authenticated public correction report inserts succeeded in rolled-back tests; non-admin report read returned zero.
- [x] Security Advisor showed no new Government Schemes finding; Performance Advisor showed no unindexed foreign keys after adding indexes.
- [x] Final Cloudflare Pages deployment 1ea86a78-1a15-4cd0-81b1-2cf7e57df644 succeeded with production alias after the latest UI refinements; npm run build passed.
- [ ] GitHub TypeScript/unit-test CI status not independently verified (combined status endpoint returned no check details).
- [ ] Production browser fetch and physical mobile QA remain outstanding.


### 24 November 2026 — Complete public offline package, background navigation and update notice

Implementation is in progress on `main`. This change expands the existing IndexedDB snapshot and Cache Storage flow; it does not require a Supabase schema, RLS, Storage-policy or data migration.

- Offline snapshot now includes published businesses, active categories and areas, active emergency contacts, published news articles, active/scheduled public announcements, active local authorities, active authority profiles, published government jobs, published government schemes, published static pages, active business products, active public ads, public site settings, and opted-in owner profiles from the redacted `owner_public_profile_directory` / `owner_public_profile_businesses` views.
- Public records are allowlisted before storage. Internal creator/updater/approver IDs and private notes/analytics are omitted. Owner profile contact fields are taken only from the existing redacted opt-in public view; the raw owner profile tables are not queried. Public owner profile values are hashed for the update fingerprint rather than copied into the fingerprint string.
- Offline adapters now read the saved news, announcements, authority directories, public pages, jobs, schemes, products, ads and opted-in owner profiles from the snapshot. Business listings continue to use the existing offline adapters.
- Image package now includes all public image URL fields from the above datasets, the known shipped public site image assets, directory image maps, business logos/covers/galleries/offers, product images, news images, authority/owner profile photos and job posters. Cache Storage uses the existing public media cache. The Service Worker also serves cached same-origin public image files while offline.
- Cacheable media sources remain deliberately restricted: the existing public Supabase bucket, the existing Google image proxy allowlist, the site's same-origin image proxy, and same-origin static image assets. Unsupported third-party image hosts can still prevent an image from being cached; the UI reports skipped images. External video streams, live embeds and third-party map tiles are not copied into the offline package.
- Download state/controller is now module-scoped and survives React route changes inside the open app. Navigating to another in-app page no longer aborts the download; returning to Offline Data shows the shared progress and cancel control. This is not a promise that a browser will continue downloads after the tab/browser is closed or the operating system suspends the app.
- Public content version checking fingerprints businesses, products, offers, approved reviews, active ads, categories, areas, emergency contacts, news, announcements, authorities, authority profiles, jobs, schemes, pages, public settings and opted-in public profile views. Public pages check on reconnect and at five-minute intervals. When a saved package is stale (including legacy packages without a version fingerprint), the homepage shows a download-update notice linking to Offline Data.
- Forms, report submissions, account/authentication flows, admin/owner portals and private user data remain online-only and are never queued or stored in the offline package.
- Acceptance still requires green TypeScript/unit-test/production-build CI, successful Cloudflare Pages deployment, and real browser/mobile testing: start a download, navigate between several public routes, return to confirm progress, complete the package, switch to airplane mode, and verify each downloaded route and image category. Do not claim complete offline acceptance until those checks pass.


## Offline-first PWA — 24 November 2026

- [x] Expand the existing IndexedDB public snapshot to include published news, announcements, local authorities, authority profiles, government jobs/schemes, public pages, public site settings, active ads, business products and opted-in public owner profiles.
- [x] Extend image collection to public business media, products, news/page content images, authority/owner photos, job posters, directory mappings, hero and all static image assets shipped under public/ or emitted by Vite.
- [x] Add public content version checks (including crawler-only static business chunks) and a homepage notice linking to /offline-data when a newer offline package is available.
- [x] Move the download controller/progress into app-level module state; in-app navigation no longer cancels it, and a persistent progress/cancel indicator appears across public pages.
- [x] Require all referenced images in the supported public image allow-list to cache before activating a replacement snapshot; failed/unsupported image downloads preserve the previous snapshot.
- [x] Cloudflare Pages production deployment for commit 9caa205c59e778f676ef1f404475777160cf8cb8 succeeded; deployment d87465cd-dc76-4c20-92df-3fc8503376ae is attached to https://hellosadiqabad.com. Configured npm run build passed.
- [ ] TypeScript typecheck and unit tests were not run for this batch; GitHub combined status returned no checks for the final commit.
- [ ] Real browser/physical-device testing remains pending: navigate away during a download, verify progress, complete download, then test public deep links, data and supported images in airplane mode. Third-party map tiles, live embeds and external video streams are not bulk-cached.
- Security boundary unchanged: no admin/owner portal data, private/auth fields, drafts, submissions or server writes are included in the offline package.



---

## 25 November 2026 — Owner-approved final product expansion plan (planning only)

**Historical master plan:** `docs/archive/FINAL_PRODUCT_EXPANSION_MASTER_PLAN.md`. It is preserved for context only and is not an active instruction. Use this roadmap and the current feature-specific plans for present scope and status.

Child plans:
- `docs/ADMIN_PERFORMANCE_OPTIMIZATION_PLAN.md`
- `docs/archive/ADD_BUSINESS_OWNER_APPROVAL_PLAN.md`
- `docs/GOVERNMENT_CONTENT_BILINGUAL_MEDIA_PLAN.md`
- `docs/SDK_JOBS_RECRUITMENT_PLAN.md`
- `docs/GOV_LANDING_AND_MOBILE_NAVIGATION_PLAN.md`

Owner-approved decisions:
- Admin Business and Data Quality performance is a priority, especially desktop.
- Add Business: bilingual details, taxonomy-missing WhatsApp guidance, per-field Admin statuses (Pending Review / Approved & Published / Rejected / Unpublished), private pending images, approval before public media, and maximum two owner image-change requests per business per calendar month.
- Do not collect owner password in public form. Admin sends secure Supabase invitation after review; owner sets password through Supabase.
- Government Jobs and Schemes require English + Urdu content and Admin-uploaded official/verified image before publication; published detail URLs must share with the approved image preview.
- New SDK Jobs: only approved authenticated owners with at least one published business may submit; every job needs Admin approval; employer identity is Admin-only; public CTA uses WhatsApp 03283212342; physical CV/interview/referral workflow is Admin-managed.
- SDK Jobs recruitment service is free through 31 January 2027 inclusive. From 1 February 2027 a candidate-only fee may apply; amount remains unset and must be Admin-configurable. No business-owner fee.
- Default recruitment office: Monday-Friday 10:00 AM–2:00 PM Pakistan time; Saturday/Sunday closed; Admin can change schedule.
- Gov landing includes Government Jobs, Government Schemes, Local Authorities and Authority Profiles.
- Mobile bottom nav final order: Home, Search, News, Gov, SDK Jobs, Saved. Preserve News `/news` shortcut. Remove separate Jobs/Schemes and Urgent shortcuts; preserve Home Emergency card and Emergency page.

**Next phase:** Phase 0 audit/design in the master plan. Do not implement before reconciling current code, migrations, RLS, permissions and Storage policies. Existing Government Jobs/Schemes and Owner workflows must be extended, not recreated. Preserve all production data and permanent working rules.


---

## Final Product Expansion — owner-approved 25 November 2026

Historical scope and phase order: [Final Product Expansion Master Plan](docs/archive/FINAL_PRODUCT_EXPANSION_MASTER_PLAN.md) (archive reference only).

- [x] Phase 0 source/schema/security audit and additive design documented in [Phase 0 Audit](docs/archive/FINAL_PRODUCT_EXPANSION_PHASE0_AUDIT.md).
- [x] Phase 1 Admin Business and Data Quality performance optimization — owner confirms all testing/acceptance checks passed on 26 November 2026.
  - Audit found a 19-request all-tabs reload, eager imports of large Admin manager modules, unbounded rendering of business rows and repeated category scans in Data Quality.
  - Database-only business-list query baseline: 697 rows, 5.347 ms execution in the audit query. Authenticated desktop/browser load and click timings still need real traces.
- [x] Phase 2 Add Business field-level moderation, private pending media and secure owner invitation — owner confirms all testing/acceptance checks passed on 26 November 2026.
- [x] Phase 3 Government Jobs/Schemes bilingual detail content, approved posters and share previews — owner confirms all testing/acceptance checks passed on 26 November 2026.
- [~] Phase 4 SDK Jobs owner submissions, Admin moderation and public employer-anonymous board — implementation, owner acceptance and production Pages deployment complete. Post-deploy Owner/Admin/public/sitemap/social-preview smoke checks remain open.
- [~] Phase 5 SDK Jobs candidate intake, interview/referral, letters, fee and office settings — read-only privacy/security design added in `docs/SDK_JOBS_PHASE5_PRIVACY_SECURITY_DESIGN.md`; implementation blocked pending owner approval of retention, consent, staff permissions, fee and referral-letter policy. No candidate PII/schema/UI created.
- [~] Phase 6 Gov landing page and six-item mobile bottom navigation — bilingual `/gov`, four directory cards, six-item mobile nav, desktop Civic Services link, route indexing, analytics and sitemap deployed; CI passed and `/gov`/mobile nav browser smoke passed. Live sitemap and owner browser/deep-link/Urdu RTL/Emergency acceptance remain open.

**Safety findings:** The current Storage bucket is public, so pending media needs a separate private bucket. The live Supabase migration ledger (95 versions) differs from the 74 repository migration files; do not replay the baseline or run an unreviewed schema push. No production schema or data was changed during Phase 0.


### Phase 1 implementation evidence — 25 November 2026

- [x] Admin tab modules lazy-loaded; inactive heavy managers are split from the initial Admin route.
- [x] Admin data fetches are scoped to the active tab rather than the former 19-request global batch.
- [x] Global quick search lazily loads its datasets when a query is entered.
- [x] Business list uses 50-item pagination and memoized filtering; select-all/bulk actions still target all filtered records.
- [x] Data Quality uses memoized issue calculations, one-pass category/issue counts and 50-item pagination; CSV export remains complete.
- [x] GitHub CI run 45585636119 passed TypeScript, automated tests, production build, dependency gate and Edge Function typecheck.
- [x] Cloudflare Pages production deployment 759c75f9-d12d-45ec-a94d-196953c9ba19 succeeded for commit 6009012c143e90dbbcce1dfc2fddaa79c3fa2872.
- [ ] Authenticated desktop before/after cold/warm load and click latency traces remain outstanding.
- [ ] Browser functional regression and mobile smoke tests remain outstanding.
- No schema, RLS, Storage or production data changes were made for this phase.


### Phase 1 follow-up — 25 November 2026

- [x] Admin Business list now uses an explicit field allowlist and narrow Category/Area joins; it no longer requests every business column and the full Plan relation for list rendering.
- [x] Full business details load on demand by ID when Admin opens the edit modal.
- [x] Latest commit `4ed8f50042928896064f3925f8e8f203e0951de7` passed [CI run 45587036171](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45587036171): TypeScript, automated tests, dependency gate, production build and Edge Function typecheck.
- [x] Cloudflare Pages deployment `51d981f8-e50a-400d-af08-ae5e14481940` succeeded for the exact commit and canonical domain.
- [ ] Authenticated desktop before/after performance traces and mobile/browser interaction acceptance remain outstanding. Phase 1 remains in progress.


### Additional audit evidence — 25 November 2026

- Live SQL comparison on 697 business rows: planner-estimated row width reduced from 2,676 bytes for the former broad joined projection to 1,419 bytes for the new allowlisted projection (about 47% narrower). Query timings from the compared runs had different cache state and are not used as a speed claim.
- Phase 2 read-only preflight is a historical baseline documented in `docs/archive/ADD_BUSINESS_OWNER_APPROVAL_PLAN.md`; its findings have since been addressed in the production rollout checkpoint below.
- Owner explicitly authorised Phase 2 to proceed while Phase 1 authenticated desktop/mobile acceptance remains outstanding; Phase 1 is still not accepted.


### Phase 2 continuation — 25 November 2026

- Owner approved proceeding with Phase 2 and direct `main` commits; no PRs are to be created.
- The original feature branch and PR #19 were closed unmerged as instructed; verified implementation was subsequently ported directly to `main` and deployed. No PRs are used.
- Migration `20261125110000_business_field_approval_workflow.sql` was added to `main` in commit `3794918e`, then a malformed trailing duplicate SQL fragment was removed in commit `1bb9d3e2`. Current file ends at its single `COMMIT` statement.
- CI for `1bb9d3e2` passed both `build` and `edge-functions` jobs (run 45608741733). This validates repository build checks, not SQL execution.
- A separate staging project was not created because the Free-project limit was reached. Owner then explicitly directed work in the existing Hello Sadiqabad project; additive migrations were applied there after transaction/rollback checks.
- Next: complete authenticated Admin/browser QA and one controlled disposable end-to-end submission in the existing project; no separate staging project will be created.

### Data API grants review — 25 November 2026

Supabase's 30 October 2026 change requires explicit grants for newly created `public` tables before the Data API can access them. The migration already grants authenticated SELECT for the admin/owner-facing tables and authenticated EXECUTE for the RPCs. Static review found the service-role Edge Functions also need access to the new media tables: `submit-suggestion` inserts/selects `business_media_assets`; `review-business-media` reads/updates `business_media_assets` and updates `business_image_change_requests`. Migration 1 was amended in commit `49569240a9d51c5922790df9ae147539487a9fb8` to grant `SELECT, INSERT, UPDATE` on `business_media_assets` and `SELECT, UPDATE` on `business_image_change_requests` to `service_role`. The migration was subsequently applied to the existing production project after live-schema review and rollback checks; see the production rollout checkpoint below.

## Phase 2 production rollout checkpoint — 25 November 2026

Owner confirmed that no new Supabase project is to be created. All Phase 2 database work is being performed in the existing Hello Sadiqabad production project only. Changes were additive; test transactions were explicitly rolled back.

### Applied database migrations
- `business_field_approval_workflow` — field review ledger, private media metadata, owner request linkage, private pending-media bucket and RLS.
- `business_field_review_rpc` — permission-checked field approval/publish RPC and compatibility with existing business insert guards.
- `business_media_review_finalize` — atomic/idempotent media review status, quota request and audit finalization.
- `owner_registration_finalize` — atomic owner-request decision, business owner linkage and audit finalization.
- `owner_claim_plan_guard` — treats owner assignment/claim timestamp as metadata so legacy Free-plan feature values do not block owner linking.
- `guard_legacy_new_business_approval` — blocks the legacy all-at-once approval path for new-business submissions; only the field-review RPC can complete them.
- `skip_logo_plan_revalidation` — isolated logo updates no longer fail because of unrelated legacy plan fields; cover/WhatsApp plan gates remain enforced.

### Deployed application and Edge Functions
- Add Business now requests rate-limited, session-bound signed upload URLs; anonymous direct INSERT into the private pending-media bucket is not allowed.
- Submission verifies the uploaded object's actual MIME and size, and the session-bound path before accepting metadata. Failed submissions can clean up only paths belonging to that upload session.
- Admin has a dedicated Business Field Review queue. Legacy ModerationManager no longer routes new-business submissions to the old approval RPC.
- Media moderation is retry-safe and checks that the business is published; cover publication requires a plan with the cover feature.
- Owner invitation uses an atomic finalizer for request status, business-owner link and audit; legacy standalone owner requests remain supported.
- Active deployed Edge Function versions: `create-business-media-upload` v1, `cleanup-business-media-upload` v1, `submit-suggestion` v8, `review-business-media` v1, `manage-owner-registration` v4.

### Verification evidence
- [GitHub CI run 45614173801](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45614173801) passed.
- Cloudflare Pages production deployment for commit `bf927cf66b38f4aa34563b6d035f84ff513f6720` succeeded with canonical alias `https://hellosadiqabad.com`.
- SQL transaction/rollback tests passed for core field approvals, Free-plan WhatsApp rejection, media finalizer idempotency, owner request approve/reject idempotency, owner-business linking, legacy approval guard, isolated logo updates, Free-plan cover rejection and rate-limit counters. All test transactions were rolled back; no test business, submission, media asset, owner request or audit record was retained.
- Current production state: 122 derived field-review rows (97 approved rows for 13 historical `done` submissions and 25 pending rows for 3 current `new` submissions); 0 media assets; 0 image-change requests; 3 existing standalone owner requests; 13 historical `done` submissions still have `business_id IS NULL`. No business is guessed or linked by name/phone.
- The new private bucket is present and has no anonymous INSERT policy. Existing business rows, users and public Storage objects were not rewritten or deleted.

### Remaining acceptance work
- Run authenticated Admin browser QA for the Business Field Review queue, media approval/rejection/unpublish and owner invitation screens.
- Run one owner-approved end-to-end test with a clearly marked disposable submission and remove only that test data afterward; do not use a real business record for testing.
- Verify email delivery/redirect in the actual owner invitation flow and confirm public listing/image rendering.
- Phase 1 remains in progress/not accepted until its separate authenticated desktop/mobile performance acceptance is evidenced.


### Latest hardening follow-up — 25 November 2026

- Added and applied `owner_image_metadata_check` migration. Owner-uploaded image-change requests now compare the declared MIME type and size with actual Supabase Storage object metadata before creating a review request.
- Add Business uploads now use session-hash-bound paths. Cleanup is rate-limited, can delete only paths belonging to that upload session, and refuses to delete media already attached to a business submission.
- Public business profiles now consume the approved `map_url`, show approved Urdu landmarks, and retain safe fallback directions. Google Maps links are restricted to exact Google-owned hosts and validated both in the browser and in `submit-suggestion`.
- Latest CI: [45615114991](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45615114991) passed. Latest Cloudflare Pages production deployment for commit `1187b47bbe24bc59b31f72c2c3e2e9a45803f1f2` succeeded at `https://hellosadiqabad.com`.
- Latest active Edge Function versions: `create-business-media-upload` v2, `cleanup-business-media-upload` v2, `submit-suggestion` v9, `review-business-media` v2, `manage-owner-registration` v5.
- Total Phase 2 migrations applied to the existing project: 9. No new Supabase project was created.


### Final validation and database-advisor follow-up — 25 November 2026

- Added and applied the ninth Phase 2 migration, `phase2_index_and_policy_cleanup`: indexes all Phase 2 foreign-key columns flagged by the advisor and consolidates the owner/admin read policies for image-change requests. Re-check confirms no unindexed-FK or duplicate-permissive-policy warnings remain for the three new Phase 2 tables.
- Added server-side validation for the seven-day opening-hours structure, optional Urdu/landmark fields, safe Google Maps hostnames and the existing two-facility limit. Add Business enforces the same two-facility limit in the UI.
- Public business profile fetch now includes `map_url`, uses only validated Google Maps URLs for directions, and displays approved Urdu landmarks.
- Latest [GitHub CI run 45616069591](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45616069591) passed both build and Edge Function checks.
- Cloudflare Pages deployment containing the application code from `a1b210633c23747b91758fa515e83b8941425080` succeeded for commit `8b778ba2dc7eb04192c5159696353f88ea44334a` with canonical alias `https://hellosadiqabad.com`.
- Latest active Edge Function versions: `create-business-media-upload` v2, `cleanup-business-media-upload` v3, `submit-suggestion` v10, `review-business-media` v3, `manage-owner-registration` v5.
- Total Phase 2 migrations applied to the existing project: **9**. No separate Supabase project was created. Test-only database writes were all rolled back; verification found no test media URLs, test submissions, test owner links or pending Storage objects.
- Admin Business Field Review now explains directly in the image queue that cover-image publication requires an active Basic or Premium plan; the backend plan gate remains authoritative. Commit `498923c932cedba006ef9bf9303e93659aaf473a`; CI run `45623551108` passed; Cloudflare Pages deployment `a749cbf3-223c-465f-9e08-3d484c208667` succeeded with the canonical alias.
- Add Business now always shows bilingual guidance for missing Category/Area values with the approved Admin WhatsApp link, and provides accessible text filters for both taxonomy dropdowns. Search text resets after a successful submission reset. Application commits `84703741a53464d94681276ff89842848a15e944`, `58f126f392944f3598257c6e63796cdb1fc2326e` and `ea20723a0791ce79f75e696d228d8eeb9604954c`; latest CI run `45623996190` passed and latest Cloudflare Pages deployment `b0e31b63-826a-4987-8c18-20ed667b823b` succeeded with canonical alias.


### Owner image-change workflow — 25 November 2026

- Owner Portal now supports logo/cover replacement requests, shows the combined allowance (2 per business per Pakistan calendar month), and displays recent request statuses. Current public images remain in place until Admin approves a replacement.
- Owner uploads use signed URLs only. The upload Edge Function validates the active owner, ownership of a published business, image type/size, cover-plan eligibility, monthly quota and rate limits. The request RPC rechecks the monthly quota under a business-row lock and validates actual Storage metadata. Cleanup is restricted to the same owner's unregistered upload.
- Applied migration 10, `owner_signed_upload_only`, dropping the unused direct owner INSERT policy on the private pending-media bucket. The bucket remains private and Admin read access remains. No existing images or Storage objects were changed.
- Edge Functions active on the existing project: `create-business-media-upload` v3, `cleanup-business-media-upload` v4, `submit-suggestion` v11, `review-business-media` v3, `manage-owner-registration` v5. `submit-suggestion` v11 also validates optional Urdu descriptions up to 500 characters.
- Latest application commit `905065da1b4991143d1aafd010d802daddc345bc`; CI run `45625359267` passed; Cloudflare Pages deployment `95345747-efea-4a20-8743-26c91719efbe` succeeded with canonical alias `https://hellosadiqabad.com`.
- Phase 2 migration count is now **10**. No test owner uploads, media requests, Storage objects, invitations or business records were created. Authenticated browser/device QA and real email delivery remain pending.
- Added/applied migration 11, `owner_image_change_rpc_plan_guard`: the owner image-change RPC now independently requires a published business and a plan with the cover feature before accepting cover requests. Transaction-only tests passed for Free-plan cover rejection and Premium-plan cover acceptance; the owner logo request path also passed. All transactions rolled back; post-test counts remain 0 pending Storage objects, 0 media assets and 0 image-change requests. Phase 2 now has **11** applied migrations.

### Add Business form completeness follow-up — 25 November 2026

- Added separate English and Urdu business descriptions (500 characters each, with server-side validation for the Urdu field), a live public-field preview that excludes owner-private details, and a required bilingual consent confirmation before submission.
- Category and Area now have labelled search filters; missing taxonomy guidance is always visible and directs users to Admin rather than selecting an incorrect substitute. Image file controls reset after selection so the same file can be reselected after a failed attempt.
- Latest app commit `cc6c7ebcbd31ca2660cc7a470baf50bf13751008`; CI run `45625706344` passed; Cloudflare Pages deployment `9c109325-f411-44f0-8183-8d40c940ff70` succeeded with canonical alias.

### Public Add Business browser QA — 25 November 2026

- Added a Playwright production smoke workflow and ran it against `https://hellosadiqabad.com/add-business` on mobile (390×844) and desktop (1365×900). Both passed.
- Verified live Category/Area data, no automatic first-option selection, search filtering while preserving the chosen option, live preview updates, owner-email privacy in the preview, unchecked required consent, logo file preview/reselection, and no horizontal overflow at either viewport.
- Browser workflow run `45627086704` passed; main CI run `45627086518` passed; Cloudflare Pages deployment `15c9b434-bc45-495b-814f-a00fe391cbf0` succeeded with the canonical alias.
- Still pending: authenticated Admin/Owner Portal browser click-through, a real owner image-upload-to-Admin-approval roundtrip, and real invitation email/redirect verification.

### Public Add Business visual UX polish — 25 November 2026

- Reworked Category and Area into responsive, bilingual search/select panels with category/location icons, live taxonomy counts, clearer field guidance, styled select surfaces, visible chevrons and RTL-aware alignment. Existing category/area IDs, filtering behavior and no-auto-selection rule remain unchanged.
- Replaced plain browser file inputs with accessible full-card image pickers for Logo and Cover. The cards show accepted formats, 5 MB limit, selected filename/size, keyboard focus treatment and retry-safe file input reset.
- No database, Storage, Auth or existing listing data was changed.
- Main commit `3e73a2d9943355d1c48370642ad8034f416571ec`; CI run `45638490612` passed; production browser smoke run `45638490221` passed on mobile 390×844 and desktop 1365×900, including assertions for the new controls; Cloudflare Pages deployment `8969830b-3848-4951-a1dd-7b01f3fda6de` succeeded with canonical alias `https://hellosadiqabad.com`.
- Phase 2 authenticated Admin/Owner acceptance, real image approval roundtrip and invitation email/redirect remain outstanding. Phase 1 Admin performance acceptance remains open.

### Phase 1 Admin performance follow-up — 25 November 2026

- Current source review confirms lazy Admin manager imports, tab/permission-gated data requests, explicit business-list column selection, 50-item UI pagination in BusinessManager/DataQualityManager, and single-pass DataQuality category counts.
- Added a 30-second in-memory cache for business, taxonomy, profile and lead datasets across Admin tab changes; global quick search shares the cache. Explicit child action reloads force refresh, and failed refreshes preserve last-good data and remain retryable.
- CI `45639985225` passed; Cloudflare Pages deployment `81b032d7-64e1-45c1-a63c-1a46c60a8580` succeeded.
- Phase 1 remains **in progress / not accepted** until signed-in desktop/mobile before-and-after route and interaction measurements plus functional/permission regression QA are recorded. No performance milliseconds are claimed.

### Admin Business Field Review performance follow-up — 25 November 2026

- Field-review queue now fetches field rows and media rows in parallel, batches private image preview signing with one `createSignedUrls` request instead of one request per image, groups fields by submission once, and paginates image/submission cards at 20 per page.
- No review statuses, moderation permissions, Storage privacy or database records changed.
- Main commit `6c237bf8b40bd93f9367cec0f126edf55d2e10c4`; CI run `45640942909` passed; Cloudflare Pages deployment `0ab58777-c70e-4b76-a808-53af57e2a3f1` succeeded with canonical alias.

## Add Business form dropdown and image optimization — 25 November 2026

- [x] Replace the native Category and Area selects with compact, in-panel searchable listboxes. Each menu is capped at 14rem, scrolls internally, closes after selection, and keeps the page background visible; bilingual search and existing taxonomy IDs are preserved.
- [x] Compress eligible public Logo and Cover images in the browser before the signed upload. Logo dimensions are capped at 640px and Cover at 1800px; WebP quality starts at 0.84 and retries at 0.72 for larger output. The original is retained when browser encoding is unavailable or would increase size. Existing 5 MB input limit, signed-upload authorization, private pending bucket and cleanup flow remain unchanged; authorization metadata and uploaded content use the compressed file's MIME type and byte size.
- [x] Update the Playwright public-form smoke test to exercise the custom dropdowns, assert each menu stays below 230px and under 40% of viewport height, and verify taxonomy search/selection, preview privacy, consent, image input retry and mobile/desktop horizontal overflow.
- [x] TypeScript/tests/build CI run `45658737972` passed.
- [x] Public Add Business browser smoke run `45658737929` passed on mobile (390×844) and desktop (1365×900).
- [x] Cloudflare Pages production deployment `db7b67c2-29a0-4f2a-bf86-fcda74fdb2e1` succeeded for main commit `3c2c45895d24e7ffaef8ae929b4703da456873da`; canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed all Add Business manual tests passed, including Category/Area dropdown behaviour and image-upload checks.
- [ ] No dummy business was created; a separate genuine listing submission is only needed if the owner is adding a real business.



## Government bilingual content and media — Phase 3 checkpoint (25 November 2026)

- Jobs and Schemes now have Urdu fields for detailed eligibility/benefits, documents, application instructions and fees; new publications require bilingual content and a verified official poster.
- Added Government Schemes poster upload, public poster display, canonical share actions, Cloudflare Pages social previews, and offline poster caching.
- Applied two additive migrations to the existing Supabase project: 20261125171000_government_bilingual_poster_publication_gate and 20261125172500_government_content_bilingual_details. Invalid publication tests were transaction-only and left zero test rows.
- CI 45662891896 passed; Cloudflare Pages deployment 5d601e4e-2e04-4478-bb2b-5b6bce833f6e succeeded with https://hellosadiqabad.com.
- Existing 1 published job and 5 published schemes without posters were preserved without fabricated artwork or data changes. Owner confirms all Phase 3 Government Jobs/Schemes tests, including outstanding acceptance checks, passed on 26 November 2026; this supersedes the earlier pending status.
- Initial browser smoke run 45662892354 failed to locate the WhatsApp share control; the test now accepts English/Urdu labels and waits for the share UI. Corrected public browser smoke run 45663702714 passed: Add Business mobile/desktop and Government Jobs/Schemes share buttons plus Facebook-crawler OG/Twitter metadata.


## Offline download — partial image caching policy — 25 November 2026

- [x] Owner approved Option 2: unsupported or unavailable public images must not block saving an otherwise valid offline public-data package.
- [x] Updated `/offline-data` so the public IndexedDB snapshot can be saved when some images fail or use unsupported hosts; completion reports cached and skipped image counts and warns that skipped images may not appear offline.
- [x] Added a regression test covering one successfully cached image, one unsupported host and one unavailable image response.
- [x] GitHub CI run 45668460310 passed TypeScript, tests, production build and Edge Function checks.
- [x] Cloudflare Pages deployment b162f9ca-f575-445f-aeb6-14711b7ff30c succeeded for feature commit f5289c6c91ea06680252f22dae2decde615605ce; canonical alias was subsequently confirmed on descendant deployment 3e856645-fe2b-47b6-84d8-885a6593b6a1 (commit c181ea930802afa9186674e1be7e19aec4eff988), which includes the feature.
- [x] Production browser download saved 748 businesses, 29 categories, 315 areas and 12 emergency contacts; 953 images cached and 235 unavailable/unsupported images warned without blocking.
- [x] Offline-emulation smoke at 390×844 verified homepage, categories, emergency contacts and a business detail from the saved snapshot with navigator.onLine=false; no page errors.
- [ ] Physical-device airplane-mode testing and Service Worker update/rollback acceptance remain open.
- **Status:** Option 2 is implemented, CI-passed, deployed and browser-emulation tested. Overall offline Phase 1–4 acceptance remains open. Existing verified package preservation on core-data failure/cancellation remains required.


### Admin performance acceptance runbook — 25 November 2026

- [x] Added `docs/ADMIN_PERFORMANCE_ACCEPTANCE_RUNBOOK.md` with a reproducible timing-capture snippet and desktop/mobile/permission acceptance checklist.
- [x] Owner confirms authenticated Admin browser measurements and regression checks for Phase 1 passed on 26 November 2026; this supersedes the earlier pending note.


### Public Add Business submission and moderation visibility hotfix — 25 November 2026

- [x] Production log investigation identified the submission failure: signed media paths were created with the Add Business form's one-time upload session ID, but `submitPublicSuggestion()` overwrote that ID with the generic browser session. The Edge Function therefore rejected valid uploaded image paths and the cleanup workflow removed the temporary objects.
- [x] Fixed `submitPublicSuggestion()` to preserve the caller's upload session ID; generic session fallback is used only when the caller did not provide one.
- [x] Improved non-2xx error handling to surface the Edge Function's JSON error message where available; Add Business now displays actionable submission errors rather than hiding them behind a generic network message.
- [x] Added upload-size feedback. Production Storage logs from the failed attempt confirmed browser-side WebP compression was already active: the logo object was 9,064 bytes and the cover object 34,118 bytes before cleanup. These were temporary uploads removed by the existing cleanup flow; no permanent listing or media data was lost.
- [x] Rotated the upload-session ID after a successful form reset so subsequent submissions do not reuse a rate-limited session.
- [x] Moderation Queue now displays a visible count and direct link for pending new-business submissions, explaining that these must be reviewed in the separate field-level approval queue and must not use legacy one-click approval.
- [x] Business Field Review navigation now shows the pending-submission count.
- [ ] Latest CI and public-form browser smoke are running for commit `c147cf4a7033a1601b6a52551a178bee435ec39c`; do not mark this hotfix production-accepted until both pass, deployment succeeds, and one owner-observed submission with media completes.
- [ ] Verify the existing 3 pending submissions remain visible in Business Field Review and new submissions appear there after the fix. No existing submission, owner request, business or media data was deleted or modified by this code change.


### Production reconciliation — 26 November 2026

- [x] Add Business upload-session fix is on `main`; `submitPublicSuggestion()` now preserves the one-time upload session used to authorize signed media paths.
- [x] Edge Function non-2xx responses now surface the server's JSON error/message where available; the upload session rotates after successful form reset.
- [x] Moderation Queue displays the pending new-business count and directs reviewers to Business Field Review; Business Field Review navigation displays the pending count.
- [x] Public Add Business browser smoke run [45681520762](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45681520762) passed. Latest main CI [45681595223](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45681595223) passed build, typecheck, tests, dependency gate and Edge Function checks.
- [x] Cloudflare Pages deployment `b6c15c02-79fc-44de-b8df-eaca3998ced6` succeeded for main commit `3bb24fa1f97e21896fdf91092132aa21593eb5f6` with canonical alias `https://hellosadiqabad.com`.
- [x] Read-only live check: 4 pending new-business submissions map to 39 pending field-review rows; 2 pending media assets are present. This replaces the earlier snapshot of 3 pending submissions. No production records were changed.
- [x] Owner confirms Phase 2 Admin/Owner Field Review, media approval, invitation and redirect tests passed on 26 November 2026.
- [x] Phase 1 Admin performance acceptance — owner confirms all Data Quality, desktop/mobile, interaction and permission/error tests passed on 26 November 2026.


### Add Business live submission verification — 26 November 2026

- [x] Production `submit-suggestion` POST returned HTTP 200 on Edge Function v11 after two successful signed upload authorizations.
- [x] Read-only DB check confirmed one new pending `new_business` submission and two `pending_review` media assets created in the same minute.
- [x] Storage metadata confirms logo is WebP at 9,064 bytes and cover is WebP at 34,118 bytes (about 42.2 KiB combined). Browser compression is confirmed active before upload.
- [x] Owner confirms authenticated Business Field Review visibility, media approval and public rendering tests passed on 26 November 2026.
- **No test fixture was created and no existing submission/media/business record was modified or deleted.**


## SDK Jobs Phase 4 kickoff — 26 November 2026

- [x] Owner confirmed all tests through workstream 4.3 (Government Jobs/Schemes) passed; Phases 1–3 are recorded as owner-accepted. Do not re-run or re-request those tests unless a regression is reported.
- [x] Confirmed current `main` has no SDK Jobs table, route, owner submission UI, Admin manager or Edge Function; Government Jobs remains a separate feature.
- [x] Inspected live owner eligibility fields (`profiles.role`, `profiles.is_active`, `businesses.owner_id`, `businesses.status`), current Admin permission architecture, relevant RLS/grants and 108-version migration ledger.
- [x] Added `docs/SDK_JOBS_PHASE4_DATA_MODEL_SECURITY_DESIGN.md` with public/private data boundary, server-side owner eligibility, dedicated `sdk_jobs.manage`, audit history and media privacy requirements.
- [x] Completed exact `areas` schema, staff permission editor/Admin tab gates and Storage constraints inspection.
- [x] Applied additive migrations `20261125210353`, `20261125210439` and `20261125210610`: SDK Jobs tables, owner eligibility enforcement, Admin-only notes/status history, published-only invoker-security projection, dedicated permission, consolidated RLS policies and FK indexes.
- [x] Transactional owner insert test passed: identity forced from `auth.uid()`, requested `published` status forced to `pending_review`, no public visibility; test rolled back. Live job/history/note row counts remain zero.
- [x] Security advisor no longer reports a SECURITY DEFINER view; performance advisor no longer reports SDK Jobs unindexed FKs or multiple permissive policies.
- [ ] Implement and test owner job submission UI, signed private poster upload, Admin moderation and public employer-anonymous board.
- [x] SDK Jobs database/permission foundation CI and production deployment checks passed.
- [ ] Complete UI/adversarial privacy regression tests and authenticated production browser verification.
- No existing business, owner, submission or operational data was changed. The three additive SDK Jobs schema/RLS migrations are recorded; no Storage bucket or policy was changed.


### SDK Jobs Phase 4 database foundation — 26 November 2026

- [x] Three SDK Jobs migrations applied and recorded in live ledger (111 total): `20261125210353`, `20261125210439`, `20261125210610`.
- [x] Owner submit simulation passed in rollback transaction: active owner + own published business, owner ID derived from auth session, status forced to `pending_review`, pending job excluded from public view. Cross-owner business submit denied; status history recorded; all test transactions rolled back.
- [x] Anon has no table-level SELECT/private-column access on `sdk_jobs`; the public view is `security_invoker=true` and returns only published allowlisted fields. `sdk_jobs.manage` added to permission RPC, TypeScript key and explicit staff permission editor.
- [x] No SDK Jobs-specific SECURITY DEFINER view, unindexed-FK or multiple-permissive-policy advisor finding remains.
- [x] GitHub CI [45702011116](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45702011116) passed build and Edge Function checks.
- [x] Cloudflare Pages deployment `3d3bf1ec-2f80-4695-886e-75aaf2b528cb` succeeded with canonical alias `https://hellosadiqabad.com`.
- [ ] Owner submission UI/private media upload, Admin moderation UI, public SDK Jobs routes and browser/adversarial acceptance remain open. No SDK Jobs record or test fixture remains in production.


## SDK Jobs Phase 4 progress — 26 November 2026

- [x] Database foundation, owner eligibility/RLS and published-only public projection — see SDK Jobs Phase 4 design evidence.
- [x] Owner Portal vacancy submission form and owner-only status list at /owner/sdk-jobs.
- [x] Admin navigation item gated by sdk_jobs.manage and Admin moderation workspace with status history/private notes.
- [x] CI run [45707358141](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45707358141) passed build and Edge Function jobs for the combined UI increment.
- [ ] Signed private poster upload, Admin poster approval/promotion and publish readiness.
- [ ] Public SDK Jobs list/detail/search/filter/canonical share pages and Admin WhatsApp CTA.
- [ ] Authenticated Owner/Admin browser tests, permission adversarial tests, employer privacy checks, and production deployment.
- [ ] Phase 5 candidate intake/referral service remains out of scope until separately designed and approved.

**Release status:** UI code is CI-verified but not production-deployed. Publishing remains blocked without an approved poster; no public SDK Jobs routes have been added.


## SDK Jobs Phase 4 — poster lifecycle and public board update (26 November 2026)

- [x] Live migrations `20261125220215_sdk_jobs_poster_private_upload` and `20261125221201_sdk_jobs_owner_visible_feedback`; migration ledger now 115 versions after safe-slug/path and one-time Admin authorization migrations.
- [x] Private pending-media policy scoped to SDK Jobs and explicit `sdk_jobs.manage`; existing 5 MiB JPEG/PNG/WebP private bucket reused.
- [x] Owner signed poster upload + retry UI; server checks active Owner, own pending-review job and rate limits.
- [x] Admin private poster preview, magic-byte validation, approve/reject and public media promotion.
- [x] Admin privacy acknowledgement and server-side publication gate (business/Owner identity, phone/email and external link scan).
- [x] Public SDK Jobs list/detail routes, filters, privacy-safe structured data/canonical sharing, Admin WhatsApp CTA, office visit instructions, header/footer navigation and dynamic sitemap.
- [x] Rolled-back database tests passed for owner job submission/poster path, content immutability while pending, cross-job path rejection, anonymous employer-ID denial, Owner feedback read/write rules and correction resubmission.
- [x] Final CI run [45711210914](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45711210914) passed build and Edge Functions.
- [x] Owner correction feedback/resubmission workflow added; published-job editing remains disabled pending version-preservation design.\n- [ ] Authenticated Owner/Admin browser upload/preview/approve/publish acceptance.
- [ ] Production Pages deployment and public endpoint/sitemap smoke tests.
- [x] Admin detail now resolves linked business and Owner name/contact through JWT-protected `get-sdk-job-employer-details`, gated by explicit `sdk_jobs.manage`; no broad RLS grants added.

**Release status:** Database migration and three JWT-protected Edge Functions are live. Code is committed to main, but production Pages deployment is intentionally held until latest CI and authenticated browser acceptance. No candidate intake, CVs, referrals, referral letters or fee collection in Phase 4.


## SDK Jobs — final Owner feedback and social-preview increment (26 November 2026)

- [x] Migration `20261125221201_sdk_jobs_owner_visible_feedback`; ledger now 113 versions.
- [x] Owner-facing correction/rejection message separate from private Admin notes; Admin must give reason; Owner can read and resubmit draft/changes-requested jobs; database clears feedback on resubmit.
- [x] Cloudflare Pages social-preview routes for list/detail use privacy-safe metadata and published-only public view.
- [x] Node tests cover social-preview metadata, private-field exclusion, unpublished 404/noindex and crawler pass-through; CI now runs these tests and Node syntax checks.
- [ ] Latest CI [45712577454](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45712577454) passed TypeScript, tests, production build, Node syntax checks and Supabase Edge Function checks.
- [ ] Authenticated Owner/Admin browser acceptance and production Pages deployment.


- [x] Added [SDK Jobs Phase 4 authenticated acceptance checklist](docs/SDK_JOBS_PHASE4_ACCEPTANCE_CHECKLIST.md); all browser/production acceptance boxes intentionally remain unchecked until tested.

- [x] Migration `20261125222053_sdk_jobs_slug_path_safety` enforces safe slugs and prevents Owner slug mutation; rollback tests passed.

- [x] Database-enforced poster approval/publication authorization: direct authenticated updates blocked; service-role-only RPC creates a 90-second token consumed by the DB trigger. Rolled-back direct-bypass/authorized-flow tests passed.
- [x] CI [45712905357](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45712905357) passed build and Supabase Edge Function checks for the final authorization gate.

## Owner acceptance + Gov landing continuation — 26 November 2026

- [x] Owner explicitly confirmed they personally tested and passed every SDK Jobs Phase 4 acceptance checklist item in Sections 1–8. See [SDK Jobs Phase 4 acceptance checklist](docs/SDK_JOBS_PHASE4_ACCEPTANCE_CHECKLIST.md). Do not ask the owner to repeat these tests.
- [x] Acceptance checklist updated on the owner's confirmation basis. CI run [45712905357](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45712905357) had passed for SDK Jobs code before the Gov UI changes.
- [ ] SDK Jobs production Pages deployment and post-deployment Owner/Admin/public/sitemap smoke tests.
- [x] Gov implementation: public bilingual `/gov` page with four cards linking to the existing Government Jobs, Government Schemes, Local Authorities and Authority Profiles routes.
- [x] Mobile bottom navigation changed to exactly Home, Search, Gov, SDK Jobs, Saved. Separate Jobs, Schemes and Urgent shortcuts removed from the bottom bar only; Home Emergency card and `/emergency` remain intact.
- [x] Desktop Civic Services dropdown includes Gov landing; existing Local Authorities and Authority Profiles links remain.
- [x] `/gov` is included in public route indexing, analytics allowlists (existing `static` page type; no schema migration), and sitemap cache version `v6`.
- [x] Added unit tests for all four approved Gov destinations and bilingual card text.
- [ ] Latest CI, Cloudflare Pages production deployment and `/gov`/sitemap smoke tests.
- [ ] Owner browser acceptance for Gov card navigation, desktop/mobile responsive layout, Urdu RTL and Emergency preservation.
- No Gov database/schema changes or authority record edits were made. SDK Jobs Phase 5 candidate intake and personal-data workflows remain untouched.

## SDK Jobs production release + Gov landing deployment — 26 November 2026

- [x] Owner personally confirmed all SDK Jobs Phase 4 acceptance checklist items in Sections 1–8 passed. No repeat testing requested.
- [x] Latest CI run [45714887257](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45714887257) passed TypeScript, automated tests (including Gov navigation and analytics allowlist tests), production build and Supabase Edge Function checks.
- [x] Cloudflare Pages production deployment `cf208161-c3da-4116-a0bc-f3eb2a983cfb` succeeded for commit `c766470a26a0325d1bc6c21d2bce65255184d06f`; canonical alias is `https://hellosadiqabad.com`.
- [x] Public `/gov` rendered successfully at 390×844 with HTTP 200, expected page title and canonical URL; bilingual four-card directory layout was present in the rendered DOM.
- [x] Mobile bottom navigation was confirmed in the 390×844 rendered DOM with exactly Home, Search, Gov, SDK Jobs and Saved; no separate Jobs, Schemes or Urgent item appears in the bottom bar.
- [ ] Post-deployment SDK Jobs Owner/Admin/public listing/detail/social-preview/sitemap smoke checks.
- [ ] Live sitemap `/gov` entry check (the browser-rendering request was rate-limited; no success claim).
- [ ] Gov owner browser acceptance: all four deep links, Urdu RTL, desktop Civic Services menu and preserved Emergency route/Home card.
- No database/schema changes or authority record edits were made for Gov. SDK Jobs Phase 5 candidate intake/PII/referral work remains unimplemented pending its own retention/consent/security design.


## SDK Jobs Phase 5 privacy design checkpoint — 26 November 2026

- [x] Added `docs/SDK_JOBS_PHASE5_PRIVACY_SECURITY_DESIGN.md` as a read-only design proposal covering candidate intake, consent, interview/suitability, referral sharing, referral letters, fees, office settings, least-privilege permissions, RLS, audit and retention/deletion.
- [x] No Phase 5 database object, migration, UI, candidate record, CV upload, fee record or retention job was created.
- [ ] Owner approval needed for exact retention periods, bilingual consent wording/method, staff permission matrix, fee amount/payment policy and referral-letter/public verification fields.
- Implementation of candidate PII collection remains blocked until these decisions are approved.


## Owner correction — News bottom-nav preservation — 26 November 2026

- [x] Owner explicitly clarified that News must remain in the mobile bottom navigation, as it was before the Gov redesign.
- [x] Updated `src/components/layout/AppBottomNav.tsx` to six items: Home, Search, News, Gov, SDK Jobs, Saved. News uses existing `/news`, `nav.news` bilingual translation and `Newspaper` icon; six-column responsive grid.
- [ ] CI and production Pages deployment for this correction.
- No News content, route implementation, database, analytics, Emergency route or Home Emergency card changed.


- [x] News bottom-nav preservation: final order Home, Search, News, Gov, SDK Jobs, Saved. Code commit `981bda1ae6a212cef613021ad1e16188e4f6ee93` passed CI [45716487169](https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/45716487169) and Cloudflare Pages production deployment `8c1fd329-f5fd-484c-b7c7-c8428bd49713` succeeded. Canonical production alias is on successful descendant deployment `4f484193-c01c-4f2f-9147-c0becbdc6cbc`, which includes the News change.
- [ ] Rendered production mobile acceptance for all six items, Urdu labels and News route active-state/deep link.


## Phase 6 navigation regression checkpoint — 26 November 2026

- [x] Current-main source review confirms both new regression scripts are wired into `npm test`; assertions align with the six-item mobile navigation, Gov card routes/bilingual fields, canonical metadata, sitemap entry and preserved Emergency route/card.
- [x] Cloudflare Pages production deployment succeeded for main commit `37abe91ebfe0b3064dbdfc073a00d5cb64ec7d0c` (`test: protect nav routes and Emergency access`); deployment `b8bc6c05-4e89-4dcf-ba73-c9b31d6dd1b7`, canonical alias `https://hellosadiqabad.com`.
- [x] GitHub Actions run `45717440342` passed for app-code commit `37abe91ebfe0b3064dbdfc073a00d5cb64ec7d0c` (build and edge-functions jobs; TypeScript, `npm test`, production build, dependency gate and Edge Function typecheck). Earlier run `45717263569` was cancelled on the older `b021edb1eddf7a04a5227ad713f3b1a0f3e67b60` commit.
- [ ] Execute/confirm the Node regression tests; source review alone is not test execution.
- [ ] Rendered production acceptance: six-item mobile layout, Urdu RTL, four Gov card deep links and Emergency card/route. Browser Rendering was rate-limited at checkpoint; wait for its cooldown before retrying.
- **Gate remains open:** CI is green, but do not mark Phase 6 accepted until rendered/owner acceptance evidence exists.


## Business Registration & Admin Approval — Phase A audit — 26 November 2026

- [x] Read the owner-approved active implementation plan, permanent project rules, current handoff and roadmap.
- [x] Mapped all six Admin routes to their current components, permissions, API calls and live records.
- [x] Traced `/add-business` → `submitPublicSuggestion()` → `submit-suggestion` Edge Function → `submissions`, linked Owner request and private media records.
- [x] Traced field review RPC, minimum-publication gate, media promotion and existing Owner invitation/profile/business-link flow.
- [x] Inspected live migration ledger, table columns/constraints, RLS policies, Storage bucket policies, function privileges and audit triggers.
- [x] Recorded live baseline and compatibility risks in `docs/archive/ADD_BUSINESS_APPROVAL_PHASE_A_AUDIT.md`.
- [x] Confirmed baseline CI for app-code commit `37abe91ebfe0b3064dbdfc073a00d5cb64ec7d0c`: run `45717440342` passed build and Edge Functions jobs.
- [ ] Phase B: one request card per registration, grouped review popup, private Owner panel, independent field/media selections, one Save Approval and unsaved-change protection.
- [ ] Phase C: atomic bulk field decisions, minimum-safe-listing, durable invitation task/retry and idempotent account/business association.
- [ ] Phase D: private media decision/promotion lifecycle and retry.
- [ ] Phase E: six-page navigation/responsibility clarity, linked-vs-standalone Owner request separation and before/after Admin audit.
- [ ] Phase F: end-to-end regression, security, CI, deployment and authenticated acceptance.
- No production business/user records, schema, Storage objects, Auth accounts or Cloudflare settings were changed during Phase A.

## Gov/mobile owner acceptance — 26 November 2026

- [x] Owner confirms the production mobile `/gov` page and bottom navigation look correct.
- [ ] Gov destination deep links and Emergency card/route remain separate acceptance checks; do not infer them from the visual confirmation.


## Business Registration/Admin workflow — merged production checkpoint (26 November 2026)

- [x] Phase A audit, Phases B/C production workflow and Phase E Admin page/navigation/audit UI changes are on `main`.
- [x] Merge commit `fd16c05c7d054f3e98dff1e73dd9ebaa3bf80154`; GitHub Actions `45724137772` passed build and Edge Functions jobs.
- [x] Cloudflare Pages production deployment `eac33069-409b-480a-878f-c3262e9963c5` succeeded for the merge commit; canonical alias `https://hellosadiqabad.com`.
- [x] Applied and recorded `20261126075257_business_admin_field_change_audit`; rollback test verified Admin direct-edit before/after audit data without leaving a business mutation or test audit row.
- [x] Confirmed pending-media bucket remains private; Storage SELECT policies for this bucket are restricted to authenticated Admin permissions.
- [ ] Remaining authenticated acceptance: Admin popup, anonymous Storage denial and approved-media public promotion, owner-authorized invitation/password setup, Owner Portal isolation, Owner change moderation journey and full Admin-route permission regression.
- Live snapshot: 4 active new-business submissions, 36 pending field reviews, 100 approved/published field reviews and 2 pending-review media assets. No invitation or Auth account was created.
- Permanent owner rule: commit directly to `main`; do not create branches or Pull Requests unless the owner explicitly changes this instruction.

- [x] Database RLS simulation under PostgreSQL `anon` role returned 0 rows from `storage.objects` for `hs-pending-business-media`; transaction rolled back. HTTP-level denial and approved-media promotion/public read still require browser/API acceptance.

## Admin Finance & Direct Plan Assignment — 26 November 2026

- [x] Owner requested Admin financial accounting and direct plan assignment for any business without an Owner payment request; partial payment and zero-fee activation are explicitly included.
- [x] Read-only audit of permanent rules, Owner plan/payment acceptance checklist, handoff, current plan/payment migrations, relevant Admin/API/type code and live Hello Sadiqabad Supabase schema/RLS/migration ledger.
- [x] Added [Admin Finance & Direct Plan Assignment — Active Implementation Plan](docs/ADMIN_FINANCE_AND_PLAN_ASSIGNMENT_IMPLEMENTATION_PLAN.md) with accounting definitions, security direction, implementation phases and manual acceptance criteria.
- [x] Identified existing untracked Plan Tier dropdown in Admin Business Editor; it must be replaced by a financial assignment flow so future plan changes cannot bypass payment accounting.
- [x] Confirmed no dedicated plan-payment ledger tables exist in the live schema at this audit checkpoint. Existing Owner-request approval RPC remains the source workflow and must be extended atomically without changing its user-facing rules.
- [x] Phase B: private schema, RLS, append-only receipts, guarded plan fields and Super Admin RPCs applied in migrations `20261126120000_admin_plan_finance_ledger_and_assignment` and `20261126124500_guard_business_plan_financial_assignment` and `20261126130000_fix_owner_plan_financial_period_start`, `20261126133000_allow_fk_cleanup_on_immutable_plan_receipts` and `20261126140000_admin_finance_assignment_history`.
- [x] Phase C: direct Admin Free/Basic/Premium assignment with agreed fee, received amount, outstanding balance, discounts/waivers and reason; removed the raw Plan Tier dropdown.
- [x] Phase D: verified Owner-request approvals now create linked assignment and receipt records in the same database transaction via a submissions trigger; historical backfill limited to explicitly verified records.
- [x] Phase E: Super Admin Finance dashboard, searchable/date-filtered ledger, outstanding balances, later instalments and CSV export.
- [x] Phase F: SQL rollback tests, direct-update guard test, authenticated Super Admin RPC rollback tests, GitHub CI and Cloudflare Pages production deployment passed.
- [ ] Phase G: Owner manual acceptance remains pending. Do not mark accepted until the Owner tests the Admin screen and confirms.
- Historical ledger contains 1 verified Owner payment (Rs. 700). No existing business plan was changed by the test transactions; all assignment/installment test calls were rolled back.

## Admin Finance & Direct Plan Assignment — deployed checkpoint (26 November 2026)

- [x] Replaced the Business Editor's unaccounted Plan Tier dropdown with a Super Admin-only **Assign / Change Plan** modal.
- [x] Finance dashboard reports actual receipts separately from agreed fees, waivers and outstanding balances; includes payment-method and assignment-kind summaries plus full plan assignment history (including Free and fully waived/zero-receipt events).
- [x] Receipt ledger supports business/owner/reference search, plan/method/source/date filters and CSV export; assignment history separately shows standard/agreed/waived/received/outstanding for every plan change and has its own CSV export; outstanding assignments support append-only instalment receipts.
- [x] Backend restricts plan field changes to trusted audited workflows. Direct authenticated table updates are blocked; a non-admin Owner cannot read the Finance dashboard or private receipt table; the Super Admin RPC was tested successfully inside a rollback transaction.
- [x] Rollback-only workflow tests passed for partial payment followed by two instalments (Rs. 300 + Rs. 200 + Rs. 200), a fully waived Premium assignment (Rs. 0 received, Rs. 1,500 waived), and a simulated verified Owner approval producing one linked receipt with the correct renewal-period start.
- [x] Verified Owner request history backfilled idempotently: 1 assignment and 1 receipt, Rs. 700 actual collection. Finance dashboard and ledger RPCs returned the expected figures.
- [x] GitHub CI passed on latest UI commit `2573a4782ac3a10961be45a72df001eaca5752ed` (run `45878673559`); Cloudflare Pages production deployment `ba2ba359-801a-4a8c-ae1b-c917aeaa6079` succeeded for that commit. Finance CSV exports also guard against spreadsheet formula injection.
- [ ] Owner still needs to manually test the production Admin UI. CI/deployment and SQL rollback tests do not replace Owner acceptance.


## Owner Financial Profiles, Payment History & Approval Workflows — 27 November 2026

- [x] Owner approved the Admin Owner Financial Profile, Owner Portal read-only Payment History, audited receipt correction/reversal, Owner correction requests and Admin-approved Owner Full Name/Phone changes.
- [x] Read current canonical project rules, roadmap, handoff, Finance plan, relevant Owner/Admin components, auth/API code, live profile/finance schema and triggers, Super Admin helpers, and live migration ledger.
- [x] Added the permanent documentation-cycle rule: reread the canonical rules, roadmap, handoff, active plan and directly relevant source before each task/phase; keep the feature plan, roadmap and handoff current; tick only verified work. Commit `a74df37eb8dcc45887ac05b897cf91756b0a39e6`.
- [x] Added [Owner Financial Profiles, Payment History & Approval Workflows plan](docs/OWNER_FINANCIAL_PROFILE_AND_PAYMENT_HISTORY_PLAN.md) with the approved scope, accounting/security rules, phases and acceptance tests.
- [x] Phase B: additive private schema, RLS, immutable receipt adjustments, Owner-scoped RPCs, Super Admin review/profile/direct-correction RPCs and direct Owner profile-edit guard. Live migration versions: `20261126193259`, `20261126193516`.
- [x] Phase C: Owner Portal read-only My Payments page, correction requests and approval-based profile change request.
- [x] Phase D: Admin Owners Financial Profile, businesses/assignments/receipts/audit history, correction/reversal approvals and profile-change review.
- [x] Phase E: net adjusted receipts reflected across Finance dashboard, ledger, assignments, balances, installment validation and CSV (original and net amounts exported).
- [x] Phase F1: rollback/adversarial SQL checks and Cloudflare Pages production build/deploy succeeded for feature commit `c5ea0e23118be7785ff7b1e60b63104938fbb0b6`; deployment `9d78a58f-1157-4211-bd02-0cbce0a8b24f`.
- [x] Phase F2: GitHub Actions CI run `45885425664` passed `build` and `edge-functions`: dependency audit high/critical gate, TypeScript typecheck, automated tests, production build and Edge Function typecheck all succeeded.
- [ ] Phase F3: Authenticated browser/device smoke tests for Owner and Admin screens.
- [ ] Phase G: Owner manual acceptance. Do not mark accepted until explicitly confirmed. See `docs/OWNER_FINANCIAL_PROFILE_ACCEPTANCE_CHECKLIST.md`.
- `owner_edits_require_approval=true` remains unchanged; existing business listing moderation flow preserved.


## Owner Portal audit and improvement work — Owner approved 27 November 2026

- Active checklist and source of truth: [Owner Portal Audit & Improvement Plan](docs/OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md).
- [x] Phase 0 discovery: private `submissions.admin_note` exposure confirmed against live authenticated grants and Owner RLS.
- [x] Added live Admin-only note-reader RPC (migration `20261126202451`); Owner request query no longer needs private notes; Business Field Review will read prior notes through the protected RPC.
- [x] Phase 0 complete: app/RPC release, private-column grant restrictions, live permission checks, Owner request-history/privacy and My Payments/Plan checks, plus Owner-confirmed Business Field Approval queue visibility (four active request cards after Refresh, 27 November 2026). Previous-note display text could not be demonstrated because no existing new-business submission has a non-null legacy `admin_note`; no test note was inserted.
- [x] Phase 1 data correctness implemented: pending review count includes `new` + `in_review`; inquiry `handled_by` is set only on `handled`, not on `read`; regression tests added. CI run `45891440166` passed and Pages deployment `54bea682-bd88-4285-8daf-c9b60d59ae8b` succeeded.
- [ ] Phase 1 Owner manual test of the pending-review count and inquiry read/handled workflow.
- [x] Phase 2 Owner experience implemented: individual read/unread actions, safe internal notification links, Urdu notification content, action feedback, My Payments unread badge, collapsible mobile navigation and honest analytics empty state. Live notification UPDATE is restricted to `is_read` by migration `20261126203248`; CI run `45892045086` passed and Pages deployment `d788df3a-58a0-489f-9f47-e535c83601d9` succeeded.
- [x] Phase 3A reliability safeguard implemented and deployed: overlapping Owner loads are sequenced; stale responses are ignored; business-scoped stats/offers/products clear on selection change. CI 45892395019 and Pages deployment d85a8d11-4fe5-4908-98c1-534a175091f6 passed.
- [x] Phase 3B implemented and deployed: page-specific Owner data loading and 20-at-a-time server-side pagination for Reviews/Inquiries with Load more. CI 45893377773 and Pages deployment 3d9864f2-ae0c-4238-8b23-64614921e1c4 passed.
- [x] Phase 3C implemented and deployed: My Businesses request history loads 20 records at a time with Load older requests. CI 45893853551 and Pages deployment 984fd83b-5b23-4aed-a659-942c50480be2 passed.
- [x] Phase 3D implementation: reduce cross-page notification payloads by fetching only the unread count for the shared navigation badge; full notification rows load only on the Notifications page. Dashboard full reviews/inquiries data remains unchanged for accurate totals.
- [x] Owner confirmed all Phase 3D unread-badge manual tests passed on 27 November 2026 (Read/Unread count changes and consistency across Dashboard/My Payments).
- [x] Phase 3D follow-on search/filter audit completed as Phase 3E: Reviews (All / Replied / Not replied) and Inquiries (All / New / Read / Handled) filters are deployed with server-side pagination; Dashboard aggregates and existing workflows are preserved.
- [x] Phase 3D notification-badge manual acceptance confirmed by Owner on 27 November 2026.
- [ ] Phase 3E manual acceptance: Owner must still verify each filter and Load more pagination. Do not treat the entire Owner Portal as fully browser-tested.


## Phase 4B — Owner Gallery Management (owner approved 27 November 2026)

- Active feature plan: [docs/OWNER_GALLERY_MANAGEMENT_PLAN.md](docs/OWNER_GALLERY_MANAGEMENT_PLAN.md).
- [x] Read current rules, roadmap, handoff, Add Business active approval plan, relevant Owner/Admin source, migrations and live database/RLS/plan entitlements.
- [x] Applied additive live migration `20261127110000_owner_gallery_moderation`: Owner upload records for `gallery`, Owner-scoped asset reads, and server-enforced plan limits/ownership/private upload metadata checks.
- [x] Applied additive live migration `20261127120000_owner_gallery_removal_requests`: Owner-authorized removal requests and Admin finalization status.
- [x] Applied additive live migration `20261127130000_serialize_gallery_publication` so concurrent Admin approvals/removals serialize against the business row and cannot exceed plan photo limits.
- [x] Extended and deployed existing `create-business-media-upload` (version 4) and `review-business-media` (version 8); no parallel queue or new Supabase project.
- [x] Added Owner gallery upload, approval history and managed-photo removal request UI; Admin processes gallery approval/rejection/removal in the existing Business Field Approval business-media area.
- [x] Final GitHub Actions CI run `45897858810` passed build + Edge Functions (TypeScript, automated tests, production build and Edge Function typecheck). Cloudflare Pages deployment `45e643b1-ef0e-4d82-b992-142c2d2c9bec` succeeded for commit `7fe21cc6b2c725d0158bd7342f6fcd63b24289e2`; canonical alias `https://hellosadiqabad.com`.
- [ ] Owner manual acceptance: private-before-approval, public-after-approval, rejection, removal request/approval and plan limits.
- Existing legacy gallery URLs are preserved. Owner removal request button applies to photos managed through the new asset workflow; legacy URLs without a media-asset record remain Admin-managed.
- No existing business gallery URL, Owner account or business record was modified during implementation.


## Owner confirmation — Phase 4B Gallery Management (27 November 2026)

- [x] Owner confirmed all manual gallery tests passed: Owner upload stays private pending review; Admin approval publishes; public profile shows approved image; rejected upload stays private; Owner removal request leaves image public until Admin approves removal; approved removal hides the image.
- [x] Phase 4B Owner manual acceptance is complete. Existing Free/Basic/Premium limits and logo/cover quota were included in the Owner's reported all-pass checklist.
- [x] Owner reported a public gallery usability issue: the photo viewer's icon-only close control was not apparent. Improved the shared Lightbox close action to a high-contrast, bilingual labelled button with a larger touch target and focus styling.
- [x] Owner confirmed the deployed revised close button test passed. This is Owner-reported device acceptance; no independent authenticated browser test was performed. No gallery data, image URLs, approval state or media storage was changed for this UI fix.


## Owner Portal Phase 5 — Profile and My Payments reliability (27 November 2026)

- [x] Audited the existing Owner Profile and My Payments flows. No profile-photo upload lifecycle or persisted notification-preference model currently exists; both are deferred pending separate scope approval. No extra personal data collection was introduced.
- [x] Added visible payment-history load errors and Retry; already-loaded history remains visible if a later refresh fails, and overlapping reloads cannot overwrite newer results.
- [x] Prevented rapid duplicate payment-correction requests; relevant controls remain disabled while submitting. Existing receipts remain read-only until Admin approval.
- [x] Added Profile request-history loading/error/Retry states. Profile change submission stays disabled until request history is available, preventing hidden pending requests from being duplicated.
- [x] Added busy/duplicate-submit protection for profile approval requests and password updates.
- [x] GitHub CI run `45902085685` passed; Cloudflare Pages production deployment `cb4d87a5-9254-44b7-9761-c0dfaf5cebc3` succeeded for commit `f4a211284354ec4d02f1894e0ff9bc8049235a11`.
- [x] Owner confirmed Profile and My Payments loading/retry and busy-state manual tests passed on 27 November 2026. No database, receipt, profile or approval-request data was changed by this release.
- [x] Phase 3D notification-fetch optimization is implemented and Pages-deployed: API `4bde7385f1b0936e40543125963c9f5cd8d5df6c`, Owner UI `08e6a06d277e224a656d1cb25692f63d1f675313`, regression test `fad60e254f66c8b8783245b1e132bf42a6fd6cdb`; Pages deployment `f4095c61-159d-4489-b4d7-02b2b0d46a9b` succeeded with canonical alias. No schema/RLS/data changes. GitHub Actions status was not returned by the connected check, so automated test execution remains unverified. Owner manual unread-badge acceptance was subsequently confirmed as passed on 27 November 2026.
- [ ] Continue the remaining Phase 3D audit of safe cross-page fetch reductions; preserve existing dashboard aggregate accuracy and pagination.

## Owner Portal — latest approved roadmap progress (27 November 2026)

Active detailed plan: `docs/OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md`.

- [x] Phase 3D notification overfetch reduction: Owner pages use a count-only unread query for the navigation badge; full notification rows remain limited to the Notifications page. Dashboard review/inquiry aggregate data is preserved.
- [x] Owner confirmed Phase 3D unread badge tests passed: Read decreases the badge, Unread increases it, and Dashboard/My Payments counts match. Owner-reported acceptance recorded 27 November 2026.
- [x] Phase 3E implementation: Customer Reviews filters (All / Replied / Not replied) and Customer Inquiries filters (All / New / Read / Handled) are wired to server-side filtered pages. Existing 20-row pagination, business scope, review replies, inquiry status actions and Dashboard aggregates are preserved.
- [x] Demo-mode regression coverage added for review reply filters and all three inquiry statuses, including page result boundaries.
- [x] Cloudflare Pages production build/deployment verified for Phase 3E test commit `4590ce4ee79ffd0d534ce76ccfe6c669993b0ef5`; deployment `a9db5c36-39db-47f4-a73c-6ef67a69d5e5` succeeded with canonical alias `https://hellosadiqabad.com`.
- [ ] GitHub Actions automated test status remains unverified; connected commit-status lookup returned no statuses. Do not claim automated tests passed until a run is confirmed.
- [ ] Owner manual acceptance: test each Reviews/Inquiries filter and confirm Load more returns older matching records without duplicates.

No database migration, RLS/grant change or existing production data mutation was made for Phase 3D/3E.


## Owner Portal — Business Field Approval visibility diagnostic (27 November 2026)

- [x] Re-read canonical project working rules and inspect the current queue component, Admin route/permission gate, migration policies and live RLS/grants.
- [x] Read-only live verification: authenticated Super Admin can read 4 active new-business submissions (2 `new`, 2 `in_review`) and 39 linked field-review rows (26 pending); required columns are selectable and direct private `admin_note` / `assigned_to` access remains denied. No production data was changed.
- [x] Diagnostic-only UI hardening deployed on `main`: commit `8cc2e5027c1fd8ef613141550e40df0c39f3551c`. Optional media, Owner-link, private-note and signed-preview failures no longer hide the primary request cards; required load errors are shown with Retry.
- [x] Cloudflare Pages production deployment `4a8d53e3-5550-43c6-93b0-1b55343a5a75` succeeded for the same commit; canonical alias `https://hellosadiqabad.com` is attached.
- [ ] GitHub Actions CI status for this diagnostic commit is unverified; do not claim automated tests passed.
- [ ] Owner must verify Admin → Business Field Approval → Refresh shows the 4 active requests. If still empty, provide a screenshot including page heading and any error/warning. Root cause is not confirmed until this browser check.
- [x] Phase 0 Owner manual acceptance complete on 27 November 2026: Owner confirmed four active cards appear on Admin → Business Field Approval after Refresh. No existing legacy Admin note is available to display; none was manufactured.


### Owner Portal — Phase 0 acceptance and next step (27 November 2026)

- [x] Owner confirmed Super Admin → Admin → Business Field Approval → Refresh displays all 4 active request cards. Queue-visibility blocker is closed.
- [x] Combined with prior Owner confirmations of request history/statuses, Admin-note privacy, My Payments history and Plan details, Phase 0 is manually accepted.
- [x] No non-null legacy `admin_note` exists on the 17 current new-business submissions; Previous note text cannot be demonstrated without a real historical note. No production note or test row was created.
- [ ] Phase 1 Owner manual acceptance: verify pending-review count includes `new` + `in_review` only; verify marking an inquiry Read does not assign a handler, while marking it Handled records the current signed-in Owner as handler. Use an appropriate test inquiry; do not alter a real customer inquiry just to test.


### Phase 1 audit finding — counter accuracy (27 November 2026)

- [x] Source audit found the My Businesses “Requests awaiting review” counter is calculated from the currently loaded request page (initially 20 rows), not the full Owner request set. Pending requests on older pages can therefore be omitted from the count.
- [ ] Owner approval required for a narrow fix: Owner-scoped exact count of allowed submission types with status `new` / `in_review`, preserving RLS and existing paginated history. No schema/data mutation planned.
- [ ] Phase 1 manual acceptance remains pending: verify the corrected full pending count and inquiry Read/Handled handler behavior.


## Owner Portal — Phase 1 pending-request counter accuracy (27 November 2026)

- Owner approved a narrow fix after the audit found the My Businesses summary counted only the first 20 loaded request-history rows.
- The counter now uses an exact count scoped to the signed-in Owner, the existing six Owner-visible request types, and statuses `new` / `in_review`; final statuses and other request types are excluded.
- Existing 20-row history pagination and Load older requests behavior remain unchanged. Demo mode counts the full matching in-memory set.
- Added regression coverage for 28 matching Owner submissions with pending requests beyond row 20, plus other-owner, wrong-type and rejected exclusions.
- No schema/RLS/permission/data changes or migration are included. Follow-up commit `251ca5b8c15d285daef86696b9b8b37b5cde1b67` passed GitHub Actions CI run `45911463787` (TypeScript, automated tests, production build, Edge Function check) and Cloudflare Pages deployment `06180522-7bd2-4592-ab49-3471600c9017` (build/deploy successful). Owner manual acceptance remains pending.


### Release evidence — public Add Business opening-hours controls (27 November 2026)

- Application commit: `3095edb45d94394c187f9f009a8caeb8a895da80`.
- GitHub Actions CI run `45998652407` passed TypeScript typecheck, automated tests, production build, dependency high/critical audit gate and Supabase Edge Function typecheck.
- Cloudflare Pages production deployment `5cd6ad7d-70ca-4f8f-a2ed-db9ed2872c66` succeeded for the same application commit; canonical alias `https://hellosadiqabad.com` is attached.
- Public mobile/desktop browser smoke workflow `45998652504` is still running; its result is not claimed yet.
- Owner manual acceptance remains pending. No database migration, RLS/grant change or existing production data mutation was made.


## Owner Direct Registration, Password Approval & Owner Deletion — 27 November 2026

- Active implementation plan: [docs/OWNER_DIRECT_REGISTRATION_ACTIVE_IMPLEMENTATION_PLAN.md](docs/OWNER_DIRECT_REGISTRATION_ACTIVE_IMPLEMENTATION_PLAN.md).
- Owner authorized the redesigned workflow and the additional Super Admin Owner deletion capability.
- [x] Re-read canonical working rules, roadmap, handoff, current Add Business/auth/Admin review source, live schema and Supabase migration ledger.
- [x] Confirmed current schema has `profiles.is_active`, linked `owner_registration_requests`, and the existing invitation lifecycle; existing records are to remain unchanged.
- [x] Added the active implementation plan with security boundaries, phased acceptance criteria and no-email verification trade-off.
- [ ] Direct registration backend, inactive Auth account provisioning and request linkage.
- [ ] Public Add Business credentials UI and secure payload separation.
- [ ] Admin activation gate replacing invitation for new registrations.
- [ ] Owner password-change request and Admin decision flow.
- [ ] Super Admin permanent Owner deletion with audit and historical data preservation.
- [ ] Automated checks, CI, reviewed additive migration, Edge Function deployment and Pages verification.
- Implementation has **not** yet been deployed. Existing invitation flow and production data remain unchanged. Existing pending requests remain historical and are not converted/deleted.


## Owner Direct Registration & Password Approval — implementation update (27 November 2026)

- [x] Public Add Business form now captures Owner email, password and confirmation; confirmation stays client-only. Password is sent only to the HTTPS Edge Function and excluded from submission payload persistence.
- [x] New Auth identities are created inactive; trusted Auth app metadata drives the profile trigger. Admin identity/authority verification is required before activation and business linking.
- [x] Admin Business Field Approval now has a direct activation path; legacy invitation requests retain their old workflow. The invitation Edge Function rejects direct-registration requests.
- [x] Owner Portal password-change request/status and Admin approve/reject queue are implemented. Owner password update requires a valid, one-use, 30-minute approval; Admin never sees the password.
- [x] Production migrations applied: `20261127164058`, `20261127164621`, `20261127165305`, `20261127165456`. Existing 7 Owner registration rows remain unchanged.
- [x] Supabase Edge Functions active: `submit-suggestion` v13, `activate-direct-owner` v5, `review-owner-password-change` v4, `complete-owner-password-change` v1, `send-business-owner-invitation` v3.
- [x] Cloudflare Pages build/deploy succeeded for commit `63945f99bf1d918297475186fe9c8cbc39c40b9c`; canonical `https://hellosadiqabad.com` attached.
- [ ] GitHub Actions TypeScript/unit-test/Edge Function CI status is not verified; Pages build alone does not cover `npm run check`.
- [ ] Owner manual acceptance pending. Do not call this workflow manually accepted until Owner tests registration, Admin activation, login, password approval, expiry/replay and legacy compatibility.
- [ ] Super Admin permanent Owner deletion is a separate previously discussed scope and is not part of this release.


## Direct Owner registration & password-change approval — final verification checkpoint (27 November 2026)

- Feature implementation is committed to `main` and deployed to production; implementation evidence and active Edge Function versions are recorded in `docs/OWNER_DIRECT_REGISTRATION_ACTIVE_IMPLEMENTATION_PLAN.md`.
- Live Supabase read-only audit confirms the four feature migrations are applied, all four new Edge Functions are ACTIVE with JWT verification, 7 legacy Owner registration rows remain unchanged, there are currently 0 direct registrations and 0 password-change requests, and no plaintext-password columns or password keys were found in existing submission payloads.
- Owner manual acceptance remains pending. Fresh GitHub Actions `npm run check` status could not be retrieved through the available GitHub Actions connector actions; Cloudflare Pages build/deploy evidence is not a substitute for CI/typecheck/unit tests.
- Next owner action: follow the 12-step practical acceptance checklist in the active plan. Do not use real applicant/customer credentials or share passwords in chat. Do not mark Owner acceptance passed until the Owner reports the results.


## Production registration-lock incident fix — 27 November 2026

- Owner reported that public Add Business returned: `The new Owner account could not be safely locked pending Admin approval.`; no request appeared in Business Field Review.
- Production Edge Function logs confirmed two `submit-suggestion` POST requests returned HTTP 400 at 18:26:45Z and 18:29:11Z on 27 November 2026.
- Root cause: the registration code relied on `auth.admin.createUser()` to persist trusted `app_metadata` before the Auth `on_auth_user_created` trigger ran. The trigger did not receive the expected pending status, so the profile could be created active and the strict inactive-profile check failed.
- Fix committed to `main` as `2dd3264f1ef1701b8fbb9b8832af8ddb471aecb8`: after Auth user creation, explicitly set trusted pending `app_metadata` and apply a long Auth ban using `updateUserById`, then explicitly update and verify the new Owner profile as `role=owner,is_active=false`. If cleanup deletion fails, fallback also retains the Auth ban and inactive profile. The Admin activation function already changes the trusted status to approved and removes the ban after the required business/identity checks.
- Deployed `submit-suggestion` Edge Function version 14; status ACTIVE and JWT verification remains enabled. No schema/RLS/grant change and no production test account or business submission were created.
- Owner must now manually submit one genuine, authorized business request with a fresh email to verify the success message and Admin queue appearance. Manual acceptance remains pending; do not mark the full workflow accepted until the Owner confirms.
- Automated GitHub CI and the live end-to-end submit were not independently executed in this fix checkpoint. The function deployment itself succeeded; this is not evidence that the public submission journey has passed.


## Integrated Business + Direct Owner approval (28 November 2026)

- [x] Audited Business Field Review, direct Owner activation, Owner Requests separation, Owner Portal ownership query and live schema. The canonical listing relation is `businesses.owner_id = auth.uid()`.
- [x] Business Field Review now uses one final approval action to save selected fields/media and then activate/link a direct Owner when Admin independently verifies identity and authority, all five core fields are approved, the business is published, and all pending media decisions are resolved.
- [x] Removed the separate manual direct-Owner activation button from the review popup. Legacy standalone invitation requests remain on their existing path.
- [x] Direct activation now verifies the active profile, approved registration and exact business-owner link before returning success. A pending request with an already-existing matching Owner/business link can be safely reconciled on verified Admin approval; a different Owner is never overwritten.
- [x] Added unit coverage for the direct Owner activation eligibility gate. No migration, RLS/grant change or bulk data mutation.
- [x] Supabase `activate-direct-owner` v6 deployed ACTIVE with JWT verification.
- [ ] Latest GitHub Actions CI and Cloudflare Pages production deployment evidence pending.
- [ ] Owner manual acceptance pending: one combined approval, same-credentials Owner login, automatic My Businesses listing, no manual assignment, and legacy invitation regression.


### Integrated Business + Direct Owner approval — release verification (28 November 2026)

- [x] GitHub Actions CI run `46054385777` passed on application commit `3fe32b61d7629292347ccf61084b9b053f2ec947`: TypeScript, automated tests, production build and Edge Function typecheck.
- [x] Cloudflare Pages deployment `5e40bd82-5f5b-4fc5-bb5e-dfedac611402` succeeded for the same application commit; canonical alias `https://hellosadiqabad.com` is attached.
- [x] Supabase `activate-direct-owner` v6 is ACTIVE with JWT verification.
- [x] Public Add Business mobile/desktop browser smoke run `46054385900` passed (production deployment wait and mobile/desktop form smoke).
- [ ] Owner manual integrated workflow acceptance pending.


- [x] Public Add Business browser smoke run `46054385900` passed on the deployed production build for the integrated workflow release. Admin combined approval and Owner Portal listing still require Owner manual acceptance.


## Admin deletion of invalid pending Add Business requests — 28 November 2026

- [x] Added **Delete Request** to eligible Admin → Business Field Approval cards, with a permanent deletion confirmation.
- [x] Deletion restricted to unapproved `new` / `in_review` submissions without a business listing and without a sent/processing/approved Owner workflow.
- [x] Server-side active Super Admin authorization and transactional rechecks. Audit event is written; linked pending Owner registration, submission, field reviews and submission-media records are removed. Published businesses and active/linked Owners are protected.
- [x] For a linked direct registration, verify trusted pending Auth metadata and inactive Owner profile before best-effort Auth-user cleanup; remove private pending image objects and surface cleanup warnings.
- [x] Migration `20261127194100` applied; Edge Function `delete-business-submission` v1 ACTIVE with JWT verification.
- [x] Unit tests added for delete eligibility.
- [x] CI run `46058553922` passed TypeScript, tests, production build and Edge Function typecheck. Pages deployment `9c84cde3-e487-4d74-877e-95d144327f43` succeeded for app commit `6df1494c6a676a55a2e1a85c9da9768b9f552def`.
- [ ] Owner manual acceptance pending; no production requests were deleted during implementation.


## Public business QR legacy URL compatibility — 28 November 2026

- Active plan: [Legacy Business QR URL Compatibility Fix](docs/BUSINESS_QR_LEGACY_SLUG_FIX_PLAN.md).
- [x] Read-only comparison confirmed 93 sanitized public-snapshot records retain historical slugs whose `databaseId` maps to a current live business with a different canonical slug.
- [x] Resolve historical QR slugs through stable database IDs, only for currently published listings; exact canonical slugs take precedence and ambiguous aliases are ignored.
- [x] Old browser URLs now load the same profile and update canonical metadata/URL; crawler requests 301-redirect verified legacy aliases to the current canonical profile.
- [x] Added regression tests for alias mapping, unpublished rows, collisions, canonical-slug precedence and crawler redirects.
- [x] TypeScript, automated tests and production build passed; GitHub Actions CI run `46063096322` passed for commit `c3de360440e6f29c3e826f0f384fece6d120170a`.
- [x] Cloudflare Pages production deployment `4acf9c22-299f-4c23-9b19-ae86b8067863` succeeded for the same commit.
- [x] Live Browser Rendering verified the old slug renders the correct business profile; Googlebot request followed the 301 to the current canonical URL and returned business-specific SEO metadata.
- [ ] Owner manual QR scan acceptance: existing QR and newly generated QR both open the correct business profile.


## Website SEO improvement — 28 November 2026

- [x] THE INSPIRE BUSINESS ACADEMY legacy URL `...-4x0` has an explicit stable-ID alias to canonical `...-1h0`; regression tests cover redirect and unpublished-row 404. Googlebot profile HTML/canonical metadata verified in production.
- [x] First sitewide metadata/content batch deployed: sampled page titles shortened; area/category descriptions improved; useful explanatory copy added to Categories, News and Government Jobs index pages. CI run `46068967500` passed and Cloudflare Pages deployment `6468e298-a774-4d77-9384-8c235079631b` succeeded for commit `ff8b8f76e5e28e48276d9e4bec12bb3be218c151`.
- [x] Second metadata cleanup deployed: shortened homepage, area and category meta descriptions based on the post-deploy audit. CI run `46069706331` passed and Cloudflare Pages deployment `e4aa3cdc-1ec4-4efd-b1e4-5394b12986ef` succeeded for commit `da03775b4bff53b4a39d45f15cb5d7b1394cade7`.
- [x] Googlebot Browser Rendering verified HTTP 301 from old `-4x0` to canonical `-1h0` and rendered the academy H1.
- [ ] Manual acceptance: open the old `-4x0` URL in a normal browser/phone and confirm the profile and canonical `-1h0` URL.
- [ ] Full SEO programme remains in progress: targeted business-profile crawl is running; extend crawl coverage beyond the 50-page audit budget; review business-profile metadata/content quality, heading hierarchy, internal links, structured data, sitemap/indexability and Search Console performance.
- [ ] Search Console is verified for the site but not connected to the OpenSEO project; first-party performance analysis awaits account connection.
- [ ] Keep Google ranking/indexing status separate from implementation and deployment; no ranking guarantee.


- [x] Post-deployment 10-page audit completed after metadata cleanup: only crawl-page-limit and one heading-order skip on `/map`; no title-length or meta-description warnings in the sample. All 10 pages had one H1.
- [x] Googlebot Browser Rendering directly verified the computer/IT category page (title 53 chars, description 137 chars) and a long area page (title 56 chars, description 143 chars).
- [ ] Next broad change: improve the shared SEO metadata fallback for 588 published business profiles. Await explicit approval because this changes a sitewide template; preserve custom owner metadata, public listing facts and canonical URLs.


## Website SEO — Search Console connected and first-party audit (28 November 2026)

- [x] Connected OpenSEO Pakistan project to verified Google Search Console Domain property `sc-domain:hellosadiqabad.com`; account permission is `siteOwner`.
- [x] Read-only GSC baseline collected. Visible query report: 102 rows, 102 clicks / 428 impressions. Date dimension returned only 10 daily rows (15–24 November 2026): 214 clicks / 1,734 impressions. Page dimension: 273 URLs; homepage 177/303 (CTR 58.42%, avg position 3.1), `/map` 20/645 (3.10%, pos 6.6), Main Street area 5/213 (2.35%, pos 5.1). Dimension totals are not directly reconcilable; do not combine them.
- [x] Pakistan mobile Search Console data: 138 clicks / 1,181 impressions; desktop 73 / 442.
- [x] Inspected 10 priority URLs. Homepage, map, Main Street area, categories and government helplines were indexed with matching canonicals. THE INSPIRE old alias remains historically indexed from a pre-redirect crawl; canonical `-1h0` is discovered/not indexed. Recheck after Google recrawl.
- [x] Corrected `/add-business` robots directive to `noindex,follow` as required by the SEO master plan. Commit `7132ac0ce36b71fa8f45f940266ac3d3df36e920`; Cloudflare Pages deployment succeeded; build and Edge Function CI checks passed; production Googlebot rendering confirms noindex, canonical, title and H1. Public-form mobile/desktop CI smoke was still running at documentation time.
- [x] Owner-approved Bakhtawar legacy URL alias implemented: `...-hkl` resolves only through the verified published business ID to canonical `...-gn7`; regression test added. Cloudflare Pages deployments succeeded for the alias/test commits and latest docs commit; latest deployment `09b0ed21-4697-46a2-82c9-cfba649afd78` is live on the canonical domain. Production Googlebot rendering confirms HTTP 301 → canonical `-gn7`, final HTTP 200 and matching SEO metadata. GitHub CI status could not be retrieved (not claimed passed). Owner manually tested the old `-hkl` URL in a normal browser/phone and confirmed the hospital profile loads and address bar changes to canonical `-gn7` (28 November 2026). Manual acceptance passed.
- [ ] Confirm Google has recrawled `/add-business` and removed it from the index after the new noindex directive.
- [ ] Request indexing for THE INSPIRE canonical `-1h0` after Google refreshes the old 301.
- [ ] Shared fallback SEO template for 588 published business profiles remains approval-gated; 587 currently have no custom SEO title/description and 568 English descriptions are under 80 characters. Preserve custom metadata and use verified fields only.
- [ ] OpenSEO project context needs owner confirmation of the site overview before updating shared context and saving the full SEO report.
- [x] Daily SEO maintenance automation scheduled for approximately 8:00 AM Asia/Karachi; free GSC checks first, no credit spending or code/data/URL/template changes without fresh approval.

## Current workstream — Business profile SEO fallback metadata (28 November 2026)

- Owner approved improving the shared business-profile fallback metadata template, preserving all custom SEO fields, listing facts, business data, URLs and canonical behavior.
- Live schema confirms the existing category and area foreign keys; no migration or database mutation is required.
- Implemented on `main`: shared fallback metadata now uses verified business name/category/area and existing short description where available. The crawler query now includes category/area names through those foreign keys. Owner custom SEO title and description remain authoritative.
- Regression tests added for local category/area fallback generation and custom-description precedence.
- Final code commit at checkpoint: `165459c66a944c3edeb59dd3c9f71860112e9ee4`. CI and Cloudflare Pages deployment were still in progress at the time of this update; production verification is pending.
- No business rows, owner descriptions, phone numbers, fees, URLs, plans, schema, RLS or permissions were changed.
- Next: verify final CI and deployment; Googlebot-render representative profiles; then provide owner manual steps and wait for confirmation.

## Business profile SEO fallback metadata — release verification (28 November 2026)

- Final code commit `7247f0cbe175b1dc60c8ecedc6bd74ed7cbfca36` is deployed to production; Cloudflare deployment `50f8d212-39da-49db-9075-155b69a264e3` succeeded for that exact commit.
- GitHub CI run `46072480221` passed TypeScript, 182 automated tests, production build and 23 Edge Function checks.
- Googlebot production rendering verified a no-description profile (Sakhawat Traders), a short-description profile (Doctor Commission Shop), and preservation of THE INSPIRE's owner-entered custom title/description. HTTP 200 and canonical URLs were confirmed.
- Category/area duplicates and malformed area punctuation are normalized; no listing records or custom metadata were overwritten.
- Owner manual acceptance and Google's subsequent recrawl/indexing remain pending. Do not claim ranking improvement from deployment alone.


## Current workstream — Cloudflare R2 media migration (30 November 2026)

- Active plan: [docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md](docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md).
- [x] Step A read-only audit completed: confirmed React 19, Vite 8, TypeScript 7, Tailwind 4, React Router 7 and Supabase JS 2.x from current `main`.
- [x] Live Supabase Storage inventory: public `Hello Sadiqabad` bucket — 1,202 objects / 67,869,051 bytes; private `hs-pending-business-media` — 11 objects / 814,216 bytes. Total 1,213 objects / 68,683,267 bytes at audit time.
- [x] Mapped direct Storage usage across Admin media, business logo/cover, public Add Business submissions, Owner image/gallery changes, SDK Jobs posters, Government Jobs/Schemes, Authority profile photos, Admin moderation previews, cleanup/promotion Edge Functions and the PWA Service Worker.
- [x] Verified existing Supabase project is ACTIVE_HEALTHY; read live migration ledger and Storage RLS policies. No database, RLS, Auth, Storage object or migration changes made.
- [x] Cloudflare connection and active `hellosadiqabad.com` zone verified; R2 bucket-list API returned zero buckets; Worker-script listing returned zero scripts through the connected account API.
- [x] Plan records the hybrid architecture and a security-required split between public approved media and private pending media. A single publicly custom-domain-bound bucket must not contain pending assets.
- [x] Owner approved the public/private two-bucket layout and assistant-managed setup.
- [ ] Worker, application integration, legacy object copy, caching and regression phases remain not started. No existing Supabase media is to be deleted without separate explicit approval.

- [x] Documentation commit `66201adfef810a568a3d5b3b8e5d9c3273292a20` deployed successfully through Cloudflare Pages deployment `200f8b5b-e191-4d53-b16b-76adb6569c1b`; canonical domain alias verified. GitHub combined status lookup returned no CI status entries, so GitHub Actions CI is not claimed passed.


- [x] Owner approved the separate R2 public/private buckets and assistant-managed technical setup. Created `sadiqabad-media-public` and `sadiqabad-media-private` via Cloudflare API (Standard class, APAC hint). Verified both exist; `r2.dev` remains disabled on both.
- [x] Attached `media.hellosadiqabad.com` to the public bucket with TLS 1.2 minimum. Cloudflare API now reports ownership and SSL Active; HTTPS browser verification remains pending because the assistant runtime could not resolve the hostname.
- [x] Owner manually confirmed both bucket names are visible in Cloudflare Dashboard.
- [x] Inspected existing Pages Functions and configured production R2 bindings `MEDIA_PUBLIC` and `MEDIA_PRIVATE`, preserving production env vars and AI binding. Preview deliberately has no R2 bindings.
- [x] Added read-only `/api/media/health` endpoint and Node tests for configured/missing binding behavior.
- [ ] Implement secure media upload/private preview/delete operations while preserving existing Supabase Edge Function authorization.
- [ ] No Supabase files/records, DB schema, RLS, Auth, existing Supabase Storage objects or DNS records unrelated to the managed R2 CNAME were changed. No R2 S3 API credentials created; Worker binding design should avoid long-lived S3 keys.


### R2 media API foundation — 30 November 2026
- [x] Owner confirmed both buckets are visible and the custom media-domain HTTPS check passed.
- [x] Live migration ledger/RLS/media schema rechecked; applied additive migration 20261130000818_r2_media_capabilities.
- [x] Capability table is RLS-enabled and inaccessible to anon/authenticated. A dedicated Supabase Edge Function uses the existing server-side service-role key to atomically consume one unexpired token and prevent reuse; no SECURITY DEFINER RPC is exposed.
- [x] Added Pages Function upload, private-read and object-operation routes with size/MIME/signature/key/scope checks and no-store private responses.
- [ ] Add scoped token issuance to existing Edge Functions and integrate existing upload, moderation, preview, promotion and cleanup workflows. No existing media URL or Supabase Storage object has changed.
- [ ] Owner manual acceptance of the deployed no-token denial and health endpoints remains pending.


### R2 capability consumer security hardening — 30 November 2026
- [x] Removed the public SECURITY DEFINER RPC from the capability bridge; replaced it with a dedicated Supabase Edge Function that consumes one-time tokens using the existing server-side service-role secret.
- [x] Added the capability creator foreign-key index. Migration 20261130002209_r2_media_capability_consumer_edge_function is applied.
- [ ] Deploy/verify the Edge Function and rerun security advisors. Existing media workflows remain on Supabase Storage until individually migrated.


### R2 capability consumer hardening — release verification (30 November 2026)
- [x] Dedicated consume-r2-media-capability Supabase Edge Function deployed ACTIVE (verify_jwt=false; random single-use capability + publishable API key required).
- [x] Removed public SECURITY DEFINER RPC; added created_by FK index in migration 20261130002209_r2_media_capability_consumer_edge_function.
- [x] Security Advisor no longer reports an anon-executable SECURITY DEFINER function for this feature; RLS enabled/no-policy is intentional, and existing authenticated warnings are pre-existing.
- [x] GitHub CI run 46328554979 passed; Pages deployment ae0caab0-7c44-4041-8885-e6eabfd34e31 succeeded for commit c935751bcdaf1135c4903278d45584cbe90fbd58.
- [ ] Capability issuance and end-to-end real-object tests remain pending; existing app media workflows remain unchanged.
- [ ] Owner manual health/private-read-denial checks remain pending.

## Cloudflare R2 media migration — 30 November 2026

- [x] Phase C media API foundation deployed and production endpoints manually checked: health ready, unauthenticated private read denied, homepage normal.
- [ ] Phase D: issue short-lived, single-use capabilities only after existing workflow authorization; integrate complete upload → validation → private preview → approval/promotion → cleanup lifecycle one workflow at a time.
- [ ] Phase E: migrate remaining Owner/Admin/public media workflows and existing media objects after reconciliation; preserve legacy URLs during transition.
- Existing Supabase Storage remains active; no production media object has been moved or deleted.

## Cloudflare R2 media migration — 30 November 2026

- [x] Phase C media API foundation deployed; Owner confirmed health readiness, no-token private-read denial (401) and normal homepage load.
- [x] Phase D1 shared capability issuer primitive added and seven automated tests passed; GitHub CI run `46329252015` and Pages deployment `589ed9d0-91b6-4994-adeb-b11beafee29d` succeeded for commit `b61e08f0f06a0b478a3e81a6f5da8368f6511bf5`.
- [ ] Phase D2: integrate one complete upload → validation → private preview → approval/promotion → rejection/cleanup lifecycle; do not switch an isolated uploader.
- [ ] Phase E: migrate remaining Owner/Admin/public media workflows and existing media objects after reconciliation; preserve legacy URLs during transition.
- Existing Supabase Storage remains active; no production media object has been moved or deleted.

## Cloudflare R2 media migration — SDK Jobs first lifecycle (30 November 2026)

- [x] Phase C production health/private-denial checks manually confirmed by Owner.
- [x] Phase D1 short-lived single-use capability issuer implemented and CI-verified.
- [x] Phase D2 SDK Jobs poster path support added to live DB functions through additive migration `20261130073413`; legacy path/URL compatibility retained.
- [x] Owner poster upload, Admin private preview, approval promotion, rejection cleanup and PWA public-media allow-list integrated with capability-gated R2 endpoints. Supabase Edge Functions active; GitHub CI `46374969482` and Pages deployment `8df5fd55-bb27-4271-8060-c3b506b7ad63` passed for app commit `bca881d57b76c21317a2ee9cf7282bf7c71b8941`.
- [ ] Owner manual end-to-end acceptance pending; use designated test data only.
- [ ] Continue with next complete media lifecycle only after Owner confirms this test stage.
- Existing Supabase media objects and legacy poster workflows remain intact; no object was bulk-migrated or deleted.
- [x] Added Owner retry upload control for pending-review SDK Jobs without a poster, preserving the same server-side Owner/job checks and mandatory compression. Manual acceptance remains pending.

### SDK Jobs R2 release verification — 30 November 2026

- [x] Final Owner poster retry control deployed in commit `345c3378966be792088493a24be09518e9f8d9d9`.
- [x] GitHub CI `46375416147` passed; Pages production deployment `3178fb64-a678-44d4-b5bd-b5ec4802b0ab` succeeded for the exact commit.
- [x] Supabase migration `20261130073413` and Edge Function versions (upload v2, review v5) verified active.
- [ ] Owner end-to-end manual acceptance pending.


## Cloudflare R2 media migration — Public Add Business lifecycle (30 November 2026)

- [x] Phase D3 Public Add Business logo/cover upload switched to private R2 through scoped, short-lived single-use capabilities; mandatory compression and strict smaller-than-original rule enforced.
- [x] Submission Edge Function verifies actual R2 object metadata and records the existing media asset row with the private R2 bucket ID; no schema/RLS/Auth migration.
- [x] Admin Business Field Approval R2 private preview, approval promotion, signature/size/MIME revalidation, rollback, rejection cleanup and Admin deletion cleanup implemented; legacy Supabase media remains supported.
- [x] Failed submission cleanup supports session-bound R2 object keys with one-time per-object delete capabilities.
- [x] Supabase Edge Functions ACTIVE: create-business-media-upload v5, submit-suggestion v15, cleanup-business-media-upload v6, review-business-media v10, delete-business-submission v2.
- [x] Cloudflare Pages deployment 6d77a502-ad2b-42b2-b99c-aa0c40652b60 succeeded for app commit 01692263d8fd125e5b69ef8283451f943ae627df.
- [ ] GitHub Actions status was not available through the connected commit-status lookup; do not claim CI passed.
- [ ] Owner manual acceptance pending. Use only designated disposable test Owner/submissions; do not use real business data.
- [x] Owner confirmed the published SDK Jobs poster URL and public SDK Jobs card now display the same image. Full SDK Jobs lifecycle acceptance remains pending until all previously supplied scenarios are confirmed.
- Existing Supabase Storage workflows/objects remain supported and untouched outside this slice. Owner-change/gallery uploads and other media workflows are still on the migration roadmap.


## Public Add Business R2 submission bug fix — 30 November 2026

- [x] Read-only production logs identified the exact create-business-media-upload failure: cleanup capability metadata referenced a block-scoped variable after the upload capability had already been inserted.
- [x] Fix source uses submissionSessionHash for both scoped capability metadata and rotates the public submission IP/session limiter namespace while preserving the same limits; Owner-change throttling is unchanged.
- [x] Regression test added; GitHub Actions CI run 46433002049 passed Edge Function typecheck, TypeScript, automated tests and production build.
- [x] Exact commit d1b934f5b16430ae206ff20452656b3df1ce93af deployed successfully to Cloudflare Pages as 9feead88-e1a5-4e13-b5f2-9a2d30b69e36.
- [x] Supabase create-business-media-upload Edge Function deployed ACTIVE v6.
- [ ] Owner production submission retry/manual acceptance.
- [ ] Owner manual acceptance remains pending.


## Cloudflare R2 — Owner business image-change lifecycle (30 November 2026)

- [x] Owner confirmed all Public Add Business R2 manual acceptance checks passed, including private previews, publication, rejection privacy and unapproved-request deletion cleanup.
- [ ] Phase D4: migrate new Owner logo/cover/gallery change uploads to private R2 with scoped capabilities; preserve all existing Owner, plan, monthly allowance, rate-limit and Admin moderation rules.
- [ ] Keep legacy Supabase Storage objects and URLs working; do not bulk-migrate or delete old media as part of this workflow.
- [ ] Owner manual acceptance remains pending until the designated test Owner/business completes upload, Admin preview/approval, public visibility, rejection, removal and plan-limit checks.


## Cloudflare R2 — Owner image-change implementation checkpoint (30 November 2026)

- [x] Implement Owner Logo, Cover and Gallery upload flow through private R2 capabilities on main.
- [x] Preserve Owner ownership/status, plan and gallery limits, monthly image-change allowance, and rate limits.
- [x] Keep existing Admin preview, approval, rejection and gallery-removal lifecycle; old Supabase Storage assets remain supported.
- [x] Add exact object-bound cleanup capability validation.
- [x] CI passed (46437598113); Pages deployment succeeded (a2205aaf-46d9-4a74-896c-6ca2ff2c214b); Supabase upload authorization ACTIVE v7 and cleanup ACTIVE v8; migration applied.
- [ ] Owner manual acceptance remains pending. Await the user's designated test Owner/business results before marking complete.


### R2 Phase D4 — public image display fix (30 November 2026)
- [x] Identified that the public Owner Logo and Gallery R2 objects exist and their stored public URLs match the public-bucket object keys.
- [x] Identified the Service Worker CSP gap: its `fetch()` to `media.hellosadiqabad.com` was not permitted by the worker script's `connect-src` policy.
- [x] Added the exact public R2 media host to CSP `connect-src` without widening other origins.
- [x] Corrected Owner Gallery History to render R2-backed approved assets from the R2 public domain while preserving Supabase URLs for legacy assets.
- [x] Regression tests added for R2-vs-legacy Owner Gallery URL selection and the exact Service Worker CSP host allow-list.
- [x] GitHub CI run `46441230587` passed both `build` and `edge-functions` jobs.
- [x] Cloudflare Pages deployment `a2f29eaa-f338-4796-a85b-2521e2073a74` succeeded for code commit `4bd786f605493d3049e2c8239f75e8cece3a899c`; documentation checkpoint `e38e20a46570bfa56d14a3af4e582300695a8eda` also deployed successfully to the canonical alias.
- [ ] Production browser behavior and Owner manual re-test of public Logo, Cover and Gallery; Phase D4 acceptance remains pending.
- Note: the designated test business's existing cover asset is still `approved_pending_promotion`; its private object remains present and it has no Owner cover-change request row. Admin must retry the existing approval workflow after confirming eligibility; no direct data/object mutation is authorized.


### R2 Phase D4 — public image display fix Owner retest (30 November 2026)
- [x] Owner confirmed all six supplied retest steps passed: public Logo/Gallery display, Owner Gallery History thumbnail, retry of the existing pending Cover approval, and public Cover display.
- [x] Targeted public-image-display defect follow-up is Owner-accepted.
- [ ] Full Phase D4 lifecycle acceptance still requires rejection privacy, approved-gallery removal approval, monthly/plan-limit enforcement and visibility of existing legacy Supabase images. Next R2 upload lifecycle remains gated until these checks are confirmed.
- [ ] Next candidate identified by read-only inventory: Admin Business Editor Logo/Cover upload (currently Supabase Storage through `src/lib/businessMedia.ts`); Government Jobs/Schemes posters and authority-profile image are also remaining Supabase upload paths. No implementation started.


## Latest verified Cloudflare R2 checkpoint — 30 November 2026

- [x] Phase D4 Owner business image-change R2 lifecycle is fully Owner-accepted. Owner explicitly confirmed the remaining rejection-privacy, approved-gallery-removal, monthly Logo/Cover allowance, Gallery plan-cap and legacy Supabase image-visibility tests all passed.
- [x] Phase D4 public image display follow-up is also Owner-accepted: Logo, Cover, Gallery and Owner Gallery History R2 rendering were retested successfully.
- [x] Re-verified current GitHub `main` head `f8e0af5e2711c4f283ff80285af9120af2f56e22`, CI run `46442270376` (success), and Cloudflare Pages production deployment `707b1c4e-65a6-4556-9bfe-5dd318b2a05a` (success for the exact head; canonical alias `https://hellosadiqabad.com`).
- [x] Re-verified Cloudflare account read access: both `sadiqabad-media-public` and `sadiqabad-media-private` exist; Pages project `hello-sadiqabad` deploys production from `main`.
- [ ] Phase D5 — Admin Business Editor Logo/Cover upload lifecycle is the next active R2 workflow. Scope is limited to new Logo/Cover uploads from Admin → Businesses → Edit. Admin gallery, Government Jobs/Schemes, Authority profile and other media paths remain unchanged.
- [ ] D5 must preserve mandatory WebP compression, exact Admin permission checks, public image behavior, cleanup on cancel, deletion only after business save, legacy Supabase URLs and external/Owner-managed media. No schema/RLS/Auth changes or bulk media migration.
- [ ] D5 initial implementation commit `49dae79110a2bf794fe3fa7102daf64570cffd75` is on `main`, but CI run `46445957715` and matching Pages deployment `e85dfde1-7461-40f1-b079-a552cd96bb58` failed because the rewrite omitted the existing `getApprovedBusinessMediaUrl` export. A narrow compatibility fix is being committed; no production deployment or manual acceptance is claimed.

### D5 follow-up — CI status
- [x] Restored `getApprovedBusinessMediaUrl`; TypeScript, Edge Function type-check and Cloudflare production build/deployment passed on `e199d67270b16e18e3b0fe98df6a69e405ca7e48`.
- [ ] One new R2 URL parser regression test failed in CI `46446387442` (197/198 tests passed); exact CDN-host parsing fix is in progress.
- [ ] New Supabase Edge Function remains undeployed. D5 manual acceptance remains pending.
- [ ] Follow-up commit `4873fe70c9cf57eca6c246ae392bd2bfd9a2af81` is under validation; the CDN parser's leading-slash stripping is corrected with `pathname.slice(1)` in the next commit. Do not claim CI or manual acceptance until checks complete.
- [ ] Commit `00717da0bc7b04d254cb22cf8c91bf34f3c67197` deployed successfully to Pages, but CI still has one failing R2 URL parser test. A focused diagnostic is being added before enabling the new upload function.
- [ ] Diagnostic test regex in `f013dd9ed8f13387694fac2212cb5e2792398b57` was itself over-escaped; the follow-up corrects the test expression before interpreting the parser result.
- [ ] Corrected the diagnostic test's own TypeScript parsing issue by asserting the exact decoded path string instead of a regex literal; next CI run will determine whether the helper still returns null.
- [ ] Replaced the combined R2 key regex with explicit path-segment checks after direct diagnostic assertions showed the host and path were correct but the combined regex still rejected the fixture. Await CI.

## Latest R2 migration checkpoint — D5 deployed, manual acceptance pending (30 November 2026)

- [x] Phase D4 is fully Owner-accepted, including rejection privacy, approved Gallery removal, monthly Logo/Cover allowance, Gallery plan cap and legacy Supabase image visibility.
- [x] Phase D5 implementation: Admin Business Editor Logo/Cover uploads now use compressed WebP files and capability-scoped public R2 uploads; exact-path deletion is capability-gated.
- [x] Existing Supabase Storage images remain supported and deletable. External URLs and Owner-managed R2 namespaces outside `business-media/` are preserved. Admin Gallery upload workflow remains unchanged.
- [x] Admin capability issuer checks active state and canonical `my_permissions()`; only Super Admin or staff with `business.create` / `business.publish` can issue upload/delete capabilities.
- [x] GitHub CI run `46448721366` passed (build and edge-functions); 198 tests and 36 secondary tests passed; npm audit found 0 vulnerabilities.
- [x] Cloudflare Pages deployment `f278b40c-6ce8-4b25-ab2e-6f8337d43cc7` succeeded for exact commit `3b30d5a5090e78806ed54b0be2ffab1758d4b041`; canonical production alias is `https://hellosadiqabad.com`.
- [x] Supabase Edge Function `create-admin-business-media-upload` is ACTIVE version 1 with `verify_jwt=true`.
- [ ] D5 production manual acceptance is pending Owner confirmation. Use only the designated test business; verify upload/compression, cancel cleanup, save/public display, replacement/deletion and legacy-image compatibility.
- [ ] Next R2 workflow must not begin until D5 manual acceptance is confirmed, in keeping with the one-workflow-at-a-time rule.

## Public Add Business images and dedicated Owner Photo Gallery — 30 November 2026

- [x] Enabled Cover Image for Free plan as explicitly requested; Basic and Premium remain enabled. Free Gallery remains unavailable; existing gallery limits are unchanged. Live migration `20261130174210_free_plan_cover_image_entitlement` is applied and verified.
- [x] Fixed the Admin media-review retry path: Select All includes `approved_pending_promotion` media, and media deferred only for business publication is retried after Owner activation succeeds.
- [x] Added dedicated Owner Portal → Photo Gallery (`/owner/gallery`) with navigation and Dashboard shortcut. The same manager remains available in Edit Listing → Preview; upload, Admin approval, rejection and removal continue through the existing private R2 lifecycle.
- [x] Gallery page retains mandatory WebP compression/smaller-than-original checks, 5 MB limit, single-use R2 capabilities, Owner/business authorization, plan caps and legacy gallery URL compatibility.
- [x] GitHub CI run `46478755760` passed `build` and `edge-functions`; public-form smoke run `46478755786` passed.
- [x] Cloudflare Pages deployment `7f4ccf61-e929-4fc1-8dda-cd9cdb7d888b` is active for functional code commit `24370979176a773b83a61e1fdf69ac7b8c61ce5e`; migration-filename alignment commit `ddb8609097efe7cdd522efa2e53f1b0fe847da29` is also active as deployment `369f1ca5-00de-4865-a72c-acd8621b06a7`.
- [x] Direct R2 Logo URL returned HTTP 200 with `image/webp`; a separate published R2-backed profile showed its R2 Logo in production Browser Rendering.
- [ ] Owner manual acceptance: verify Free-plan Add Business Logo/Cover publication and visible rendering, then test the dedicated Photo Gallery page using the designated test Owner/business. Do not mark accepted before Owner confirmation.

### R2 migration progress — current
- [x] Phase C infrastructure/capability foundation and Phase D3 Public Add Business acceptance.
- [x] Phase D4 Owner Logo/Cover/Gallery lifecycle and public display acceptance.
- [x] Phase D5 Admin Business Editor Logo/Cover implementation, CI and deployment.
- [ ] Phase D2 SDK Jobs poster full end-to-end manual acceptance.
- [x] SDK Jobs public poster display hardened: listing and detail pages use an accessible fallback for missing/failed images; production browser checks for the current published poster returned HTTP 200 and 1024 × 1024 WebP. A forced-404 browser test confirmed the fallback on both routes. GitHub CI run 46494984183 passed; Pages deployment 36a2550b-02b7-43c5-8064-dd2279a3418b is active for exact commit 9fba83c3136fb9cb35b15d66486391ebcb5181c0. Owner confirmed listing and detail-page manual display recheck passed.
- [ ] Phase D5 Admin Business Editor Logo/Cover manual acceptance.
- [ ] After D5 acceptance, remaining new upload workflows: Admin Gallery/site-media, Government Jobs posters, Government Schemes posters and Authority profile images. Continue one workflow at a time.

## Automatic data refresh / Supabase Realtime — 30 November 2026

- [x] Added safe public invalidation broadcasts for directory/content tables. Payload contains only table name, operation and scope; no business row, owner data, submission fields or private notes are broadcast.
- [x] Added RLS-protected Postgres Changes subscriptions for Admin/Owner portal tables. Sensitive `submissions` and private `owner_public_profiles` source tables remain excluded.
- [x] Business invalidation excludes view/call/WhatsApp/search counters and timestamp-only changes to avoid unnecessary refresh loops.
- [x] Public pages and relevant Owner/Admin screens refetch affected data after committed changes, tab visibility return and network reconnect. Covered public pages include Home, Search, Category/Area, Offers, News, Announcements, Government Jobs/Schemes, SDK Jobs, Emergency, Local Authorities, Map, Favorites, Static Pages, Owner Public Profile and Business Profile. Owner Dashboard/Analytics/Notifications/Listings/Gallery and Admin Business Field Review are also wired.
- [x] Migration `20261130173051_realtime_data_refresh` is in the live ledger and source.
- [x] Latest relevant CI passed; production deployment active.
- [ ] Owner manual acceptance: keep a public page open in one tab, update/publish a business or content item in Admin in another session, and confirm the first tab updates without manual refresh. Also confirm Owner Gallery history updates after Admin approval without pressing Refresh.


## Latest R2 media checkpoint — 1 December 2026

- [x] D5 Admin Business Editor Logo/Cover production tests: Owner confirmed all requested manual tests passed. Temporary URLs were not recorded, so independent server-side inspection of the cancelled R2 objects is unverified; no broad object listing/deletion was performed.
- [x] D6 shared Admin site-media uploader switched to capability-scoped public R2 uploads for the existing AdminImageUpload purposes; compression, existing permission boundary, external URL entry and legacy Supabase URLs are preserved.
- [x] New Supabase Edge Function `create-admin-site-media-upload` is ACTIVE version 1 with JWT verification enabled. It uses canonical `my_permissions()`, active Admin checks, rate limits and five-minute single-use exact-object capabilities.
- [x] Public R2 media URLs are now supported by the same-origin image proxy and offline image download helper; the existing Service Worker already supported the exact R2 host.
- [x] No Supabase schema/RLS/Storage policy changes, existing media copies/deletions or production record changes were made.
- [x] Cloudflare Pages deployment `baab5ee1-145a-4ff4-b289-8748d75ac9c3` succeeded for exact main commit `be13291001329fbe063fd74b0659cc486f927336`; canonical domain alias is active.
- [x] GitHub CI run `46498003976` passed for main commit `be13291001329fbe063fd74b0659cc486f927336`: TypeScript, automated tests, production build and Edge Function typecheck all passed.
- [ ] Owner manual acceptance of D6 Admin Business Gallery upload, public display and legacy image compatibility remains pending.
- [ ] Next after D6 acceptance: Government Jobs, Government Schemes and Authority profile image workflows, one at a time. Full SDK Jobs D2 lifecycle acceptance remains separate.


## Cloudflare R2 media migration — D6 acceptance and D7 Government Jobs (1 December 2026)

- [x] Owner explicitly confirmed all D6 Admin Gallery/shared site-media production manual tests passed; D6 is Owner-accepted. No legacy objects were bulk-copied or deleted.
- [x] D7 Government Jobs poster uploads migrated to capability-scoped public R2 while preserving government_jobs.manage, mandatory WebP compression, 5 MB original / 4 MB compressed limits, existing image_url, public display and legacy Supabase URLs.
- [x] D7 CI, Edge Function deployment and exact Pages deployment verification passed.
- [ ] D7 Owner manual acceptance: designated test draft upload, CDN URL/WebP verification, save/reopen, existing legacy/public poster display and permission-boundary check.
- Active phase plan: docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md.


## D7 Government Jobs poster R2 — implementation/release status (1 December 2026)

- [x] Admin Government Jobs poster upload migrated to capability-scoped public Cloudflare R2; legacy Supabase poster URLs and the existing image_url schema remain supported.
- [x] Dedicated Supabase Edge Function deployed ACTIVE v1 with verify_jwt=true and the existing government_jobs.manage authorization boundary.
- [x] TypeScript, automated tests, production build and Edge Function type-check passed in CI run 46508104546.
- [x] Cloudflare Pages deployment e0e87e57-3d40-4ddf-b4e0-23de8df34bf8 succeeded for commit bbc66c473f6ea81a436b9905b8655608a3897efb with production alias.
- [ ] Owner manual acceptance remains pending. Use only a designated test draft; do not replace an existing published job poster.

- D7 limitation: successfully uploaded poster objects are not automatically removed if an Admin later cancels a form or clears/replaces the image before saving. Exact cleanup is limited to upload transport/response failure; no generic delete lifecycle was introduced.


## Cloudflare R2 media migration — D7 acceptance and D8 Government Schemes (1 December 2026)

- [x] D7 Government Jobs poster R2 implementation, CI, Supabase Edge Function deployment, exact Pages deployment and Owner manual tests are confirmed passed.
- [ ] D8 Government Schemes poster upload migration: dedicated capability issuer, strict WebP compression, existing image_url compatibility, Admin permission preservation and regression tests.
- [ ] D8 CI, Edge Function deployment and exact Pages deployment.
- [x] D8 Owner manual acceptance passed: Owner confirmed the labelled test Draft upload, WebP/R2 URL, compression, direct URL, save/reopen, existing published-scheme integrity and test-Draft archiving (1 December 2026).
- Next workflow after D8 acceptance: Authority profile images. Full SDK Jobs D2 lifecycle acceptance remains separately pending.
- Active phase plan: docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md.


## Cloudflare R2 media migration — D8 Government Schemes release (1 December 2026)

- [x] D7 Government Jobs R2 workflow is Owner-accepted; user explicitly confirmed all manual tests passed.
- [x] D8 Government Schemes Admin poster upload migrated to capability-scoped public R2. Existing image_url, Admin publication workflow, government_schemes.manage authorization and legacy URL support are preserved.
- [x] D8 GitHub CI run 46510706608 passed TypeScript, automated tests, production build and Edge Function checks.
- [x] Dedicated Supabase Edge Function is ACTIVE v1 with verify_jwt=true.
- [x] Cloudflare Pages deployment ca994104-1b0b-4803-a3f9-73ecd72a1cb1 succeeded for exact app commit 30b34edd053866e84f633528344573f80a9da71f and canonical production alias.
- [x] D8 Owner manual acceptance passed: Owner confirmed the labelled test Draft upload, WebP/R2 URL, compression, direct URL, save/reopen, published-scheme integrity and test-Draft archiving (1 December 2026).
- Next workflow after D8 acceptance: Authority profile images. Full SDK Jobs D2 lifecycle acceptance remains separately pending.
- Active phase plan: docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md.


## Cloudflare R2 media migration — D8 accepted, D9 Authority Profiles (1 December 2026)
- [x] Owner explicitly confirmed the D8 Government Schemes poster lifecycle manual tests passed; the labelled test Draft was archived and the five pre-existing published scheme records were left unchanged.
- [x] D9 read-only audit: two live Authority Profiles have legacy Supabase photo URLs; Super Admin-only profile CRUD and existing Storage policies were verified and will remain unchanged.
- [x] D9 dedicated Super Admin-only R2 photo uploader implemented with strict WebP compression, exact object-key validation, upload-failure cleanup and legacy URL compatibility.
- [x] D9 GitHub CI run 46619583744 passed both build and edge-functions jobs for commit 4bfe663c7f2dd25a53d163507d1c62352f041bda.
- [x] D9 Edge Function ACTIVE v1 with verify_jwt=true; Pages deployment 4f800fa2-055c-4334-9411-0144df5df63d succeeded for the exact commit with canonical alias.
- [ ] D9 authenticated production upload/browser journey and Owner manual acceptance.
- [ ] D9 Owner manual acceptance: R2 URL, compressed WebP smaller than original, direct URL, save/reopen and legacy profile photo compatibility.
- Active plan: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`. Full SDK Jobs D2 lifecycle acceptance and broader site-wide image cache/device checks remain separate.

## GitHub static business dataset retirement — verification checkpoint (2 December 2026)
- [x] Fixed duplicate public loader declaration identified in the first Pages build; final app build/deploy succeeded for `e9a936276dd362c78e1be9a35341c24be38a131a` (Pages deployment `74548381-5f4d-4cfc-8dd9-69cac816ec9f`, canonical alias attached).
- [x] Production homepage returned HTTP 200; GitHub main has no retired dataset files or runtime static-data path references; demo fixtures remain.
- [ ] GitHub Actions combined status unavailable; TypeScript and full test suite not yet verified.
- [ ] Production checks for static-file 404, sitemap, legacy QR redirects and client-side search/listing remain pending due Browser Rendering rate limit.
- [ ] Owner manual acceptance pending. See `docs/GITHUB_STATIC_BUSINESS_DATASET_RETIREMENT_PLAN.md`.


## Supabase Cached Egress and legacy R2 media migration plan — 2 December 2026

- [x] Read-only audit refreshed the live Supabase Free organization and Storage metadata: 1,379 public objects (73,969,329 bytes) and 11 private objects (814,216 bytes), total 1,390 objects / 74,783,545 bytes.
- [x] Confirmed Cloudflare R2 public/private buckets exist; latest read-only listing returned 19 public and 2 private objects. Existing R2 objects must be reconciled before any copy.
- [x] Recorded Supabase Free backup limitation and safe backup approach in the active R2 migration plan: logical database dump is separate from Storage binary objects.
- [ ] Owner approval required for the staged Phase E legacy media migration plan before any migration tooling, object copy or database URL cutover begins.
- [ ] D9 Authority Profile manual acceptance and D2 SDK Jobs lifecycle acceptance remain pending; preserve these separate acceptance gates.
- [ ] No Supabase object deletion is authorized. Original files and old URLs must remain available for rollback unless the Owner later approves a separate deletion plan.


## Phase E — Legacy Supabase Storage to Cloudflare R2 migration (2 December 2026)

- [x] Owner approved staged Phase E plan and authorized preflight + secure tooling only.
- [x] Refresh live source inventory and file safety checks: 1,390 legacy objects / 74,783,545 bytes; 19 existing public R2 objects and 2 private.
- [x] Add Super Admin JWT-gated source-read Edge Function (ACTIVE v2, verify_jwt=true) and Pages R2-bound single-object migration endpoint.
- [x] Add dry-run-first local migration CLI; require explicit `--execute` and local Super Admin session token before any copy request.
- [x] Preserve public/private destination separation, byte/MIME/signature/hash verification, deterministic keys and no-overwrite collision handling.
- [ ] Run automated tests/CI and authenticated endpoint security checks; CI combined-status lookup currently unavailable.
- [x] D9 Authority Profile full manual acceptance — Owner confirmed All Test Pass on 2 December 2026.
- [ ] D2 SDK Jobs full lifecycle manual acceptance (poster display-only check is not full acceptance).
- [ ] Final paginated object manifest and exact DB reference map; reconcile old-client legacy signed-upload compatibility.
- [ ] Owner approval checkpoint before pilot/full copy.
- [ ] Separate Owner approval checkpoint before database URL cutover.
- [ ] Separate Owner approval checkpoint before any Supabase object deletion.
- **Current safety state:** no legacy bytes copied, no DB URLs changed, no Supabase objects deleted.
- Detailed progress and safeguards: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`.

- [x] Keep both migration execution gates locked: Edge Function source-read switch hard-coded off; Cloudflare Pages copy-enable variable absent from production and preview.
- [ ] Do not enable either gate until the Owner separately approves the copy/pilot checkpoint.

- [x] Deploy locked migration endpoint to canonical Pages site (deployment `b30a09ce-c49b-455d-bd90-bbb82056b4f1`); Supabase source-read Edge Function ACTIVE v4, JWT required and hard-disabled.


## SDK Jobs D2 — Owner submission failure and R2 acceptance tracking (2 December 2026)

- [x] Record Owner-confirmed D9 Authority Profile manual acceptance (All Test Pass).
- [x] Read-only inspect current Owner SDK Jobs form, live database schema/constraints/RLS/triggers and production Postgres logs.
- [x] Identify confirmed submit failure: `sdk_jobs_description_en_length` SQLSTATE 23514; English description must be 20–12,000 characters.
- [x] Add Owner form minimum-length validation + clear field-level error without weakening database constraints.
- [x] Add 19/20-character and whitespace-trimming regression tests.
- [ ] Run typecheck, full tests, production build, CI and exact-commit Pages deployment verification.
- [ ] Deploy exact verified commit and confirm production behavior.
- [ ] Owner confirms job submission succeeds and appears as pending review.
- [ ] Complete D2 R2 private upload, Admin preview, poster approval/promotion, public retrieval, rejection and scoped cleanup manual tests.
- Detailed checklist: `docs/SDK_JOBS_D2_R2_LIFECYCLE_CHECKLIST.md`.


## SDK Jobs D2 submission validation — Owner confirmation (2 December 2026)

- [x] Owner confirmed targeted manual submission tests passed: invalid under-20-character English description is blocked; valid 20+ character description submits and appears in Owner requests.
- [ ] Full D2 R2 lifecycle acceptance remains open: private poster upload, Admin preview/approval, public promotion, rejection and cleanup. This remains a Phase E pre-copy gate.


## Phase E pre-copy reconciliation — 2 December 2026

- [x] Owner accepted D2 submission validation tests; full D2 R2 poster lifecycle remains pending.
- [x] Complete source/R2 inventory and database-reference manifest stored privately at sadiqabad-media-private/migration-preflight/2026-12-02/phase-e-manifest.json (1,298,395 bytes; exact object paths and references are not committed to public GitHub).
- [x] Reconciled 1,390 source objects / 74,783,545 bytes, 1,437 URL-reference rows and 14 private path references; current R2 inventory 21 public / 2 private.
- [ ] Classify 205 public + 10 private source objects without matching current DB references, plus 6 public R2 objects without URL references. No copy or deletion until reconciled.
- [ ] Resolve 11 private DB path references without a current object and old-client signed-upload compatibility.
- [x] CI run 46747076531 passed; exact Pages deployment 293237c3-e85a-49ad-9a98-a14146cdce25 succeeded with canonical alias.
- [x] Sample CLI dry-run completed with no network request/copy; migration execution gates remain locked.
- [ ] Full D2 R2 lifecycle manual acceptance; this remains a Phase E pre-copy gate.
- [ ] Fresh explicit Owner approval before pilot/full copy. DB URL cutover and source deletion remain separate approvals.


## Phase E compatibility and orphan-review detail — 2 December 2026
- [x] Expanded public schema sweep across media-related and ancillary URL columns; no additional legacy/R2 URL references found beyond the private manifest.
- [x] Identified remaining legacy signed-upload response issuers: create-business-media-upload ACTIVE v7 and create-sdk-job-poster-upload ACTIVE v2. Legacy response removal is still blocked on old-client compatibility review.
- [ ] Classify 205 public and 10 private unmatched Supabase source objects, 11 stale private DB path references and 6 public R2 objects without DB URL references. No deletion/overwrite.


### Cloudflare R2 legacy media migration — reconciliation checkpoint (2 December 2026)
- [x] Reopened the private Phase E manifest and completed read-only unmatched-object aggregation.
- [x] Classified 205 unmatched public Supabase objects (17,352,036 bytes): 193 business-media, 5 businesses, 1 government-jobs, 2 site-media, 4 root; 201 WebP and 4 PNG.
- [x] Classified 10 unmatched private Supabase objects (791,114 bytes), all pending/; kept them unresolved/private.
- [x] Identified 6 public R2 objects without scanned DB URL references (1 businesses, 2 government-jobs, 3 government-schemes); no overwrite/delete.
- [x] Identified 24 historical-only public object references and 11 stale private DB paths (10 approved_published, 1 unpublished); no DB changes.
- [ ] Complete semantic ownership/retention review for unmatched groups and stale private paths.
- [ ] Resolve old-client signed-upload compatibility and complete full D2 R2 lifecycle acceptance.
- [ ] Dry-run/pilot proposal; fresh approval required before any copy. DB URL cutover and source deletion remain separate approval gates.


## Cloudflare R2 media migration — 2 December 2026 checkpoint

- [x] Re-opened the private Phase E manifest and performed a read-only semantic ownership review of unmatched source paths against current code patterns and live business/media records.
- [x] Reconfirmed 205 unmatched public Supabase objects and 10 unmatched private Supabase objects; grouped the public set into 193 Admin-uploader-pattern files, 5 business-prefixed paths with no current business row, 1 Government Jobs object, 2 site-media objects and 4 root-level objects.
- [ ] Ownership/retention of all unmatched objects remains unresolved; no object is approved for deletion or copy solely from its path pattern.
- [ ] Reconcile 6 public R2 objects without DB URL references and 11 stale private DB path references.
- [ ] Complete full D2 private poster upload/Admin review/public promotion/rejection/cleanup manual acceptance; the earlier Owner confirmation covered submission validation only.
- [ ] Resolve legacy signed-upload compatibility for older open clients.
- [ ] Prepare dry-run/pilot candidate report and obtain fresh explicit approval before any object copy.
- **Safety state:** zero legacy media bytes copied; zero DB URL/path updates; zero Supabase source deletions. Source-read and R2 copy gates remain disabled. DB cutover and source deletion require separate approvals.


## Cloudflare R2 media migration — Owner D2 acceptance update (2 December 2026)

- [x] Owner explicitly confirmed all D2 SDK Jobs manual tests passed; record full private poster upload, Admin private preview/approval, public promotion/retrieval, rejection/retry/scoped cleanup and vacancy-remains-unpublished lifecycle acceptance.
- [x] D2 full lifecycle pre-copy manual gate is cleared based on Owner confirmation (not independent assistant browser verification).
- [ ] Resolve ownership/retention of 205 unmatched public and 10 unmatched private Supabase objects; do not infer orphan status from paths.
- [ ] Reconcile 6 existing public R2 objects without URL references and 11 stale private DB path references.
- [ ] Complete a safe old-client compatibility sunset assessment for legacy signed-upload responses.
- [ ] Prepare final dry-run/pilot candidate report and obtain the required fresh explicit approval before any pilot/full copy.
- **Safety state unchanged:** no legacy media bytes copied, no database URL/path changed, no Supabase source object deleted; migration read/copy gates remain locked. DB URL cutover and source deletion require separate approvals.


## Cloudflare R2 migration — read-only stale-path and access recheck (2 December 2026)

- [x] Fresh Cloudflare access check succeeded; both approved R2 buckets are present. The migration API is a Pages Function in the existing Pages project; no standalone Worker is required.
- [x] Read-only review resolved 10 stale `approved_published` private-path rows (7 logo, 3 cover): each has a published business and its matching current logo/cover field already points to the public R2 media host.
- [x] Identified one additional stale `unpublished` gallery path with no current public gallery URL; preserve its metadata without recreating or deleting an object.
- [ ] Preserve the 205 unmatched public and 10 unmatched private source objects in their original visibility class during copy; do not infer ownership or discard them.
- [ ] Keep legacy signed-upload compatibility until a safe final delta-sync and later DB cutover checkpoint.
- [ ] Copy execution remains gated until the active Super Admin user-session authorization is available at the separately approved copy checkpoint. DB URL cutover and source deletion remain separate approvals.
- **No-copy/no-delete state unchanged:** no source media bytes copied, no DB URLs/paths changed, no Supabase objects deleted and no migration gate opened.


## Phase E — owner-approved copy-only migration execution (2 December 2026)

- [x] Owner explicitly approved copying all 1,390 legacy media objects to matching public/private R2 buckets; database URL cutover and source deletion are excluded.
- [x] Fresh source inventory: 1,379 public + 11 private = 1,390 objects / 74,783,545 bytes. All files have supported image MIME types and valid nonzero sizes; none exceeds 10 MiB.
- [x] Supabase source-read Edge Function version 5 deployed with JWT verification and active Super Admin check; temporary read gate opened only for approved copy.
- [x] Added Super Admin-only Admin console at `/admin/media-migration`, using the signed-in session, recursive manifest, sequential rate-limited copy, pause/resume and idempotent progress.
- [x] Added Cloudflare Pages production copy flag while preserving existing R2 bindings and variables.
- [x] CI build and Edge Function checks passed for `6efcb91f54cd1d86d660d70c67f2e589a186c9df`; matching Pages deployment `86f8bdc8-6622-4949-b52c-ca35f96bc519` succeeded with console code.
- [ ] Deploy and verify the Pages copy flag is active in a production deployment.
- [ ] Owner starts the authenticated copy from Admin → `/admin/media-migration`; assistant cannot use the Owner's browser session itself.
- [ ] Verify R2 counts/bytes/hashes and public/private access isolation.
- [ ] Re-lock source-read and Pages copy gates after verification.
- **No-copy/no-cutover state at this checkpoint:** 0 legacy objects copied so far; no DB URLs/paths changed; no Supabase objects deleted.


### 2 December 2026 — Copy console deployment is live; awaiting authenticated start

- Cloudflare Pages deployment `b33c4109-84d5-43a7-bacd-00ca7e711f83` succeeded for commit `2d5e4383761b487b61f7a4cd9d5a8bf4d67dbfa0`; canonical alias `https://hellosadiqabad.com` is attached.
- Verified the exact deployment has `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true` and both production R2 bindings `MEDIA_PUBLIC` / `MEDIA_PRIVATE`.
- Supabase Edge Function `create-legacy-media-migration-read` remains ACTIVE v5 with `verify_jwt=true`; source-read gate is temporarily enabled under the Owner's copy-only approval and every call still requires active Super Admin authorization.
- Fresh R2 inventory before the Owner starts copying: 21 public objects / 2,284,720 bytes and 3 private objects / 1,685,589 bytes. None carries `source=legacy-supabase-migration`; therefore **0 legacy source objects have been copied so far**. Existing R2 objects and the private manifest are preserved.
- The only remaining start dependency is the Owner's authenticated browser session. The assistant cannot impersonate or extract that session. Owner must sign in as active Super Admin, open `/admin/media-migration`, click **Refresh source inventory**, confirm 1,390 objects (1,379 public + 11 private), then click **Start / Resume copy** and leave the tab open. This is the secure alternative to sharing a JWT/password.
- After the UI reports completion, independently reconcile R2 destination counts, bytes and per-object SHA-256 metadata. Then disable both migration gates. DB URLs, database records, Auth/RLS and Supabase source objects remain untouched.

The production Pages deployment containing the migration console and `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true` is live: `b33c4109-84d5-43a7-bacd-00ca7e711f83` for commit `2d5e4383761b487b61f7a4cd9d5a8bf4d67dbfa0`, canonical alias attached. Pre-copy R2 inventory is 21 public / 3 private objects; no legacy migration objects exist yet. Owner must authenticate as active Super Admin and start `/admin/media-migration`; then verify counts/hashes and re-lock both gates. No DB changes or source deletions.

## Cloudflare R2 migration — Edge Function CORS repair (2 December 2026)

- [x] Investigated the reported Edge Function request failure; Supabase logs showed OPTIONS preflight requests but no POST reaching the authenticated function handler.
- [x] Replaced the migration Edge Function's four-header hard-coded CORS allow-list with the SDK-maintained `corsHeaders` export from `@supabase/supabase-js@2/cors`, retaining the explicit allowed-origin security boundary and no-store response policy.
- [x] Source committed to `main`: `405ae64bb3ebbf3790ed172da3818b2f545f2ad4`.
- [x] Supabase Edge Function `create-legacy-media-migration-read` deployed ACTIVE v6 with `verify_jwt=true`; active Super Admin check, rate limits and copy-only guard remain unchanged.
- [ ] Exact-commit GitHub CI result not yet available (status lookup returned no entries).
- [ ] Owner browser retest of source inventory request and count confirmation remains pending; direct assistant OPTIONS probe was blocked by runtime DNS resolution.
- **Safety:** no migration started; no R2 object, database URL/path, Auth/RLS setting or Supabase source object changed. Do not start copying until the fresh manifest loads and expected counts match.


## Phase E — recoverable copy diagnostics after Owner's first 502 batch (2 December 2026)

- [x] Owner-reported first start attempt recorded: 0 copied, 0 already verified, 31 failed, 0 previously completed; each displayed generic HTTP 502.
- [x] Read-only Supabase logs confirm the observed migration authorization and signed-URL creation requests returned HTTP 200. Exact downstream failure stage remains unconfirmed.
- [x] Added stage/error-code/request-reference diagnostics to the Pages migration endpoint, safe server logging, and a catch-all safe error response.
- [x] Added up to five bounded exponential-backoff retries for transient 502/503/504 and explicitly retryable failures; idempotent R2 hash/no-overwrite safeguards retained.
- [x] Added automated regression tests for source-download and R2-write failure diagnostics.
- [ ] Final CI pass for the latest commit.
- [ ] Verify matching production Pages deployment and one authenticated pilot object before full resume.
- [ ] Owner resumes copy; independently reconcile all 1,390 objects, bytes, SHA-256 metadata and public/private separation.
- **No-cutover safety:** no DB URLs/paths changed; no Auth/RLS changes; no Supabase source object deleted. Keep both migration gates enabled only while the approved copy is actively being verified; re-lock after full independent reconciliation.

### Phase E recovery release verification (2 December 2026)

- [x] Final migration recovery code on main: 2689f70878779ab8b6a76f6276be61ecde776bd7.
- [x] GitHub CI run 46762826840 passed for the exact commit (Edge Function checks, TypeScript, automated tests, production build).
- [x] Cloudflare Pages deployment 00d048f5-111a-4880-832b-dddd2b6dff6a succeeded for the exact commit; canonical production alias attached.
- [x] Deployment retains the approved copy flag and both public/private R2 bindings.
- [x] Admin console includes a one-object pilot action, five bounded retries for transient failures, and stage/error/request-reference diagnostics.
- [x] Last independent destination check: zero legacy/supabase- keys in both R2 buckets; no verified source copies yet.
- [ ] Owner runs the one-object pilot; assistant independently verifies that object's destination key, size, SHA-256 and correct visibility.
- [ ] Only after pilot verification, Owner resumes the full 1,390-object copy; assistant verifies complete count/bytes/hash/visibility reconciliation and re-locks both gates.
- **No-cutover safety:** DB URLs/paths unchanged; Auth/RLS untouched; Supabase source objects retained.


## Cloudflare R2 legacy media copy — 502 recovery checkpoint (2 December 2026)

- [x] Record Owner-reported failed object: `Hello Sadiqabad / 156305.jpg`; generic HTTP 502; Cloudflare Ray ID `a635a7134bf0f9ef-MCT`.
- [x] Preserve the prior verified recovery-release evidence: code commit `2689f70878779ab8b6a76f6276be61ecde776bd7`, CI run `46762826840` passed, and Pages deployment `00d048f5-111a-4880-832b-dddd2b6dff6a` succeeded for that exact code commit.
- [ ] Correlate the new Ray ID with Cloudflare Pages/Workers request logs and determine whether the request reached the migration Pages Function.
- [ ] Confirm the actual failure stage/error code; exact root cause remains unknown.
- [ ] After any evidence-based fix, verify CI and the exact production deployment, then repeat a one-object pilot only.
- [ ] Independently verify the pilot object's R2 key, size, SHA-256 and public/private bucket placement.
- [ ] Only after pilot verification, resume and reconcile all 1,390 objects / 74,783,545 source bytes; then lock both migration gates.
- **Safety:** full batch remains paused. Copy-only approval excludes DB URL/path changes, Auth/RLS changes, source deletion and overwrites. Source manifest baseline is historical, not a fresh post-failure inventory.
- Active plan: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`; new-chat instructions: `docs/NEW_CHAT_HANDOFF.md`.


## Cloudflare R2 — Owner stops legacy copy; remaining phases continue (2 December 2026)

- [x] Owner tested Admin → Businesses → Edit on an existing legacy-image business: new Logo and Cover uploads succeeded; the displayed Logo URL used the media.hellosadiqabad.com/business-media/...-logo.webp custom domain. Owner supplied the exact Logo URL in the active handoff. This is evidence for the tested Admin Business Editor path only.
- [x] Owner decision: abandon legacy Supabase Storage copy-data migration in favor of team re-uploading locally retained business images through the Admin editor.
- [x] Closed and verified both legacy-copy execution gates: Pages production LEGACY_MEDIA_MIGRATION_COPY_ENABLED=false; Supabase create-legacy-media-migration-read ACTIVE v7, verify_jwt=true, source-read constant false. Do not run the migration console.
- [ ] Phase E legacy copy is Owner-deferred/abandoned, not complete. No legacy bytes copied (last independently recorded destination inventory had zero migration-tagged objects); no DB URL/path cutover or Supabase source deletion authorized.
- [ ] Audit remaining Phase C–D upload/read/private-preview/approval/cleanup paths against current main: public Add Business, Owner business media/gallery, Authority Profile, Government Jobs/Schemes, SDK Jobs and PWA Service Worker. Reuse accepted D5 Admin Logo/Cover and D6 Admin shared-gallery R2 work.
- [ ] Complete Phase F public-media cache/performance verification without caching private media or authenticated responses.
- [ ] Complete Phase G security, regression, exact-commit CI/deployment and Owner manual acceptance checks.
- Active detailed plan: docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md; new-chat starting point: docs/NEW_CHAT_HANDOFF.md.


## Cloudflare R2 — phase audit and gate-closeout evidence (2 December 2026)

- [x] Pages legacy-copy flag is false in production; exact successful deployment 5eb08f8c-c200-4cb5-bd96-bdb68f80cdc6 for commit 1d01bcd213a7a11f84ad69a7dc8b8920bf10eb6a carries the canonical alias and flag false.
- [x] Supabase legacy source-read Edge Function is ACTIVE v7 with verify_jwt=true and hard-coded read gate false. Its source change is committed on main.
- [x] GitHub CI run 46766939805 passed build and edge-functions jobs (TypeScript, tests, production build, Pages syntax checks and Edge Function typecheck).
- [x] Current new-client upload paths D2–D9 are R2 capability-based and their Owner manual acceptance is recorded in the active plan. The two legacy signed-upload response paths remain for already-open clients; sunset requires separate compatibility review.
- [x] Public R2 custom domain/SSL active; public object writes set one-year immutable Cache-Control; private media writes set private/no-store; private bucket has no custom domain.
- [ ] Owner browser test of R2 response Cache-Control and CF-Cache-Status (repeat request to confirm edge HIT) remains pending. Assistant runtime could not resolve the media hostname for an independent header probe.
- [ ] Smart Tiered Cache remains off; Regional Tiered Cache unavailable on current Free Website plan. No paid Smart Shield/add-on enabled without pricing review and Owner approval.
- Safety: no legacy media bytes copied; no database URL/path cutover; no Supabase source object deletion; no Auth/RLS change.


## Supabase Storage image purge — implementation checkpoint (2 December 2026)

- [x] Owner approved permanent deletion of all image objects from the public \`Hello Sadiqabad\` and private \`hs-pending-business-media\` buckets, plus clearing only matching Supabase image references. This supersedes the earlier no-source-deletion authorization; the abandoned legacy copy-data migration remains abandoned.
- [x] Live pre-purge inventory independently confirmed 1,379 public + 11 private = 1,390 images (74,783,545 bytes), with zero non-image objects.
- [x] Added nullable media-reference fields while preserving Ad and \`business_media_assets\` rows; the generated \`owner_public_profiles.public_photo_url\` is cleared via its base \`photo_url\`.
- [x] Added service-role-only SECURITY DEFINER reference-cleanup RPC. A synthetic nested JSON test preserved external URLs/nulls and removed only this project's Supabase Storage URLs.
- [x] Corrected the existing SECURITY DEFINER plan trigger to recognize the signed service-role JWT claim for trusted backend updates. Existing Owner/Staff checks remain intact; no RLS policy or Auth change.
- [x] Full reference-cleanup RPC passed inside a rollback transaction. Reported 1,102 affected rows/references: 543 business logos, 544 covers, 3 business gallery rows, 1 Ad, 2 Authority photos, 2 News covers, 3 Owner public-profile photos, 3 site-settings JSON rows, 1 legacy media asset. No changes persisted; all 1,390 Supabase images and original references remain at this checkpoint.
- [x] Deployed \`purge-legacy-supabase-media\` v2 with \`verify_jwt=true\`, active Super Admin check, exact bucket allow-list, image-only inventory, fresh fingerprint/count check, exact phrase and Storage API batch deletion. Not yet executed.
- [x] Disabled legacy Supabase signed-upload issuance: \`create-business-media-upload\` v8 and \`create-sdk-job-poster-upload\` v3 now issue R2 capabilities only. \`review-business-media\` v11 now requires JWT and returns 410 for cleared legacy asset references.
- [x] R2 preservation rechecked: public 23 objects / 2,572,634 bytes; private 3 objects / 1,685,589 bytes (2 images + JSON manifest). No R2 objects were changed.
- [x] Verify exact-commit CI and Cloudflare Pages production deployment for the Admin cleanup UI: CI run `46773998876` passed on `a15076437336be1b6181bbc1c9be9e5f4efecc22`; Pages deployment `66771dde-a442-4566-b941-c64c64c6fff0` succeeded.
- [ ] Owner/staff close old tabs, sign out/in, finish any in-progress upload, and wait at least two hours for pre-existing Supabase signed upload tokens to expire.
- [ ] Owner tests one new Admin upload and confirms R2 destination.
- [ ] Owner uses Admin → Supabase Media Cleanup to inspect the fresh inventory and start the approved permanent deletion.
- [ ] Verify both Supabase buckets empty, approved DB media references cleared, R2 object inventory unchanged, and Data Quality Missing Logo reflects businesses with cleared legacy logo references.
- [ ] Disable the one-time purge endpoint after successful verification; Owner manual acceptance remains pending.

Active detailed plan: \`docs/SUPABASE_STORAGE_IMAGE_PURGE_PLAN.md\`. R2 architecture and phase plan: \`docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md\`. Do not restart the legacy copy-data migration or delete any R2 objects.


### Final reference-scan refinement — 2 December 2026

- Database-wide scan found 3 more image URL references in \`submissions.payload.payment_icon_url\`; the cleanup RPC now clears only those embedded URL values while preserving submission rows and all other payload fields. Applied migrations: \`20261201235625\`, \`20261201235728\`.
- Final rollback-only RPC test reports 1,105 affected rows/references. No changes persisted; Supabase Storage still contains all 1,390 images.
- 133 \`audit_logs.details\` rows contain historical URL snapshots. They remain untouched to preserve audit integrity and are excluded from the live-reference-zero acceptance criterion. The owner-profile directory view derives from the base photo field and updates automatically.


## Latest Cloudflare R2 / Supabase media closeout — 2 December 2026

- [x] Owner-confirmed Supabase image purge completed; independent live Storage inventory confirms both approved buckets empty (0 objects / 0 bytes each).
- [x] Independent active-reference scan across 19 media URL/path locations returned zero Supabase Storage matches. Preserve 133 historical `audit_logs.details` URL snapshots unchanged.
- [x] Current Cloudflare R2 inventory: public 23 objects / 2,572,634 bytes; private 5 objects / 2,156,757 bytes. No R2 objects deleted.
- [x] Public image Cache-Control metadata is `public, max-age=31536000, immutable`; private image metadata is `private, no-store, max-age=0`.
- [x] Public custom domain `media.hellosadiqabad.com` remains enabled with ownership/SSL active; private bucket has no custom domain.
- [x] One-time `purge-legacy-supabase-media` Edge Function retired as version 3, JWT verification retained, all inventory/deletion logic removed and endpoint responds with HTTP 410 by implementation.
- [x] Admin cleanup UI changed to read-only completion status; production release awaits CI and exact Pages deployment verification.
- [ ] Owner browser test confirms public image `Cache-Control` and a repeat-request `CF-Cache-Status: HIT`. No cache-hit ratio or speed gain may be claimed before evidence.
- [ ] Final Owner R2 closeout acceptance pending.
- **Preserve:** Phase E legacy copy-data migration remains abandoned; Supabase Auth/Postgres/RLS and bucket definitions remain untouched; 133 audit snapshots remain; all R2 objects remain.

### Endpoint retirement release verification — 2 December 2026

- [x] Latest documentation/source commit `c754b26a80fc0267c5db3c1546bf783733823a0b` was built and deployed successfully by Cloudflare Pages deployment `8cc025a4-fe7c-4520-ab36-edf53e692dd1`; the canonical `https://hellosadiqabad.com` alias is attached.
- [x] That exact Pages deployment reports successful queued, initialize, clone, build and deploy stages.
- [x] Supabase purge Edge Function version 3 is ACTIVE with `verify_jwt=true`; deployed source is the permanent HTTP 410 handler with no destructive code.
- [ ] GitHub Actions workflow-run/status lookup returned no run/status records for the new code/documentation commits, so CI is not independently marked passed. Pages build/deploy success is recorded separately and is not substituted for the automated test suite.
- [ ] Owner browser cache test and final manual R2 acceptance remain pending.

- [x] Updated fallback Advertise & Plans copy so WhatsApp is no longer described as a paid-only feature; live /advertise page was checked and contains no outdated WhatsApp upsell.



## Admin Business image upload reliability — 3 December 2026

- [x] Production logs identified HTTP 429 from `create-admin-business-media-upload`: the dedicated 120/hour user limit was exceeded during legitimate Admin media maintenance; the same counter included upload and delete operations.
- [x] Raised only this function's bounded limits to 600/hour per IP and 480/hour per Admin user. Authentication, role/permission checks, WebP compression, 8 MB cap, and single-use R2 capabilities remain unchanged.
- [x] Supabase Edge Function ACTIVE v2 deployed with JWT verification enabled.
- [x] GitHub CI run `47105376244` passed `build` and `edge-functions`; Cloudflare Pages deployment `112bed96-37de-4070-9582-d326b5008f3f` succeeded for source commit `53aa2fb2ce1442666c491ca42f03fdc888af3ba2`. Supabase Edge Function ACTIVE v2, `verify_jwt=true`.
- [ ] Owner manual upload acceptance pending.


## Public cache-first route checkpoint — 4 December 2026

- [x] Owner manually confirmed all Business Profile canonical URL, legacy URL redirect, profile content and related-listing tests passed.
- [x] Business Profile renders saved public IndexedDB profile/related rows first, then revalidates the published business from Supabase.
- [x] Category Detail renders saved public categories, areas and filtered business rows first, then revalidates using existing public Supabase reads.
- [x] Visible stale-data notice identifies when a saved public snapshot is being displayed or the browser is offline.
- [x] Partial business refresh is restricted to already-cached public rows with unchanged media URLs. New/changed images wait for the full offline download.
- [x] Server-confirmed unpublished businesses are removed from the local public snapshot; network errors preserve the previous saved copy.
- [x] Snapshot writes are serialized so concurrent profile and taxonomy refreshes cannot overwrite one another. Partial refreshes preserve the full-package timestamp/version.
- [x] Added automated storage coverage for partial refresh, changed-media protection, concurrent mutations and local unpublish eviction.
- [ ] Exact-commit GitHub CI result not yet available in the connected workflow lookup.
- [ ] Exact-commit Cloudflare Pages deployment and canonical alias verification remain pending at this checkpoint.
- [x] Owner confirmed Business Profile and Category Detail cache-first manual tests passed on 4 December 2026.
- [ ] Full-package automatic refresh, remaining public routes, storage quota, interrupted refresh, stale worker/open-tab and physical-device testing remain open.
- **Safety:** no database schema/RLS/Auth, business records, private data, R2 objects, Service Worker cache policy or Cloudflare configuration changed.

- [x] Follow-up safety refinement serializes user-initiated offline snapshot removal with partial/full refresh operations; regression test ensures a cleared package cannot be resurrected by an overlapping refresh.
- [x] GitHub CI run `47208985396` passed for deployed main commit `c4c8dd4e9ef26de61d46fbd7fb20aef4c4e9f5ba` (Edge Function checks, dependency audit gate, TypeScript, automated tests and production build).
- [x] Cloudflare Pages production deployment `df7aa298-46ef-4df1-92bf-fdce487203fe` succeeded for exact main commit `c4c8dd4e9ef26de61d46fbd7fb20aef4c4e9f5ba`; canonical alias confirmed.


### Area Detail cache-first route slice — 4 December 2026

- [x] Owner manually confirmed Business Profile and Category Detail cache-first tests passed.
- [x] Area Detail now displays saved public area metadata, category selector and matching business results before live revalidation.
- [x] Cached area image mappings are reused from the same IndexedDB snapshot. Saved data remains visibly marked stale until successful online refresh.
- [x] If a route's area slug is not present in the saved package, cached zero-results are not presented as definitive; the route relies on the live source/error state.
- [x] GitHub CI run `47213016434` passed for code commit `95878ffc1c1a5dfddb8c2344f7226132dfd2bd78` (TypeScript, automated tests, production build, dependency audit gate and Edge Function checks).
- [x] Owner confirmed Area Detail manual acceptance passed on 4 December 2026. Latest automatic-refresh release Pages verification remains pending.
- [ ] Remaining: extend cache-first to other public routes; complete automatic-refresh owner acceptance, interrupted/quota/stale-tab/worker and physical-device tests.
- **Safety:** reuses existing IndexedDB and anonymous-public read paths; no schema/RLS/Auth, private data, R2 objects, or Cloudflare configuration changed.

 
### Automatic full-package refresh — implementation checkpoint (4 December 2026)

- [x] Extracted the existing full public-package downloader into a shared service so manual Offline Data downloads and automatic refresh use the same validation, public-data allowlist, image collection and atomic IndexedDB activation path.
- [x] Public AppShell now checks the saved package's public content version on initial public-page load, reconnect, tab visibility return and the existing five-minute interval.
- [x] When an existing saved package is stale, the app automatically starts the full refresh and displays the existing persistent progress/cancel indicator. No package is automatically created on a first visit without a saved package.
- [x] Automatic refresh is excluded from Admin and Owner portal routes. It downloads only the same anonymous/public snapshot; no private Owner/Admin/customer/order/payment/evidence data or offline submissions are introduced.
- [x] Reconnect forces a fresh version check and allows a retry after a prior interrupted/failed attempt. Periodic checks apply a retry cooldown to avoid repeatedly consuming bandwidth/storage after a quota or network failure.
- [x] Concurrent app-shell triggers share one automatic refresh; the existing download controller prevents collision with a user-started download.
- [x] The existing downloader validates that the public content version is unchanged across the download and saves through the existing atomic snapshot-generation mechanism. Fetch, validation, cancellation or IndexedDB quota/save failures leave the previous active snapshot intact.
- [x] Area Detail owner manual acceptance: user confirmed all tests passed on 4 December 2026.
- [ ] Latest-commit GitHub CI, exact Cloudflare Pages deployment/canonical alias, and production behavior verification remain pending at this checkpoint.
- [ ] Owner manual acceptance for automatic refresh remains pending: changed public content, reconnect, background progress/cancel, interrupted refresh and quota-failure preservation.
- [x] No database schema/migrations/RLS/Auth, business records, R2 objects, Service Worker cache policy or Cloudflare configuration changed.


### Automatic full-package refresh — owner acceptance (4 December 2026)

- [x] User confirmed all automatic-refresh manual tests passed: changed public content, reconnect, background progress/cancel, interrupted refresh and quota-failure preservation.
- [x] GitHub CI run `47215360602` passed for main commit `ce70cb5b90bde07fe15e394d9562c208abd9df6a`.
- [ ] Cloudflare Pages deployment for the automatic-refresh code and production behavior verification remain pending; keep release status separate from owner manual acceptance.

### Categories cache-first route slice — implementation checkpoint (4 December 2026)

- [x] Categories page now renders the saved public IndexedDB snapshot before live revalidation and displays a visible stale-data notice.
- [x] Cached listing counts use only the saved published business category IDs/tags and share the same parent/child count builder as online data.
- [x] Successful online refresh updates the existing cached taxonomy; transient refresh failure preserves the last saved public categories.
- [x] GitHub CI run `47220129923` passed for code commit `c48bbd735e5d5acc78e8c862310b2a071af2271b`.
- [ ] Exact-commit Pages deployment/canonical alias and production behavior verification pending.
- [ ] Owner manual acceptance for Categories cache-first behavior pending.
- **Safety:** no schema/RLS/Auth, private data, business records, R2 objects or Cloudflare configuration changed.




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
- [x] Owner manually confirmed all four initial monthly-pricing/cleanup tests passed on 4 December 2026.
- [x] Yearly Owner billing selection, 40/30/30 installment schedule, 7-day/due-day/grace-final-day reminders and 10-day grace/default are implemented. Controlled rollback-only yearly lifecycle tests passed.
- [x] Free six-month expiry reminders, 7-day grace, safe suspension and deduplicated Owner/Admin notifications are implemented. Controlled rollback-only tests passed for 10/7/3/1 reminders, grace and suspension with data retained.
- [x] Owner manually confirmed all six Plan & Payment comparison/monthly-yearly selection tests passed on 4 December 2026.
- [x] Admin-configured monthly schedule backend and Admin Finance configuration UI implemented: initial recorded receipt is preserved as paid row; remaining balance is split into 2–12 equal monthly installments with first future due date selected by Super Admin and final paisa remainder. Same-day/past dates are rejected.
- [x] Owner My Payments exposes monthly schedules read-only through the existing Owner-scoped payment-history RPC. Private installment table remains deny-all to direct clients.
- [x] Migrations 20261204111323, 20261204111856 and 20261204112358 applied. Live cron verified: yearly reminders 02:05 PKT and monthly reminders 02:10 PKT; Free expiry remains 02:00 PKT.
- [x] GitHub CI `47324920583` and exact Cloudflare Pages deployment `3a7f3bc3-3501-4ea5-ae0e-bc02c912766e` passed for commit `23832982ad92417d1d87df77e86645aa012da3e2`; canonical alias confirmed. Production browser behavior has not been independently tested.
- [x] Rollback-only monthly schedule/reminder/payment-reconciliation tests passed; post-rollback live counts are zero for assignments, receipts, installments, test businesses and test notifications.
- [ ] Admin/Owner manual acceptance of monthly installment UI pending. Live Finance ledger was empty; do not use real businesses or fabricated payments for testing.

**Important:** Do not describe Phase 4 as complete. Monthly pricing, yearly plan comparison and yearly selection UI are manually accepted; yearly billing and Free lifecycle automation are implemented and rollback-tested. Admin/Owner monthly schedule UI acceptance and final Phase 4 regression remain active.


### Phase 4 Free lifecycle automation — 4 December 2026

- [x] Added protected `businesses.free_plan_started_at`; existing 561 published Free listings were anchored to their verified/backfilled `published_at` timestamps. New Free publications initialize the clock automatically. Paid expiry begins a fresh Free clock at downgrade, preserving publication on Free entitlements.
- [x] Extended the existing daily `hello-sadiqabad-expire-plans` cron function (02:00 PKT) to generate deduplicated Owner + Super Admin notifications at 10/7/3/1 days before Free expiry.
- [x] After six calendar months plus seven full grace days, the same scheduled job changes an expired Free listing from published to suspended. Business, Owner, media and dependent operational data are retained.
- [x] Added private RLS-protected `private.plan_lifecycle_events` for per-business event deduplication; no anon/authenticated access is granted.
- [x] Live verification: 561 published Free listings have a Free clock; zero published Free listings lack a clock; existing cron job remains active at `0 21 * * *` UTC.
- [x] Controlled rollback-only tests passed for yearly reminder delivery/deduplication, 10-day grace/default and Free 10/7/3/1 reminders, seven-day grace and safe suspension. All temporary fixture records were rolled back; zero leftovers verified.
- [x] Yearly billing selection and 40/30/30 installment schedule, due reminders and 10-day grace/default are implemented. Admin-configured monthly installment backend/UI is also implemented and deployed; its manual UI acceptance remains pending.
- [x] Final application main commit `4cfb300707470bf1e8659045cd8e7d1923fd30bc` passed CI `47320622513`; Pages deployment `2f76f793-ea5d-48f5-b6f7-f707ac4902ec` succeeded with canonical alias. Owner manual acceptance of the new UI remains pending.



## Phase 6 — Guest Checkout & Manual Payment Proof (Owner-approved 4 December 2026)

- [x] Owner approved Phase 6 and 180-day private payment evidence retention.
- [x] Increment 1 — Owner-configurable Bank Transfer/JazzCash/Easypaisa/COD settings, COD delivery fee/minimum/service areas, ownership checks and audit. Migration 20261204185326 applied; CI 47402274153 passed; Pages deployment 6dc6adc5-6fca-4e22-a3a1-32beb06f25cd succeeded.
- [x] Increment 2 — private order/item tables, server-authoritative order transaction, immutable price/name snapshots, business-scoped idempotency, guest-token hash, HMAC rate limits, single-business cart, Product Detail Add to Cart and /cart checkout UI. Customer order creation remains launch-locked.
- [x] Increment 3 — mandatory transaction reference + compressed WebP screenshot, private R2 order-bound capability, confirmation, Owner-only proof preview and Verify/Reject, audit events and 180-day retention cleanup. store-payment-proof v5 and cleanup-expired-store-payment-evidence v1 ACTIVE; cron job 9 daily 02:00 UTC.
- [x] Increment 4 — Owner-scoped order list/detail, Verify/Reject, fulfilment and COD cash-received RPCs; Super Admin read-only order inspection and proof preview. Owner Portal Store Orders and Admin Finance → Store Orders interfaces are deployed.
- [x] Latest application UI commit 0c4f3a8a1fd590d2c340d21652297ccbd5662119; CI 47415132009 passed TypeScript, 272 + 69 automated tests, dependency gate, Edge Function type-check and production build. Exact-commit Cloudflare Pages deployment 65c93cf9-ac80-4c56-811b-718179271092 succeeded with canonical alias.
- [x] Rollback-only Owner/Admin SQL workflow tests passed for Owner list/detail, cross-Owner isolation, Verify/Reject, manual payment fulfilment gates, 180-day retention, COD cash receipt and Super Admin read-only list/detail.
- [x] Private order/item/evidence tables have RLS and no anon/authenticated direct SELECT/INSERT/UPDATE. Owner RPCs authenticated-only; Admin inspection RPCs service_role-only.
- [x] Phase 6 migration source/ledger reconciliation: all ten live Phase 6 entries match repository SQL byte-for-byte and now have their exact live version prefixes. The two identical Owner/Admin ledger entries are separately represented. No historical migration was replayed. Existing baseline differences outside Phase 6 were deliberately left untouched.
- [x] Forward-only phone fix applied: migration 20261205045226_phase6_fix_guest_order_phone_regex updates only private.create_guest_store_order to use '^[+]923[0-9]{9}$'. The table CHECK constraint and existing RPC privileges remain unchanged.
- [x] Guest-order rollback-only test matrix passed after the live fix: valid Pakistani phone, server-side product/variant prices, price snapshots, idempotency/replay, changed-payload conflict, disabled payment method, malformed phone, unknown product, invalid/missing variant, duplicate lines, COD minimum, configured/unconfigured COD area, delivery fee and unpaid initial payment states. All fixtures rolled back.
- [x] Synthetic Auth users, businesses, orders, order items and payment evidence counts verified zero after rollback.
- [x] create-guest-store-order Edge Function remains ACTIVE version 5 with STORE_CHECKOUT_LAUNCH_ENABLED=false; live POST smoke test returned HTTP 503 'Guest checkout is not open yet.' before creating an order. StoreCart frontend launch lock is also false.
- [x] Database-only proof lifecycle rollback test passed: upload initiation, guest-token binding, simulated consumed private capability, confirmation/replay, Owner Verify, fulfilment, 180-day retention and cleanup metadata deletion. Synthetic data rolled back; no real R2 object was created.
- [x] CI media API unit tests passed for capability-scoped upload, MIME/signature checks, private reads and scoped object operations (CI run 47481208157).
- [ ] Live R2 image upload/inspection, browser WebP compression, Owner/Admin preview, actual R2 deletion/retry and full end-to-end capability replay remain pending.
- [ ] Verify authenticated Owner/Admin production journeys. Owner/Public manual acceptance remains pending.
- [x] GitHub Actions CI run 47481461228 passed for exact main commit 7f4adf379eddd1e4ec4ab2694b5e45b27f5bcec5: dependency audit gate, TypeScript, 272 + 69 automated tests, production build and Edge Function type-check.
- [x] Cloudflare Pages deployment e17271de-3f09-4c45-823b-8c1edbfaf15a succeeded for exact main commit 7f4adf379eddd1e4ec4ab2694b5e45b27f5bcec5 with canonical alias https://hellosadiqabad.com. Earlier phone-fix source commit deployment ebc9f45d-eb12-40bf-b000-c9fbeefd4d8d also succeeded.
- Supabase issue review (5 December): leaked-password protection disabled, 19 authenticated SECURITY DEFINER findings, one duplicate index on public.offers, six multiple-permissive-policy findings. New private order/evidence tables and Admin inspection RPCs were not flagged. Do not change unrelated findings in this Phase 6 task.
- Launch safety: Phase 6 is NOT complete. Keep frontend checkout and server create-guest-store-order launch locks closed until proof-flow tests, security/endpoint verification and Owner manual acceptance pass. Phase 7 inventory/accounting and automatic payment gateways remain out of scope.


### Phase 6 — Live R2 bucket smoke-test checkpoint (5 December 2026)
- [x] Read-only Cloudflare account inspection confirmed the existing private bucket `sadiqabad-media-private`, APAC/Standard storage, disabled `r2.dev` public endpoint and no custom domains.
- [x] Direct R2 API smoke test used a unique synthetic 64-byte WebP object outside the payment-proof namespace. Upload, object listing metadata, readback WebP signature and deletion all passed; follow-up GET returned 404. No pre-existing production object was modified.
- [ ] This is bucket-level CRUD verification only, not the app's capability-scoped Pages upload/private-read/payment-proof workflow. Browser compression, Owner/Admin preview, app-level deletion and cleanup retry/backoff remain pending.
- [ ] Checkout remains locked pending full end-to-end and Owner acceptance.

- [x] Production Pages `/api/media/health` returned HTTP 200 (`storage=ready`, `authorization=ready`), confirming the live media Worker has both R2 bindings and the expected Supabase publishable-key configuration. This is a readiness check, not an upload/preview/delete workflow test.
- [x] Latest documentation commit `2e6f56597f3296217f504c9d00dd231cff6f91c5` passed CI run `47509034200` and exact-commit Pages deployment `24414ee2-61f3-49b6-80ce-37f8c7b85755` succeeded with canonical alias.


### Phase 6 — production media authorization checks (5 December 2026)
- [x] Production media endpoints deny requests without capabilities: upload, private read and ops all returned HTTP 401; no token/object was created.
- [x] Deployed Supabase Edge Function source for `store-payment-proof` v5, `cleanup-expired-store-payment-evidence` v1 and `consume-r2-media-capability` v1 exactly matches GitHub `main`.
- [ ] Valid single-use capability upload/consume, payment-proof confirmation, Owner/Admin browser preview and actual cleanup retry/backoff remain unverified. Checkout remains locked.
- [x] CI `47509134106` passed and Pages deployment `84f9eec2-91e8-48fd-83b9-8a944e549bd4` succeeded for exact main commit `d3ce444bee8f6cf8a7dbec1046eee6d040f8488b`.


### Phase 6 — live capability-scoped private R2 operations (5 December 2026)
- [x] Production Pages `/api/media/ops` consumed a synthetic one-time `inspect_private` capability and verified the real 64-byte WebP object metadata (key, size, MIME, ETag).
- [x] Reusing the consumed inspect capability returned HTTP 404; one-time capability enforcement was confirmed end-to-end through the deployed Supabase consumer.
- [x] Production `/api/media/private` consumed a `read_private` capability and served the object with HTTP 200, `image/webp`, 64-byte content length and private/no-store cache headers.
- [x] Production `/api/media/ops` consumed a separate `delete_private` capability and deleted the R2 object. R2 GET returned 404 afterward.
- [x] Removed all synthetic capability rows; count zero. The verification R2 prefix is empty. No customer/order/business/Owner data was created or changed.
- [ ] Capability-scoped binary upload, guest payment-proof create/confirm, authenticated Owner/Admin preview, retention cleanup Edge Function failure/retry/backoff, and browser WebP compression remain pending. Keep checkout locked.


### Phase 6 — image compression and media upload regression tests (5 December 2026)
- [x] Added five deterministic mocked-browser tests for payment-proof compression: WebP re-encoding/downscale, strictly-smaller output enforcement, unsupported/oversized input rejection, unavailable canvas context and unavailable image bitmap API; bitmap is closed on success/failure.
- [x] Added five media upload endpoint rejection tests: content-length mismatch before capability use, existing-object overwrite protection, expected-size mismatch, missing R2 binding fail-closed and oversized body before capability use.
- [x] CI run `47511331699` passed for exact commit `7c1309d0d80654e35a84e44ba38f00abf8e02b4e`; exact Pages deployment `e1c17466-b5d2-4376-b9fd-b7bb9b2ed9d2` succeeded with canonical alias.
- [ ] Production raw-binary upload via a valid one-time capability remains unverified because available request tools cannot send the required raw binary body to the public Pages endpoint. Do not add a production test bypass. Guest proof create/confirm, Owner/Admin preview, actual cleanup retry/backoff and real browser testing remain pending. Checkout stays locked.

## Phase 6 — verification deferral and cleanup retry review — 5 December 2026

- [x] Owner-directed decision recorded: defer live binary WebP upload verification for now; it is not marked passed and no security bypass is permitted.
- [x] Read-only production inspection confirmed the evidence cleanup cron is active at 02:00 UTC; latest pg_cron run record is succeeded (request scheduling only, not proof of R2 deletion).
- [x] Read-only SQL evaluated retry-backoff values: 2, 4, 8, 16, then 24-hour maximum.
- [ ] Actual R2 deletion failure/retry integration, authenticated Owner/Admin browser journeys, and Owner manual acceptance remain pending. Checkout remains locked.
- Active plan: `docs/PHASE_6_GUEST_CHECKOUT_MANUAL_PAYMENT_PROOF_PLAN.md`.

- Documentation commits: feature-plan `a37b9a9934aefe0d314d1d174d84b80c80432585`, handoff `34625867fb21b6c9eb11f52b2b5c237c6f154e90`, roadmap `1bd5655e4efe2b7df9af8f66753296137ef4a6ac`. Latest docs commit CI run `47513287780` passed both build and Edge Functions jobs; exact-commit Pages deployment `6a1976fa-0412-4c4d-afdc-4945977ecb33` succeeded with canonical alias.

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


### Phase 6 — temporary Super Admin private upload harness — 5 December 2026
- [x] Added temporary Super Admin-only browser test screen using the existing production WebP compressor and private R2 capability upload/inspect/delete endpoints.
- [x] Server-side issuance and cleanup are restricted to an active Super Admin and the caller's own `phase6-upload-test/{user_id}/{uuid}.webp` key prefix. No business, order, customer or Owner records are used.
- [ ] CI, deployment and exact production behavior verification pending.
- [ ] Owner browser test pending. Remove the temporary screen/action after the Owner confirms a successful upload/verify/delete run. Checkout remains locked.


### Phase 6 — temporary private upload harness CI/deployment — 5 December 2026
- [x] CI run `47555595965` passed on `4e4001a15a2e8de18c378148fa7b89624981b98d` (TypeScript, automated tests, production build, Edge Function type-check).
- [x] Supabase Admin site-media function ACTIVE v3, JWT verification on; deployed entrypoint and test-key helper match main.
- [x] Pages deployment `65f7582d-d6a3-49fd-ac5e-e9a38a434271` succeeded for the exact commit and canonical domain alias.
- [x] Guest checkout frontend and server launch flags remain false.
- [ ] Owner must manually run the temporary Super Admin upload/verify/delete test. Remove temporary UI/action after confirmed PASS; keep checkout locked until all other Phase 6 acceptance gates are complete.


### Phase 6 — temporary upload browser acceptance and harness retirement — 5 December 2026
- [x] Owner screenshot and explicit confirmation accepted: WebP re-encode/compression, valid production one-time capability binary upload, private R2 metadata verification and temporary object deletion passed in the Super Admin browser. Observed compression: 2,496.6 KB original → 71.0 KB WebP.
- [x] Temporary upload test screen, navigation/route, test-only server actions, helper and isolated tests removed after acceptance. Original Admin site-media upload path retained.
- [ ] Verify retirement CI, exact production deployment and deployed Edge Function source. Checkout remains locked until remaining Phase 6 order/proof/cleanup gates pass.


### Phase 6 — upload harness retirement verified — 5 December 2026
- [x] CI run `47556209536` passed for `fb5ae727e53195109e1684c103412bba5fecc7bc` (TypeScript, automated tests, production build, Pages Function syntax and Edge Function type-check).
- [x] Exact-commit Pages deployment `042489ad-709d-41e1-9f9e-01d86316c0b2` succeeded with canonical alias.
- [x] Supabase Admin media function ACTIVE v4, JWT verification enabled, deployed source exactly matches main and has no Phase 6 test-only action.
- [x] Temporary upload harness removed; regular Admin image upload remains.
- [ ] Remaining Phase 6 gates: synthetic guest order/proof integration rehearsal, authenticated Owner/Admin order/proof browser journey, and actual R2 cleanup worker failure/retry verification. Checkout stays locked.


### Phase 6 — deployed cleanup worker real R2 success path — 5 December 2026
- [x] Synthetic-only draft business/order/evidence fixture and 64-byte private R2 WebP object were created for the test. No real business/customer data was used.
- [x] Invoked the deployed cleanup Edge Function using the same Vault-token-authenticated pg_net path as cron. HTTP 200 response: one claimed, one deleted, zero retries.
- [x] Confirmed the exact R2 object now returns 404. Removed synthetic evidence/order/business and test capability; all fixture counts are zero.
- [x] Cleanup function ACTIVE v1; deployed source matches main. Daily 02:00 UTC cron remains active.
- [ ] Actual worker R2 failure/retry injection remains unverified. Database retry scheduling/reclaim was separately rollback-tested.
- [ ] Authenticated Owner proof preview/review and Admin read-only browser journey remain pending. Checkout stays locked.


### Phase 6 — Test Business Awais Owner/Admin acceptance fixture — 6 December 2026
- [x] Owner authorized use of the existing Test Business Awais and its active Owner account for isolated acceptance. Business/listing/plan/ownership and Owner account unchanged.
- [x] Added one inactive, soft-deleted synthetic product FK fixture, two clearly labelled synthetic bank-transfer orders and item snapshots, and two private R2 WebP proof images (58 bytes each) with submitted evidence metadata.
- [ ] Owner must test private screenshot preview, Verify/Reject, and fulfilment transitions in Owner Portal → Store Orders.
- [ ] Super Admin must inspect both orders/proofs in Admin → Finance → Store Orders (Read-only) and confirm no write controls.
- [ ] After acceptance, remove only exact test fixtures and R2 objects and verify zero leftovers. Checkout remains locked; this setup does not represent guest checkout/upload end-to-end acceptance.


### Phase 6 — private proof preview method correction — 6 December 2026
- [x] Diagnosed screenshot-preview failure from Owner's Admin screenshot: client helper sent GET, while Pages private media route intentionally serves capability-scoped reads only via POST (GET returns 401).
- [x] Corrected shared Owner/Admin preview helper to POST with the same single-use capability header; added automated success-contract and non-success rejection tests.
- [ ] Exact-commit CI/Pages deployment and Owner/Admin browser re-test pending. No security permissions or R2 visibility changed. Checkout remains locked.


## Owner Dashboard Business Management Center increment 2 — 6 December 2026

- [x] Add Today/7D/30D/90D periods with collected Sales, Orders, Expenses, Profile Views, Calls, WhatsApp, Directions, Shares and Total Interactions. Today values are displayed separately.
- [x] Collected Sales counts only Verified/Cash Received orders by paid_at; Orders count by created_at; Expenses count by PKT expense_date. Cash Due and pending/rejected proofs are excluded from collected sales.
- [x] Add responsive sales-vs-expenses chart, financial CSV report, Active Customers card and quick actions.
- [x] Add private Customer CRUD and Expenses CRUD; all deletes are soft archives.
- [x] Add Owner manual cash-order create/edit/archive using server-authoritative product prices. Only owner_manual orders can be edited/archived; guest orders remain customer-submitted and protected. Cash receipt is blocked until fulfilment completes.
- [x] Six live migrations recorded in the Owner Dashboard plan; rollback-only Owner tests passed for CRUD, pricing, lifecycle, cash guard, guest-order protection and cross-business denial.
- [x] Exact-main CI passed (run 47576794657) and Cloudflare Pages production deployment succeeded for commit 1b214573ef1cf22b3cbf5030c5c3924a05e123d5 (deployment 5953a6c5-7a10-4294-8582-9f9ec585cd1e; canonical alias attached).
- [ ] Owner manual acceptance on desktop/tablet/mobile.
- Active plan: docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md.
- Guest checkout launch remains locked; no plans/subscriptions activated.

### Public cache and expired-session resilience — 6 December 2026

- [x] Public Supabase reads used by directory search, homepage, taxonomy, site settings, ads, offline public-data download and SDK Jobs now use a dedicated anonymous client with no persisted Auth session; authenticated Owner/Admin requests retain the existing session-bound client.
- [x] Homepage now retains successful sections when one optional public data request fails instead of blanking all content.
- [x] Cloudflare Pages no-store headers added for SPA entry, Service Worker and precache manifest; fingerprinted assets retain immutable caching.
- [x] Service Worker update checks bypass HTTP cache and run on focus/visibility/reconnect; no automatic visitor reload or private-data caching was introduced.
- [x] CI run 47640016600 passed and exact-commit Pages deployment 42cef916-468d-4e04-9141-5ad6bce25a5f succeeded for c1e43e668279962d77edc04356a86ecebea9f073.
- [ ] Owner browser acceptance for homepage, Search, SDK Jobs and deployment cache refresh pending; do not mark this issue fully resolved until confirmed.
- [ ] Authenticated Owner/Admin, mobile and installed-PWA regression acceptance pending.

### Phase 6 cleanup worker deployed failure/retry integration — 6 December 2026

- [x] Controlled synthetic-only production integration test passed: deployed worker's exact QA record received a controlled media endpoint 503, transitioned to `delete_retry`, then was reclaimed and successfully deleted from private R2 through the normal one-time capability path.
- [x] First invocation: HTTP 200, claimed 1, deleted 0, retry scheduled 1. Second invocation after moving only the exact QA fixture's retry time forward: HTTP 200, claimed 1, deleted 1, retry scheduled 0.
- [x] Removed exact synthetic order/customer/evidence and private R2 object. Verified all exact QA rows, temporary helper functions and R2 prefix are empty; retained the system audit event.
- [x] Temporary QA worker/media failure injection removed. Cleanup Edge Function ACTIVE v4 restored to normal queue-only behavior. Temporary database RPC removed by forward-only migration `20261206110350`.
- [x] Final cleanup code CI run `47641764233` passed and exact-commit Pages deployment `6e264ab6-72c5-487a-9aba-75215c15c414` succeeded for `4990994d0ba750ef7ff8805cab356069543884f9`.
- [ ] Guest checkout stays locked pending final Phase 6 launch-gate review and explicit owner launch approval.

### Public cache/session reliability — Owner acceptance — 6 December 2026

- [x] Owner confirmed all manual tests passed for Homepage, Search and SDK Jobs on the previously affected browser. This closes public-route browser acceptance for the expired-session/cache fix.
- [x] CI run `47640016600` passed for `c1e43e668279962d77edc04356a86ecebea9f073`; exact Pages deployment `42cef916-468d-4e04-9141-5ad6bce25a5f` succeeded.
- [ ] Do not infer Owner/Admin authenticated portal or installed PWA/mobile acceptance from the public-route confirmation.

## Phase 6 final gate audit — 6 December 2026

- [x] Owner confirmed Homepage, Search and SDK Jobs browser tests passed on the previously affected browser without clearing cache first.
- [x] Owner Orders desktop/mobile workflow and Admin read-only regression accepted; exact synthetic fixtures, product, capabilities and private R2 objects cleaned. Live follow-up checks found zero QA order/evidence/item rows and zero active media capabilities.
- [x] Deployed cleanup worker failure/retry integration passed; temporary failure injection and QA RPC removed. Cleanup Edge Function ACTIVE v4 matches main; daily 02:00 UTC cron active; evidence queue empty.
- [x] Current deployed Edge Functions match GitHub main: guest order v5, payment proof v5, cleanup v4. Both frontend and server checkout locks remain false. Live create-order smoke returned HTTP 503 `Guest checkout is not open yet.` and created no order.
- [x] Latest docs commit `bd800a24ce28e408c5ca6aa9b185f672b12c296c`: CI run `47657511655` passed all jobs; exact Pages deployment `15a24b53-dcd2-4e35-b051-f5d2e5a096e3` succeeded with canonical alias.
- [x] The live synthetic guest-facing journey covering guest order creation, guest-token-bound payment-proof initiation, compressed WebP upload, proof confirmation/replay protection and Owner review passed; exact QA data and R2 object were cleaned (see current Phase 6 checkpoint at the top).
- [ ] Keep checkout closed and subscriptions inactive until that journey passes and the Owner separately gives explicit production-launch approval.

## 2026-12-06 Phase 6 update — controlled QA harness
- [x] Anonymous RLS test confirms the inactive product and disabled payment method are not publicly visible; QA RPC execute privileges are service_role-only.
- [x] Added four Phase 6 QA source-level regression tests; CI run `47681469111` passed TypeScript, Edge Function type-check, automated tests and production build for commit `5f6ef5de97f9f78083a3b96c9a5cb8ee453c7e1b`.
- [x] Cloudflare Pages production deployment `b9533d6f-ba7e-4341-a5a7-6c29ec16def6` succeeded for that exact commit.

- [x] Added a Super Admin-only Phase 6 QA screen at `/admin/phase6-qa`; public checkout frontend/server locks remain closed.
- [x] Added an inactive synthetic product and disabled fake bank-transfer method for Test Business Awais. The server-side QA RPC enables these only within its transaction while calling the existing guest-order RPC; public RLS visibility is not widened.
- [x] Rollback-only database exercise created a synthetic order result and proved product/payment settings were restored; rollback left zero QA orders/evidence.
- [x] Added the Super Admin-authenticated QA branch to `create-guest-store-order`; deployed ACTIVE v6 and confirmed deployed source matches main.
- [x] CI run `47681469111` passed for code commit `5f6ef5de97f9f78083a3b96c9a5cb8ee453c7e1b`.
- [x] Cloudflare Pages production deployment succeeded for that exact commit.
- [x] User-run browser test: synthetic order, WebP compression/upload, proof confirmation and replay protection passed.
- [x] Owner manual test: private proof preview, payment verification and fulfilment completion passed.
- [x] Existing cleanup worker deleted the exact QA R2 object; exact QA DB rows/fixtures and temporary QA code/RPCs were removed.
- [x] Zero QA DB/R2/capability/RPC leftovers verified; checkout launch locks remain closed.


## Owner Business Management System — full approved scope

Detailed feature-by-feature checklist and architecture: `docs/OWNER_BUSINESS_MANAGEMENT_SYSTEM_MASTER_PLAN.md`.

- [x] Owner approved the complete connected Business Management System requirements: Overview, Orders, Inventory, Customers/CRM, Hisab Kitab, Reports, Alerts/Reminders, Settings, connected workflows, responsive desktop/mobile UI, security and future ERP capabilities. Existing Owner Dashboard/Customer Book/Expenses/manual Orders/Store Orders are foundations to extend.
- [x] Phase sequence, dependencies, entitlement boundaries, accounting/stock invariants, acceptance gates and unresolved policy checkpoints documented in the master plan.
- [ ] Phase 1 — unified Business Management Center foundation, navigation, selected-business context, common permissions/entitlements, activity/alerts/search contracts and responsive states.
- [~] Phase 2 — Store Orders KPIs and advanced server-side filters implemented; existing detail/timeline/private proof extended with Owner-only append-only internal notes. Customer instructions, reasoned lifecycle actions, partial fulfilment, invoices, exports, bulk actions and reminders remain pending.
- [ ] Phase 3 — Premium inventory ledger, variant stock, reservation, dispatch deduction, stock alerts and overselling protection.
- [ ] Phase 4 — suppliers, purchasing, receiving, payables, warehouses, transfers and barcode scanning.
- [ ] Phase 5 — advanced CRM, customer history/segments, follow-ups, loyalty and consent controls.
- [ ] Phase 6 — central accounting, cashbook/bankbook, receivables/payables, COGS, P&L, cash flow and double-entry reports.
- [ ] Phase 7 — returns, exchanges, refund approval/payout and linked stock/accounting reversals.
- [ ] Phase 8 — connected automation, global search, alerts and comprehensive reports/analytics.
- [ ] Phase 9 — POS, quotations, purchase planning, staff roles, multi-branch and read-only AI insights.
- [ ] Phase 10 — integrated security/regression, production rollout, Owner desktop/mobile acceptance and ongoing SEO.
- [ ] No phase is marked implemented/accepted until evidence exists. Automated checks run with every implementation phase; integrated Owner manual acceptance follows system build. Guest checkout remains separately locked.

- [x] Phase 1 increment 1: regrouped the existing 20 Owner navigation destinations into five labelled desktop/mobile sections; added regression coverage. CI `47686167077` passed and exact Pages deployment `2dc6144d-57f4-4d34-a47f-c35dd302fd50` succeeded for `c24a0e325e28ad714081f34add99b3c8af8400ae`. Owner visual acceptance pending; full Phase 1 remains in progress.


## Owner Business Management Center — Phase 1 increment 2 — 6 December 2026

- [x] Shared selected-business context header added to existing Owner workspace shell and Store Orders; single-business Owners see the active context, and multi-business Owners can switch.
- [x] Selected-business resolution and per-Owner persisted selection are shared across Owner workspace pages and Store Orders; Store Orders restores the previous selection on return.
- [x] Automated selection resolver tests cover route/current/persisted priority, invalid IDs, empty lists and Owner-scoped storage keys.
- [ ] New Inventory, Hisab Kitab, Reports, Alerts and Settings screens, shared server-authorized search/alert contracts and integrated Owner desktop/mobile acceptance remain pending.
- No schema/RLS/Auth, business data, subscription, financial records or checkout state changed.

- Verification evidence: exact-main commit `b2b7482d0f8f238e2c5e00c550f4e516ff1873e9`; GitHub CI run `47687301666` passed TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck. Cloudflare Pages production deployment `7c286524-fa78-47ed-8d13-04be6ac026ac` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Production Owner UI and device behavior remain unverified pending the integrated manual acceptance run.


## Owner Business Management Center — Phase 1 increment 3 — 7 December 2026

- [x] Existing Owner Notifications inbox enhanced with bilingual search, read/unread/all filter, notification type filter, result count, clear-filters action and separate no-match/empty states.
- [x] Existing per-notification read/unread, mark-all-read, safe internal links, realtime refresh and account-level unread badge retained.
- [x] Added automated tests for English/Urdu search, type/status combinations, case-insensitivity, source ordering and no-match behavior.
- [x] Business-aware alert contracts, scheduled reminders, per-business Owner preferences and business labels are implemented through additive migration `20261207200235_owner_store_order_notifications_and_reminders`; account-scoped inbox/read actions remain compatible.
- [x] Owner confirmed the supplied nine-step manual checklist passed on 8 December 2026 (legacy inbox, defaults, persistence, cross-business settings isolation, bilingual controls, read/unread and mobile layout). Two supplementary checks (notification link target and explicit outbound-messaging/checkout-lock confirmation) remain pending.
- No schema/RLS/Auth, customer/business/order/financial records, plans or checkout settings changed.

- Verification evidence: exact application commit `7a3b36d4a979abcaf147fe49c7e35cde25dfcbca`; GitHub CI run `47692191371` completed successfully (TypeScript, automated tests, production build, dependency advisory gate and Edge Function typecheck). Cloudflare Pages production deployment `abc2189e-94c1-4349-8f7f-f12f7de509d1` succeeded for the same commit and canonical alias `https://hellosadiqabad.com` is assigned. Authenticated Owner inbox behavior and responsive device acceptance remain unverified pending integrated manual testing.


## Owner Business Management Center — Phase 1 increment 4 verification — 7 December 2026

- [x] Basic manual order identity entry, server-side private customer linking and Premium saved-customer selection.
- [x] Customer Book and Expenses Premium-only; Store Orders active Basic/Premium; expired plans Free; Basic dashboard simple collected-sales/order totals.
- [x] Four live migrations: `20261206202248`, `20261206202342`, `20261206202428`, `20261206202713`. No existing business/customer/order/expense/Finance data, subscription history, RLS or checkout flags changed.
- [x] Automated tests, TypeScript, production build, dependency advisory gate and Edge Function typecheck passed. GitHub CI run `47697932505` passed both jobs: TypeScript, all automated tests (including the entitlement contract suite), production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function typecheck. Cloudflare Pages deployment `012e7d55-3c20-47f9-890d-afffb0445f38` succeeded for exact main commit `1fe8ffb1b7fabf274c99c3ed970e8cde23e1a2ab`; deploy stage is `success` and the canonical `https://hellosadiqabad.com` alias is assigned.
- [ ] Owner integrated desktop/mobile acceptance deferred until full system build.


## Owner Store Orders — PKT quick date presets — 7 December 2026

- Added Today, Yesterday, Last 7 days and Last 30 days shortcuts while retaining custom inclusive From/To dates.
- Preset dates are calculated in Asia/Karachi, not the device timezone, and reuse the existing server-side date filter.
- Automated deterministic date-boundary tests added. GitHub CI `47705197195` passed and Pages deployment `029a604e-aeeb-4b24-8495-17c385a3d615` succeeded for exact commit `3a96e3215a71e4a3e098b00cbfa6e73c22d7f805`; integrated Owner manual acceptance remains deferred.


## Owner Store Orders — server-side KPI dashboard — 7 December 2026

- [x] Added full-range, server-side operational order counts for total, new, processing, ready-to-ship, out-for-delivery, delivered, cancelled, payment-pending, payment-rejected and cash-due states.
- [x] KPI scope is selected business + inclusive PKT date range; independent of list pagination, search and status filters; excludes soft-archived orders.
- [x] Payment counts are explicitly separate from fulfilment and are not revenue metrics. No customer contact or payment-proof data is returned.
- [x] Live additive migration `20261207010000_owner_store_order_kpis` applied; SECURITY INVOKER public wrapper, private Owner/business authorization helper, Basic/Premium entitlement check and anon-denied grants verified.
- [x] CI run `47706543454` passed for application commit `d5224f9b8cbb367523bb4570872263fa02cc75e3`; Pages deployment `978fe5cf-5c26-42ca-a311-2da6db7cb814` succeeded for exact latest main/docs commit `cd56fbdf112b39e04f136dab50269a2f252ed7ff`.
- [ ] Integrated Owner manual acceptance remains deferred until full system build.


### Phase 2 increment — Advanced Store Orders filters — 7 December 2026

- [x] Extended the existing server-side Owner Store Orders query with customer name/mobile, product/variant name, delivery area/address, Online customer vs Owner manual source, and minimum/maximum order-total filters.
- [x] All filters combine with existing business scope, payment/fulfilment status, general search, inclusive PKT date range and stable paginated results. Filtering is applied before pagination; KPI aggregates remain independent of list filters.
- [x] Added client-side amount-range validation and database-side validation for source, amount bounds, search lengths and reversed ranges. Existing 9-argument and 7-argument RPC signatures remain intact; the new 15-argument overload is SECURITY INVOKER at the public boundary and delegates to the private Owner/business-authorized helper. Anonymous execution is denied.
- [ ] Separate delivery-method filter remains pending: the verified live order schema has no delivery-method column. Area/address search is available and is not represented as a delivery-method filter.
- [x] GitHub CI and exact-commit Cloudflare deployment verified. No order/customer/payment/financial records or checkout settings were changed.
- [x] Final application commit: `af88a757df0231bcdb6781f6ae4bf84ab84b91ad`; GitHub CI run `47707495830` passed Edge Function typecheck, SDK Jobs syntax, dependency advisory gate, TypeScript, automated tests and production build. An initial amount-regex test failure was corrected in the follow-up commit before final acceptance.
- [x] Cloudflare Pages deployment `fe3d8e04-0933-418c-88eb-4295a6ce7cf8` succeeded for that exact final commit; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Owner integrated desktop/mobile manual acceptance remains deferred until the full Business Management System is ready.



## Owner Store Orders — cancellation reasons and failed delivery attempts — 7 December 2026

- Implemented in application source: cancellation now requires an Owner-entered 3–500 character reason; the reason is persisted with the order and included in the immutable audit timeline. Existing historical cancelled orders remain readable with a null reason; no historical data was backfilled.
- Added a separate failed-delivery-attempt action available only while an order is Out for delivery. Outcomes are Customer unavailable, Address issue, Customer requested reschedule, or Other; a 3–500 character note is required. Each event receives a server-side attempt number, actor and timestamp and appears in the Owner timeline. The order remains Out for delivery; no customer notification is sent.
- Payment verification/fulfilment separation, existing cancellation payment restrictions, active Owner/business ownership and Basic/Premium entitlement wrappers remain enforced. The old two-argument fulfilment RPC remains backward-compatible for non-cancellation transitions; cancellation through that old signature is rejected because it cannot supply a reason.
- Live additive migrations applied: `20261206233844_owner_store_order_cancellation_and_delivery_attempts` and corrective `20261206233940_fix_store_delivery_attempt_event_id_type`. New public RPCs deny anon execution; public wrappers are SECURITY INVOKER and private implementations SECURITY DEFINER. RLS/privileges and server-side validation were retained.
- Application automated tests added for cancellation reason validation, failed-delivery outcome/note validation and timeline rendering. GitHub CI run `47717698938` passed (TypeScript, automated tests, production build, dependency gate, SDK syntax and Edge Function typecheck). Cloudflare Pages deployment `ec6668e0-b015-47a6-8e07-c9d6ef565ce5` succeeded for exact application commit `0f1462b17f5b674afcfb8000d19bb74b0b0963bb` and assigned the canonical `https://hellosadiqabad.com` alias. Owner-authenticated production behavior and manual acceptance remain pending. Owner integrated manual acceptance remains deferred until the complete Business Management System is ready.
- No real order, customer, payment, inventory or financial record was created or modified for testing. Rollback is additive: revert the app commit and, if required, drop the new RPCs/trigger/function and the newly added nullable `cancellation_reason` column only after confirming no release uses them; do not delete audit events or historical order data.

## Owner Premium Products, Analytics and Offer Poster fixes — 8 December 2026

- [x] Owner Products now loads plan limits so eligible Premium Owners can add products.
- [x] Premium Analytics now shows five business-engagement KPIs, chart, search-term insights, daily activity and CSV export from the existing statistics source.
- [x] Owner can attach a compressed poster when creating an Offer; the upload remains private and is linked after parent Offer approval.
- [x] Admin has a dedicated Offer Posters review queue; poster publication requires explicit Admin approval.
- [x] Database migration applied; upload Edge Function v11 deployed with JWT verification.
- [x] GitHub CI passed and Pages production deployment succeeded; canonical production alias verified.
- [ ] Owner/Admin manual testing remains pending. No real Owner/business/offer/media records were created or changed for implementation testing.
- Release continuity: latest `main` commit `d8ed88192641388478cf02b42ad30d085da223a0`; CI `47930111977` passed; exact-commit Pages deployment `ba41e0e0-1d82-4eda-9e06-0de84ce421d6` succeeded with `https://hellosadiqabad.com` assigned.


## Phase 1 — Product form, primary image and pending-product capacity — 9 December 2026

- [x] Owner approval received for Phase 1 only.
- [x] Re-read master instructions, canonical working rules, active umbrella plan, handoff, roadmap, product photo plan and current main source.
- [x] Rechecked live Supabase migration ledger: latest remains `20261207213924 owner_offer_preapproval_poster_upload`; no schema/data change made during this checkpoint.
- [ ] Add secure submission-scoped private primary-image upload and one-decision Admin approval/rejection.
- [ ] Permit multiple independent pending new products while reserving plan capacity server-side under the business lock.
- [ ] Add regression tests for ownership, plan limits, concurrency, upload compression/validation, failure cleanup and existing product-photo workflow.
- [ ] Verify GitHub CI and exact Cloudflare Pages deployment.
- [ ] Owner manual acceptance pending.
- **Not in this phase:** unified Admin inbox, Buy Now/WhatsApp checkout, Owner Portal redesign, Public Profile redesign. Those remain later phases and require their own approval.


## Owner claim form draft preservation — 14 December 2026

- [x] Keep the public Business Profile mounted during background realtime revalidation so an open Owner claim form is not unmounted and cleared.
- [x] Preserve in-memory form fields and photo preview without persisting passwords or private Owner data in browser storage.
- [ ] Automated CI/build and production deployment verification.
- [ ] Owner manual acceptance pending.


## Login-page Owner Portal registration — searchable business selection — 14 December 2026

- [x] `/owner-register` searches live published, unowned businesses by English or Urdu name as the visitor types.
- [x] Selecting a business opens the same secure claim form used on public business profiles, including compressed private photo upload and Admin-reviewed inactive account creation.
- [x] Search results include category/area labels, debounce and abort stale requests; no schema/RLS/Auth changes or existing record mutations.
- [x] Businesses not yet listed are directed to the existing Add Business workflow.
- [x] GitHub CI #3102 passed TypeScript, automated tests, dependency gates, SDK syntax checks, Edge Function checks and production build for exact application commit `341d8694b20db1e2c0339890c74c1589690247c1`.
- [x] Cloudflare Pages deployment `7b812c2f-4429-4f1c-98ba-a7ed5ee0cfc5` succeeded for that exact commit; canonical alias assigned.
- [ ] Owner manual acceptance pending.

Plan: `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.


## 15 December 2026 — WhatsApp-only product enquiry decision
- [x] Public product cart/provider/route removed; Product Detail now has the prefilled WhatsApp enquiry CTA and no call CTA.
- [x] Owner order creation and management retired; existing history preserved in a read-only archive.
- [x] Dashboard order snapshots removed; Store Payment Setup navigation/routing removed; Customer Book and independent Finance/Expenses retained.
- [x] Authenticated Owner order mutation RPCs revoked; read-only history query remains available.
- [x] Order reminder cron unscheduled; historical data counts verified unchanged (1 order, 1 item, 1 Customer Book record).
- [x] GitHub CI #3127 passed and exact-commit Cloudflare Pages deployment succeeded.
- [ ] Owner manual browser acceptance pending.


## 15 December 2026 — Disable Owner store-order reminder cron
- [x] Retire the one-minute Owner store-order reminder job without deleting existing notification or order history (migration 20261215135650).
- [x] Verify cron job absent and historical records unchanged.


### Verification and deployment — 31 December 2026

- GitHub main final application/test commit: `d22ab1ddd7db4b99d0e4859c10ab5613d7443401`; documentation release evidence is being recorded in this follow-up.
- GitHub CI #3191 passed: Edge Function type checks, TypeScript, 368 TSX tests, 134 Node tests, production build, dependency security gate and npm audit. The transitive `ws` dependency was patched from 8.23.0 to 8.23.4; `npm ci` and the high/critical audit gate now pass.
- Cloudflare Pages production deployment `39447f28-60ea-4c98-8365-d988e17cda4a` succeeded for exact commit `d22ab1ddd7db4b99d0e4859c10ab5613d7443401`; `hellosadiqabad.com` remains assigned to the project.
- Supabase `manage-owner-registration` Edge Function v20 is ACTIVE with `verify_jwt=true`. Existing `submit-owner-business-claim` v13 remains ACTIVE and retains the server-side cleanup-capability revocation safeguard for new claim submissions.
- Public Add Business Browser Smoke #81 ran against production: mobile and desktop both passed taxonomy, responsive layout, preview privacy, consent, image retry **and the new independent Password/Confirm Password visibility checks**. The overall smoke workflow then failed in its separate pre-existing Government Jobs share test: it expected one WhatsApp link but found two on `/government-jobs/network-support-consultant-cga-2026`. No Government Jobs feature or smoke assertion was changed because it is outside this requested scope.
- No database migration, Auth account, profile, business, RLS policy or existing request row was changed during implementation or diagnosis.
- Admin replacement-photo end-to-end manual acceptance remains pending. The original missing R2 object is unrecoverable; the applicant must supply/confirm the replacement image. Admin approval remains gated by successful preview plus identity/authority verification.
