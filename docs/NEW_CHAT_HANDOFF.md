## Active task — Public Business Ownership Claim & Owner Registration — 11 December 2026

- Owner approved the public claim workflow and privacy behavior: applicant photo stays private for Admin review; public photo visibility remains disabled by default.
- Mandatory sources read: current master instructions, `docs/PROJECT_WORKING_RULES.md`, current Owner registration implementation plan, current roadmap/handoff and live Supabase schema.
- Public published businesses with no owner display **Claim Ownership** below the Location map/location section. Form collects full name, phone, email, compressed profile photo, password and confirm password; confirm password is client-only.
- Admin review displays applicant identity/contact details, linked business profile and private photo preview. Direct claim approval requires Admin to confirm identity and authority. Password is never shown to Admin or stored in application tables.
- Approval links the existing business through `finalize_owner_registration`, saves the photo to `profiles.avatar_url` and `owner_public_profiles`, keeps public visibility flags false, and activates the same email/password Auth account. Rejection removes the locked account where possible and cleans private media.
- Production audit initially found 620 published unowned businesses; a later read-only count returned 621. Existing Owner registration requests remained 20 approved / 11 pending; no direct claim requests were created by implementation or verification.
- Supabase migrations `20261211111441_owner_business_claim_registration` and `20261211112443_allow_reclaim_after_owner_unlink` are applied and live schema/policy/index were verified.
- Active Edge Functions: photo upload v3 (public, rate-limited), claim submission v5 (public, rate-limited), Admin management v13 (JWT-protected). Public endpoints use single-use private R2 capabilities; Admin photo preview requires `owners.create`.
- GitHub main code commit: `4e8a5d1cdffc4bdfbf361bc70d43e2fd2e625e64`. CI run `3007` passed frontend TypeScript, Deno type-check, automated tests and production build.
- Cloudflare Pages production deployment `09efce39-f0f9-4656-94d6-d713514f8893` succeeded for `https://hellosadiqabad.com`.
- Remaining: Owner manual acceptance only. Provide numbered steps and wait for Owner confirmation; do not mark manual acceptance passed until confirmed.
- Detailed plan: `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.
---

## Active task — Phase 1 product request retry fix — 10 December 2026

- Owner approved Phase 1 only. Active umbrella plan: `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.
- Production logs show repeated HTTP 400 errors from `submit_owner_content_request`: `Product request key has already been used for different product details`.
- Read-only database inspection confirmed recent Owner product submissions already exist with status `new`; authorized Admin RPC `admin_moderation_submissions()` returns all submissions. Requests are not lost. One image-required request has a `pending_review` private image asset; two image-required requests have no attached asset yet.
- Root cause: live `private.submit_owner_content_request` removes `request_key,id,image_url,primary_image_asset_id,primary_image_public_path` from stored JSONB but removes only `request_key` from incoming JSONB. Owner API always includes `image_url: null`, so an unchanged retry incorrectly fails the comparison.
- Fix migration: `20261210075523_fix_owner_product_submission_retry_idempotency.sql` applies the same exclusion list to both sides. This allows retry after an interrupted private image upload without permitting changed product details to reuse an old request key.
- Admin queue: **Admin → Moderation Queue → Submissions & Claims** (All or **Owner Content** filter). Business Field Approval is not the product-request queue.
- No production submission/product/business/media rows were modified during diagnosis. Preserve all pending requests.
- [x] Migration `20261210075523_fix_owner_product_submission_retry_idempotency.sql` applied; live ledger version `20261210075523`; live function read-back confirms the symmetric comparison.
- [x] CI #2998 (`48499777246`) passed TypeScript, automated tests, Edge Function type-check and production build for exact commit `62feffa579662e7f01f8b65b29e4a1332cafe3f5`. Earlier CI #2997 exposed a test-assertion issue; corrected in #2998.
- [x] Cloudflare Pages deployment `6f7eb114-9abf-4811-a9d6-f7219b93e428` succeeded for exact commit `62feffa579662e7f01f8b65b29e4a1332cafe3f5`; canonical alias assigned. Post-migration inventory confirms existing pending submissions/assets remain present and unchanged.
- [ ] Owner/Admin manually confirm queue visibility and retry/image attachment.
- Migration file is stored at `supabase/migrations/20261210075523_fix_owner_product_submission_retry_idempotency.sql`, matching live ledger version `20261210075523`.
- Final path-corrected main commit `05d0df875c40182adeea625d915cb9dc92ff59b7`: CI #3000 (`48500221786`) passed both jobs (TypeScript, automated tests, dependency advisory gate, Edge Function type-check and production build). Cloudflare Pages deployment `7de2083b-e782-42b8-909c-2f75f977ab65` succeeded for that exact commit and assigned canonical alias.
- Phase 2 All Requests inbox, Phase 3 Buy Now/WhatsApp, Phase 4 Owner Portal redesign and Phase 5 Public Profile changes remain unapproved.

