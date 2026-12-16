## Moderation enhancement — pending Offer + poster in one Admin decision — 16 December 2026

- If an Owner uploads a poster while an `owner_offer` submission is pending, Admin now sees the private poster preview and Offer details together on the same Submissions & Claims card.
- Approve/Reject on that card is one decision for both Offer fields and poster. The database finalizer invokes the existing `private.approve_submission` path and poster-link trigger inside one transaction, then sets the linked asset to `approved_published`; rejection sets the asset to the cleanup lifecycle while keeping the file private.
- The Edge Function checks the Admin/staff session and permission, same Owner/business linkage, published business, current plan entitlement, private R2 path, WebP MIME/signature and file size. Public promotion occurs only after the Admin action; database failure causes public-object rollback/cleanup.
- The combined RPC is callable only by `service_role`; authenticated and anon EXECUTE are revoked. The Edge Function independently authenticates the acting Admin and passes the actor ID for a second server-side permission check.
- Pending-submission posters are excluded from the separate poster queue. The existing queue remains for standalone uploads made after an Offer was already approved.
- Moderation request/media cards now display the server-created `created_at` date and time, including seconds, in `Asia/Karachi`.
- Live migrations: `20261216085118`, `20261216085135`, `20261216085516`. Edge Function `review-business-media` ACTIVE v18. Regression tests cover the combined decision, preview, validation, rollback/cleanup, grants, PKT timestamps and Owner-facing one-decision confirmation. GitHub CI #3178 (`49759863493`) passed for exact source commit `820e6d8261aff8700604c2a2a8157be6ee37b5d0`; Cloudflare Pages deployment `f364ec2f-338d-4142-bcec-24ed2699e796` succeeded for the same commit and assigned `https://hellosadiqabad.com`. Owner manual acceptance remains pending.

## Owner-confirmed backlog additions and manual acceptance — 16 December 2026

- [x] Owner confirmed that the manual tests for removing Owner Public Profile self-service passed. Record this UI change as owner-accepted; Admin controls and public visitor profile remain.
- [ ] Remove the Owner-facing Orders section, navigation entry, read-only order archive/page and any remaining Owner-only order links. Preserve all other useful Owner modules (Products, Offers, Customer Book, Expenses, Analytics, Reviews, Inquiries, Notifications, subscription Finance, plans and account features). Do not change public WhatsApp-only product enquiry behavior.
- [ ] Owner clarified that the currently saved order records were test orders, not genuine customer orders. Before any database deletion, inspect and report the exact scoped records and dependencies; keep them untouched until the Owner explicitly confirms deletion. No bulk deletion, Customer Book cleanup, payment-evidence deletion or audit-history deletion is authorized by this backlog note.
- [ ] Update Offer moderation so the pending `owner_offer` request card itself displays the associated private poster preview and relevant offer details. Admin must be able to approve or reject the offer and its poster together in one decision; remove the separate second poster-approval step only after a secure atomic finalization/cleanup path is verified. Keep the poster private until approval and preserve existing WebP compression, R2 capability, byte/MIME/signature validation, entitlement and same-business checks.
- [ ] Show each moderation request's exact submission date and time (not date-only), consistently formatted in Pakistan Standard Time (UTC+05:00). Use the authoritative server-created timestamp; do not trust a client timestamp.
- [ ] Existing combined Income & Expense register, customer-wise Udhar Book and missing product WhatsApp CTA diagnosis remain in the backlog as previously recorded.
- Manual acceptance for the Owner Public Profile navigation change is confirmed passed by the Owner on 16 December 2026.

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

### Offer poster entitlement — Owner-confirmed 4 December 2026

| Plan | Posters per approved offer |
|---|---:|
| Free | 0 |
| Basic | 1 |
| Premium | 1 |

