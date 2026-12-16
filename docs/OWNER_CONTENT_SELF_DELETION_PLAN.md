# Owner Content Self-Deletion Plan

**Project:** Hello Sadiqabad  
**Repository:** `samt87804-gif/Hello-Sadiqabad`  
**Branch:** `main`  
**Owner approval:** 4 December 2026

## Approved policy

- Owners may remove eligible content belonging to their own business without submitting an Admin approval request.
- Deletion immediately removes the content from public website/profile/detail/sitemap reads.
- New content publication and edits continue through the existing Admin approval workflow.
- Prefer audited soft-delete/tombstones for structured content. Preserve records and relationships needed for order, customer, legal, operational and moderation history.
- Never let an Owner delete another Owner's content.
- This control does not delete or deactivate the business listing, Owner account/Auth identity, orders, order items, customers, payments, receipts, reversals, financial records or other protected operational history.
- Core business identity and mandatory fields remain governed by their existing validation and approval rules; this plan covers eligible optional/business-owned content.

## Eligible content and increments

### Increment 1 — Products and Offers

- [x] Add nullable `deleted_at` to `business_products` and `offers`.
- [x] Owner-scoped, idempotent soft-delete RPCs verify active Owner profile and exact business ownership.
- [x] Product deletion sets `is_active=false`; Offer deletion sets `status='paused'`. Both receive a server timestamp in `deleted_at`.
- [x] Write server-derived audit events (`owner.product_deleted`, `owner.offer_deleted`).
- [x] Prevent deleted rows from being reactivated or edited through later Owner/Admin approval writes. Permit only future media clearing.
- [x] Owner APIs omit deleted records. Public product/offer APIs, crawler routes and sitemap explicitly exclude deleted rows.
- [x] Owner UI explains immediate public hiding and history retention; it no longer sends Product/Offer deletion requests to Admin.
- [x] Rollback-only SQL tests: owner deletion, cross-Owner denial, idempotency, anti-reactivation and audit. All synthetic fixtures were rolled back.
- [x] GitHub CI run `47361272385` passed `build` and `edge-functions` for commit `27913a71cc847debf757f4720e74693f6d9c3ffb`.
- [x] Exact-commit Cloudflare Pages deployment `6cf33b27-e770-440f-811a-77e4f5bd6d7c` succeeded and received `https://hellosadiqabad.com`.
- [ ] Positive production route verification with a real active Product/Offer; live Offer count is zero and the existing Product was not modified.
- [ ] Owner manual acceptance.

### Increment 2 — Photos and media

- [x] Gallery Photos: Owner can directly remove own pending, published or rejected gallery assets; public URL is removed in the same database transaction, audit row is retained and object cleanup is queued.
- [x] Product Photos: Owner can directly remove own pending, published or rejected photos; product photo URLs are removed immediately and plan caps are freed.
- [x] Offer Posters: Owner can directly remove own pending, published or rejected posters; offer image URL is removed immediately and the one-poster slot is freed.
- [x] Product/Offer soft-delete queues all linked media assets for cleanup while preserving Product/Offer tombstones, variants, links and operational history.
- [x] Private/public R2 cleanup and legacy Supabase Storage cleanup use server-issued capabilities/service-role storage access. Failed cleanup remains in a private retry queue with exponential backoff; Owner can retry from the relevant manager or Product/Offer page.
- [x] Upload moderation is unchanged: new media still requires Admin approval before publication.
- [x] Single-use R2 capabilities, image compression, byte/MIME/signature validation and service-role review finalizers remain in place.
- [x] Owner manual acceptance confirmed on 4 December 2026: all six supplied Gallery, Product Photo, Offer Poster, Product/Offer soft-delete and cleanup-retry test steps passed on the deployed site.

### Increment 3 — Optional business content

- [x] Directly remove eligible optional service entries, video URLs and social links from the Owner's own business.
- [x] Preserve required business identity/contact fields and all current validation; do not permit deletion of the listing/account itself.
- [x] Record server-derived actor/time and retain the existing field-change audit history.
- [x] New/changed values remain Admin-approved; only removal is immediate.
- [x] Owner manually confirmed all six supplied production checks passed on 4 December 2026: service removal/public listing update/published status, saved social-link removal, promotional video URL removal, and pending service approval not restoring deleted content.

## Current checkpoint — 4 December 2026 (Increment 3 release)

- Increment 1 Product/Offer soft-delete and Increment 2 Gallery/Product Photo/Offer Poster direct deletion plus Product/Offer linked-media cleanup are Owner-manually accepted. The Owner confirmed all six supplied Increment 2 test steps passed on production.
- Increment 3 was explicitly approved by the Owner on 4 December 2026. The live Supabase migration `20261204175626_owner_optional_content_removal_increment_3` is applied; its rollback-only synthetic test passed. No production business, Owner or submission rows were modified.
- Production inventory at implementation time: 24 businesses had English service entries; no businesses had Urdu service entries, saved video URLs or social links. This is an inventory observation only; no real business content was removed to test the feature.
- Application source is committed at `5c6aa540c9409b65b9cb6716a984750138379095`; CI and exact-commit Pages deployment passed. Owner manual acceptance is **PASSED** (Owner confirmation, 4 December 2026).

## Current checkpoint — 4 December 2026 (Increment 3 implementation)