---

---

## Phase 0 audit — Owner Portal, Moderation & Product Ordering Simplification — 9 December 2026

- Owner approved Phase 0 read-only audit. Umbrella plan: `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.
- Phase 0 completed by inspecting current main source, relevant migrations, live Supabase schema/migration ledger/RLS, media Edge Functions, Guest Store Order path, Owner Store Orders, Admin queues, Owner navigation and public profile.
- Confirmed server-side blocker: `private.submit_owner_content_request` locks the business and rejects a duplicate pending request using `coalesce(payload.id,'')`; all new products have no ID, so a second pending new product for the same business is rejected. Owner UI counts pending capacity, but backend does not yet reserve multiple pending new-product slots. Active product trigger only counts active products.
- Product form has no file picker. It rejects owner-set `image_url`; product photos are separate compressed WebP → private R2 → media request → Admin media review and require an existing product ID. Live `business_media_assets_product_link_check` also requires a product ID for pending product media. A submission-scoped media link and coordinated approval/finalization are needed.
- Admin Moderation Queue's All filter does not aggregate new-business field review, reviews, business/product media or offer posters. Those are separate tabs/routes. Product payload cards are generic; correction cards show current → proposed values. Offer poster preapproval storage linking exists, but poster review remains separate after the parent offer is approved.
- Product Detail has Add to Cart and WhatsApp inquiry, not Buy Now. Existing Guest Store Order backend already rate-limits, idempotently creates orders, validates products/prices/payment/delivery, stores private order snapshots, and triggers Customer Book sync + Owner notification. Owner Store Orders reuses these records. WhatsApp must be prefilled only after save and manually sent; never expose guest access token in the message.
- Owner navigation has 5 groups/20 destinations; dashboard and Store Orders expose many KPIs, filters and advanced actions. Simplify top-level destinations and use progressive disclosure without removing capabilities.
- Public profile already has conditional section navigation and four-product initial display with View All. No single critical reason for wholesale redesign was found in code audit; remaining UX review should be evidence-based and Phase 5 manual acceptance is still pending.
- Live Supabase project is healthy; live migration ledger last version `20261207213924`. Reviewed tables have RLS enabled; private order/customer tables have no direct anon/authenticated grants/policies. No live schema/data/security changes made.
- No application code, database, Auth, RLS, storage, customer/order data or production behavior changed during Phase 0. Phase 1 implementation was separately approved by the Owner on 9 December 2026; it is now the only authorized active implementation scope.

---

## New Owner request — Owner Portal, Moderation & Product Ordering Simplification — 9 December 2026

- Owner requested a connected workflow review covering Public Business Profile complexity, product creation with image in the same submission, multiple concurrent pending product requests within plan limits, one complete Admin request card/decision, public Buy Now → saved Owner order → prefilled WhatsApp message, and a simpler but capable Owner Portal.
- Active umbrella plan: `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.
- Read-only source audit confirmed the existing public product detail pages, Add to Cart, single-business Guest Store Order backend, private Owner Store Orders and Customer Book synchronization. Reuse these; do not create a second order/customer system.
- Current Owner product form has an image URL field while primary/additional product photos are handled through a separate product-photo manager and separate media moderation. Plan proposes bundling the primary image into the complete product request using the existing compressed private-R2 pipeline.
- Current Moderation Queue uses tabs/filters; product photos, offer posters and new business field review have separate workflows. Plan proposes one All Requests inbox with type-aware complete cards while preserving secure type-specific decision handlers.
- Product detail currently offers Add to Cart and WhatsApp inquiry, not the requested Buy Now checkout + order-save + WhatsApp handoff. Plan proposes reuse of Guest Store Order creation and redirect only after server-confirmed save; WhatsApp is prefilled, never auto-sent.
- Centralized Shopping Marketplace remains cancelled. Direct buying from one business's own product page is a separate narrow workflow and does not revive that project.
- No code, migration, RLS, Auth, storage, customer/order data or production behavior changed in this planning commit.
- Next step: Owner review/approval of the plan, then Phase 0 read-only audit and one implementation increment at a time. Owner manual acceptance is not applicable to this docs-only plan and remains pending for future implementation.