The poster entitlement is separate from the active-offer count. An Owner can upload only after the offer has an approved row in `offers`; each poster has its own Admin moderation. Multi-image offer galleries are deferred to a separate approved increment.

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
- Owners cannot write `offers.image_url` directly or submit a poster URL through the offer editor.
- The Owner may upload one compressed WebP poster on Basic or Premium; Free has no poster entitlement. A poster linked to a pending `owner_offer` submission is reviewed on the parent request card in one decision; standalone post-approval poster uploads use the separate legacy queue.
- Poster upload uses the existing single-use private R2 capability workflow, then an Owner-scoped media request RPC. Pending files remain private until Admin approval.
- For a poster linked to a pending Offer submission, Admin approval validates private object bytes/MIME/signature, promotes to public R2, and uses the service-role-only `approve_owner_offer_submission_with_poster` RPC to apply Offer fields and poster status in one database transaction. A failed DB decision rolls back the public object; rejection keeps the poster private and queues cleanup. Standalone post-approval posters continue through `finalize_business_offer_poster_review`.
- Direct deletion of an approved Offer now soft-hides the Offer immediately and preserves its row, linked products and history. This code is deployed in commit `27913a71cc847debf757f4720e74693f6d9c3ffb` (CI `47361272385`, Pages deployment `6cf33b27-e770-440f-811a-77e4f5bd6d7c`). Poster object cleanup and direct Owner removal of individual pending/published posters remain a separate next increment; the existing Admin moderation path remains available until that increment is deployed.
- Multi-image offer galleries are not part of this increment.
- Plan limits remain Free 0, Basic 2, Premium 10; database enforcement remains authoritative.

## Owner self-deletion policy

- Owner deletion of an approved Offer does not create an Admin approval request. The Offer is marked paused with a `deleted_at` tombstone; public offer detail, listing and sitemap queries exclude it.
- The database record and linked product/history relationships are retained. Deleted Offers cannot be reactivated or edited through later Owner/Admin approval writes; only media clearing remains permitted for the upcoming direct-removal workflow.
- New Offer publication and edits continue to use the existing Admin approval workflow.
- See [Owner Content Self-Deletion Plan](OWNER_CONTENT_SELF_DELETION_PLAN.md) for the full approved scope and remaining media/business-content increments.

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

### Increment 2 — Offer poster media

- [x] Owner confirmed one poster per approved offer for Basic and Premium; Free receives no poster. Multiple-image galleries are deferred.
- [x] Extend the existing compressed WebP → private R2 → Admin moderation → public R2 lifecycle; no parallel storage workflow.
- [x] Owner upload is available only after Admin approval creates the offer row; the server checks ownership, business publication, current plan entitlement, one-poster capacity and the consumed single-use R2 capability.
- [x] Enforce one pending/published poster per offer in the database; pending media remains private and direct public URL writes remain blocked.
- [x] Admin approve/reject/unpublish and Owner removal requests use service-role-only finalization and audited status changes.
- [x] GitHub CI run `47347292187` passed, including Edge Function type-check, TypeScript, automated tests and production build.
- [x] Cloudflare Pages production deployment `4d9b461f-cb72-4cb1-b6f8-b45282f31241` succeeded for exact commit `3e58418ae1a91df8932109fa5404312c51d50499` and serves the `https://hellosadiqabad.com` alias.
- [x] Supabase Edge Functions deployed with JWT verification retained: `create-business-media-upload` v10 and `review-business-media` v13; deployed source matches GitHub.
- [ ] Offer poster end-to-end production verification (no live Offer rows exist; no synthetic business/Offer was created).
- [ ] Owner/Admin manual acceptance (deferred until the complete Phase 5 feature set is ready).

Separate existing production browser smoke run `47347292279`: Add Business mobile/desktop checks and Government Jobs social preview passed. It failed an unchanged Government Schemes WhatsApp-share assertion (actual 2 vs expected 1); no Government Schemes files were changed in this Offer poster increment.

### Increment 3 — Public offer detail and SEO

- [x] Add stable `/offer/:slug` detail route and public offer-by-slug API.
- [x] Render only active/current offers attached to published businesses, enforce the effective plan's offer entitlement, and show only RLS-visible linked products.
- [x] Add canonical metadata, Open Graph/Twitter previews, Offer + BreadcrumbList JSON-LD, safe image selection and business/product internal links.
- [x] Add crawler handler for WhatsApp/Facebook/search bots; unknown and unpublished offers return 404/noindex. Crawler reads use the publishable key and public RLS only.
- [x] Add eligible active offer slugs to the dynamic sitemap.
- [x] Add plan-gated WhatsApp inquiry and canonical share/copy actions.
- [x] Add tests for published, unknown and unpublished crawler behavior plus metadata and structured data.
- [x] GitHub CI run `47354421681` passed TypeScript, automated tests, production build, dependency security gate and Supabase Edge Function type-check.
- [x] Cloudflare Pages production deployment `4ccfccd7-9c9f-46f4-b9eb-970bac009f4e` succeeded for exact commit `bd4952524f1eea82a35e54ef57b2bfa2359e519a` and serves the canonical alias `https://hellosadiqabad.com`.
- [ ] Positive production route verification with a real approved Offer (live offers remain at zero; no synthetic data was created).
- [ ] Owner/Admin manual acceptance (deferred until the complete Phase 5 Owner/Public feature set is ready).

