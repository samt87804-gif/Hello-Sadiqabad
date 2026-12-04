# Phase 5 — Advanced Offers & Product Linking

**Repository:** `samt87804-gif/Hello-Sadiqabad`  
**Branch:** `main`  
**Owner approval:** First implementation increment approved 4 December 2026.

## Goal

Extend the existing Owner Offers feature and its existing `owner_offer` submission/Admin approval workflow. Do not create a duplicate offers system or bypass moderation.

## Entitlements

The live plan catalogue already defines active offer limits:

| Plan | Active offers |
|---|---:|
| Free | 0 |
| Basic | 2 |
| Premium | 10 |

The database remains authoritative for these limits. Active offer counting uses Pakistan local date and serializes concurrent writes by locking the business row.

## Offer fields

- Title and description.
- Valid-from and valid-to dates.
- Discount type: none, percentage, or fixed PKR amount.
- Discount value with server-side validation (percentage greater than 0 and at most 100; fixed amount greater than 0).
- Optional terms and conditions (maximum 2,000 characters).
- Optional Owner SEO title (120 characters) and description (160 characters).
- Stable database-generated slug; later title edits do not change the slug.
- Optional linked active products belonging to the same business (maximum 20 links per offer).

## Security and approval

- Owner changes are submitted through the existing `submit_owner_content_request(..., 'owner_offer', ...)` RPC.
- Owner identity is derived from `auth.uid()`; the database verifies business ownership and linked product ownership.
- Linked products must be active and belong to the same business. Cross-business product IDs and duplicate IDs are rejected.
- New offer fields and product links are persisted only when the existing Admin approval workflow completes successfully.
- Product links use composite foreign keys to both offer/business and product/business. Deleting a product or offer cascades only its link rows.
- `offer_products` has RLS read policies for published/current public offer content and Owner/Admin access. Direct client INSERT/UPDATE/DELETE grants are revoked.
- Existing offer images remain Admin-managed. No Owner-supplied image URL is accepted as a poster upload.
- Plan limits remain Free 0, Basic 2, Premium 10; database enforcement remains authoritative.

## Implementation increments

### Increment 1 — Offer data and Owner editor

- [x] Add discount, terms, SEO and slug columns to the existing offers table.
- [x] Add same-business `offer_products` relation with composite foreign keys, indexes and read-only RLS.
- [x] Add database validation to existing Owner offer submission path and persist new fields/product links after Admin approval.
- [x] Preserve existing active offer plan limits and serialize active-limit checks.
- [x] Add Owner editor fields for discount, terms, SEO metadata and active product selection.
- [x] Show approved discount labels in Owner/public offers listings and product names in Admin review payload.
- [x] Add unit tests for discount labels.
- [x] GitHub CI run `47340864374` passed for exact commit `7c25785cda2ba4bb4b7cf4c98a8d7b07418fa14`.
- [x] Cloudflare Pages production deployment `d901c99f-6c5d-422c-aaac-ba03a6828323` succeeded for the same commit and canonical alias `https://hellosadiqabad.com`.
- [ ] Production read-only route verification.
- [ ] Owner/Admin manual acceptance (deferred by Owner).

### Increment 2 — Offer poster/gallery media

- [ ] Add offer poster/gallery through the existing compressed WebP → private R2 → Admin moderation → public R2 lifecycle.
- [ ] Every original image must be resized/re-encoded and upload blocked unless the compressed output is smaller than the original.
- [ ] Keep pending media private; no direct public URL writes or storage bypass.
- [ ] Add plan entitlement limits only after the Owner-approved offer-media matrix is confirmed from the master plan and live plan data.

### Increment 3 — Public offer detail and SEO

- [ ] Add stable `/offer/:slug` detail route.
- [ ] Render only active/current offers attached to published businesses and currently public linked products.
- [ ] Add canonical, Open Graph/Twitter, offer-appropriate structured data, image preview and internal links.
- [ ] Add crawler handler for WhatsApp/Facebook/search bots; unpublished/unknown offers must return 404/noindex and never expose private drafts.
- [ ] Add only eligible offer slugs to the dynamic sitemap.
- [ ] Add WhatsApp inquiry and share/copy actions with the canonical offer URL.
- [ ] Add tests for published/unpublished crawler behavior and metadata.

## Verification record

- Live Supabase migration `20261204130455_phase5_advanced_offer_fields_and_product_links` applied successfully on 4 December 2026.
- Read-only verification confirmed the new columns, RLS policies and triggers. Existing live offers and offer-product links both remain at zero rows; one live product row was not modified.
- A rollback-only DDL rehearsal succeeded before applying the migration.
- GitHub CI run `47340864374` passed both build and Edge Function jobs. Cloudflare Pages deployment `d901c99f-6c5d-422c-aaac-ba03a6828323` succeeded for exact commit `7c25785cda2ba4bb4b7cf4c98a8d7b07418fa14` and canonical alias `https://hellosadiqabad.com` is attached. Production route behavior and Owner manual acceptance remain pending.
- Owner deferred all manual acceptance until the complete planned Owner Portal and public-side feature set is implemented.