---

## Current handoff — Owner Edit Listing unsaved draft preservation — 9 December 2026

- Latest implementation commits: `1985c3891e38bf36ccd2503964afb09e161d9519` (OwnerShell keeps Edit Listing mounted during background refresh) and `71ff657a55a9d07ccc524d192f487817577defce` (regression test).
- Root cause: returning to a tab triggers the existing visibility/lifecycle resync. OwnerListing refreshes its business data; OwnerShell previously replaced the editor subtree with a skeleton while loading, unmounting ListingEditor and losing unsaved React state.
- Fix: OwnerShell has an opt-in `keepChildrenMountedWhileRefreshing` behavior; OwnerListing opts in. Initial loading still shows a skeleton until a business is available. During background refresh, the existing editor remains mounted. ListingEditor still resets when business ID changes, isolating drafts between businesses.
- No localStorage/sessionStorage/IndexedDB persistence was added for private Owner data. No database, migration, RLS, Auth, business record, media upload or SEO change.
- Regression source-contract test added to `scripts/owner-business-management-nav.test.mjs`.
- [x] GitHub CI run #2933 (`48262937870`) passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function type-check for exact `main` commit `3740a1f52f7fd53fd0c9b65a1fb723c52c76c844`.
- [x] Cloudflare Pages deployment `808d237a-6517-4710-9e6e-723b83ad9392` succeeded for that exact commit; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Owner manual acceptance and real authenticated browser behavior confirmation pending. Test by typing in multiple Edit Listing fields without saving, switching to another Chrome tab, returning after a few seconds, and confirming every value remains; then switch businesses and confirm the other business does not inherit the unsaved values. Finally save and verify normal save behavior.

---

## Current handoff — Phase 5 post-fix SEO check — 9 December 2026

- Owner confirmed Phase 4 increment 2 manual acceptance: keyboard-only focus, screen-reader map description, direct Google Maps directions, Urdu RTL map, verified/unverified status and mobile/desktop. Phase 4 increments 1 and 2 are manually accepted.
- Owner approved the two malformed published business URL repairs. Live records were updated in place: پرویز موبائل `-fja` → `parvez-mobile-shop-sadiqabad-main-fja`; فیصل موبائل `-rvi` → `faisal-mobile-shop-khalid-bazar-rvi`. No row was inserted/deleted and no migration/RLS/Auth change was made.
- Verified legacy aliases retain both old slugs and resolve only to the matching currently published stable business ID. Browser routing replaces the old path with the current canonical slug; Googlebot/social crawler requests receive HTTP 301.
- Post-update DB audit: 585 published businesses, 585 valid slugs, zero leading-hyphen slugs.
- Production Googlebot checks: both old URLs returned HTTP 301 to their new canonical URLs; final responses were HTTP 200 with correct business title, self-canonical and LocalBusiness/BreadcrumbList JSON-LD.
- Production sitemap: HTTP 200 XML, 715 unique URLs and 585 business URLs; both canonical slugs included, old malformed slugs excluded.
- Latest URL-repair application commit: `6782176d83f373dad4db30a37dd283cbfb7689de`; GitHub CI #2925 (`48164402617`) passed TypeScript, tests, production build, dependency advisory gate, SDK Jobs syntax and Edge Function type-check. Exact-commit Pages deployment `87818fb6-a840-44e1-9163-8f4d5be8476d` succeeded and canonical alias is assigned.
- Owner confirmed all manual tests passed on 9 December 2026 for both old and new URLs: each old URL opened the correct business and changed to its canonical address; both new URLs opened the matching business. Manual acceptance for the two malformed-slug repairs is complete. Google indexing/ranking is not claimed.