- The new public wrapper `public.owner_remove_optional_business_content(uuid,text,text)` delegates to a private SECURITY DEFINER helper. It accepts only the Owner's own services, saved video URLs and four supported social fields; website URL and core identity/contact fields are not accepted.
- The helper uses active-Owner and exact business ownership checks, locks pending service submissions before the business row (matching Admin approval lock order), updates any pending service payload, changes only the selected optional value, and writes server-derived audit history.
- The plan-limit bypass is scoped to the transaction-local `app.owner_content_removal` flag set inside the helper. Existing additions/edits, image upload compression/moderation, product/offer/media deletion and financial operations are unchanged.
- Rollback-only synthetic SQL test passed for English service, video and all four social-link removals; cross-Owner denial; repeat-delete rejection; pending service payload synchronization; published-status/core-field preservation; Free-plan legacy cleanup; and six audit events. All synthetic fixtures rolled back.
- GitHub CI run `47392920926` and exact-commit Pages deployment `fed7f1d1-dd31-4c1f-a102-d190426859e0` passed for commit `5c6aa540c9409b65b9cb6716a984750138379095`. Owner manual acceptance remains pending.

## Security and recovery rules

- Database ownership checks are authoritative; client-supplied business/Owner IDs are never trusted.
- Soft-deleted Product/Offer rows are excluded from Owner lists and all public reads. Tombstones cannot be cleared by Owner edits or later approval writes.
- Product variants, Offer/Product links and any financial/order history are retained. No cascade-delete is introduced.
- Existing hard-delete protections remain in place.
- If object cleanup fails, public references must already be removed; retain an auditable retry path and do not claim cleanup succeeded.
- No real production business/customer records may be used as disposable tests. Use synthetic fixtures inside explicit rollback transactions and verify zero fixtures remain.

## Current checkpoint — 4 December 2026

- Live migration `20261204150206_owner_direct_content_deletion` is applied.
- Rollback-only SQL tests passed; all synthetic Auth/business/Product/Offer/audit fixtures were rolled back.
- Live data was not changed. At audit time, one Product existed with no legacy image and zero approved product-photo URLs; Offers count was zero.
- Application source and migration file are committed to `main` at `27913a71cc847debf757f4720e74693f6d9c3ffb`; CI and exact-commit Pages deployment passed. Production route and Owner manual acceptance remain pending.


## Current checkpoint — 4 December 2026 (Increment 2 implementation)

- Live migrations applied: `20261204171723_owner_media_cleanup_queue_and_direct_delete`, `20261204172144_fix_owner_media_cleanup_business_guard`, `20261204172217_grant_private_schema_usage_to_service_role_for_media_cleanup`, and `20261204172253_fix_owner_media_cleanup_service_role_claims`, and `20261204173003_owner_media_cleanup_access_and_offer_fk_index`.
- Owner direct-delete RPCs immediately remove Gallery/Product Photo/Offer Poster public references, set media assets to `unpublished`, and create one private cleanup job per asset. Product/Offer soft-delete now queues all linked tracked media without deleting business/product/offer rows or history.
- The cleanup Edge Function validates active Owner + exact business ownership, claims jobs service-side, uses single-use R2 delete capabilities or the existing Supabase Storage backend for legacy objects, and retries failures with exponential backoff. Retry is Owner-triggered from the UI; no scheduled background cron was added.
- Rollback-only synthetic SQL tests passed for Gallery direct deletion, Product and Offer media cascade, immediate public-reference removal, soft-delete tombstones, cross-Owner denial, idempotency, audit rows, cleanup-job claim and completion. All synthetic Auth/profile/business/Product/Offer/media/audit/job fixtures were rolled back. No live media objects or customer/business records were changed.
- GitHub CI run `47387058665` passed `build` (TypeScript, automated tests, dependency security gate and production build) and `edge-functions`. Supabase security/performance advisors were rechecked: the new cleanup table now has an explicit deny-client RLS policy, the offer media FK is indexed, and none of the new Owner cleanup RPCs appear in the authenticated SECURITY DEFINER warning list; unrelated pre-existing advisor findings remain. Exact-commit Cloudflare Pages deployment `7a460c36-b40a-4521-9e58-2235658c2d72` succeeded for commit `fdc1ffeef71810798293abecbebc1390c0c19db1` and serves the canonical alias `https://hellosadiqabad.com`. Supabase Edge Function `owner-delete-business-media` is ACTIVE at version 2 with JWT verification enabled; deployed entrypoint and shared R2 capability helper match GitHub `main` exactly. Existing production media counts contained no active Gallery/Product/Offer assets, so live-object deletion could not be safely exercised; actual R2 object removal remains unverified.
- Owner manual acceptance: **PASSED 4 December 2026**. The Owner explicitly confirmed all six deployed workflow test steps passed. This confirms the tested UI/user journeys; it does not replace independent storage-level inspection of individual R2 objects.
- Historical migration ledger entry `20261204151327_owner_direct_media_removal` remains without a matching source file; its live schema contained none of the expected direct-removal objects. It was not guessed or recreated. The additive follow-up migrations above are fully represented in `supabase/migrations/`.


## Owner manual acceptance — Increment 3 (4 December 2026)

- [x] Owner confirmed all six supplied production UI checks passed: saved service removal immediately updates the public listing while the business remains published; saved social links and promotional video URLs can be removed; and approving a pending service request does not restore a service already deleted by the Owner.
- This records Owner-reported end-to-end UI acceptance. It does not claim an independent browser session or a production storage audit.
