
## Owner-requested Public Profile simplicity — Phase 0 audit, 9 December 2026

- Current profile has conditional section navigation for About, Offers, Services, Products, Photos, Videos, Hours, Reviews and Contact/Location. It initially shows four products and provides View All / Show Less.
- Product cards lead to canonical Product Detail pages. Product Detail currently exposes Add to Cart and WhatsApp inquiry; Buy Now is a planned extension using existing Guest Store Orders.
- Source review did not establish a critical issue requiring a wholesale profile redesign. Review any remaining clutter against real mobile/desktop user journeys and the pending Phase 5 manual acceptance; make targeted, evidence-based improvements only.
- No profile code, URLs, SEO metadata, business facts or production behavior changed in Phase 0.

## Owner-requested Owner profile and contact card placement — 14 December 2026

- [x] Move the validated business phone number(s), Call Now action, and plan/number-gated WhatsApp action into the bilingual At a glance card.
- [x] Move the former side contact card to an Owner Profile card showing only fields returned by the public `owner_public_profile_directory` view; private Owner account/profile fields are never queried or exposed.
- [x] Place the existing deferred map preview directly below the Owner profile details, followed immediately by Claim Business.
- [x] Render Claim Business only while `business.owner_id` is empty; linked businesses never show the claim action.
- [x] Preserve inquiry, directions, address/landmark, website, social links, suggest-edit, analytics events, WhatsApp entitlement validation, public/offline data contracts and existing claim modal flow.
- [x] Add source-contract regression tests for At a glance contact actions, public-only Owner fields, Owner → Map → conditional Claim Business ordering and accessibility.
- [x] GitHub CI #3081 (`49269575643`) passed for exact application commit `f93726a89e6327ad2d9bd2fe3ddc97a2172bd1a4`: TypeScript, automated tests, dependency advisory gate, SDK syntax checks, Deno Edge Function checks and production build.
- [x] Cloudflare Pages deployment `357abe37-0fbe-45f3-9d7e-e468ba458c2c` succeeded for exact application commit `f93726a89e6327ad2d9bd2fe3ddc97a2172bd1a4`; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Owner manually verifies English/Urdu layout, phone/Call/WhatsApp visibility, public Owner profile visibility settings, map placement and Claim Business visibility for both linked and unlinked businesses.
- No database migration, RLS, Auth, owner visibility setting, business record or media object was changed.

# Public Business Profile — UI/UX Improvement Plan