- Phase 4 final trust audit passed read-only: public review query/RLS exposes approved reviews only; recalculate_business_rating recalculates from approved rows; 585 published business aggregates had zero mismatches; guard_business_columns protects verified/rating fields. No database, RLS, Auth or business data changed.
- Phase 5 increment 1 changes on main: Leaflet JS/CSS dynamically load only when the deferred map component mounts; profile cover image loads eagerly; map dynamic-load failure has a bilingual fallback; profile contact label/WhatsApp contrast improved; LanguageMenu and directions accessible names align with visible text; footer All Links button minimum height increased to 28px.
- Regression tests added for map asset deferral, cover loading, approved-review-only hydration, protected verified field source, contrast, accessible labels and footer target size.
- Latest application commit: b39a47555d84b90b394b69e5abbbd1f69184a24e (Phase 5 regression-test syntax fix; application behavior is the same deployed Phase 5 increment).
- Cloudflare Pages deployment dc7a80d5-1181-4db8-b95f-03f53566b8e9 succeeded for exact main commit b39a47555d84b90b394b69e5abbbd1f69184a24e; canonical alias https://hellosadiqabad.com assigned.
- GitHub CI run #2921 (48161857229) passed TypeScript, automated tests, production build, SDK Jobs syntax and Supabase Edge Function type-check for exact application commit b39a47555d84b90b394b69e5abbbd1f69184a24e. The earlier regression-test syntax error was fixed before this passing run.
- Project docs were updated on main; documentation CI #2923 (48162327147) and Pages deployment 5790b229-3904-434a-b44b-11121d8a0279 both succeeded.
- Owner manual acceptance for Phase 5 changes is pending. Test: map loads when scrolled into view and fallback works if unavailable; cover loads normally; contact/WhatsApp text is legible; language menu label is clear; directions link still opens the right business; All Links footer control is easy to tap; keyboard/screen-reader and English/Urdu mobile/desktop.
- Production SEO checks: Googlebot profile response HTTP 200 with business-specific title/description, self-canonical, OG title, one LocalBusiness/BreadcrumbList JSON-LD graph and H1. robots.txt HTTP 200 allows crawling and references sitemap. After slug repair, sitemap HTTP 200 with 715 unique URLs, 585 business URLs.
- Desktop Lighthouse baseline for one profile: Performance 90, Accessibility 91, Best Practices 100, SEO 100; LCP 1,454 ms, CLS 0.0036, TTFB 136 ms. Mobile profile Lighthouse and post-fix Lighthouse rerun were unavailable due OpenSEO credits; no mobile score or speed improvement claimed.
- Historical Phase 5 baseline issue resolved on 9 December 2026: both malformed published slugs now have valid canonical URLs and verified 301 aliases; sitemap includes all 585 published businesses. Owner manual acceptance is complete.
- Plain non-JS OpenSEO crawl flagged SPA-shell content/canonical warnings; direct Googlebot Browser Rendering verified the profile metadata. JavaScript-rendered crawl was not run because available credits were insufficient. No Google indexing/ranking claim.
- No schema/RLS/Auth, image-upload/compression pipeline, business/customer/order data or plan entitlement changes.
- Phase 5 post-fix SEO follow-up (9 Dec 2026): Search Console property sc-domain:hellosadiqabad.com returned data for 8 Nov–5 Dec 2026. Homepage 353 clicks/556 impressions (avg position 2.8); /map 28/1,613 (CTR 1.74%, avg position 7.8); Main Street area 6/256 (CTR 2.34%, avg position 6.2). /add-business is correctly excluded by noindex (Google last crawled 5 Dec).
- New Parvez/Faisal canonical URLs currently show “URL is unknown to Google”; they were only deployed 9 Dec, so indexing is not expected to be immediate. Google inspection still shows the Inspire (-1h0) and Bakhtawar (-gn7) canonical URLs as 404 based on last crawl 8 Dec, before the 9 Dec redirects; re-inspect after Google recrawls. No indexing claim.
- Plain OpenSEO audit `2f0e3843-4212-4b17-8d5b-098616921cd7` completed a 50-page non-JS sample: 0 critical issues, 50 JavaScript-rendering warnings, 48 canonical-to-home informational rows, 665 URLs not crawled. The tool read the SPA shell only (0 words/H1/links), so these warnings are not evidence of Google exclusion or actual rendered canonical defects. Lighthouse failed on all 20 mobile/desktop samples with `INSUFFICIENT_CREDITS`; JS-rendered crawl attempt was refused for insufficient credits. No post-fix Lighthouse score or speed gain is claimed.
- OpenSEO project research log updated with this evidence. Next safe action: obtain sufficient OpenSEO credits or another approved equivalent measurement source, then rerun mobile/desktop Lighthouse and a JavaScript-rendered representative crawl.

