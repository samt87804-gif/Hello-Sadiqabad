
## Owner-requested Buy Now integration — Phase 0 audit, 9 December 2026

- Current Product Detail includes photos, bilingual details, variants, price display, quantity, Add to Cart, WhatsApp inquiry, Call and Share. A dedicated Buy Now form is not present.
- The existing guest order backend already supports server-verified, idempotent order creation and private Owner Store Orders/Customer Book integration. The new Buy Now path should reuse it, save first and open WhatsApp with a prefilled order summary only after confirmed success.
- WhatsApp must never auto-send; customer presses Send. Guest access tokens must not be exposed in the message. Existing cart, product canonical URL/SEO, plan entitlements and payment verification remain unchanged.
- See `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`. Phase 0 audit only; no application changes.

# Phase 5 — Product Detail Pages, Canonical SEO and Sharing Plan

Date: 4 December 2026  
Repository: `samt87804-gif/Hello-Sadiqabad`  
Branch: `main`

## Goal

Give each approved public product a stable, indexable URL with its own detail page, canonical metadata, social preview, Product/BreadcrumbList JSON-LD, WhatsApp inquiry and share actions.

## URL and slug contract

- Canonical route: `/product/{slug}`.
- Product slug is generated once from a sanitized English product name plus the first eight hexadecimal characters of the product UUID.
- Slugs are globally unique, lowercase ASCII, stable when the product name changes, and not Owner-editable.
- Existing products receive a one-time slug backfill. New products receive a slug when Admin approves their Owner content request.
- Unknown, hidden, unpublished, or plan-ineligible products are excluded from public reads, crawler metadata, and sitemap.

## Owner/Admin workflow

- Owner can optionally provide SEO title (maximum 120 characters) and SEO description (maximum 160 characters) in the existing product edit form.
- These fields go through the existing Owner content submission and Admin approval workflow.
- Product URL is read-only in Owner Portal and shown as a canonical link after product approval.
- Product slug remains unchanged on later name/description edits.

## Public page

- React route `/product/:slug`.
- Fetch only an active product with its currently published business and active approved variants/photos.
- Render bilingual product name/description, approved photos, base price and active variants.
- Provide a link back to the business profile.
- WhatsApp inquiry appears only when the business's existing WhatsApp entitlement/settings allow it; the message includes product name and canonical URL.
- Provide native share and copy-link fallback.
- Do not imply stock availability, reviews, ratings, discounts, or checkout capability. Checkout belongs to Phase 6.

## SEO and social metadata

- Owner SEO title/description override generated fallbacks.
- Generated metadata uses verified product name, business name, product description and approved image URLs only.
- Canonical, Open Graph and Twitter metadata use the canonical apex URL.
- Cloudflare Pages crawler handler serves metadata for known social/search crawlers while ordinary visitors continue through the SPA.
- Product JSON-LD includes `Product`, verified image/name/description, PKR Offer/AggregateOffer only when price data exists, and active variants when present. It deliberately omits availability, ratings and reviews because inventory/review data is not yet part of this phase.
- BreadcrumbList: Home → Business → Product.
- Unknown or unpublished product crawler URLs return HTTP 404 with noindex.
- Add only active, public product slugs to the dynamic sitemap using the existing publishable key and RLS.
- Product detail analytics route type is allowlisted in frontend/server classifiers and the database/Admin analytics filters.

## Security and data

- Public reads use existing product and business RLS; no service-role key in the browser.
- Crawler metadata uses the publishable/anon key and public rows only.
- Product slug generation and immutability are database-enforced.
- SEO metadata length is server-validated and remains within the existing Owner approval process.
- Offline product pages may use the downloaded public product snapshot; older snapshots without slugs simply omit product links until refreshed.

## Implementation checkpoint

- [x] Added immutable global product slug and optional SEO title/description columns; existing slugs backfilled.
- [x] Updated Owner submission validation and Admin approval persistence.
- [x] Added Owner SEO fields and canonical product URL display.
- [x] Added product-by-slug public API with offline snapshot fallback.
- [x] Added Product detail page, Business Profile links, WhatsApp inquiry and share/copy actions.
- [x] Added Product/BreadcrumbList JSON-LD and page metadata helper/tests.
- [x] Added crawler-facing `functions/product/[slug].js` with published-product-only lookup and 404/noindex behavior.
- [x] Added active public product slugs to dynamic sitemap and product detail analytics routes.
- [x] Live migrations `20261204123056` and `20261204124311` applied; rollback-only SQL tests passed.
- [x] GitHub CI run `47340864374` passed for exact main commit `7c25785cda2ba4bb4b7cf4c98a8d7b07418fa14d`.
- [x] Cloudflare Pages production deployment `d901c99f-6c5d-422c-aaac-ba03a6828323` succeeded for the same commit and canonical alias `https://hellosadiqabad.com`.
- [ ] Production read-only route verification; Owner/Admin manual acceptance remains deferred until the full planned feature set is ready.
- [ ] Owner/Admin manual acceptance deferred until the full planned feature set is ready.

## Deferred

- Offer discounts, product relationships and dedicated offer detail URLs are tracked in `docs/PHASE_5_ADVANCED_OFFERS_AND_PRODUCT_LINKING_PLAN.md`.
- Cart, checkout, order creation, payment verification and stock/inventory.
- Product reviews/ratings and availability schema.


## Owner-requested Buy Now and WhatsApp order handoff — planning update, 9 December 2026

- The existing Product Detail page currently supports product/variant details, WhatsApp inquiry, sharing and Add to Cart. Phase 6 Guest Store Order creation and Owner Store Orders already exist.
- The requested single-product Buy Now flow is tracked in `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`. It must reuse the existing secure Guest Store Order backend and Owner order views; it must not create a second order system.
- Order creation must succeed server-side before WhatsApp opens. The WhatsApp message is prefilled and customer-sent; it is not automatically sent. The saved order remains the source of truth.
- Existing canonical product URL, SEO metadata, public approved photos, variants, cart and checkout behavior must be preserved. This plan update does not authorize a centralized marketplace.
- [ ] Buy Now form, idempotent order save, WhatsApp handoff and end-to-end tests are planned, not implemented by this document update.