## Verification record

- Live Supabase migration `20261204130455_phase5_advanced_offer_fields_and_product_links` applied successfully on 4 December 2026.
- Read-only verification confirmed the new columns, RLS policies and triggers. Existing live offers and offer-product links both remain at zero rows; one live product row was not modified.
- A rollback-only DDL rehearsal succeeded before applying the migration.
- GitHub CI run `47340864374` passed both build and Edge Function jobs. Cloudflare Pages deployment `d901c99f-6c5d-422c-aaac-ba03a6828323` succeeded for exact commit `7c25785cda2ba4bb4b7cf4c98a8d7b07418fa14` and canonical alias `https://hellosadiqabad.com` is attached. Production route behavior and Owner manual acceptance remain pending.
- Live migration `20261204134129_phase5_offer_posters_moderated_r2` applied after a rollback-only DDL rehearsal. Read-only checks confirmed `offer_id`, composite same-business FK, offer link/status constraint, and function execution privileges (request/removal: authenticated only; finalizer: service role only). Existing 11 media rows were unchanged; live offer and offer-media rows were both zero at migration time.
- Implementation commit: `3e58418ae1a91df8932109fa5404312c51d50499`. CI passed; exact-commit Pages deployment succeeded; Supabase Edge Functions are active at versions 10 and 13. The separate public browser smoke failure is recorded above and is outside the Offer poster files. Owner deferred all manual acceptance until the complete planned Owner Portal and public-side feature set is implemented.


### Increment 3 implementation verification — 4 December 2026

- Implementation commit: `bd4952524f1eea82a35e54ef57b2bfa2359e519a`.
- The public route, listing links, crawler metadata, sitemap entries, WhatsApp/share actions and Offer/BreadcrumbList structured data are implemented. No database migration or production data mutation was needed.
- Automated tests cover current published offers, unknown slugs, unpublished businesses, crawler metadata, canonical URL and structured data. All tests and TypeScript passed in CI run `47354421681`.
- Exact-commit Pages deployment `4ccfccd7-9c9f-46f4-b9eb-970bac009f4e` succeeded and received `https://hellosadiqabad.com`.
- Live offers count is zero; therefore positive real-offer production behavior remains unverified. No synthetic business/offer rows were created. Owner/Admin manual acceptance remains deferred.

## Owner-selected offer poster during offer creation — 8 December 2026

- [x] Owner can choose an optional poster in the new Offer form before submitting the Offer request.
- [x] Poster is converted to WebP and blocked unless the processed file is smaller than the original and no larger than 5 MB; the original upload limit is 15 MB.
- [x] Upload uses the existing private R2 capability workflow, authenticated Owner/business checks, effective Premium entitlement, single-use capability verification and one-poster-per-offer guard.
- [x] Pending poster asset is associated with the Owner's pending `owner_offer` submission. Parent Offer approval links the asset to the approved offer; parent Offer rejection marks it unpublished and queues private-object cleanup.
- [x] Admin → Moderation Queue → Offer Posters provides a private preview and explicit Approve & Publish / Reject actions. Poster publication remains separate from parent Offer approval.
- [x] Supabase migration `20261207213924_owner_offer_preapproval_poster_upload` applied; `create-business-media-upload` Edge Function deployed as version 11 with JWT verification enabled.
- [x] GitHub CI and Cloudflare Pages production deployment passed; production alias `https://hellosadiqabad.com` verified.
- [ ] Owner/Admin manual acceptance is pending.
- Latest release evidence: commit `d8ed88192641388478cf02b42ad30d085da223a0`; CI run `47930111977` passed; exact-commit Pages deployment `ba41e0e0-1d82-4eda-9e06-0de84ce421d6` succeeded with canonical alias `https://hellosadiqabad.com`. Admin poster previews load in batches of four. Owner/Admin manual acceptance remains pending.

### Current plan entitlement correction
The active catalogue is Free + Premium. Basic is inactive/legacy. Offer creation and posters require effective Premium; do not advertise Basic poster entitlement.