---

## Public Business Profile — profile layout refinements — 9 December 2026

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
- [x] Owner confirmed gallery Lightbox open/swipe/zoom/close and deferred video/map loading/playback/marker checks passed.
- Latest application commit: `7d16634c11bc6b6ffe58a2dd62a261ed23b1b4e3` on main.
- No database/schema/RLS/Auth/business/customer/order/image-upload changes were made.

- CI run #2900 (48143681653) passed all jobs for the exact application commit.
- Exact-commit Cloudflare Pages production deployment 379948c1-d71c-463c-954e-c5c65f40bbd0 succeeded; canonical alias https://hellosadiqabad.com is assigned.
- Owner confirmed all profile-layout, gallery Lightbox and deferred video/map manual checks passed on 9 December 2026; Phase 3 manual acceptance is recorded. Next active work is Phase 4 increment 1 manual acceptance.
---

## Public Business Profile — Phase 3 increment 2 — current checkpoint — 8 December 2026

- Owner confirmed all Phase 2 quick-facts manual tests passed on 8 December 2026. Phase 1 navigation and Phase 2 quick facts are manually accepted.
- Phase 3 increment 1 now renders every active offer returned by the existing published-business query, with its available image, valid discount label, validity end date and canonical offer-detail link when a slug exists.
- Product cards use a consistent image area, fall back to the first existing product photo, de-duplicate additional photos, show active variant chips and calculate the price from active variant overrides/base price. Unknown or invalid prices are omitted.
- Existing bounded product query, business plan entitlement, active offer source, publication/moderation rules, product/offer canonical URLs, offline snapshot behavior, image upload/compression pipeline, cart/store checkout and Store Orders are preserved. No database, RLS, Auth, business or customer/order data changed.
- Added `src/lib/businessProfileCatalog.ts` and unit tests for accurate variant price ranges and discount validation; source-contract tests added to `scripts/business-profile-mobile-ux.test.mjs`.
- GitHub CI run `48130130286` (run #2890) passed TypeScript, automated tests, production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function type-check for exact application commit `88bc8804444fc602a2ec4fbeb0b1bc9d30837e6d`.
- Exact-commit Cloudflare Pages deployment `c880551c-3cd5-4c70-8eb7-30f99a8a3953` succeeded and assigned canonical alias `https://hellosadiqabad.com`.
- Owner confirmed all eight manual acceptance checks for Phase 3 increment 1 passed on 8 December 2026, including offers, product cards, variants, missing image/price states, Urdu/English on mobile/desktop, product details and existing Cart. Increment 1 is manually accepted.
- Phase 3 increment 2 now defers video iframe loading using native lazy loading and defers Leaflet map creation/tile requests until the map approaches the viewport. Gallery images already had native lazy loading and async decoding; Lightbox remains unchanged.
- Increment 2 preserves the existing OpenStreetMap provider, coordinates/marker, map dimensions, section anchors, public offline snapshot and Free/Premium gates.
- GitHub CI run `48132096844` (run #2892) passed build and Edge Function jobs for exact commit `7e676939f3a6d9c02fbcfa299610b4233c923efc`.
- Exact-commit Cloudflare Pages deployment `ce2c1c2a-56d5-4968-a1f8-441ae6969be5` succeeded and assigned canonical alias `https://hellosadiqabad.com`.
- Owner manual acceptance for increment 2 remains pending.

### Owner-reported gallery and cover fixes — 8 December 2026

- [x] Fix gallery viewer placement by rendering the Lightbox through a portal directly under `document.body`; this prevents transformed page-entry ancestors from trapping the fixed overlay and interfering with page scroll.
- [x] Add an explicit image-loading option to the shared image component. The active full-size Lightbox image now loads eagerly while normal profile/gallery thumbnails retain lazy loading and async decoding.
- [x] Change the public business cover viewing frame from fixed heights to a responsive 16:9 aspect ratio; existing source image and cover fallback behavior remain unchanged.
- [x] Add regression source-contract tests for portal rendering, eager active-photo loading, default lazy loading and the 16:9 cover frame.
- [x] GitHub CI run `48138671310` passed automated tests, TypeScript, production build and Edge Function checks for final exact commit `9702cc1c2d361f0ee447d72a71f2266e0e640b36`.
- [x] Cloudflare Pages deployment `33636654-56c6-4585-a2bf-7243319d8fe9` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed gallery Lightbox no-freeze, close/next/previous/swipe/zoom and responsive cover checks passed.
- [ ] Production browser behavior and Owner manual acceptance remain pending until Owner confirms the tests.
- Active plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`.

## Owner decision — Centralized Shopping Marketplace CANCELLED — 8 December 2026

- The separate Centralized Shopping Marketplace plan is cancelled. Do not resume, implement, or schedule work for it unless the Owner explicitly gives fresh approval.
- This cancellation does not cancel existing individual product detail pages, existing cart/store checkout code or approved Owner Store Orders. Preserve those workflows; do not expand them into a centralized cross-business marketplace.
- Public Business Profile Phase 3 is a presentation improvement to existing business-owned products/services/offers only. It does not authorize a new marketplace, checkout or delivery network.

---

## Public Business Profile UI/UX — initial release checkpoint — 8 December 2026

- Owner approved the roadmap and directed work to start with Phase 1 Public Business Profile.
- Read-only audit completed against latest main. Existing profile already supports bilingual identity, verification, hours, products, active offers, services, gallery/videos, reviews, contact actions, map/location, sharing/favourites, public Owner profile, offline snapshot and SEO metadata/schema.
- Initial UI increment adds top-level in-page navigation to available profile sections and anchor targets; it also gates the desktop Call Now action on existing Pakistani phone validation. No database/RLS/Auth/plan/business-record/media changes.
- Store payment methods are not displayed: the public BusinessRow contract does not include a business payment-method field, and Store checkout configuration's public visibility has not been approved/verified for this profile use.
- Active plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`. Remaining profile hierarchy, device testing, performance and Owner manual acceptance are tracked there.
- Baseline before this work: main commit `56cd4d29e631d33ea1e40345d551198bc446b908`; GitHub CI run `48025513214` passed; exact-commit Cloudflare Pages production deployment `4338afd9-3390-4b11-8087-1f3e2980ac84` succeeded and canonical alias was assigned.
- Final verification: GitHub CI run `48072164898` passed all jobs for main commit `6ec2030a929824fc14e5db49e8ab4177c34a85ff`; exact-commit Cloudflare Pages deployment `1b2b2a79-4a91-4678-947a-05e48a9fc5c4` succeeded with canonical alias `https://hellosadiqabad.com`. Automated checks are passed; production UI and Owner manual acceptance are still pending.
- Runtime could not resolve github.com for a local clone, so no separate local command run is claimed. Exact-commit GitHub CI passed all required jobs and Pages production deployment succeeded. Production browser/device and Owner manual acceptance remain pending.

---

## Owner Premium Free Trial — implementation checkpoint — 8 December 2026

- Owner confirmed lifetime policy: one approved trial per Owner account, for exactly one selected business; rejected applications do not consume the trial.
- Live Supabase migrations `20261207204026_owner_premium_free_trial`, `20261207204103_guard_premium_trial_submission_workflow`, `20261207204653_premium_trial_pending_owner_unique_guard` and `20261207204831_premium_trial_finance_metrics_and_action_guard` applied.
- Database foundation includes private RLS-protected trial ledger, server-validated Owner request RPC, moderation-authorized Admin review RPC, one-time Owner uniqueness, immutable trial identity/period, submission insert/update guards, notifications/audit events and a 15-minute expiry-status job.
- Approval activates Premium only for the selected published Free business for one calendar month. Existing effective-plan expiry behavior falls back to Free without deleting saved data.
- Paid Premium request/payment verification remains separate; verified paid period starts after the trial expiry. Free trial approval creates no Finance receipt and trial-only access is excluded from paid Finance subscription counts. Guest Checkout remains locked.
- Owner Plan & Payment and Admin Moderation Queue UI are deployed. Automated CI and Pages deployment pass on commit `c1b0e2418e4fdad7cb1bac033dce465dfb8f2765`; Owner manual acceptance remains pending.
- No real Owner/business/trial request or Finance/payment record was created for testing.
- Feature plan: `docs/OWNER_PREMIUM_FREE_TRIAL_PLAN.md`.

---

## Current handoff — Owner Premium UI and offer poster fixes (8 December 2026)

- Owner confirmed all previously supplied Premium Free Trial manual tests passed. The lifetime-one-trial-per-Owner rule and paid-upgrade path remain in force.
- Latest source commit: `d8ed88192641388478cf02b42ad30d085da223a0` on `main` (Admin private poster previews are loaded in batches of four and the review queue has an explicit Refresh action).
- GitHub CI run `47930111977` passed both jobs: TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function type-check.
- Exact-commit Cloudflare Pages production deployment `ba41e0e0-1d82-4eda-9e06-0de84ce421d6` succeeded and the canonical alias `https://hellosadiqabad.com` is assigned.
- Supabase migration `20261207213924_owner_offer_preapproval_poster_upload` applied. `create-business-media-upload` deployed as version 11; JWT verification remains enabled.
- Implemented: Products loads plan limits; Premium Analytics has KPIs/chart/search terms/daily breakdown/CSV; Owner can select a poster during Offer creation; Admin → Moderation Queue → Offer Posters reviews and publishes it after the parent Offer is approved.
- Next required step: Owner/Admin manual acceptance for Products, Analytics, offer poster upload, parent offer approval/rejection, poster approve/reject and private cleanup.
- Analytics note: the live `owner_dashboard_stats` RPC currently returns an empty `top_search_terms` array because existing search logs do not attribute a query to an individual business. The UI intentionally shows a truthful empty state; no search terms are fabricated. Per-business search-term attribution remains a separate future increment.
- Relevant docs: `docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md`, `docs/PHASE_5_ADVANCED_OFFERS_AND_PRODUCT_LINKING_PLAN.md`, `docs/OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md`, `docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md`.
