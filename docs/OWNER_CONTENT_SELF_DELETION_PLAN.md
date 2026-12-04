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

- [ ] Gallery Photos: Owner can remove own pending or published gallery assets without Admin approval; public URL is removed immediately, audit row is retained and R2 object cleanup is retryable.
- [ ] Product Photos: Owner can remove own pending or published photos directly; maintain product photo caps, private/public R2 lifecycle and audit history.
- [ ] Offer Posters: Owner can remove own pending or published poster directly; preserve one-poster entitlement and cleanup retry behavior.
- [ ] Product/Offer soft-delete should also clean all linked media objects safely, including partial cleanup recovery.
- [ ] Keep upload moderation unchanged: new media still requires Admin approval before publication.
- [ ] Never bypass single-use R2 capabilities, image compression, byte/MIME/signature validation or service-role finalizers.

### Increment 3 — Optional business content

- [ ] Directly remove eligible optional service entries, video URLs and social links from the Owner's own business.
- [ ] Preserve required business identity/contact fields and all current validation; do not permit deletion of the listing/account itself.
- [ ] Record server-derived actor/time and retain the existing field-change audit history.
- [ ] New/changed values remain Admin-approved; only removal is immediate.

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
