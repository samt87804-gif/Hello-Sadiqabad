
## Primary product image bundled with product request — Phase 0 audit, 9 December 2026

- Existing product photo manager compresses to WebP, enforces the strict-smaller-than-original rule and uploads through a single-use private R2 capability. It currently requires an existing product ID and creates a separate media moderation row.
- Live `business_media_assets_product_link_check` requires `product_id` for pending product assets; unlike the offer poster constraint, it does not currently allow a pending product asset linked only to `submission_id`. Owner product submission also rejects changing `image_url`.
- A bundled new-product image therefore requires a narrow submission-scoped media contract, upload authorization tied to the pending product submission, and an Admin approval orchestrator that validates/promotes media and applies product + variants in one decision. Keep private media private until the complete approval succeeds; rollback public R2 copy if DB finalization fails.
- Preserve existing product photo plan limits, media audit/cleanup, server-only `photo_urls` writes and strict compression. No code/schema/storage change was made during Phase 0.
- Detailed implementation phases and safeguards: `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.

## Separate primary-image submission workflow — Phase 1, 10 December 2026

The optional **primary image for a brand-new product** is handled by the approved Phase 1 workflow in `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`. It is submitted with product fields and variants, held privately in submission-scoped R2, and published or rejected as part of the same Admin product decision. It does not use the existing-product additional-photo quota/manager described below.

The multiple-photo workflow in this document remains the separate **additional photos for an already-approved product** workflow. Its existing plan limits, moderation, removal and cleanup behavior must remain unchanged.

Initial CI run `48337219726` exposed two stale source-contract assertions; both were corrected in test-only commits. Final CI run #2985 (`48388470564`) passed all automated checks for exact commit `ddfeacbc1110b1f3622f530e298c4297b2220c4d`. Production browser verification and Owner/Admin manual acceptance for the new primary-image workflow remain pending.
- The submission-scoped upload/review Edge Functions are deployed separately from the main website: `create-business-media-upload` v13 and `review-business-media` v15 (both ACTIVE, JWT verification enabled). This bundled primary-image path does not replace the existing additional-photo manager.

---

# Phase 5 — Product Photos Implementation Plan

Date: 4 December 2026  
Project: Hello Sadiqabad  
Repository: `samt87804-gif/Hello-Sadiqabad`  
Branch: `main`

## Scope

Implement multiple photos for each approved product, preserving the existing business logo, cover and gallery upload/review workflows.

## Plan limits

- Free: 0 product photos per product.
- Basic: 2 product photos per product.
- Premium: 5 product photos per product.

These values are stored in `plans.limits.product_photos` and enforced by both the upload Edge Function and a database RPC that locks the product row to prevent concurrent capacity overruns.

## Owner workflow

1. Owner selects a photo from the product catalogue.
2. JPG, PNG, WebP or AVIF originals up to 15 MB are re-encoded to WebP, maximum 1600px dimension and 5 MB output.
3. Upload is blocked unless the processed file is strictly smaller than the original.
4. A short-lived, single-use capability uploads only to private R2.
5. The authenticated Owner RPC verifies business ownership, product association, effective plan, reserved capacity and the consumed R2 capability before creating the moderation row.
6. Owner sees published photos and request status. A published photo can be submitted for removal; it remains visible until Admin unpublishes it.

## Admin workflow

- Admin → Business Field Approval → Business & Product Photo Reviews.
- Admin receives private previews using the existing one-time R2 preview capability.
- Approval validates actual bytes, MIME and image signature before promotion.
- The product-photo finalizer atomically records the approved public URL, status and audit history.
- Rejection deletes private pending media.
- Unpublish/removal deletes the public object after removing it from the product's public photo list. If object deletion fails, Admin can retry cleanup.

## Data and security

- Existing `business_media_assets` is extended with `product_id` and `media_field='product'`; no duplicate upload queue or new public read of private media rows is introduced.
- Approved public URLs are stored in `business_products.photo_urls`, which is already subject to product public-read RLS and effective-plan gating.
- Owner upload/removal actions use authenticated, ownership-checked RPCs.
- Admin finalization is callable only by `service_role`.
- Owner product deletion is now a soft-delete: the product is immediately made inactive and hidden from public product/profile/sitemap reads, while the product row, variants, photo URLs and media audit links are retained. Hard database deletion remains protected by the existing live-photo guard. Direct Owner removal of individual product-photo objects is a separate next increment.
- Existing logo, cover and gallery fields, paths, requests, approval RPCs and legacy media behavior remain unchanged.

## Implementation checkpoint

- [x] Live migrations: `20261204121102`, `20261204121700`, `20261204121751`, `20261204122006`.
- [x] A private trigger prevents authenticated Owner/Admin API writes from setting or changing `business_products.photo_urls`; only the approved service-role media finalizer can change the public photo list.
- [x] Owner photo manager and compressed upload implementation.
- [x] Admin photo moderation and retryable unpublish cleanup.
- [x] Public Business Profile rendering.
- [x] Rollback-only SQL tests passed; all fixture rows rolled back.
- [x] Source/docs/migrations committed to main: `9e9447037addcbcd08ee994bd9a4c1f3e15bc3fe`.
- [x] GitHub CI run `47333574716` passed Edge Function type-check, TypeScript, automated tests, dependency gate and production build.
- [x] Supabase Edge Functions deployed and verified: `create-business-media-upload` v9, `review-business-media` v12; JWT verification remains enabled.
- [x] Cloudflare Pages deployment `fd9e7bf2-7799-44a8-86b1-20ecb207bdb6` succeeded with canonical alias `https://hellosadiqabad.com`.
- [ ] Production browser verification and Owner/Admin manual acceptance deferred until the full planned feature set is ready.
- [ ] Production read-only verification.
- [ ] Owner/Admin manual acceptance remains deferred until all planned Owner/Public features are ready.

## Deferred Phase 5 work

- Stable SEO product detail URLs and canonical metadata.
- Product-specific WhatsApp inquiry and share actions.
- Advanced offers and product linking.


## Phase 1 retry regression — 10 December 2026

- Production logs confirmed retries failed because the stored JSONB payload and incoming retry payload did not remove the same server-managed media fields before comparison.
- The Owner API includes `image_url: null`; the asymmetric comparison therefore rejected an otherwise identical retry after the first submission row had already been inserted.
- Fix is tracked in `20261210075523_fix_owner_product_submission_retry_idempotency.sql`. Preserve existing pending submissions and private media. Migration `20261210075523_fix_owner_product_submission_retry_idempotency.sql` applied (live ledger version `20261210075523`); CI #2998 passed; exact Pages deployment `6f7eb114-9abf-4811-a9d6-f7219b93e428` succeeded. Admin queue visibility and Owner manual acceptance remain to be confirmed.
- Final main commit `05d0df875c40182adeea625d915cb9dc92ff59b7` passes CI #3000; exact Pages deployment `7de2083b-e782-42b8-909c-2f75f977ab65` succeeded and assigned the canonical alias.