**Owner approval:** 8 December 2026 — Public Business Profile is Phase 1 of the approved Hello Sadiqabad roadmap.  
**Scope:** Improve how visitors discover verified business information on the existing public profile route.  
**Repository:** `samt87804-gif/Hello-Sadiqabad` — `main` only.  
**Status:** Phases 1–3 and Phase 4 increments 1–2 are manually accepted. Phase 4 trust audit passed. Phase 5 increment 1 accessibility/performance changes are implemented, deployed and CI-passed (run #2921); Owner manual acceptance is pending. Two malformed published business slugs remain excluded from the sitemap and require explicit Owner approval before canonical URL repair/301 redirects.

## Product direction

Deliver both a simple first-glance experience and access to detailed business information without creating a separate marketplace or replacing the existing profile route. Keep the page bilingual, mobile-first, lightweight and compatible with the current public/offline data model.

## Existing capabilities to preserve

- Existing `/business/:slug` canonical route and legacy slug compatibility.
- Cover/logo, verified status, category/area, PKT opening status and hours.
- Existing Call, WhatsApp, Directions, Share, Favourite, QR and inquiry entitlements.
- Products and product detail links, active offers, services, gallery/lightbox, videos, reviews and owner replies.
- Address, landmarks, map, social links, website and public Owner profile visibility rules.
- Current public-only offline snapshot behavior and stale-data warning.
- Current generated/custom SEO metadata, LocalBusiness/BreadcrumbList JSON-LD, crawler responses and sitemap behavior.
- Existing Free/Premium feature flags and all server-side visibility checks.

## Phase 0 — Read-only audit

- [x] Read master instructions, canonical repository rules, latest handoff, roadmap and relevant profile/mobile/SEO plans.
- [x] Inspect current `BusinessProfile.tsx`, public business types, product fetch path, SEO helpers, share/review modals and opening-hours UI.
- [x] Verify latest `main` commit, GitHub CI and exact-commit Cloudflare Pages production deployment.
- [x] Confirm no new payment-method field exists on the public `BusinessRow` contract; do not display Store payment methods until their public visibility and business-specific semantics are verified.
- [x] Identify a desktop contact CTA that renders even when the primary phone is invalid; gate it on validated phone data.
- [x] Identify that the profile already contains most advanced content, but important sections are not directly navigable from the top on long mobile pages.

## Phase 1 — First-glance navigation and contact reliability

- [x] Add a bilingual, horizontally scrollable section-navigation row linking only to sections available on the current business profile.
- [x] Add stable section anchors for About, Offers, Services, Products, Photos, Videos, Hours, Reviews and Contact/Location.
- [x] Add scroll offset to anchored sections so headings remain visible beneath the app header.
- [x] Hide the desktop Call Now action when the primary number fails existing Pakistani phone validation.
- [x] GitHub CI run `48072164898` passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function type-check for final main commit `6ec2030a929824fc14e5db49e8ab4177c34a85ff`.
- [x] Cloudflare Pages production deployment `1b2b2a79-4a91-4678-947a-05e48a9fc5c4` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed all manual tests for the initial section-navigation/contact increment passed.

### Mobile navigation visual polish — 8 December 2026

- [x] Replace plain text tabs with touch-friendly icon-and-label navigation chips.
- [x] Add a subtle branded panel, clear section heading and mobile swipe hint.
- [x] Add horizontal scroll snapping, hidden scrollbar and comfortable minimum touch height.
- [x] Keep section links conditional and preserve their existing anchor destinations.
- [x] Respect Urdu RTL direction and retain desktop wrapping.
- [x] GitHub CI run `48101653536` (run #2879) passed TypeScript, automated tests, production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function type-check for commit `bc0e238201a0d0f9d9ee495dbcb95f767d3589c3`.
- [x] Cloudflare Pages production deployment `731d744c-3a6a-4ec5-84ef-6048173aa225` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed all mobile navigation visual-polish manual tests passed on 8 December 2026.

## Phase 2 — Profile information hierarchy and quick facts

- [x] Added a bilingual first-glance summary with PKT open status, available category/area, validated primary phone and verified address fields; missing fields are omitted.
- [x] Moved the existing Directions action into the quick-facts area and removed duplicate desktop/mobile Directions buttons while preserving the same safe URL builder and event tracking.
- [x] Preserved existing Call/WhatsApp validation, effective-plan gating, contact details, location map, rating display and business data contracts.
- [x] Added automated regression coverage for conditional facts and a single Directions action.
- [x] TypeScript, automated tests, production build, dependency advisory gate and Supabase Edge Function type-check passed in GitHub CI run `48103239042` (run #2886).
- [x] Cloudflare Pages deployment `40eb354d-a0ef-4d80-a0f7-253d151a1a2b` succeeded for exact main commit `62f89ede480d5f26d635593caaf3bc01e5df443b`; canonical alias `https://hellosadiqabad.com` assigned.
- [x] Owner confirmed all Phase 2 manual tests passed on 8 December 2026 (English, Urdu/RTL, long names, missing fields and narrow screens).

## Phase 3 — Products, services, offers and media presentation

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
- [x] Owner confirmed all desktop/mobile cover, breadcrumb/Open Now, duplicate-information/actions and four-products-plus-View-All checks passed in English and Urdu.
- [x] Owner confirmed gallery Lightbox open, swipe, zoom and close checks passed on mobile/desktop.
- [x] Owner confirmed deferred video/map loading, video playback and map marker checks passed.
- [x] Owner manual acceptance recorded for all Phase 3 media and profile-layout refinements.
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


### Increment 1 — active offer and product catalogue presentation

- [x] Render every currently active offer returned by the existing published-business query instead of displaying only the first offer.
- [x] Show existing offer image, verified discount fields when valid, current validity end date and canonical offer-detail link when a slug exists.
- [x] Improve product cards with a consistent image area, fallback to the first existing product photo, a clear no-photo state, de-duplicated additional photos and active-option chips.
- [x] Calculate the displayed product price from active variant overrides (or the existing base price) and show a range when variants have different prices; omit unknown/invalid prices.
- [x] Preserve the existing product/offer fetch paths, bounded query, plan entitlement, publication/moderation rules, image URLs, product/offer canonical links, offline snapshot behavior and all Store/checkout flows.
- [x] Add unit and source-contract tests for price ranges, inactive/invalid prices, discount validation, all-offer rendering, image fallback and detail links.
- [x] GitHub CI run `48130130286` (run #2890) passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function type-check for exact commit `88bc8804444fc602a2ec4fbeb0b1bc9d30837e6d`.
- [x] Cloudflare Pages deployment `c880551c-3cd5-4c70-8eb7-30f99a8a3953` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed all eight manual tests passed on 8 December 2026: published profile, multiple active offers, offer detail links, product images/cards, variant price ranges, products missing images/prices, Urdu/English mobile and desktop, and product detail plus existing Cart.
- [x] Owner manual acceptance recorded; existing product detail and Cart workflows explicitly rechecked.

- [ ] Improve discoverability of existing published products/services and active offers without adding checkout or marketplace functionality.
- [ ] Review current product query bounds and plan entitlements before changing display counts or introducing pagination.
- [ ] Preserve product detail canonical links, image compression provenance and publication/moderation rules.
### Increment 2 — defer offscreen media loading

- [x] Confirmed gallery images already use native lazy loading and asynchronous image decoding through the shared `ImageWithFallback` component; preserved this shared behavior and the Lightbox.
- [x] Defer embedded video iframe loading with native `loading="lazy"` and a restrictive referrer policy.
- [x] Defer Leaflet map creation and OpenStreetMap tile requests until the map preview approaches the viewport; use a 240px observer margin and immediate fallback when IntersectionObserver is unavailable.
- [x] Preserve the existing map coordinates, marker, tile provider, dimensions, section anchors, public-only offline snapshot, and Free/Premium visibility rules.
- [x] GitHub CI run `48132096844` (run #2892) passed TypeScript/build and Edge Function jobs for exact commit `7e676939f3a6d9c02fbcfa299610b4233c923efc`.
- [x] Cloudflare Pages deployment `ce2c1c2a-56d5-4968-a1f8-441ae6969be5` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [ ] Owner manual acceptance: scroll to the map and video sections, verify they load on approach, verify map marker and video playback, and retest offline profile/Lightbox.

- [ ] Review current product query bounds and plan entitlements before changing display counts or introducing pagination.
- [ ] Test slow network, missing images, no content and Free/Premium visibility.

## Phase 4 — Reviews, location and trust

### Increment 1 — review, location and hours clarity — 9 December 2026

- [x] Improve review cards with clearer author/date/rating hierarchy and readable review text.
- [x] Show Owner response as a visually distinct, dated response when the existing `owner_reply_at` value is present; preserve the existing approved-review source and moderation workflow.
- [x] Remove the misleading 5.0 fallback from the review aggregate. Show the aggregate only when the stored `rating_avg` is a finite number and `rating_count` is positive; do not invent ratings.
- [x] Improve address/landmark grouping and label the existing deferred map preview without changing map coordinates, provider, marker, or lazy-load behavior.
- [x] Localize the opening-hours Today/Closed row labels for Urdu while preserving Pakistan-time calculation and existing hours.
- [x] Add regression coverage for honest rating display, dated owner responses, location presentation and bilingual hours labels.
- [x] GitHub CI run #2904 (`48155617801`) passed TypeScript, automated tests, production build, SDK Jobs syntax and Supabase Edge Function type-check for exact commit `1de7df596b3d73e4f35dcd12cacad9c565f73bbc`.
- [x] Cloudflare Pages production deployment `c8a927eb-8304-45e0-bc23-2423bc81aa60` succeeded for exact commit `1de7df596b3d73e4f35dcd12cacad9c565f73bbc`; canonical alias `https://hellosadiqabad.com` is assigned.
- [x] Owner confirmed all eight manual checks passed on 9 December 2026: review author/date/rating/comment, Owner response/date, no false 5.0 aggregate, address/landmark, map marker/directions, English/Urdu hours, and mobile/desktop. Phase 4 increment 1 is manually accepted.

### Increment 2 — map directions and accessibility — 9 December 2026

- [x] Give the deferred map region and rendered map meaningful, bilingual screen-reader descriptions while preserving lazy map initialization and OpenStreetMap tiles.
- [x] Keep map coordinate rendering left-to-right in Urdu RTL layouts.
- [x] Add a contextual, bilingual Google Maps directions link directly below the map; reuse the existing safe directions URL builder and existing directions analytics event.
- [x] Add visible keyboard focus outlines to all profile links and buttons without changing their actions or order.
- [x] Mark decorative verification/map icons as hidden from assistive technology while preserving the visible verified label.
- [x] Add source-contract regression coverage for map semantics, directions link, focus visibility and decorative icon semantics.
- [x] GitHub CI run #2911 (`48158195019`) passed TypeScript, automated tests, production build, SDK Jobs syntax and Supabase Edge Function type-check for exact application commit `3343dfcfe6528361dc8be3834ff7eac4ebcb018a`.
- [x] Cloudflare Pages production deployment `0235fd61-abba-4516-869a-4bcf53c82872` succeeded for exact application commit `3343dfcfe6528361dc8be3834ff7eac4ebcb018a`; canonical alias `https://hellosadiqabad.com` is assigned.
- [x] Owner confirmed all seven manual checks passed on 9 December 2026: keyboard-only navigation/focus, screen-reader map description, direct directions link, Urdu RTL map layout, verified/unverified status, and mobile/desktop. Phase 4 increment 2 is manually accepted.

### Phase 4 final trust audit — 9 December 2026

- [x] Live Supabase read-only audit confirmed public review queries and anonymous RLS expose approved reviews only; pending/rejected reviews remain excluded.
- [x] recalculate_business_rating trigger remains active and calculates aggregates from approved reviews only.
- [x] Live aggregate comparison across 585 published businesses found zero rating_avg / rating_count mismatches against approved review rows.
- [x] guard_business_columns protects is_verified, rating_avg and rating_count from non-staff owner edits. No database, RLS, review, rating or verification data was changed.

## Phase 5 — SEO, accessibility and performance verification

### Increment 1 — production baseline and safe profile fixes — 9 December 2026

- [x] Existing business SEO helpers preserve custom Owner metadata precedence, generate fallbacks and avoid fabricated aggregate ratings/coordinates; existing businessSeo tests cover these contracts.
- [x] Googlebot Browser Rendering against a published profile returned HTTP 200, business-specific title/description, self-canonical URL, Open Graph title, exactly one hs-json-ld graph containing LocalBusiness and BreadcrumbList, and a rendered business H1.
- [x] Production robots.txt returned HTTP 200, allows public crawling and references the canonical sitemap.
- [x] Production sitemap.xml returned HTTP 200 XML with 713 unique URLs, including 583 business URLs.
- [x] Desktop Lighthouse baseline for the tested business profile: Performance 90, Accessibility 91, Best Practices 100, SEO 100; LCP 1,454 ms, CLS 0.0036 and TTFB 136 ms. This is one desktop snapshot, not a trend or guarantee.
- [x] Apply safe fixes for identified profile issues: defer Leaflet JavaScript and CSS until the map component mounts near the viewport; eagerly load the above-the-fold cover image; improve contact-label/WhatsApp contrast; align language-menu and directions accessible names with visible labels; increase the global footer's All Links target to 28px minimum; show a bilingual map fallback if dynamic loading fails.
- [x] Add source-contract regression tests for deferred map assets, eager cover loading, approved-review-only hydration, verified-field source, contrast/labels and touch target size.
- [x] Cloudflare Pages production deployment dc7a80d5-1181-4db8-b95f-03f53566b8e9 succeeded for exact main commit b39a47555d84b90b394b69e5abbbd1f69184a24e; canonical alias https://hellosadiqabad.com is assigned.
- [x] GitHub CI run #2921 (48161857229) passed TypeScript, automated tests, production build, SDK Jobs syntax and Supabase Edge Function type-check for exact main commit b39a47555d84b90b394b69e5abbbd1f69184a24e. Earlier #2919/#2920 attempts exposed invalid regex syntax in the new regression test; the test was corrected before #2921 passed.
- [ ] Owner manual acceptance for the Phase 5 profile UI changes remains pending; this is separate from the accepted malformed-slug redirect tests.

### Phase 5 remaining evidence and decisions

- [ ] Re-run Lighthouse after the fixes. Audit `2f0e3843-4212-4b17-8d5b-098616921cd7` attempted 20 mobile/desktop samples but all failed with `INSUFFICIENT_CREDITS`; no post-fix score or speed improvement is claimed. Initial one-profile desktop baseline and findings remain historical until a fresh measurement is available.
- [ ] Mobile Lighthouse result remains unavailable because the OpenSEO audit returned `INSUFFICIENT_CREDITS`; no mobile score or post-change speed improvement is claimed.
- [ ] Plain non-JS audit `2f0e3843-4212-4b17-8d5b-098616921cd7` crawled 50 pages and read only SPA shell (0 words/H1/links), reporting 50 JS-rendering warnings, 48 canonical-to-home informational rows, 0 critical and 665 unvisited URLs. This is not proof of Google exclusion or actual canonical defects. JavaScript-rendered crawl was refused for insufficient credits. Direct Googlebot Browser Rendering still verified business-specific profile metadata.
- [x] Two malformed published slugs were corrected in place after Owner approval: پرویز موبائل `-fja` → `parvez-mobile-shop-sadiqabad-main-fja`; فیصل موبائل `-rvi` → `faisal-mobile-shop-khalid-bazar-rvi`. Exact stable-ID aliases preserve old URLs with verified 301 redirects. DB audit: 585/585 published businesses have valid slugs; sitemap contains all 585.
- [ ] Do not claim Google indexing or ranking from metadata, sitemap or Lighthouse checks. Search Console URL Inspection and indexing evidence remain separate.


### Phase 5 follow-up evidence — 9 December 2026

- Search Console property `sc-domain:hellosadiqabad.com`, 8 Nov–5 Dec 2026: homepage 353 clicks/556 impressions (avg position 2.8); `/map` 28/1,613 (CTR 1.74%, avg position 7.8); Main Street area page 6/256 (CTR 2.34%, avg position 6.2). `/add-business` was excluded by the intended noindex directive at its last crawl on 5 Dec.
- URL Inspection: new Parvez/Faisal canonical URLs are currently unknown to Google. Inspire and Bakhtawar canonical URLs still show 404 from Google's last crawl on 8 Dec, before their 9 Dec redirects were deployed. Re-inspect after Google recrawls; do not claim indexing.
- Plain OpenSEO audit `2f0e3843-4212-4b17-8d5b-098616921cd7`: 50-page sample, 0 critical issues, 50 JS-rendering warnings, 48 canonical-to-home info rows and 665 URLs not crawled. It read only SPA shell (0 words/H1/links), so this is a non-JS crawler limitation, not evidence of Google exclusion.
- All 20 attempted desktop/mobile Lighthouse samples failed with `INSUFFICIENT_CREDITS`; JS-rendered crawl attempt was also refused for insufficient credits. No post-fix score or speed gain is claimed.
- OpenSEO research log updated. Next safe action: obtain sufficient credits or another approved equivalent measurement source, then rerun mobile/desktop Lighthouse and a JS-rendered representative crawl.

## Explicit exclusions

- **CANCELLED — Centralized Shopping Marketplace:** do not resume, implement, or schedule work for this separate centralized marketplace plan unless the Owner gives fresh explicit approval. This cancellation does not cancel existing individual product detail pages, existing cart/store checkout code, or approved Owner Store Orders; preserve those existing workflows as they currently operate.
- Public Business Profile improvements must not add centralized marketplace functionality, a cross-business catalogue/cart, new checkout, or a delivery network.
- No new payment-method display until a public, business-scoped source and safe RLS exposure are confirmed.
- No database schema, RLS, Auth, business record, plan entitlement, pricing or URL changes as part of the initial UI increment.
- No replacement of existing Products, Offers, Store Orders, Reviews or offline systems.
- No fabricated or bulk-generated business content.

## Risks and rollback

- The first increment is additive UI navigation plus a conditional display guard; no business data or database state changes.
- If a regression appears, revert only the profile UI commit. Existing profile records, routes, media and server-side policies remain untouched.
- Any future shared SEO template, URL, database, RLS or entitlement change requires its own impact review and approval.


## Owner-requested Public Profile simplicity and product purchase journey — 9 December 2026

- The Owner wants any remaining Public Business Profile complexity identified and reported before material redesign. Existing accepted navigation, product/offer presentation, contact, map, gallery, SEO and accessibility behavior must be preserved unless a specific improvement is reviewed.
- Review the visitor journey from profile → product card → canonical product detail → Buy Now / Add to Cart / WhatsApp inquiry. Avoid duplicate or ambiguous CTAs and keep the first-glance experience simple.
- Direct product purchase requirements and acceptance criteria are in `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`. This is business-specific ordering, not the cancelled centralized marketplace.
- No public profile code, URLs, schema, business facts or production behavior changed in this planning update.

