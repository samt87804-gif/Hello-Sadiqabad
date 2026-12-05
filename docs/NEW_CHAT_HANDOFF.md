# Latest checkpoint — Phase 6 temporary upload harness deployed, Owner test pending (5 December 2026)

- Owner approved a temporary Super-Admin-only browser test screen for the deferred live binary WebP upload path.
- Implementation adds Admin → Finance → Phase 6 Upload Test (Temporary), hidden from staff and guarded again by the server's active Super Admin permission check through the canonical `my_permissions` RPC.
- Browser re-encodes an image to WebP and blocks if the result is not smaller. Server issues three independent five-minute single-use capabilities for private-bucket upload, inspection and deletion. Object keys are limited to `phase6-upload-test/{super_admin_user_id}/{uuid}.webp`; cleanup rejects other prefixes/users.
- Production Supabase Edge Function `create-admin-site-media-upload` is ACTIVE v3 with JWT verification enabled; deployed source and helper match GitHub main.
- GitHub CI run `47555595965` passed for commit `4e4001a15a2e8de18c378148fa7b89624981b98d`: TypeScript, automated tests, production build and Edge Function type-check passed.
- Cloudflare Pages deployment `65f7582d-d6a3-49fd-ac5e-e9a38a434271` succeeded for the exact commit with canonical alias `https://hellosadiqabad.com`.
- Frontend and server guest-checkout launch flags remain false. No business, customer, order, evidence or R2 object was created by implementation/deployment.
- **Owner action pending:** run the temporary test from a signed-in Super Admin browser, wait for the PASS message (including successful deletion), and report the result. Do not close/refresh the page during the test. If cleanup retry is shown, complete it and report that separately.
- After Owner confirms PASS, remove the temporary UI and server action and verify the removal deployment. This harness alone does not complete Phase 6; actual cleanup worker failure/retry and authenticated order/proof workflows remain open.
- B1 Basic Monthly, B2 Premium Monthly, B3 Basic Yearly and B4 Premium Yearly store testing remains blocked until all Phase 6 gates pass and checkout is separately approved.

---

# Latest checkpoint — Temporary Super Admin Phase 6 upload harness prepared (5 December 2026)

- Owner approved a temporary Super-Admin-only browser test screen for the deferred live binary WebP upload path.
- Implementation adds a dedicated tab under Admin → Finance, visible only to an active Super Admin. Server capability issuance independently checks the canonical `my_permissions` result for `role=super_admin` and `is_active=true`; staff cannot use the test action.
- Test uses the existing browser WebP compressor and production Pages endpoints. It issues independent single-use upload, inspect and delete capabilities scoped to the private R2 prefix `phase6-upload-test/{super_admin_user_id}/{uuid}.webp`; cleanup rejects any other user's prefix.
- Browser flow uploads, checks exact object key/size/MIME and immediately deletes the private object. A page-hide best-effort delete and manual cleanup retry are included.
- No real business/order/customer data is used. Checkout frontend/server flags remain false.
- Pending: automated CI, deploy matching Edge Function source, exact Pages deployment, and Owner's manual browser run. Remove the temporary UI/action after the Owner confirms PASS. This test alone does not complete Phase 6.
- Four-business plan test (B1 Basic Monthly, B2 Premium Monthly, B3 Basic Yearly, B4 Premium Yearly) must wait until Phase 6 is fully accepted and checkout launch is separately approved.

---

# Latest checkpoint — Phase 6 safe cleanup retry and access verification (5 December 2026)

- Owner approved remaining safe Phase 6 verification while explicitly deferring live binary WebP upload and keeping checkout locked.
- Rollback-only synthetic DB fixture forced six cleanup failures. Observed retry delays: 2, 4, 8, 16, 24, 24 hours. Verified no immediate reclaim before retry time and recovered a synthetic deleting row after it had been stale for 16 minutes.
- Entire test transaction rolled back. Follow-up counts: zero synthetic business, order and payment evidence rows.
- RLS enabled on private order, item and evidence tables and public R2 capability table. Owner RPCs are authenticated-only; Admin list/detail and Admin proof lookup are service-role-only. Admin Edge Function checks active Super Admin and exposes only list/detail actions; Admin UI is read-only with no mutation controls.
- Deployed Edge Functions store-payment-proof v5, cleanup-expired-store-payment-evidence v1 and admin-store-order-inspection v1 are ACTIVE; deployed entrypoint source matches main. Admin inspection has JWT verification enabled. Owner/Admin private preview paths enforce active role and scoped order access.
- Frontend and server guest checkout launch flags are both false; deployed create-order Edge Function v5 source matches main. Checkout remains locked.
- This does NOT verify an actual R2 deletion failure/retry through the Edge Function. Cron's latest succeeded record only confirms its scheduled SQL request ran; there were no evidence rows to delete.
- Remaining: actual R2 cleanup worker failure/retry, authenticated Owner/Admin browser workflow, Owner manual acceptance. Live binary WebP upload remains deferred; no bypass or launch unlock.
- No persistent test business/order/evidence data, application code, RLS, Auth or storage object was changed.

---
## Latest checkpoint — Admin data request warning fix (5 December 2026)

- Production logs identified an HTTP 300 response on the shared Admin `businesses` query, which embeds Categories and Areas. Dashboard-count request and other inspected requests returned HTTP 200. This explains the recurring one-request Admin warning on sections that load the shared business dataset.
- Live schema confirms exact FK constraints: `businesses_category_id_fkey`, `businesses_area_id_fkey`, `businesses_plan_code_fkey`.
- Updated `src/lib/api.ts` to use explicit FK hints for category/area/plan embeds in Admin business list/detail queries and the other shared business detail lookups. Added `src/lib/adminBusinessQuery.test.ts` regression coverage.
- No database migration, RLS, permissions, Auth, production records or storage objects changed.
- Main commit: `451843da365cd9827da3e0a0dab5ece90a6f0757`. CI run `47514781419` passed build and Edge Functions jobs. Exact-commit Pages deployment `a40388f1-6e44-4206-8a88-eff7c6dd16ca` succeeded with canonical alias `https://hellosadiqabad.com`.
- Production authenticated browser behavior after deployment and Owner manual acceptance are still pending. Ask Owner to check Moderation Queue, Business Field Approval, Businesses, Data Quality and other Admin tabs; warning should no longer appear and data should load normally.

---

## Latest checkpoint — Owner-directed live upload deferral and cleanup retry review (5 December 2026)

- Owner directed: skip live binary WebP upload verification for now. It is deferred, not passed. Do not bypass or weaken one-time upload capability/security checks.
- Read-only live DB check: evidence cleanup cron job is active at 02:00 UTC; latest pg_cron record (5 December 2026 02:00 UTC) says succeeded. This only confirms the scheduled SQL request ran; it does not prove the cleanup Edge Function or R2 deletion completed.
- Evaluated the deployed retry formula for attempts 1–8: 2, 4, 8, 16, then 24 hours capped thereafter. Formula confirmed via read-only SQL; no actual R2 failure was induced.
- Reviewed cleanup Edge Function and migrations: capability-scoped private R2 delete, retry scheduling, and 15-minute stale-deleting reclaim are present in source. Actual R2 failure/retry integration remains unverified.
- Owner/Admin browser workflow and Owner manual acceptance remain pending. Checkout remains locked.
- Current main source checkpoint before this documentation update: `0ef90d632ee2d4821f63d73a564342196b640d52`. No application code or production data changed in this checkpoint.

- Documentation commits: feature-plan `a37b9a9934aefe0d314d1d174d84b80c80432585`, handoff `34625867fb21b6c9eb11f52b2b5c237c6f154e90`, roadmap `1bd5655e4efe2b7df9af8f66753296137ef4a6ac`. Latest docs commit CI run `47513287780` passed both build and Edge Functions jobs; exact-commit Pages deployment `6a1976fa-0412-4c4d-afdc-4945977ecb33` succeeded with canonical alias.

---

## Latest checkpoint — Phase 6 phone fix, proof DB state and launch lock verified (5 December 2026)

- Active plan: `docs/PHASE_6_GUEST_CHECKOUT_MANUAL_PAYMENT_PROOF_PLAN.md`. Phase 6 is NOT complete; checkout remains locked. Owner-approved private evidence retention is 180 days after completion/cancellation.
- Latest verified source/docs checkpoint: `7f4adf379eddd1e4ec4ab2694b5e45b27f5bcec5`; GitHub CI run `47481461228` passed dependency gate, TypeScript, 272 + 69 automated tests, production build and Edge Function type-check. Cloudflare Pages deployment `e17271de-3f09-4c45-823b-8c1edbfaf15a` succeeded with canonical alias https://hellosadiqabad.com.
- Phase 6 migration history: all ten original live Phase 6 entries now have exact versioned source files, matched byte-for-byte against live ledger statements. Reconciliation commit `eaf8f3e98a3840cfd72ccf4a51d834668660ea0b`; no historical SQL was replayed.
- Phone regex forward fix: live migration `20261205045226_phase6_fix_guest_order_phone_regex`; matching file `supabase/migrations/20261205045226_phase6_fix_guest_order_phone_regex.sql`. Only `private.create_guest_store_order` changed to `^[+]923[0-9]{9}$`. File content matches the exact applied ledger statement. Function security/search_path and grants unchanged.
- Guest-order rollback-only matrix passed: valid/invalid Pakistani phone, server-authoritative product/variant pricing, immutable snapshots, idempotent replay, changed-payload conflict, disabled method, unknown product, invalid/missing variant, duplicate lines, COD minimum/fee/area and initial unpaid states.
- Database-only proof lifecycle rollback test passed: guest token binding, proof initiation, exact private object-key/MIME/size binding, simulated consumed upload capability, confirmation/replay, Owner verification, fulfilment, 180-day retention and cleanup metadata deletion. All fixtures rolled back; post-test Auth/business/order/item/evidence/capability counts are zero. No binary image was uploaded to live R2.
- CI media API unit tests passed for capability-scoped upload, MIME/signature spoofing checks, private read/no-store behavior and object scoping. These tests use mocked storage; they do not replace live R2 integration.
- **Production lock verified:** live POST to `create-guest-store-order` with an empty JSON body returned HTTP 503 and `Guest checkout is not open yet.`. No order was created. Deployed Edge Function v5 matches GitHub source and its launch flag is false; StoreCart frontend launch flag is also false.
- Function privileges remain anon=false, authenticated=false, service_role=true. Supabase advisors reviewed: leaked-password protection disabled, 19 authenticated SECURITY DEFINER findings, one duplicate Offers index and six multiple-permissive-policy findings. No unrelated fixes were made.
- Remaining Phase 6 work: live R2 proof upload/inspection and actual delete/retry, browser WebP compression, Owner/Admin private preview, authenticated Owner/Admin production journeys and Owner/Public manual acceptance. Keep checkout locked until all pass.

---
## Latest checkpoint — Phase 6 Guest Checkout & Manual Payment Proof approved (4 December 2026)

- Owner explicitly approved Phase 6 implementation on 4 December 2026.
- Active plan: `docs/PHASE_6_GUEST_CHECKOUT_MANUAL_PAYMENT_PROOF_PLAN.md`.
- Read-only production audit: no dedicated order/cart/customer-payment tables exist; existing subscription Finance workflows must remain separate. Live product/variant schema and product RLS are present.
- Existing Cloudflare Pages production project `hello-sadiqabad` has `MEDIA_PRIVATE` and `MEDIA_PUBLIC` R2 bindings. Existing single-use R2 capability, private image read route, WebP compression helper and server-side `check_rate_limit` RPC are available for reuse.
- Latest baseline main commit `165a25f16427cc902994114bd40d5b10fa95dd9a`; CI run `47394410311` passed; exact commit Pages deployment `52643289-8f80-4372-b430-cedcbe6fa17b` succeeded and has canonical alias `https://hellosadiqabad.com`.
- No production business/customer/order/payment data was changed during discovery.
- Implementation is staged: (1) Owner payment/COD settings, (2) guest cart/order creation, (3) private payment proof + Owner verification, (4) Owner operations + Super Admin read-only inspection.
- Payment screenshot retention policy needs Owner confirmation before automatic deletion is implemented. Recommended default is 180 days after order completion/cancellation. No evidence deletion job is authorized yet.
- Phase 5 product/offer implementation remains deployed; combined Owner/Public manual acceptance stays deferred until planned Owner Portal/public-side features are ready.
- **Next action:** continue Phase 6 Increment 1 after resolving any required policy decisions; preserve all existing subscription Finance records, RLS, private media, and production data.

---

## Latest checkpoint — Owner optional business content removal, Increment 3 manually accepted (4 December 2026)

- Owner explicitly confirmed all six supplied production manual checks passed: saved service removal updates the public listing while the business remains published; saved social links and promotional video URLs can be removed; pending service approval does not restore a deleted service.
- Increment 3 manual acceptance is **PASSED**. Increment 1 Product/Offer soft-delete and Increment 2 Gallery/Product Photo/Offer Poster deletion are also recorded as manually accepted in the feature plan.
- Implementation commit: `5c6aa540c9409b65b9cb6716a984750138379095`; migration: `20261204175626_owner_optional_content_removal_increment_3`; CI run `47392920926` passed; exact-commit Pages deployment `fed7f1d1-dd31-4c1f-a102-d190426859e0` succeeded with canonical alias.
- No production business content was changed for testing. Manual confirmation is Owner-reported end-to-end UI acceptance; no separate independent browser/storage audit is claimed.
- **Next active workstream:** continue the already owner-approved Phase 5 Store foundation work in the order documented in `docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md`. Before implementation, inspect the current Phase 5 checkpoint, active store plans, source, live schema/migration ledger, RLS, and deployment config. Keep the previously deferred combined Owner/Public manual-testing window intact.

---

- Owner explicitly approved Increment 3 on 4 December 2026.
- Live Supabase migration `20261204175626_owner_optional_content_removal_increment_3` is applied and its source file is tracked on GitHub `main`.
- Implementation commit: `5c6aa540c9409b65b9cb6716a984750138379095`.
- Owner Listing Editor now has immediate removal controls for saved English/Urdu service entries, video URLs and Facebook/Instagram/YouTube/TikTok links. Additions/edits remain in the existing Admin approval workflow.
- RPC `public.owner_remove_optional_business_content(uuid,text,text)` is SECURITY INVOKER; it delegates to `private.owner_remove_optional_business_content`, which checks authenticated active Owner + exact business ownership, only accepts the seven eligible optional fields, updates the selected value, preserves published status, records server-derived audit history and synchronizes pending `owner_service` request payloads so approval cannot restore a removed service.
- Only the removal helper sets the transaction-local plan-check bypass. The RPC cannot set or replace content; required identity/contact, website URL, listing/account/Auth, plan and financial fields remain outside scope.
- Rollback-only synthetic SQL test passed for English service, video and all four social links, cross-Owner denial, repeat-delete rejection, pending request synchronization, published/core-field preservation, Free-plan legacy content removal and audit rows. All synthetic fixtures rolled back.
- Production inventory at implementation time: 561 published businesses; 24 with English services; none with Urdu services, video URLs or social links. No real business records/content were changed.
- GitHub CI run `47392920926` passed TypeScript, automated tests, production build, dependency security gate and Edge Function type-check. Exact-commit Cloudflare Pages deployment `fed7f1d1-dd31-4c1f-a102-d190426859e0` succeeded for this commit and has the canonical `https://hellosadiqabad.com` alias.
- Supabase security review found no new public SECURITY DEFINER warning for this increment. The project still has 19 existing authenticated SECURITY DEFINER warnings and leaked-password protection disabled. Performance review still reports one pre-existing duplicate Offers index and three existing multiple-permissive-policy findings.
- Owner manual acceptance for Increment 3 is **PASSED** (Owner confirmation on 4 December 2026). No fake public content was created.

---

## Latest checkpoint — Owner content self-deletion manually accepted (4 December 2026)

- Owner explicitly confirmed that all six production manual test steps passed: direct Gallery Photo deletion, Product Photo deletion, Offer Poster deletion, Product and Offer soft-delete with linked media no longer public, and cleanup retry when pending.
- Owner manual acceptance for Increment 2 is now **PASSED**. Do not leave it pending in future status reports.
- Implementation, migrations, rollback-only SQL evidence, CI run `47387058665`, Pages deployment and Supabase Edge Function verification are recorded in the Increment 2 checkpoint immediately below and in `docs/OWNER_CONTENT_SELF_DELETION_PLAN.md`.
- Do not overstate a separate R2 storage audit: the earlier pre-test production inventory had no active media assets, and the Owner's confirmation is recorded as end-to-end manual acceptance, not as an independently inspected storage-object inventory.
- **Next planned task:** Owner content self-deletion Increment 3 — allow removal of eligible optional service entries, video URLs and social links, preserving required business identity/contact fields and existing Admin approval/audit safeguards. This is a separate scope; obtain explicit Owner approval before coding.
- Earlier verified GitHub `main` baseline before the Increment 2 acceptance update: `6cba668db753ce62bb9ab030352bb4cc1ad12cf7`.

---


## Latest checkpoint — Owner content self-deletion, Increment 2 (4 December 2026)

- Owner-approved scope implemented in the working changes: direct Owner deletion of pending/published/rejected Gallery Photos, Product Photos and Offer Posters; Product/Offer soft-delete also queues linked media cleanup. New uploads and edits still follow the existing Admin approval flow. Orders, customers, payments, receipts, financial history, business listings and Owner/Auth accounts remain protected.
- Live migrations applied: `20261204171723_owner_media_cleanup_queue_and_direct_delete`, `20261204172144_fix_owner_media_cleanup_business_guard`, `20261204172217_grant_private_schema_usage_to_service_role_for_media_cleanup`, and `20261204172253_fix_owner_media_cleanup_service_role_claims`, and `20261204173003_owner_media_cleanup_access_and_offer_fk_index`. Source files for these migrations are being committed together with the feature code.
- The database RPC removes the public URL/reference and marks the asset `unpublished` in the same transaction, writes `owner.media_deleted` audit history, and inserts one private cleanup job per asset. Product/Offer tombstones remain; tracked linked media is queued without hard-deleting structured records or relationships.
- `owner-delete-business-media` validates the active Owner and exact business ownership, claims due cleanup jobs, deletes R2 objects through single-use capabilities, and removes legacy Supabase Storage objects. Failures remain in a private retry queue with exponential backoff. Retry is Owner-triggered from the media managers or Product/Offer pages; no background cron was added.
- Rollback-only synthetic SQL test passed for Gallery direct delete, Product and Offer media cascade, immediate public-reference removal, Product/Offer tombstones, cross-Owner denial, idempotency, audit rows, service-role job claim and completion. All synthetic Auth/profile/business/Product/Offer/media/audit/job fixtures rolled back. No live business/customer/media data was changed.
- Live media inventory before the test contained no active Gallery/Product/Offer assets (two historical Gallery assets were already unpublished); no production R2 object deletion was attempted. Real R2 deletion behavior remains to be verified after an Owner has eligible media.
- Feature commit on `main`: `fdc1ffeef71810798293abecbebc1390c0c19db1`. GitHub CI run `47387058665` passed both `build` (TypeScript, automated tests, dependency security gate, production build) and `edge-functions`. Exact-commit Cloudflare Pages deployment `7a460c36-b40a-4521-9e58-2235658c2d72` succeeded and serves canonical alias `https://hellosadiqabad.com`. Supabase Edge Function `owner-delete-business-media` is ACTIVE version 2 with JWT verification enabled; its entrypoint and shared R2 capability dependency were compared with GitHub `main` and match exactly. Supabase security/performance advisors were rechecked after migration `20261204173003`: the cleanup table has an explicit deny-client RLS policy, the Offer media FK has a covering index, and none of the new Owner cleanup RPCs appear in the authenticated SECURITY DEFINER warning list. Pre-existing unrelated advisor findings remain. Production R2 object deletion remains unverified because there were no active production Gallery/Product/Offer media assets to safely delete. Owner manual acceptance for Increment 2 was **PASSED on 4 December 2026** after the Owner confirmed all six deployed test steps.
- Historical ledger entry `20261204151327_owner_direct_media_removal` still has no matching source migration file and no corresponding direct-delete objects were present in the live schema. It was not guessed or recreated; the additive migrations listed above are the verified implementation source.
- Active plan: `docs/OWNER_CONTENT_SELF_DELETION_PLAN.md`.

## Previous checkpoint — Owner content self-deletion, Increment 1 (4 December 2026)

- Owner explicitly approved the policy: Owners may directly remove their own eligible content without an Admin request; new publication and edits remain Admin-approved. Orders, payments, receipts, financial history, business listing/account and Auth accounts remain protected.
- Live Supabase migration `20261204150206_owner_direct_content_deletion` adds `deleted_at` tombstones for Products and Offers, owner-checked soft-delete RPCs, audit records, idempotency and anti-reactivation/edit guards.
- Rollback-only SQL verification passed for own Product/Offer deletion, cross-Owner denial, repeat-delete idempotency, reactivation blocking and audit history. All synthetic test users, businesses, products, offers and audit rows were rolled back; no live business/customer data was mutated.
- Current live catalogue snapshot before implementation: one Product with no legacy image and zero approved product-photo URLs; zero Offers. The existing Product was not modified.
- Implementation commit on `main`: `27913a71cc847debf757f4720e74693f6d9c3ffb`. GitHub CI run `47361272385` passed both `build` and `edge-functions` jobs. Cloudflare Pages deployment `6cf33b27-e770-440f-811a-77e4f5bd6d7c` succeeded for the exact commit and has the canonical `https://hellosadiqabad.com` alias. Live schema and function privileges were rechecked; no Product/Offer or audit rows were changed. Positive public-route verification with a real active Product/Offer and Owner manual acceptance remain pending. Direct Owner removal of Gallery Photos, Product Photos, Offer Posters and optional business content remains in the next increments.
- Active policy/implementation plan: `docs/OWNER_CONTENT_SELF_DELETION_PLAN.md`.

## Latest checkpoint — Phase 5 public Offer detail pages & SEO (4 December 2026)

- Public Offer detail route `/offer/:slug`, offer-by-slug public API, Offers-list links and internal business/product links are implemented.
- The API and crawler expose only current active offers attached to published businesses. The effective plan's offer entitlement is checked, and linked products are limited to public RLS-visible active products.
- Offer pages include canonical metadata, Open Graph/Twitter previews, safe poster/business images, Offer + BreadcrumbList JSON-LD, validity dates, discount/terms, plan-gated WhatsApp inquiry, and share/copy using the canonical URL.
- Crawler handler uses the Supabase publishable key and public RLS only. Unknown and unpublished offers return 404/noindex. Dynamic sitemap includes eligible active offer slugs.
- Automated tests cover published offers, unknown slugs, unpublished businesses, crawler metadata and structured data. GitHub CI run `47354421681` passed TypeScript, all automated tests, production build, dependency security gate and Edge Function checks.
- Implementation commit on `main`: `bd4952524f1eea82a35e54ef57b2bfa2359e519a`. Cloudflare Pages exact-commit deployment `4ccfccd7-9c9f-46f4-b9eb-970bac009f4e` succeeded and serves `https://hellosadiqabad.com`.
- No database migration or production data mutation was required. Live offers count remains zero; no fake Offer/business data was created. Positive production route verification with a real approved Offer is still pending. Manual Owner/Admin acceptance remains deferred until the full Phase 5 Owner/Public feature set is ready.
- Owner confirmed the direct self-deletion policy on 4 December 2026. Increment 1 implements Product/Offer soft-deletion; see the latest checkpoint and `docs/OWNER_CONTENT_SELF_DELETION_PLAN.md`. Remaining media and optional business-content deletion increments are still pending.

## Latest checkpoint — Phase 5 moderated Offer posters (4 December 2026)

- Owner confirmed one poster per approved offer for Basic and Premium; Free has no poster entitlement. Multiple-image offer galleries are deferred.
- Owner workflow: Admin approves the Offer first, then its Owner can upload one poster. Uploads are resized/re-encoded to WebP (max 1600px / 5 MB) and blocked unless output is strictly smaller than original.
- Uses the existing single-use private R2 media capability flow and `business_media_assets`; pending files remain private. Server checks Owner/business/approved Offer association, effective plan, one-poster capacity and consumed capability.
- Admin moderation uses the existing Business Field Approval → Business, Product & Offer Photo Reviews queue. Approval validates bytes/MIME/signature, promotes to public R2 and writes `offers.image_url` through a service-role-only finalizer. Rejection/unpublish and Owner removal requests are audited.
- Live migration `20261204134129_phase5_offer_posters_moderated_r2` applied after rollback-only DDL rehearsal. Read-only verification confirmed the offer media column, same-business composite FK, offer media check, and RPC execution privileges. Existing 11 media rows unchanged; zero live offer rows and zero offer media rows at migration time.
- Implementation commit: `3e58418ae1a91df8932109fa5404312c51d50499`. CI run `47347292187` passed (Edge Function type-check, TypeScript, automated tests, production build). Cloudflare Pages production deployment `4d9b461f-cb72-4cb1-b6f8-b45282f31241` succeeded for the exact commit and alias `https://hellosadiqabad.com`. Supabase Edge Functions are active: upload v10, review v13; deployed source was compared with GitHub and matched.
- Separate Public Add Business smoke run `47347292279`: mobile/desktop Add Business and Government Jobs social preview passed; Government Schemes WhatsApp-share assertion failed with 2 actual vs 1 expected. No Government Schemes source files changed in this increment; keep this unrelated check visible and do not alter it as part of Offer posters.
- Offer poster production end-to-end cannot be exercised yet because live offers count was zero at migration time; no fake business or offer was created. Owner/Admin manual acceptance remains deferred until the full Phase 5 Owner/Public feature set is ready.

## Latest checkpoint — Phase 5 advanced offers & product linking (4 December 2026)

- Owner approved the first implementation increment. Existing `offers` table and `owner_offer` submission/Admin approval workflow are being extended; no parallel offer system is being introduced.
- Live Supabase migration `20261204130455_phase5_advanced_offer_fields_and_product_links` is applied. It adds discount type/value, terms, SEO fields, stable offer slugs and the same-business `offer_products` relationship with read-only RLS and no direct client write grants.
- The existing plan matrix remains Free 0, Basic 2, Premium 10 active offers. Server-side submission validation checks discount bounds, linked product ownership/active status and payload limits. Admin approval applies the new fields and product links atomically.
- Owner editor changes and discount labels are committed in `7c25785cda2ba4bb4b7cf4c98a8d7b07418fa14`. GitHub CI run `47340864374` passed; Cloudflare Pages deployment `d901c99f-6c5d-422c-aaac-ba03a6828323` succeeded for the exact commit and has canonical alias `https://hellosadiqabad.com`. Production route read-only verification and manual acceptance remain deferred. At the time of this prior checkpoint, poster uploads remained Admin-managed; this was superseded by the moderated Offer poster increment recorded in the latest checkpoint above.
- Superseded by the latest Phase 5 public Offer detail pages & SEO checkpoint above. Do not mark manual acceptance passed until the Owner's full-feature testing window.
- Do not create fake Finance entries for Test Business Awais.

## Latest checkpoint — Phase 5 product detail pages (4 December 2026)

- Product detail implementation is committed to `main`: immutable product slugs, Owner SEO title/description fields, `/product/:slug` page, product-by-slug public API with offline snapshot fallback, business-profile/Owner links, WhatsApp inquiry and share/copy actions.
- Live migrations applied: `20261204123056_phase5_product_detail_slugs_and_seo_metadata` and `20261204124311_phase5_product_page_analytics_type`. Existing product slugs are backfilled; slug generation is stable and database-enforced immutable.
- Product metadata uses canonical/Open Graph/Twitter tags and Product/BreadcrumbList JSON-LD. Crawler lookup and sitemap use publishable key/public RLS only; unavailable products return 404/noindex.
- GitHub CI run `47337725255` passed for exact commit `b3a5c03fb4f14e1857e58c1d495a8cdf791129f3`. Cloudflare Pages deployment and production read-only verification remain unverified. Manual acceptance remains deferred until all planned Owner/Public features are implemented.

## Latest checkpoint — Phase 5 moderated product photos (4 December 2026)

- Source implementation is prepared for direct commit to `main`: Owner product photo manager, Admin moderation cards/actions, compressed WebP upload through private R2, Admin preview/promotion/rejection/unpublish and public Business Profile rendering.
- Plan photo caps are live in `plans.limits.product_photos`: Free 0, Basic 2, Premium 5 per product. Server upload checks and product-row-locked database RPC enforce limits; pending and published media reserve capacity.
- Live migrations applied: `20261204121102_phase5_product_photos_moderated_r2`, `20261204121700_phase5_fix_product_photo_finalizer_plan_lookup`, `20261204121751_phase5_lock_down_product_media_trigger_function`, `20261204122006_phase5_protect_product_photo_urls`.
- Product photos are represented by `business_media_assets` with `media_field='product'` and `product_id`; only Admin-approved public URLs are appended to `business_products.photo_urls`. Anonymous clients cannot read private media asset rows. Product deletion is blocked until related photo assets are rejected or unpublished; terminal audit rows are preserved.
- Rollback-only SQL verification passed Basic two-photo capacity/third-photo rejection, capability binding, pending-photo delete guard, publish, Owner removal request, unpublish, reject, terminal asset preservation and privilege checks. All fixture rows and audit/status changes rolled back; test business count returned to zero.
- First SQL verification attempt exposed a service-role private-schema permission issue in the finalizer; this was corrected in migration `20261204121700`, and the complete rollback-only test passed after the fix.
- Final source/docs commit `9e9447037addcbcd08ee994bd9a4c1f3e15bc3fe` is on main. GitHub CI run `47333574716` passed Edge Function type-check, TypeScript, automated tests, dependency security gate and production build. The legacy source-pattern test was preserved and a product-photo upload test was added.
- Supabase Edge Functions are deployed and verified ACTIVE with JWT verification enabled: `create-business-media-upload` v9 and `review-business-media` v12. Cloudflare Pages deployment `fd9e7bf2-7799-44a8-86b1-20ecb207bdb6` succeeded for the same commit and has canonical alias `https://hellosadiqabad.com`.
- No product photo has been uploaded and no Owner/Admin browser test has been run; manual acceptance remains deferred until all planned Owner/Public features are implemented.
- Owner explicitly deferred all manual acceptance until all planned Owner Portal and public-side features are implemented. Do not create any fake Finance entries for Test Business Awais.

## Latest checkpoint — Phase 5 product variants (4 December 2026)

- Product variant feature is committed directly to main (commit `893151a5552cd6137b5d40bb24de47edcae4ba4a`): Owner can add/edit/remove/hide up to 30 variants per product, with English/Urdu names and optional PKR price override (blank inherits the product's base price). SKU and stock are deferred to Phase 7.
- Live migrations `20261204120015_phase5_product_variants` and `20261204120333_phase5_consolidate_product_variant_read_policy` are applied. Variants are normalized in `public.business_product_variants`, linked to both product and business with a composite FK, unique case-insensitive name per product, non-negative price override and delete cascade.
- Owner changes go through the existing `owner_product` submission and Admin approval flow; variant changes are applied atomically with product approval. Direct authenticated table writes are revoked. Public RLS returns only active variants for active products on published businesses with a positive effective product entitlement.
- Rollback-only SQL tests passed for create, update/replacement, duplicate-name rejection, negative-price rejection, product delete cascade, Owner read, archived-business anonymous denial and direct-write privilege denial. All synthetic submissions, products, variants, notifications and audit records were rolled back. No persistent business/product data was changed.
- Public Business Profile and offline public package include active variant labels and optional override prices; Owner management reads hidden variants as well.
- First product-entitlement slice is deployed: commit `ac3660e488829c968825f6eae183414b0e613548`, GitHub CI run `47329498582` passed, Cloudflare Pages deployment `c54c7fae-4bca-466f-8320-f80ee5c5b77b` succeeded with canonical alias `hellosadiqabad.com`. Production browser behavior has not been manually accepted.
- GitHub CI run `47330581327` passed Edge Function type-check, dependency security gate, TypeScript check, automated tests and production build. Cloudflare Pages deployment `56b31da5-7636-4a08-bc3f-4fea728dca26` succeeded with canonical alias `https://hellosadiqabad.com`. Production browser behavior has not been manually accepted.
- Manual UI acceptance remains deferred until all Owner Portal and public-side features are implemented, per Owner instruction.

## Current active work — Phase 5 Store foundation (4 December 2026)

- Owner approved continuing the Phase 5 store work and explicitly deferred all manual testing until the planned Owner Portal and public-side feature set is implemented. Do not ask for incremental UI testing during these phases; keep automated checks and security verification active.
- Implemented first slice: plan-based active product entitlements are Free 0, Basic 10 and Premium 80. Live migration `20261204114938_phase5_plan_based_active_product_entitlements` is applied.
- Database trigger enforces active product limits from the effective plan. Hidden products do not consume slots; editing an already-active product remains allowed even if the plan has since been downgraded. Public product reads require a published business with a positive effective product entitlement.
- Owner Products UI displays the effective plan cap, counts active products, and accounts for pending new-product requests. Public and offline product reads are active-only and plan-gated; Owner management can still view its hidden products online. Existing Admin approval remains in place.
- Existing product data was not deleted or modified. The one existing product row is attached to archived Premium business `ARTS APPAREL`; the designated `Test Business Awais` was not changed. Rollback-only SQL tests for Basic 10/11, Premium 80/81 and Free active-product rejection passed; all test rows and temporary plan changes were rolled back.
- Next Phase 5 slices: custom variants, multiple product photos through mandatory compression and existing R2 moderation lifecycle, stable public product detail/share URLs and WhatsApp inquiries, then advanced offers with linked products and discount/terms fields.
- Phase 4 monthly schedule Admin/Owner UI acceptance and final regression are also deferred until the combined feature-testing window. Do not create a fabricated receipt or Finance test assignment. Keep Awais archived.

# Hello Sadiqabad — New Chat Handoff

## Current Phase 4 continuation — 4 December 2026

- Owner confirmed the six Plan & Payment comparison/monthly-yearly selection UI tests passed. This acceptance is separate from monthly Admin-configured installment schedule acceptance.
- Free lifecycle and yearly 40/30/30 billing remain implemented and rollback-tested. Existing pricing, expiry, reminders, immutable receipts and historic assignment snapshots remain as owner-approved.
- Admin-configured monthly schedule is implemented: Super Admin configures 2–12 future monthly installments only for an individual monthly paid assignment with a genuine initial receipt and remaining balance. The initial receipt is represented as the paid first row; remaining net balance is evenly split with final-paisa rounding. It never changes subscription expiry, entitlements or publication.
- Admin Finance provides one-time schedule setup and history; Owner My Payments displays the Owner-scoped schedule read-only. Receipt and adjustment ledger remains append-only. Monthly reminders run daily at 02:10 PKT; yearly reminders 02:05 PKT; Free expiry 02:00 PKT.
- Applied migrations: 20261204111323_phase4_admin_configured_monthly_installment_schedules; 20261204111856_phase4_consolidate_monthly_schedule_into_finance_rpc; 20261204112358_phase4_require_future_monthly_installment_due_date. Same-day/past first due dates are rejected server-side and the Admin date input requires tomorrow or later.
- Controlled rollback-only SQL tests passed for split/rounding, future-date/count/duplicate/payment/plan guards, reminder deduplication, grace/default and later-receipt recovery. All synthetic business/assignment/receipt/installment/notification/event rows were rolled back; post-test live counts are zero.
- Latest application commit 23832982ad92417d1d87df77e86645aa012da3e2 passed CI 47324920583 and exact Pages deployment 3a7f3bc3-3501-4ea5-ae0e-bc02c912766e succeeded with canonical alias https://hellosadiqabad.com. Production browser behavior has not been independently confirmed.
- Security Advisor still reports 19 existing authenticated-callable SECURITY DEFINER warnings, 3 RLS-enabled/no-policy INFO findings and leaked-password protection disabled. Monthly setup reuses the existing Super Admin-checked Finance RPC; no new public RPC was added.
- Owner selected `Test Business Awais` (`test-business-awais-x1z`) as the designated monthly-schedule UI test record. Live inspection found it is archived, has an active linked Owner account, and has no Finance assignment or receipt. Global Finance ledger has 0 assignments, 0 receipts and 0 installments. Do not unarchive/publish it or fabricate a payment. Once a genuine initial payment is received and independently verified, create the clearly-labelled assignment and complete Admin/Owner UI acceptance; until then manual acceptance remains blocked.
- Phase 4 remains incomplete until monthly Admin/Owner manual acceptance and final regression. Login-attempt lockout remains intentionally skipped; Phase 1 remains last after Phases 2–9.


## Current status — 4 December 2026
- Phase 2A primary Owner provisioning/first-login journey: Owner manually confirmed passed. Separate duplicate-email and normal later Admin-approved password-change checks remain pending.
- Phase 2B-2 Owner presence: Owner confirmed all applicable manual tests passed. Release commit `b9a442287cbbee1058f1fe6a999eac429f5fab74`, CI `47300359972` passed, and Pages deployment `8811099c-7582-4d84-951a-9be3c299dbb0` succeeded.
- Phase 2B-1 login-attempt lockout: intentionally skipped by explicit Owner direction. No Supabase plan/billing upgrade and no bypassable gateway-only workaround.
- Phase 3 Admin business controls/global WhatsApp contact: migrations `20261204090102_phase3_business_whatsapp_and_audit_metadata` and `20261204091050_phase3_audit_metadata_reconcile_from_reliable_events` applied; private audit metadata/RLS verified. Current metadata: 545/566 creators and 555/566 latest meaningful editors known; remaining history stays Unknown. Application code commit `5397bf66dd60bd196907d1fc3909b7f805d3f80f`, type alignment commit `1790374ce72479a3e3e7a2438292a979cec71e1f`, final CI `47304254271` passed, and application Pages deployment `1176f331-1395-4f8d-9870-e9189fcde168` succeeded for release commit `38855d21771b044abbd99667b91cc4a7c5a31e67` with canonical alias. Owner confirmed all seven manual tests passed on 4 December 2026.
- Security Advisor after Phase 3: new metadata table is RLS-protected (anon SELECT denied; authenticated SELECT only under Admin/staff policy; authenticated writes denied); new capture trigger function is not reported. Existing project-wide warnings remain: 19 authenticated-callable SECURITY DEFINER RPCs and leaked-password protection disabled.
- Phase 4 — Owner-approved effective date 4 Dec 2026 (PKT): Free six months from publication; Basic Rs. 500/month or Rs. 4,500/year; Premium Rs. 1,200/month or Rs. 9,999/year; Free reminders 10/7/3/1 + seven-day grace; yearly 40/30/30 + ten-day grace; monthly installments only when Super Admin configures an individual monthly assignment. The five explicitly identified test businesses were archived and their approved test Finance records were cleaned up without deleting business/Owner/Auth/media history. Free clocks and lifecycle, yearly billing, and Admin-configured monthly schedule are implemented. Monthly schedule migrations are applied, rollback-only tests passed, CI 47324920583 passed and exact Pages deployment 3a7f3bc3-3501-4ea5-ae0e-bc02c912766e succeeded for commit 23832982ad92417d1d87df77e86645aa012da3e2. Monthly Admin/Owner manual acceptance remains pending because Finance ledger has no eligible assignment/receipt; do not fabricate payments.
- Next: obtain approval for a clearly labelled monthly schedule UI test assignment only if a genuine verified initial payment and linked test Owner can be provided; otherwise wait for an eligible genuine payment. Then complete final Phase 4 regression. Login-attempt lockout remains skipped. Phase 1 remains last after Phases 2–9.


## Mandatory first step
Read **`docs/PROJECT_WORKING_RULES.md`** before any project work. It is the permanent canonical user-rules file. The user's approval applies only to the scope they explicitly approve.

## Phase 3 — Admin business controls and global contact: Owner manual acceptance passed (4 December 2026)

1. Super Admin: open Admin → Businesses, edit an existing published business and confirm **Enable public WhatsApp button** can be switched OFF and ON.
2. Set **Use primary phone as WhatsApp number** ON; change the primary phone and confirm the WhatsApp value follows it. Switch it OFF and confirm a dedicated WhatsApp number can be entered.
3. Enter an invalid/landline WhatsApp number while enabled and confirm the Admin form rejects the changed value. Turn the feature OFF and confirm the business public page/card no longer shows its WhatsApp action.
4. For a business with a valid Pakistani mobile number, enable WhatsApp and confirm the public card and Business Profile show the WhatsApp action only when the current plan feature permits it.
5. Admin → Settings & Pages: change the Official WhatsApp Number to a valid Pakistani mobile number and save. Confirm the floating WhatsApp action on a public page and Owner Portal opens the configured contact. Blank the setting and confirm the floating action disappears.
6. On mobile and desktop, test LTR and RTL pages. Confirm the floating action does not cover navigation, form fields, important CTAs, cookie/install prompts or keyboard focus.
7. Admin → Businesses: confirm Created and Updated timestamps display in PKT with actor names where known. Historical unknown actors must remain labelled Unknown; no fabricated name/time is acceptable.
8. Confirm the Owner can still edit allowed business contact fields, while the Admin-only enable/same-as-phone controls cannot be changed through Owner APIs. Confirm public/anon users cannot read the private audit metadata table.

Owner confirmed all seven supplied tests passed on 4 December 2026. Manual acceptance is complete. Do not use real customer data or create test businesses for any future regression tests.

## Repository workflow
- Repository: `samt87804-gif/Hello-Sadiqabad`
- Work directly on `main`; no feature branches and no Pull Requests.
- Preserve existing data and working workflows.
- After every approved change, run checks, verify production deployment, and give the user simple manual test steps.

## Canonical project documents
- `PROJECT_ROADMAP.md` — one current project-wide roadmap and owner acceptance status.
- `docs/PROJECT_WORKING_RULES.md` — permanent rules; do not change unless the user asks.
- `docs/NEW_CHAT_HANDOFF.md` — this short starting guide.
- Active feature plans remain in `docs/`; historical, duplicate, superseded and AI Studio planning documents are in `docs/archive/`.
- Archive contents are historical evidence, not active implementation instructions.

## Production baseline (26 November 2026)
- Production website: https://hellosadiqabad.com
- Business Registration & Admin Approval module: user manually tested and explicitly confirmed it works well.
- Monthly Owner Plan & Payment workflow has been implemented and deployed: Free/Basic/Premium comparison, Basic Rs. 700/month, Premium Rs. 1,500/month, paid-only Website URL entitlement, JazzCash/Easypaisa/UBL instructions, payment reference submission, Admin verification, one-month activation, renewal, expiry visibility and audit trail.
- Image uploads now use a shared WebP compression flow; upload is blocked if the output is not smaller than the original.
- The Owner/Admin acceptance tests for the new plan/payment workflow are still pending. Do not claim owner acceptance until the user reports successful tests.

## Current project audit approach
The old roadmap contains legacy unchecked items. Do not assume every unchecked item is still outstanding or bulk-mark items complete. Ask the user to test old features one workstream at a time using short, practical steps, and record only the user's confirmed result.

## First manual acceptance document
See `docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md` for the new plan/payment and paid website URL tests.


## Current workstream — Admin Finance & Direct Plan Assignment (26 November 2026)

- Active scope: [docs/ADMIN_FINANCE_AND_PLAN_ASSIGNMENT_IMPLEMENTATION_PLAN.md](ADMIN_FINANCE_AND_PLAN_ASSIGNMENT_IMPLEMENTATION_PLAN.md).
- Owner explicitly requested this work in the current conversation; no new chat is needed.
- Add Admin ability to assign Free, Basic or Premium to any business without an Owner request, including partial-payment and zero-fee/waived assignments. Admin records agreed fee, actual amount received and outstanding balance.
- A dedicated Super Admin Finance page/immutable receipt ledger is required. Only actual receipts count as income; waived and outstanding amounts remain separate.
- Read-only audit found the existing raw Plan Tier dropdown in Admin Business Editor can change plans without financial accounting. Replace it with the audited assignment flow, preserving the ability to change plans.
- Existing Owner-request payment submission/verification and one-month activation/renewal remain unchanged; approved Owner requests must create ledger records atomically.
- Implementation is now deployed to production. Migrations `20261126120000_admin_plan_finance_ledger_and_assignment`, `20261126124500_guard_business_plan_financial_assignment` `20261126130000_fix_owner_plan_financial_period_start`, `20261126133000_allow_fk_cleanup_on_immutable_plan_receipts` and `20261126140000_admin_finance_assignment_history` are applied.
- Business Editor's raw Plan Tier dropdown has been replaced with a Super Admin-only **Assign / Change Plan** workflow. Admin enters agreed fee, amount received now, payment method/reference and reason for any discount/waiver. Outstanding is calculated and later instalments append new immutable receipts.
- Finance page includes actual collections (today/month/lifetime), outstanding, waived, Basic/Premium collections, payment-method and assignment-kind summaries, searchable/date-filtered receipt ledger, full plan assignment history (including Free and fully waived/zero-receipt events), separate CSV exports and outstanding-balance instalment entry.
- Existing Owner payment request UI and review RPC behavior remain intact; an after-update trigger records a receipt only when the existing Owner request is explicitly marked done and payment_verified=true. The one historical verified Owner payment was backfilled as Rs. 700; no revenue was inferred from plan labels.
- Security: financial tables are private, RLS-enabled and have no direct client grants; public RPCs check Super Admin authority. Direct authenticated updates to business plan fields are blocked except through trusted audited workflows.
- Verified in rollback transactions: partial payment plus two instalments, full waiver/zero receipt, Super Admin assignment RPC, direct-update guard, non-admin dashboard denial and a simulated verified Owner approval creating one linked receipt with the correct renewal period start. GitHub CI passed for latest UI commit `2573a4782ac3a10961be45a72df001eaca5752ed` (run `45878673559`); Cloudflare production deployment `ba2ba359-801a-4a8c-ae1b-c917aeaa6079` succeeded for that commit. Finance CSV exports also guard against spreadsheet formula injection.
- Owner manual acceptance is still pending. Do not claim the workflow is accepted until the Owner tests it in production.


## Current workstream — Owner Financial Profiles, Payment History & Approval Workflows (27 November 2026)

- Owner-approved scope is implemented on `main`. Active plan: [docs/OWNER_FINANCIAL_PROFILE_AND_PAYMENT_HISTORY_PLAN.md](OWNER_FINANCIAL_PROFILE_AND_PAYMENT_HISTORY_PLAN.md); manual checklist: [docs/OWNER_FINANCIAL_PROFILE_ACCEPTANCE_CHECKLIST.md](OWNER_FINANCIAL_PROFILE_ACCEPTANCE_CHECKLIST.md).
- Admin → Owners: Super Admin can click an Owner name / Financial Profile and view account, linked businesses, plan assignment history, original/net receipts, adjustments, balances, correction requests, profile requests and audit events.
- Owner Portal → My Payments: read-only Owner-scoped history and aggregate totals; Owners can submit correction requests only. No direct payment-ledger edit/delete UI.
- Admin direct correction/reversal and Owner-request review both create append-only adjustment rows. Original receipts remain intact; corrected amount zero means reversal. Finance dashboard, ledger, assignments, balances, installment validation and CSV use net adjusted amounts.
- Owner Full Name/Phone updates require approval; password change remains self-service. Live `owner_edits_require_approval=true` and existing business listing moderation remain unchanged.
- Live migrations applied to the existing Supabase project: `20261126193259` (`owner_financial_profiles_and_payment_corrections`) and `20261126193516` (`admin_direct_receipt_correction`).
- SQL rollback/adversarial checks passed: Owner scope isolation, Super Admin restriction, direct profile edit guard, approved profile update, corrected receipt delta, unchanged original receipt, Finance totals/ledger/balances, adjustment immutability and installment overpayment rejection.
- Feature commit: `c5ea0e23118be7785ff7b1e60b63104938fbb0b6`. Cloudflare Pages production deployment `9d78a58f-1157-4211-bd02-0cbce0a8b24f` succeeded (build and deploy stages).
- Documentation-cycle rule added to `docs/PROJECT_WORKING_RULES.md` (commit `a74df37eb8dcc45887ac05b897cf91756b0a39e6`): read canonical docs and directly relevant source at each task/phase, update plan/roadmap/handoff, and tick only verified work.
- GitHub Actions CI run `45885425664` passed: `build` and `edge-functions` jobs; npm audit high/critical gate, TypeScript typecheck, automated tests, production build and Edge Function typecheck all succeeded.
- Remaining: authenticated browser/device smoke tests and Owner manual acceptance. Do not claim acceptance until Owner confirms.
- Continue from Phase F3/Phase G. Do not re-request a source ZIP.


## Current workstream — Owner Portal audit and improvements (27 November 2026)

- Owner explicitly approved the full implementation roadmap in this conversation. Continue Phase 0 first, then follow [docs/OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md](OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md) in order.
- Canonical rules remain authoritative: direct commits to `main`, no branches/PRs, preserve all workflows/data, read canonical docs and relevant source before each phase, update this handoff/roadmap/plan continuously, and explain practical Owner test steps.
- Phase 0 confirmed issue: authenticated users had table-wide SELECT on `public.submissions`; Owner RLS allows reading their own eligible submissions and the Owner API selected the internal `admin_note` column.
- Live additive RPC migration applied: `20261126202451` (`owner_submission_private_notes_rpc`). RPC is SECURITY DEFINER with empty search_path, checks Super Admin or `moderation.review`, and anon cannot execute it.
- App commit `2d3f306839e17500abaa5f2b6bd7216bcdfc2330` removes `admin_note` from the Owner history query and switches Business Field Review to the Admin-only RPC. CI run `45890993686` passed (TypeScript, tests, build, Edge Functions); Cloudflare Pages production deployment `7bf8e537-e786-4688-a283-8d0c16dbd355` succeeded for the same commit.
- Live migrations applied: `20261126202451` (`owner_submission_private_notes_rpc`), `20261126202642` (`restrict_owner_submission_private_note_select`) and `20261126202723` (`restrict_submission_assignment_column_select`). Authenticated has no table-wide SELECT on `public.submissions`; `admin_note` and `assigned_to` SELECT are false; required safe columns remain selectable.
- SQL rollback/auth simulation denied non-Admin private-note RPC access and verified the Super Admin RPC can return a private-note row without exposing note text in test output. Supabase advisor shows its generic SECURITY DEFINER warning; the function contains explicit Super Admin / `moderation.review` checks. Other pre-existing advisor findings remain separate.
- Do not replay `20261127100000_owner_financial_profiles_and_payment_corrections.sql`: the live ledger already records the financial feature under `20261126193259` and `20261126193516`. This repo/live mismatch was observed and must remain explicit.
- No Owner manual acceptance has been performed for this new workstream. After CI/deployment and permission verification, give the Owner practical steps and wait for their report.


### Phase 0 practical acceptance — still required

1. **Super Admin:** sign in to `https://hellosadiqabad.com`, open Admin → Business Field Review, open a request that has an earlier private note, and confirm the “Previous note” still appears. Add a test note to a designated test request and save; confirm the note is retained after refreshing.
2. **Owner:** sign in with an Owner account, open Owner Portal → My Businesses / request history, and confirm the Owner's own requests and statuses still load. Confirm no internal Admin note is shown.
3. **Plan payment:** open Owner Portal → My Payments and Plan, confirm payment history, pending correction status and plan request information still load normally. Do not submit a real payment or correction just for testing.
4. Report any error text or screenshot. Do not include passwords, payment secrets or private account details.

- Phase 0 technical implementation is deployed; Owner manual acceptance is not yet confirmed. Continue to Phase 1 only after this manual check or record the Owner's decision to proceed with acceptance pending.


### Phase 1 — data correctness (implemented, CI-passed and deployed)

- Owner's pending-review counter now counts both `new` and `in_review` submissions.
- `updateInquiryStatus` now assigns `handled_by` only when status becomes `handled`; a simple `read` action changes only status/time and preserves the handler field. Demo mode follows the same behavior.
- Added tests for both behaviors in `src/lib/ownerPortal.test.ts`.
- Commit `b63a8a4a42a6dffd90f435e7ae1bb8e0d002015b`; CI run `45891440166` passed; Cloudflare Pages deployment `54bea682-bd88-4285-8daf-c9b60d59ae8b` succeeded.
- Owner authorized continuing the full roadmap while Phase 0 manual acceptance remains pending; do not mark Phase 0 accepted until the Owner completes the practical checks above.


### Phase 1 practical acceptance — still required

1. Owner Portal → My Businesses: “Requests awaiting review” should include `new` and `in_review`, but exclude `done` and `rejected`.
2. Owner Portal → a business → Inquiries: choose a new/test inquiry and click **Mark Read**. It should become **READ** without assigning you as the handler.
3. Click **Handled** on that test inquiry. It should become **HANDLED** and record the current signed-in user as handler.
4. Report any mismatch or error. Avoid changing a real customer inquiry unless it is appropriate to mark it handled.


### Phase 2 — Owner experience (implemented, CI-passed and deployed)

- Notifications now support per-item read/unread and mark-all-read; errors and successes are shown to the Owner.
- Stored `link_path` is used only when it resolves to an internal `/owner` route; external/unknown paths are not rendered as links.
- Notification title/body uses Urdu when the app language is Urdu and the Urdu field is non-empty; otherwise it falls back to English.
- My Payments now loads the unread badge instead of passing a hard-coded zero.
- Mobile Owner navigation is a compact collapsible menu; every prior destination and sign-out remains available. Desktop sidebar is unchanged.
- Analytics shows an honest empty state when no real top-search-term data exists.
- Live migration `20261126203248` restricts authenticated notification UPDATE to the `is_read` column only. RLS still scopes rows to the signed-in user.


### Phase 2 practical acceptance — still required

1. **Per-item notifications:** Owner Portal → Notifications. Mark one notification read; its New highlight should disappear. Mark it unread again; it should return to the unread state. Use a test notification where possible.
2. **Notification link:** open a notification with an available Open/کھولیں link. It should navigate to an internal Owner Portal page, not an external website.
3. **Urdu:** change the app language to Urdu and confirm notification title/body display Urdu where supplied; missing Urdu text should fall back to English.
4. **Payments badge:** open Owner Portal → My Payments. The navigation unread badge should show the same unread count.
5. **Mobile menu:** on a phone, open the Owner Portal menu. All destinations should be visible in a compact grid; selecting one should close the menu. Sign Out should remain available.
6. **Analytics:** open Owner Portal → Analytics. If no real search terms are available, the Top Search Terms section should show the explanatory empty message, not a blank panel or invented numbers.
7. Report any issue or screenshot. Do not share passwords or payment secrets.


### Phase 3A — Owner data-load reliability (implemented, CI-passed and deployed)

- `useOwnerPortalData` now uses a monotonically increasing request sequence; effect cleanup invalidates in-flight work. Only the newest request may update data, show an error or clear loading.
- Switching selected business immediately clears business-scoped analytics, offers and products. A failed load cannot leave the previous business's results visible under the new listing.
- This is a narrow reliability fix. Cross-page overfetch and server-side pagination/filtering remain unchecked Phase 3 tasks.


### Phase 3B — page-specific loading and Owner list pagination (implemented, CI-passed and deployed)

- The common Owner data hook now accepts page needs. Dashboard loads engagement aggregates; Listing loads categories/areas/plans/requests; Products loads products/requests; Offers loads plans/offers/requests; Reviews and Inquiries load their own list pages; Analytics loads stats; Plan loads plans/requests; public profile settings load profile selection. All screens still load the signed-in Owner's businesses and unread notification count for navigation.
- Reviews and Inquiries now request 20 rows for the selected business, ordered newest first, and show a Load more control only when another page exists.
- Existing full review/inquiry loaders remain in place for Dashboard so its unanswered/new counts remain accurate.
- Demo tests create 23 sample rows, verify first page 20 + next page 3, hasMore state and no overlap, then clean up test rows.
- Request history remains capped at latest 50 and needs its own paginated history workflow.
- Admin Business Field Approval database check on 27 Nov 2026: live DB has 4 active new-business submissions (2 new, 2 in_review) and 26 pending_review field rows. No new_business submission currently has a non-null legacy admin_note (count 0), so an old Previous note is not available to display. The queue should nevertheless contain four submission cards; Owner reports seeing no cards, so Admin screen visibility remains an unresolved manual issue. No records were changed.


### Phase 3B release evidence

- Commit 93f414bc5a745f00a3d08453421a15893702cd5e.
- GitHub Actions CI 45893377773 passed: TypeScript, automated tests, production build and Edge Function typecheck.
- Cloudflare Pages deployment 3d9864f2-ae0c-4238-8b23-64614921e1c4 succeeded for the same commit.

### Admin Business Field Approval visibility follow-up

- Correct Admin navigation label is “Business Field Approval”. The separate “Moderation Queue” intentionally excludes new-business registrations.
- Live DB read-only counts: 2 new + 2 in_review new-business submissions, 13 done submissions, and 26 pending_review field rows. The queue code shows new/in_review records; completed records appear only if media or Owner invitation work remains outstanding.
- Authenticated-role simulation with the active Super Admin profile saw 17 total new-business submissions and 26 pending field reviews; the private-note RPC executed and returned zero notes. This confirms database access for a Super Admin. No current new_business submission has a non-null legacy admin_note, so no “Previous note” text is available in the existing records.
- Owner reports no cards visible in the Admin UI. Ask the Owner to open Admin → Business Field Approval (not Moderation Queue) and press Refresh; if still empty, capture a screenshot including the page heading and any toast/error. No database records were modified.

### Phase 3B practical acceptance — Owner

1. Sign in as an Owner and open Owner Portal → Reviews. The first page should show at most 20 newest approved reviews for the selected business. If more exist, a “Load more reviews” button appears; click it and confirm older reviews append without duplicates.
2. Open Owner Portal → Inquiries. The first page should show at most 20 newest inquiries. If more exist, click “Load more inquiries” and confirm the next records append without duplicates.
3. Switch between two businesses (if the account has two) and confirm reviews/inquiries belong only to the selected business.
4. Open My Businesses, Listing, Products, Offers, Analytics, Plan, Profile, Public Profile and Notifications. Confirm each page still shows its required information and no missing sections/errors.
5. If a selected business has fewer than 20 records, no Load more button is expected. Report any mismatch; do not mark manual acceptance complete until the Owner confirms.


### Phase 3C — My Businesses request-history pagination (implemented, CI-passed and deployed)

- My Businesses now loads the latest 20 Owner-submitted requests initially and provides “Load older requests” if another page exists.
- Older requests append without duplicate IDs; existing statuses, messages and ordering are preserved.
- No request records were edited or deleted.


### Phase 3C release evidence

- Fix commit 44fee047542dc1c1735e891b4ded48ecbb39121a.
- CI 45893853551 passed: TypeScript, automated tests, production build and Edge Function typecheck.
- Cloudflare Pages deployment 984fd83b-5b23-4aed-a659-942c50480be2 succeeded for the same commit.
- The preceding commit's CI caught a missing import in the new regression test. The test import was corrected; the subsequent complete CI passed. The production build had succeeded on the initial attempt; no database or user records were changed.

### Phase 3C practical acceptance — Owner

1. Sign in and open Owner Portal → My Businesses.
2. Scroll to “My Requests & Approval History”. The newest 20 requests should load first.
3. If the account has more than 20 requests, click “Load older requests”. The next older records should appear underneath, without repeating existing cards. If there are 20 or fewer, the button should not appear.
4. Check that each request keeps its original date and status (Pending review, Approved, Rejected, etc.). Do not change any request status just to test pagination.
5. Report any missing, repeated or incorrectly ordered request.


### Phase 4A — dynamic Owner offer expiry (implemented, CI-passed and deployed)

- New offer forms now default their end date to 30 calendar days after the current Pakistan-local date, not a hard-coded date. Existing offer dates remain unchanged when editing.
- Existing validation rejects an end date earlier than the start date.
- Added regression tests for month boundaries and leap-year arithmetic.


### Phase 4A release evidence

- Commit d6700c75b7626c597ec57bc0969c0e117231c5c0.
- CI 45894239701 passed: TypeScript, automated tests, production build and Edge Function typecheck.
- Cloudflare Pages deployment 99e9d170-37a8-487c-a31b-7186ca455f3e succeeded for the same commit.

### Owner feedback — Phase 0 partial acceptance (27 Nov 2026)

- Owner reports My Businesses request history loads, statuses are visible and internal Admin notes are not visible in the Owner Portal.
- Owner reports My Payments history and Plan details still load correctly.
- Admin Previous note check is still blocked because no cards are visible to the Owner. Database read-only check: 4 active new-business submissions (2 new, 2 in_review), 13 completed, 26 pending field-review rows; simulated authenticated Super Admin can read 17 total new-business submissions and 26 pending fields. No new-business submission has a non-null legacy admin_note. Completed records are not ordinarily listed in the active queue unless media/invitation follow-up remains.
- The intended navigation item is Admin → Business Field Approval. Moderation Queue is a different page and intentionally excludes new-business registrations. If Business Field Approval still shows no cards after Refresh, ask for a screenshot with page heading and any toast/error. Do not create dummy records.
- Phase 0 is partially accepted only; keep Admin queue visibility unresolved.

### Phase 4A practical acceptance — Owner

1. Sign in as an Owner and open Owner Portal → Offers → Add Offer.
2. The start date should default to today (Pakistan time); the end date should default to 30 days later.
3. Change the end date to one day before the start date and attempt to save. A clear validation message should prevent saving.
4. Open an existing offer for editing and confirm its saved dates remain unchanged unless you intentionally edit them.


## Current workstream — Owner Gallery Management Phase 4B (Owner approved 27 November 2026)

- Active plan: `docs/OWNER_GALLERY_MANAGEMENT_PLAN.md`.
- Owner Portal → My Businesses → Edit Listing → Preview now has a Manage photo gallery section. Owner uploads JPG/PNG/WebP; image is compressed to smaller WebP before upload, and if compression cannot reduce size the upload is blocked.
- New gallery images go to private `hs-pending-business-media` through the existing server-issued signed-upload workflow. The existing Admin business-media review area handles approval/rejection; no separate queue was added.
- Approval promotes the photo to the public business media bucket and adds its URL to `businesses.gallery_urls`. Owner removal request keeps a published photo public until Admin approves removal.
- Plan limits from live plans remain unchanged: Free 0, Basic 5, Premium 15. Database RPC locks the business row and checks owner, published status, plan limit, storage path, actual MIME and size. Logo/cover monthly 2-request quota remains separate.
- Live additive migrations applied: `20261127110000_owner_gallery_moderation`, `20261127120000_owner_gallery_removal_requests`, `20261127130000_serialize_gallery_publication`.
- Existing Supabase Edge Functions deployed: `create-business-media-upload` version 4, `review-business-media` version 8.
- Owner removal request currently supports gallery photos created by this managed-media workflow. Older legacy gallery URLs without matching asset records remain Admin-managed; existing gallery URLs were preserved.
- Intermediate CI found two media-status TypeScript union mistakes while adding `removal_requested`; both were corrected. Final CI run `45897858810` passed build and Edge Functions. Cloudflare Pages deployment `45e643b1-ef0e-4d82-b992-142c2d2c9bec` succeeded for commit `7fe21cc6b2c725d0158bd7342f6fcd63b24289e2`, canonical alias `https://hellosadiqabad.com`.
- No existing business, Owner account, gallery URL or production media object was modified. Schema/functions only were changed.
- Owner manual acceptance is still required after successful deployment:
  1. Sign in as Owner with a published Basic/Premium business → My Businesses → Edit Listing → Preview.
  2. Upload one gallery photo; expect success message and no public visibility yet.
  3. Super Admin → Business Field Approval → approve that photo; refresh public business profile and verify photo appears.
  4. Upload another photo and reject it; verify it never appears publicly and Owner history says rejected.
  5. On a managed approved photo, click Request removal; verify it remains public while awaiting Admin.
  6. Admin existing media-review card → Approve Owner removal; verify photo disappears from public gallery.
  7. Confirm Free plan cannot upload; Basic max 5; Premium max 15; logo/cover quota still works.


## Latest Owner feedback — Gallery acceptance and public viewer close fix (27 November 2026)

- Owner explicitly confirmed all Phase 4B manual gallery tests passed. Mark gallery Owner acceptance complete in the active plan and roadmap.
- Owner then reported that opening a gallery photo on the public business profile did not present an obvious close button.
- Inspected the shared src/components/ui/DataDisplay.tsx Lightbox. It already had an icon-only X control, but it was visually subtle and lacked visible text. Updated it to a high-contrast white close button labelled Close / بند کریں, with a larger touch target, shadow, focus ring and active feedback. This is a narrow UI-only change; no business/gallery data, media, permissions, storage or database behavior changed.
- Fix commit: a9ca81982695ef5d07aa94b8a54b55f8be82e3d9. GitHub CI and Cloudflare Pages production deployment are pending verification.
- Next: check CI for this commit, confirm matching Pages deployment, then ask Owner to open any public business profile, tap a gallery image and confirm the labelled close button closes the viewer on both mobile and desktop. Do not claim the viewer fix is accepted until Owner confirms.
- Continue the already-approved Owner Portal roadmap after the close-button verification; retain the outstanding optional legacy-gallery URL removal design and any unchecked roadmap work rather than silently closing them.


## Latest continuation — Owner Portal Phase 5 and gallery viewer deployment (27 November 2026)

- Re-read `docs/PROJECT_WORKING_RULES.md`, `PROJECT_ROADMAP.md`, `docs/NEW_CHAT_HANDOFF.md`, `docs/OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md`, and relevant source before continuing.
- Owner confirmed all Phase 4B gallery manual tests passed. The visible bilingual `Close / بند کریں` public gallery viewer button is deployed. Its specific code commit is `a9ca81982695ef5d07aa94b8a54b55f8be82e3d9`; CI run `45901260609` passed and Cloudflare Pages deployment `1456045e-5c5f-4c4e-9916-b54e2939d8ac` succeeded. Owner device confirmation of the close control is still pending.
- Continued the previously Owner-approved Owner Portal roadmap Phase 5. Source audit found `OwnerPayments` previously only toasted fetch failures, while `OwnerProfile` silently swallowed profile-history fetch errors; submission handlers did not have immediate in-flight guards. Updated `src/pages/owner/OwnerPortalPages.tsx` only:
  - My Payments: visible load error + Retry, preserve prior loaded data on refresh failure, guard overlapping reload responses, prevent duplicate correction submission and disable relevant controls while busy.
  - Owner Profile: show profile request-history loading/error + Retry, block profile change submission until request history loads, prevent duplicate profile change requests, and show/lock password update while in flight.
- Evaluated profile-photo and persisted notification-preference controls. They are intentionally deferred: no existing preference persistence model is present, and profile photo needs a separately approved upload/compression/private-review/publication lifecycle. No new personal data fields, image uploads, schema changes or database migrations were added.
- Phase 5 commit: `f4a211284354ec4d02f1894e0ff9bc8049235a11`. GitHub CI `45902085685` passed TypeScript, automated tests, production build and Edge Function typecheck. Cloudflare Pages production deployment `cb4d87a5-9254-44b7-9761-c0dfaf5cebc3` succeeded with canonical alias `https://hellosadiqabad.com`.
- No database, payment receipt, profile record, approval request, existing business or media record was changed.
- Owner confirmed the Phase 5 manual tests passed on 27 November 2026, including My Payments/Profile loading, retry and in-flight controls. Owner also confirmed the deployed gallery close button works. These are Owner-reported acceptance results, not assistant-performed authenticated browser tests.
- Next approved task: audit Phase 3D for safe reductions in cross-page Owner data fetching. Keep Dashboard aggregate accuracy and existing pagination intact.
- Keep Phase 0 partially accepted until Admin Business Field Review visibility is resolved. Do not claim authenticated browser/device testing has been performed by the assistant.


## Latest continuation — Owner acceptance and Phase 3D notification optimization (27 November 2026)

- Owner explicitly reported "Test pass" after the requested Phase 5 Profile/My Payments checks and the deployed public gallery Close / بند کریں control. Updated the active Owner Portal plan, roadmap and handoff to record those manual acceptance results. This is Owner-reported acceptance; the assistant did not perform an authenticated browser/device session.
- Continued the already-approved Owner Portal Phase 3D scope. Audit confirmed that the shared Owner data hook downloaded every notification row on all Owner pages solely to calculate the navigation unread badge; My Payments repeated the same full-row fetch. Only the Notifications page needs full notification bodies.
- Added `fetchUnreadNotificationCount(userId)`: live mode uses a count-only Supabase query scoped to the signed-in Owner and `is_read=false`; demo mode counts the same Owner's unread rows locally.
- Shared Owner pages now load only the unread count for the navigation badge. Owner Portal → Notifications still loads full notification rows for the list and derives the same count. My Payments now uses the count-only query too.
- Added a regression test for count changes when a notification becomes read. Existing notification read/unread behavior, internal-link safety and content are unchanged.
- Preserved Dashboard's full reviews and inquiries datasets because its aggregate counts rely on complete data. Existing 20-at-a-time Reviews/Inquiries and My Businesses request-history pagination remain unchanged.
- No schema migration, RLS/grant change, notification mutation or existing user data change was made.
- Commits: API `4bde7385f1b0936e40543125963c9f5cd8d5df6c`; Owner UI `08e6a06d277e224a656d1cb25692f63d1f675313`; regression test `fad60e254f66c8b8783245b1e132bf42a6fd6cdb`.
- Cloudflare Pages production deployment `f4095c61-159d-4489-b4d7-02b2b0d46a9b` succeeded for the test commit; build and deploy stages passed and canonical alias `https://hellosadiqabad.com` is attached.
- The connected GitHub commit-status check returned no statuses, so do not claim the GitHub Actions automated test run passed. The regression test is added but CI execution remains unverified.
- Next Owner acceptance: sign in, note the unread badge in Owner Portal navigation, open Notifications and mark one test notification read (badge should decrease by one), then mark it unread (badge should increase by one). Visit Dashboard and My Payments and confirm the same unread count appears. If no test notification exists, do not alter real notifications just to manufacture one.
- Remaining: confirm the automated test/CI status through GitHub Actions when accessible; Owner manual unread-badge acceptance; Phase 3D remaining search/filter audit. Phase 0 Admin Business Field Approval visibility issue remains unresolved.


## Owner confirmation — Phase 3D unread notification badge (27 November 2026)

- Owner explicitly reported "all test pass" after checking the unread badge decreases when a notification is marked Read, increases when marked Unread, and remains consistent across Owner Dashboard and My Payments.
- Updated the active Owner Portal feature plan and roadmap to mark the manual notification badge acceptance complete.
- The lightweight unread-count implementation remains deployed at `f4095c61-159d-4489-b4d7-02b2b0d46a9b` (canonical production alias `https://hellosadiqabad.com`). GitHub Actions automated test execution for the added regression test remains unverified because the connected commit-status check returned no statuses; do not state CI passed.
- Continue the already-approved Phase 3D remaining search/filter audit. Inspect current Owner Reviews, Inquiries, My Businesses request history, listings and API query implementations before making any changes. Preserve all current pagination, dashboard aggregate accuracy, owner scoping, RLS and records. Ask before any change that replaces an existing working workflow or broadens scope.
- Phase 0 Admin Business Field Approval visibility acceptance remains unresolved.

## Latest continuation — Owner Portal Phase 3D acceptance and Phase 3E filters (27 November 2026)

- Owner explicitly confirmed **all Phase 3D unread-notification badge tests passed**: Read decreases the unread count, Unread increases it, and Dashboard/My Payments remain consistent. Record as Owner-reported manual acceptance; do not claim assistant-authenticated browser testing.
- Reconciled the active Owner Portal plan's stale Phase 3D pending wording with the Owner's confirmation. The detailed plan and roadmap now record Phase 3D manual acceptance as complete. Automated CI for its regression test remains unverified because the connected GitHub commit-status check returned no statuses.
- Owner approved implementing Reviews and Inquiries filters with a clear **Haan**. Existing implementation already had server-side 20-row pagination; new filters are applied before pagination in both Supabase and demo mode.
- Phase 3E changes on `main`:
  - `src/lib/api.ts`: `fetchOwnerReviewsPage` supports All / Replied / Not replied; `fetchOwnerInquiriesPage` supports All / New / Read / Handled.
  - `src/pages/owner/OwnerPortalPages.tsx`: filter state is included in the data-load and Load more requests, resetting pagination when a filter changes.
  - `src/components/owner/OwnerModules.tsx`: visible filter selectors added to Reviews and Inquiries.
  - `src/lib/ownerPortal.test.ts`: demo-mode regression coverage verifies replied/unreplied counts and all inquiry statuses; expanded fixture to 63 rows to verify multi-page filtered results and correct hasMore boundaries.
- Commits: API `dc68cdd464c3523b38d351c5763a4679ddf1e323`; page wiring `41781e579de653626105c3974c74d3046aad96a1`; UI controls `36408b907bdfa10244dbb0ad72922ad20e89abd4`; initial tests `f4869d72cffd5c995d73d33f545644b37747eaac`; expanded pagination tests `4590ce4ee79ffd0d534ce76ccfe6c669993b0ef5`.
- No schema migration, RLS/grant change, new data field, existing review/inquiry mutation or production record change was made. Dashboard full review/inquiry loaders remain unchanged.
- Cloudflare Pages production deployment `a9db5c36-39db-47f4-a73c-6ef67a69d5e5` succeeded for commit `4590ce4`; all stages passed and canonical alias `https://hellosadiqabad.com` is attached. The deployment includes the filter UI, server-side filtering and latest test-source commit.
- GitHub combined commit status returned no statuses for `4590ce4`; do not claim GitHub Actions automated tests passed. Cloudflare Pages build passed, which verifies the production build only.
- Owner manual filter acceptance remains pending.
- Next Owner test after deployment: Owner Portal → Reviews: test All, Replied, Not replied and Load more; Owner Portal → Inquiries: test All, New, Read, Handled and Load more. Confirm only matching records appear and older matching rows append without duplicates. Phase 3E manual acceptance remains pending.
- Phase 0 Admin Business Field Approval visibility acceptance remains unresolved. Continue to preserve existing pagination, dashboard aggregate accuracy, owner scoping, RLS and all existing records.


## Business Field Approval queue visibility — diagnostic checkpoint (27 November 2026)

- Re-read the canonical `docs/PROJECT_WORKING_RULES.md`, roadmap, handoff, active Owner Portal plan and the current Admin queue, Admin route, permission and migration sources before continuing. Permanent rules remain unchanged: direct `main` workflow, narrow backward-compatible changes, no unapproved schema/data changes, and no Owner acceptance claim without Owner confirmation.
- Read-only live Supabase checks (including a transaction-scoped authenticated Super Admin simulation) confirm **4 active new-business submissions** are visible under RLS: 2 `new` and 2 `in_review`. The same simulated role can read **39 field-review rows** attached to these active submissions, including **26 pending** rows. The `submissions` and `business_field_reviews` SELECT policies permit Super Admin / `moderation.review`; required submission columns are selectable while private `admin_note` and `assigned_to` remain non-selectable directly. No production rows, statuses, notes, accounts or media were changed.
- Source inspection confirms the active queue query selects `new` and `in_review` submissions, the route is `/admin/business-review`, and the component is gated by `moderation.review` (Super Admin passes this permission check). The separate Moderation Queue is not the correct page.
- Likely failure path identified: before commit `8cc2e5027c1fd8ef613141550e40df0c39f3551c`, any error in optional media, linked Owner-request, private-note RPC or signed-preview loading aborted the entire queue load. The narrow diagnostic change makes those dependent loads non-blocking and displays warnings; required submission/field-review failures now show a visible error and Retry. This is a plausible cause, **not yet a proven root cause**, until the live Admin page is checked.
- Commit `8cc2e5027c1fd8ef613141550e40df0c39f3551c` is on `main`. Cloudflare Pages production deployment `4a8d53e3-5550-43c6-93b0-1b55343a5a75` completed all stages successfully and is attached to `https://hellosadiqabad.com`. The connected GitHub status/workflow lookup returned no CI run/status, so automated CI is **unverified**; do not claim it passed.
- Owner manual acceptance is still pending. Next: Super Admin (or staff with `moderation.review`) → Admin → Business Field Approval → Refresh. Expected: four active request cards. If an optional warning appears, cards should still display. If the page remains empty or a required error appears, send a screenshot showing the page heading, all warning/error text and the Refresh result. No dummy submissions should be created.
- Existing records contain no non-null legacy `submissions.admin_note` among the 17 new-business submissions, so a prior-note preview cannot be confirmed from current legacy data. Phase 0 remains partially accepted until the queue is visible and Owner confirms the manual check.
- Other Owner Portal acceptance remains open: Phase 3E Reviews/Inquiries filters and Load more; Phase 1 pending count/inquiry handled workflow; Phase 2 notifications/mobile navigation/analytics empty state; Phase 3B Reviews/Inquiries pagination; Phase 3C My Businesses request-history pagination; Phase 4A offer date behavior. Do not mark these owner-tested without explicit confirmation.


## Owner confirmation — Phase 0 queue visibility passed (27 November 2026)

- Owner explicitly reported **test pass** after Super Admin → Admin → Business Field Approval → Refresh displayed all four active request cards. The earlier empty-queue visibility blocker is resolved.
- Together with previously confirmed Owner request history/statuses, private Admin-note non-disclosure, My Payments history and Plan details, Phase 0 manual acceptance is complete.
- Previous-note text could not be manually demonstrated because none of the current 17 new-business submissions has a non-null legacy `admin_note`. Do not create a note or dummy request just to test this.
- Next documented step: Phase 1 Owner manual acceptance. Test the “Requests awaiting review” count (includes `new` and `in_review`, excludes `done` and `rejected`), then use an appropriate test inquiry: Mark Read should set READ without assigning a handler; Handled should set HANDLED and assign the current signed-in user. Do not mark a genuine customer inquiry handled unless it is actually resolved.
- Current code was re-inspected: `countOwnerRequestsAwaitingReview` counts only `new` / `in_review`; `updateInquiryStatus` has a regression test for handler assignment. Phase 1 CI run `45891440166` and Pages deployment `54bea682-bd88-4285-8daf-c9b60d59ae8b` previously passed. Owner manual acceptance remains pending.


## Phase 1 source audit — pending-review count limitation (27 November 2026)

- After Owner confirmed Phase 0 queue visibility, continued Phase 1 source audit.
- Found `OwnerBusinesses` initially loads only 20 Owner submissions; the “Requests awaiting review” count is currently calculated from this first-page array. If older pending requests exist beyond those 20 rows, the summary can undercount until older pages are loaded.
- Recommended narrow fix: add a server-side exact count query scoped to the authenticated Owner, existing allowed submission types, and `new` / `in_review` statuses; retain the existing request-history pagination and RLS. Demo mode should count the full matching Owner request set. No schema migration or record mutation expected.
- **Do not implement until Owner explicitly approves**, per the permanent serious-issue/change-approval rule.
- Inquiry status behavior remains: Mark Read should not assign `handled_by`; Handled should set it to the current signed-in Owner. Owner manual acceptance is still pending.


## Owner Portal Phase 1 — exact pending-request count fix (27 November 2026)

- Owner explicitly approved the narrow counter fix after the audit identified undercounting when pending requests exist beyond the first 20 history rows.
- Implemented a Supabase exact count query scoped to the signed-in Owner, existing Owner-visible request types (`new_business`, `claim`, `plan_upgrade`, `owner_product`, `owner_service`, `owner_offer`) and statuses `new` / `in_review`. RLS remains the security boundary.
- Demo mode counts the full in-memory set using the same Owner/type/status filters.
- Existing request-history pagination, sorting, Load older requests, and stored records are unchanged. No schema, migration, RLS, permission or data mutation.
- Added a regression test with 28 Owner requests so pending rows beyond the first 20 must still be included; also excludes other-owner, correction-type and rejected rows.
- Initial GitHub Actions run `45911358060` caught a missing test-only `SubmissionRow` type import; automated tests and production build passed on that first attempt. The type-only import was corrected in follow-up commit `251ca5b8c15d285daef86696b9b8b37b5cde1b67`.
- Follow-up GitHub Actions CI run `45911463787` passed TypeScript, automated tests, production build and Edge Function typecheck. Matching Cloudflare Pages production deployment `06180522-7bd2-4592-ab49-3471600c9017` passed build and deploy.
- No schema/RLS/permission/data migration or record mutation. The exact count uses existing Owner-scoped RLS and existing allowed request types/statuses.
- Next: Owner manual acceptance: open Owner Portal → My Businesses, check Requests awaiting review, and confirm Load older requests does not change the count; then use a safe test/resolved inquiry to confirm Read does not assign a handler and Handled assigns the current signed-in Owner. Do not mark Phase 1 manually accepted until Owner confirms.


## Public Add Business opening-hours convenience — 27 November 2026

- Owner explicitly approved the narrow public-form enhancement.
- Added shared opening/closing time inputs and **Apply to All** for Monday–Sunday; each day remains independently editable.
- Added a per-day **Off** checkbox. It clears/disables that day's times and preserves the explicit closed state as an empty array in the existing `opening_hours` JSON payload. Untouched days remain omitted; no schema or migration change.
- Client validation rejects incomplete time pairs and closing times that are not later than opening times; Off days are valid.
- Added unit regression coverage in `src/lib/hours.test.ts` and mobile/desktop production browser-smoke assertions in `scripts/public-form-smoke.mjs`.
- Application commit: `3095edb45d94394c187f9f009a8caeb8a895da80`. GitHub Actions CI run `45998652407` passed TypeScript, automated tests, production build, dependency high/critical audit gate and Edge Function typecheck. Cloudflare Pages production deployment `5cd6ad7d-70ca-4f8f-a2ed-db9ed2872c66` succeeded for that exact commit with the canonical alias attached.
- Public mobile/desktop browser smoke workflow `45998652504` was still running at the documentation checkpoint; do not claim its result until completed.
- No database migration, RLS/grant change or existing production data mutation was made.
- [ ] Owner manual production acceptance remains pending. Test public `https://hellosadiqabad.com/add-business`: enter shared times, click Apply to All, confirm all seven days update, edit one day independently, mark a day Off and verify its inputs clear/disable, turn it back On, then submit a suitable test request and verify the Admin Business Field Approval card still displays the hours correctly. Do not create a real customer listing solely for testing; use an owner-authorized test request.


## Current workstream — Owner invitations, password setup and Moderation Queue reliability (27 November 2026)

- Owner approved investigation/fixes for three production issues: invitation password Save disabled, Business Field Approval Owner profile provisioning failure, and Moderation Queue's admin-data request warning.
- Production logs confirmed Moderation Queue attempted direct `public.submissions` SELECT after the table-wide SELECT privilege was removed to protect private Owner/Admin fields. The correct fix is a narrowly permission-checked Admin RPC; direct table access must remain restricted.
- Production Postgres logs also showed `permission denied for schema private` from `private.guard_owner_profile_self_edit()`. The trigger called the private Super Admin helper as an authenticated caller without private-schema USAGE. Fix must preserve the Owner profile approval guard and avoid exposing the private schema.
- Invitation Edge Function previously upserted `full_name` and `phone` on profile conflict, needlessly invoking the Owner self-edit guard for an existing profile. Provisioning now inserts if absent and updates only safe role/activation flags when needed.
- Password reset page now handles invite/recovery token hashes, PKCE codes and access/refresh tokens, and establishes a session before enabling Save.
- Active feature plan: `docs/OWNER_INVITATION_AND_ADMIN_MODERATION_FIX_PLAN.md`.
- Existing Supabase project only; no new project, no production test Owner account, no real invitation or existing record mutation during verification.


### Release evidence — Owner invitation and Admin moderation fixes

- Main commit `eaf7379319d21c8fefadba85a7f9e6ef001b6bea`; CI run `46001682834` completed successfully (TypeScript, unit tests, build, Edge Function typecheck).
- Live migration `20261127124555` (`fix_owner_invitation_and_admin_moderation_access`) is recorded in the existing Supabase ledger.
- Deployed Edge Functions: `send-business-owner-invitation` version 2 and `manage-owner-registration` version 7; both ACTIVE and JWT verification remains enabled.
- Cloudflare Pages deployment `ff61c63d-5b7d-4863-a19b-05d286953667` succeeded for the exact main commit and is attached to canonical `https://hellosadiqabad.com`.
- Permission tests: active Super Admin simulation read 23 moderation submissions; active Owner simulation was denied; anon cannot execute the RPC. Direct authenticated table SELECT remains restricted.
- Profile self-edit guard test now returns the intended Admin-approval rejection, not the private-schema permission error; test transaction was rolled back.
- No real invitation email or production test user/record was created. Owner device acceptance remains pending.


## Current workstream — Owner direct registration, password approval and account deletion (27 November 2026)

- Owner explicitly authorized this work and added the requirement that Super Admin must be able to delete any Owner account.
- Active plan: `docs/OWNER_DIRECT_REGISTRATION_ACTIVE_IMPLEMENTATION_PLAN.md`.
- Scope: public Add Business collects Owner email/password/confirmation; Auth account stays inactive until Admin approves the business; same credentials work after activation; no invitation/password setup emails in the new workflow; Owner requests password change and Admin approves before Owner sets it; Super Admin can permanently delete an Owner with confirmation/audit.
- Security: never store plaintext password outside the Auth request path; do not expose passwords to Admin; email ownership is not verified in a no-email workflow and must be manually checked by Admin before activation; deletion must preserve business/financial/history records and revoke sessions.
- Existing pending requests and historical records are preserved unchanged. The owner will ask those applicants to resubmit under the new workflow.
- Audit completed: canonical rules, live roadmap/handoff, Add Business, auth context, `submit-suggestion`, Business Field Review Queue, live public schema and migration ledger were inspected. Existing `profiles.is_active` and invitation lifecycle fields were confirmed.
- Current state: active implementation plan committed to `main` as `1d75315ab8c7671c132256897ba0f74118dd9b43`. This is documentation/audit only; no application code, production migration, Auth user, or Edge Function has been changed/deployed for the new workflow yet.
- Next safe step: implement and test secure server-side registration/account linkage first, then the UI/Admin activation path, password approval, and account deletion. Do not deploy an incomplete workflow.


## Direct Owner registration & password-change approval — current state (27 November 2026)

- Implementation committed directly to `main`; latest application-bearing Pages deployment was built/deployed successfully from commit `63945f99bf1d918297475186fe9c8cbc39c40b9c` (deployment `cacbedcb-7e5b-4278-8fb3-aa1555cff2d2`).
- Public Add Business captures Owner password and confirmation for unauthenticated applicants. Confirm password is client-only; password is separated from `payload` and sent only to the server-side `submit-suggestion` Edge Function. No plaintext credential is persisted in submissions, owner requests, audit logs or Admin UI.
- Direct Auth identity is created with trusted `app_metadata.owner_registration_status=pending_admin_approval`; profile trigger creates it inactive. Duplicate email fails without changing existing Auth users. Rate limiting and rollback are retained.
- Admin Business Field Approval shows direct account status and requires an explicit identity/authority verification confirmation before `activate-direct-owner` can link the already-published business and activate the profile. No email invitation is sent for direct requests. Legacy invitations remain available for old requests.
- Owner Portal password-change request/status is implemented. Admin approves/rejects. Owner's authenticated session calls `complete-owner-password-change`; approval expires after 30 minutes and is consumed once. Password is never displayed to Admin.
- Live migrations: `20261127164058`, `20261127164621`, `20261127165305`, `20261127165456`. The 7 old Owner registration records remain untouched. Email uniqueness is separated for legacy and direct requests so old non-invited pending records do not block resubmission.
- Active Edge Functions: `submit-suggestion` v13, `activate-direct-owner` v5, `review-owner-password-change` v4, `complete-owner-password-change` v1, `send-business-owner-invitation` v3. JWT verification is enabled on each.
- Supabase advisors re-run: the new password-request table no longer triggers multiple permissive SELECT policies or an unindexed reviewer FK. Existing project-wide findings remain and were not broadened into this change.
- Cloudflare Pages `npm run build` and deploy stages succeeded. GitHub Actions TypeScript/unit-test status is not verified in this session; do not state full CI passed.
- No test Owner account or real production registration/password-change request was created.
- Next: verify latest Pages deployment after docs updates, obtain automated typecheck/test evidence if available, then give Owner the full manual acceptance checklist. Owner deletion is separate and deferred from this release.


## Direct Owner registration & password-change approval — final audit (27 November 2026)

- Canonical permanent rules and active implementation plan were re-read. Current implementation is already on `main`; no further application/schema change was needed for this checkpoint.
- Live Supabase read-only audit confirms feature migrations `20261127164058`, `20261127164621`, `20261127165305`, `20261127165456`; ACTIVE JWT-verified Edge Functions: `submit-suggestion` v13, `activate-direct-owner` v5, `review-owner-password-change` v4, `complete-owner-password-change` v1. Legacy invitation remains v3.
- Data audit: 7 legacy Owner registration rows retained; 0 direct registrations and 0 password-change requests exist currently. No password columns exist in the registration/password-request tables, and no existing submission payload contains password keys. No test users or production submissions were created.
- Production Pages build/deploy evidence remains commit `63945f99bf1d918297475186fe9c8cbc39c40b9c`, deployment `cacbedcb-7e5b-4278-8fb3-aa1555cff2d2`. Fresh GitHub Actions run status was not accessible through the available connector actions; don't claim a fresh CI pass.
- Owner manual acceptance remains pending. Detailed 12-step test sequence is in the active plan. Wait for Owner's results before ticking acceptance.


## Production registration-lock incident fix — 27 November 2026

- Owner reported that public Add Business returned: `The new Owner account could not be safely locked pending Admin approval.`; no request appeared in Business Field Review.
- Production Edge Function logs confirmed two `submit-suggestion` POST requests returned HTTP 400 at 18:26:45Z and 18:29:11Z on 27 November 2026.
- Root cause: the registration code relied on `auth.admin.createUser()` to persist trusted `app_metadata` before the Auth `on_auth_user_created` trigger ran. The trigger did not receive the expected pending status, so the profile could be created active and the strict inactive-profile check failed.
- Fix committed to `main` as `2dd3264f1ef1701b8fbb9b8832af8ddb471aecb8`: after Auth user creation, explicitly set trusted pending `app_metadata` and apply a long Auth ban using `updateUserById`, then explicitly update and verify the new Owner profile as `role=owner,is_active=false`. If cleanup deletion fails, fallback also retains the Auth ban and inactive profile. The Admin activation function already changes the trusted status to approved and removes the ban after the required business/identity checks.
- Deployed `submit-suggestion` Edge Function version 14; status ACTIVE and JWT verification remains enabled. No schema/RLS/grant change and no production test account or business submission were created.
- Owner must now manually submit one genuine, authorized business request with a fresh email to verify the success message and Admin queue appearance. Manual acceptance remains pending; do not mark the full workflow accepted until the Owner confirms.
- Automated GitHub CI and the live end-to-end submit were not independently executed in this fix checkpoint. The function deployment itself succeeded; this is not evidence that the public submission journey has passed.


## Integrated Business + Direct Owner approval — implementation checkpoint (28 November 2026)

- Owner explicitly authorized integrating Business Field Review final approval with direct Owner activation and automatic business assignment.
- Re-read `docs/PROJECT_WORKING_RULES.md`, `PROJECT_ROADMAP.md`, this handoff, the active direct-registration plan, current Business Field Review UI, standalone Owner Registration Requests page, Owner Portal `fetchOwnerListings`, `activate-direct-owner`, `finalize_owner_registration`, live schema and Supabase Edge Function auth documentation.
- Root cause of the split workflow: the review save RPC publishes the listing, while a separate Admin button calls `activate-direct-owner`; the Owner activation path was not part of the final Save Approval action.
- The Owner Portal reads listings by `businesses.owner_id = auth.uid()`. The server-side owner finalizer sets this link, so the integrated action must verify the exact link before reporting success.
- UI now invokes `activate-direct-owner` after field/media decisions only when the Admin explicitly confirms independent identity/authority verification, all five required fields are approved, the business is published, and no submitted image remains pending. The direct activation button was removed from the review popup; the main action becomes **Approve Business & Activate Owner** when the verification checkbox is selected.
- `activate-direct-owner` now safely reconciles a pending registration when its published business is already linked to that exact direct Auth user, then verifies request approval, Owner profile activation and business ownership before returning success. It refuses any business linked to a different Owner.
- Automated helper tests were added for the activation gate. No schema migration, RLS/grant changes, password persistence changes, or bulk production data updates were made.
- Supabase Edge Function `activate-direct-owner` deployed version 6, ACTIVE, `verify_jwt=true`.
- Read-only live audit found one direct registration whose request status was still pending while the matching Owner profile was active and its business was already linked/published. No data was changed; the new verified approval action can reconcile that exact same-user linkage if the Admin chooses to review it.
- Latest application source commits are on `main`; GitHub CI and matching Cloudflare Pages deployment remain to be verified before calling the website release live.
- Owner manual acceptance remains pending. Next: confirm CI/Pages deployment, then have the Owner run the integrated workflow using a fresh legitimate request and verify Owner Portal → My Businesses. Do not use passwords/OTPs in chat. Legacy standalone Owner invitation flow must remain unchanged.


## Integrated Business + Direct Owner approval — deployment verification (28 November 2026)

- Application source commit `3fe32b61d7629292347ccf61084b9b053f2ec947` is deployed to production.
- GitHub Actions CI run `46054385777` completed **success**: TypeScript typecheck, automated tests, production build and Supabase Edge Function typecheck passed.
- Cloudflare Pages deployment `5e40bd82-5f5b-4fc5-bb5e-dfedac611402` completed **success** for the same commit; canonical production alias `https://hellosadiqabad.com` is attached.
- Supabase `activate-direct-owner` v6 is ACTIVE with `verify_jwt=true`.
- Public Add Business browser smoke workflow `46054385900` was still running; its result remains unverified here.
- No production test Owner, business request or password was created by the assistant. The one existing direct-registration row observed in the read-only audit was not modified.
- Next owner action: after the browser smoke result is checked, perform the integrated Admin approval test with a fresh legitimate registration; verify one final action activates the account, links the exact published business, and the Owner sees it under My Businesses. Manual acceptance remains pending.


### Public browser smoke confirmation — 28 November 2026

- Public Add Business Browser Smoke run `46054385900` completed **success**. Its production-deployment wait and mobile/desktop Add Business form smoke both passed.
- This does not replace the Owner's manual end-to-end test of Admin combined approval, direct Owner activation, exact business linking and Owner Portal → My Businesses visibility.


## Admin delete invalid pending Add Business request — implementation checkpoint (28 November 2026)

- Owner approved only the addition of a Delete Request action to Admin → Business Field Review for incorrect/invalid forms.
- Re-read canonical `docs/PROJECT_WORKING_RULES.md`, active direct Owner plan, roadmap, handoff, Business Field Review component, direct Owner activation/registration flow, live FK relationships and migration ledger.
- UI action is shown only for `new` / `in_review` requests with no business listing and no Owner registration or invitation already processing, approved or sent. Confirmation is mandatory.
- Backend deletion is active-Super-Admin-only. Transactional RPC rechecks status/business/Owner guards, writes audit log, deletes the associated Owner registration request and submission, and cascades the linked field reviews and submission media rows.
- For direct Owner registrations, server checks trusted `pending_admin_approval` metadata and only deletes an inactive pending Owner Auth user; active profiles or any account that owns a business are blocked. Private pending image objects are cleaned up after database deletion; cleanup failures return a warning.
- Migration `20261127194100` applied to existing Supabase. No production business/request/user records were deleted as part of implementation.
- Edge Function `delete-business-submission` v1 ACTIVE, `verify_jwt=true`.
- Application commit `6df1494c6a676a55a2e1a85c9da9768b9f552def`; CI run `46058553922` passed TypeScript, automated tests, production build and Edge Function typecheck.
- Cloudflare Pages deployment `9c84cde3-e487-4d74-877e-95d144327f43` succeeded for the same application commit and has canonical alias `https://hellosadiqabad.com`.
- Next owner test: create/use a deliberately invalid test Add Business request, delete it via the card action, refresh and confirm it is gone. Verify the associated inactive direct Owner account is removed/locked and unrelated listings remain. Never delete a real valid customer request solely for testing.
- Owner manual acceptance remains pending.


## Current workstream — Business QR legacy URL compatibility (28 November 2026)

- Owner directly authorized investigation and correction of Basic-plan QR URLs that open `Business listing not found` while the same business opens from public search.
- Read-only comparison confirmed 93 public-snapshot records have historical slugs that differ from current published Supabase slugs, while their stable `databaseId` still identifies the same business. The current browser and crawler resolvers were exact-slug-only.
- Active plan: `docs/BUSINESS_QR_LEGACY_SLUG_FIX_PLAN.md`. Scope is backward-compatible legacy slug resolution and canonical redirects; no business data, plan entitlement, ownership, RLS or schema change.
- Implemented and deployed on GitHub `main`: commit `c3de360440e6f29c3e826f0f384fece6d120170a`; CI run `46063096322` passed; Cloudflare Pages deployment `4acf9c22-299f-4c23-9b19-ae86b8067863` succeeded for that exact commit.
- Live Browser Rendering verified an affected historical URL loads the correct business page. Googlebot verification followed the 301 to the current canonical slug and returned the expected page-specific metadata. No database/RLS/schema changes were made.
- Owner manual acceptance is still pending: scan an existing printed/downloaded QR and a newly generated QR on a phone and confirm both open the correct business profile.


## Current workstream — THE INSPIRE legacy URL and website SEO (28 November 2026)

- Owner supplied broken Google URL `https://hellosadiqabad.com/business/the-inspire-business-academy-sadiqabad-4x0`.
- Live published business ID: `0d14d4af-6434-4b3c-aec3-3de0bb669a51`; canonical slug: `the-inspire-business-academy-sadiqabad-1h0`. Existing Google Maps profile data also links to the canonical `-1h0` URL.
- Root cause: this historical slug is not in the active public snapshot, so the previous snapshot-only legacy alias resolver cannot map it. An explicit verified slug-to-stable-ID alias has been added to the frontend resolver and crawler handler, both guarded by a current published-row lookup.
- Regression tests added for crawler 301 redirect and unpublished-row 404, plus frontend alias resolution.
- First sitewide SEO batch updates sampled page title/description templates and adds useful index-page copy for Categories, News and Government Jobs. The initial commit `036913a04bf6e2517a1fdf8e4621ed2694259fed` had a Categories JSX build error; it was corrected in `ff8b8f76e5e28e48276d9e4bec12bb3be218c151`. CI run `46068967500` passed and Cloudflare Pages production deployment `6468e298-a774-4d77-9384-8c235079631b` succeeded.
- A second cleanup shortened homepage, area and category meta descriptions. CI run `46069706331` passed and Cloudflare Pages deployment `e4aa3cdc-1ec4-4efd-b1e4-5394b12986ef` succeeded for commit `da03775b4bff53b4a39d45f15cb5d7b1394cade7`.
- OpenSEO Pakistan project: `eba90eb5-b616-42ab-97c2-a6a9245c17c3`. Root audit completed 50 pages and returned 50 issue instances: 3 thin-content, 20 short descriptions, 13 heading-order skips, 12 long titles, 1 long description and 1 crawl-page-limit warning. It did not reach any business profile. A separate audit starting at THE INSPIRE profile is running (5/50 pages at last check).
- Local Maps snapshot for the academy: a single “computer training institute” result placed it at #4; 3×3 grid average #16.33, found at 1/9 points, with center point #9. Google profile data reports unclaimed, 5.0/5 from 5 reviews, 13 photos, no description and weekday hours 9 AM–8 PM. Competitors icon Software House & Training Institute (5.0/11, claimed) and Hunar Centre (4.8/20, 17 photos, claimed). The differing #4/#9 readings are volatile snapshots, not a guaranteed rank.
- Search Console account is not connected in OpenSEO (accounts list empty); site verification in Google Search Console was previously owner-confirmed. Ask the owner to connect Google in OpenSEO before using first-party query/click/indexing data.
- Read-only database aggregate: 588 published businesses; 587 have no custom SEO title or description fields, while 568 have descriptions under 80 characters. The app generates fallback metadata; this is not a count of pages with blank rendered meta tags. The next recommended change is a global business-profile SEO fallback template that builds unique snippets from existing verified name/category/area/services while preserving custom metadata and public listing copy; this is a broad template change and must wait for owner approval.
- SERP snapshot: Hello Sadiqabad appeared at best organic position 3 for “THE INSPIRE BUSINESS ACADEMY” in 1/3 observations, and the Knowledge Graph used canonical `-1h0` in 3/3. For “Sadiqabad business directory”, the domain did not appear in the 7 organic listings returned. Search Console is not connected to OpenSEO, so first-party performance/index coverage is still unavailable.
- Googlebot Browser Rendering now confirms the exact HTTP 301 chain and renders the academy H1 after redirect. Manual acceptance pending: owner opens the supplied old URL on a normal browser/phone and confirms the profile loads and the address bar changes to canonical `-1h0`.


## Post-deployment SEO re-check (28 November 2026)

- 10-page root audit completed after the second metadata cleanup: 2 findings only (page-limit warning and one heading-order skip on `/map`); no title or meta-description warnings in the sample. Every sampled page had one H1. This is a 10-page sample, not a full crawl.
- Cloudflare Browser Rendering with Googlebot verified the computer/IT category page metadata (53-char title, 137-char description) and a long area page (56-char title, 143-char description).
- THE INSPIRE legacy URL has a production-confirmed 301 chain to `-1h0`; the academy H1 and LocalBusiness JSON-LD render after redirect.
- Next broad task requires owner approval: improve the shared fallback metadata template across 588 published businesses, preserving custom owner metadata and all public listing facts/URLs. Current DB aggregate: 587 have no custom SEO title/description; 568 descriptions are under 80 chars. Do not generate facts that are not in existing structured data.
- OpenSEO Google Search Console integration remains disconnected. Connect the verified property at https://app.openseo.so/p/eba90eb5-b616-42ab-97c2-a6a9245c17c3/settings/integrations before first-party indexing/performance analysis.


## Current SEO continuation — Google Search Console connected (28 November 2026)

- OpenSEO Pakistan project `eba90eb5-b616-42ab-97c2-a6a9245c17c3` is now connected to the selected GSC property `sc-domain:hellosadiqabad.com` with `siteOwner` permission.
- First-party Search Console review completed. Query dimension: 102 visible rows (102 clicks / 428 impressions). Date dimension: only 10 rows from 15–24 Nov 2026 (214 clicks / 1,734 impressions). Page dimension: 273 rows; homepage 177 clicks / 303 impressions, `/map` 20 / 645, Main Street area 5 / 213. Do not treat these dimension totals as one reconciled total or claim a full three-month daily baseline.
- Search Console URL inspection covered 10 priority URLs. Homepage, map, Main Street area, categories and government helplines are indexed with matching canonicals. THE INSPIRE old `-4x0` URL still has historical indexed status from its 22 Nov crawl; canonical `-1h0` is discovered/not indexed. Production 301 is already verified; request canonical indexing after Google recrawls.
- `/add-business` was accidentally indexable despite the master SEO plan requiring noindex. Fixed with `robots: noindex,follow` in commit `7132ac0ce36b71fa8f45f940266ac3d3df36e920`. Pages deployment succeeded, build and Edge Function CI passed, and production Googlebot rendering verified noindex + canonical + title + H1. Public-form browser smoke CI was still running at handoff time.
- Bakhtawar Memorial Hospital old slug `bakhtawar-memorial-hospital-hkl` was approved for a 301 alias. The exact stable-ID alias and regression test are now committed on `main`; live published row ID is `b880b4ec-8196-4c96-81a0-ddd9f61efd9d`, canonical slug `bakhtawar-memorial-hospital-gn7`. CI/deployment/live redirect verification and owner manual acceptance are pending.
- Global business-profile SEO fallback template remains approval-gated. Live aggregate: 588 published listings; 587 lack custom SEO title and description; 568 English descriptions are shorter than 80 characters. Existing generated fallback metadata means these are not necessarily blank rendered tags. Preserve owner-entered SEO and listing facts.
- OpenSEO shared project context remains empty. Ask the owner to confirm the concise business overview before writing it to project context and completing the saved SEO audit report.
- OpenSEO balance was 52 credits; no paid keyword or ranking research was purchased.
- Daily SEO maintenance automation is enabled for an approximate 8:00 AM Asia/Karachi run, using free GSC checks first and requiring fresh approval for code, database, URL/redirect, shared-template or publishing changes.
- Next priorities: verify Bakhtawar alias CI/deployment/live redirect and obtain owner manual acceptance; later re-inspect `/add-business`, THE INSPIRE and `/emergency` in GSC after recrawl. Manual acceptance of previous legacy URL fixes remains pending.

## Current SEO workstream — business profile metadata (28 November 2026)

- Owner approved the shared business-profile SEO fallback improvement.
- Code committed directly to `main`; final code commit at checkpoint is `165459c66a944c3edeb59dd3c9f71860112e9ee4`.
- Shared fallback title/description generation now uses existing verified business name, category, area and available short description. Explicit custom owner SEO title/description retain priority.
- Crawler metadata lookup now includes category and area through the existing foreign keys; no DB/schema/RLS/business-row changes were made.
- Regression tests cover local fallback generation and custom SEO description precedence.
- CI/Pages deployment were still running at handoff time. Recheck exact commit before claiming CI/deployment complete.
- Remaining: production Googlebot checks across representative profiles; manual browser acceptance. Do not bulk-write generated copy into business records.

### Business profile SEO metadata — deployed checkpoint (28 November 2026)

- Final code commit `7247f0cbe175b1dc60c8ecedc6bd74ed7cbfca36`; CI run `46072480221` passed TypeScript, 182 automated tests, production build and 23 Edge Function checks.
- Cloudflare Pages deployment `50f8d212-39da-49db-9075-155b69a264e3` succeeded for the exact code commit.
- Production Googlebot checks passed for Sakhawat Traders (no description), Doctor Commission Shop (short description), and THE INSPIRE custom SEO metadata preservation.
- No business data or custom SEO fields were bulk-updated. Google recrawl/indexing and owner manual acceptance remain pending.


## Bakhtawar Memorial Hospital legacy URL — implementation checkpoint (28 November 2026)

- Owner explicitly approved the single old-to-current URL redirect.
- Live read-only database verified the published row ID `b880b4ec-8196-4c96-81a0-ddd9f61efd9d` and canonical slug `bakhtawar-memorial-hospital-gn7`.
- Added the old slug `bakhtawar-memorial-hospital-hkl` to `VERIFIED_LEGACY_BUSINESS_SLUGS`, keyed only by that stable ID. Existing browser/crawler alias code requires a matching currently published row; crawler requests are redirected to the canonical slug.
- Added a regression test for correct mapping and absence of resolution without the published row.
- Code commits: alias `1af5ecfd10508cf0a3912f853aab1a0e031239c3`; test `c84f3e248ee1f652cd4934c236882846ab8f881c`.
- No business data, database schema, RLS, ownership, plan or sitemap changes.
- CI, Pages deployment and production redirect verification remain pending at this checkpoint. Owner normal-browser acceptance remains pending.


### Bakhtawar legacy URL — release verification (28 November 2026)

- Cloudflare Pages deployments succeeded for alias commit `1af5ecfd10508cf0a3912f853aab1a0e031239c3` (`4d841d15-bbcc-48fa-b2bb-117dfb5ade7f`), regression-test commit `c84f3e248ee1f652cd4934c236882846ab8f881c` (`98905f55-7023-4fa7-9f10-3d1177e1129e`) and latest documentation commit `da60de46e4b3eeda63ef432d26097f0988f6d6d3` (`09b0ed21-4697-46a2-82c9-cfba649afd78`). Latest deployment completed all stages and is aliased to `https://hellosadiqabad.com`.
- Production Googlebot Browser Rendering verified the old `-hkl` URL returns HTTP 301 to canonical `-gn7`; final response is HTTP 200 with matching canonical, indexable robots metadata, hospital-specific title and LocalBusiness JSON-LD.
- GitHub combined status lookup returned no check/status entries for the regression-test commit; CI is therefore unverified, not passed.
- No database/business-row/schema/RLS changes. Google indexing/ranking is not claimed.
- [x] Owner manual acceptance passed (28 November 2026): Owner confirmed the old URL opens the hospital profile and the browser address bar changes to canonical `-gn7`.


## Current workstream — Cloudflare R2 media migration (30 November 2026)

- Active plan: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`; follow its phase checklist in order and read it before each phase.
- Owner selected the hybrid direction: Supabase Auth + PostgreSQL remain; Cloudflare R2/Worker/CDN handle media delivery and storage. Do not migrate to D1 or replace Auth.
- Step A read-only audit is complete. Live Supabase buckets: public `Hello Sadiqabad` (1,202 objects, 67,869,051 bytes) and private `hs-pending-business-media` (11 objects, 814,216 bytes). Total 1,213 objects / 68,683,267 bytes at audit time.
- Direct Storage usage was mapped across Admin/site media, business logo/cover, Add Business pending media, Owner image/gallery, SDK Jobs posters, Government Jobs/Schemes, Authority profile photos, moderation/cleanup Edge Functions and Service Worker media caching. See the active plan for file/line inventory.
- Cloudflare account connection and active `hellosadiqabad.com` zone are verified. R2 list API succeeds but returns no buckets; Worker script list API succeeds but returns no scripts through this connection. No R2 bucket, Worker, DNS or custom domain was created.
- Security requirement: use separate public-approved and private-pending R2 buckets; never expose pending media via the public custom domain. Owner confirmed this layout on 30 November 2026; Phase B bucket creation is underway.
- No code, DB schema, RLS, Auth, Supabase Storage objects or existing business/media records were changed in Step A. Never delete old Supabase media during migration without a separate explicit approval and verified backup/rollback.
- Next action: obtain Owner confirmation of the two-bucket layout; then give manual Cloudflare dashboard steps and wait for the Owner to verify Phase B before implementing the Worker.

- Documentation commit `66201adfef810a568a3d5b3b8e5d9c3273292a20` is deployed successfully by Cloudflare Pages deployment `200f8b5b-e191-4d53-b16b-76adb6569c1b` with canonical alias `https://hellosadiqabad.com`. GitHub combined status returned no CI entries; do not claim GitHub Actions CI passed.
- Cloudflare account-level standalone Worker Scripts list is empty, but the existing `hello-sadiqabad` Pages project and its generated Pages Functions Worker exist. Inspect that setup before choosing standalone Worker vs Pages Function for `media-api`.


## R2 infrastructure and Phase C checkpoint — 30 November 2026

- Owner explicitly approved separate public/private buckets and assistant-managed technical work; Owner will perform practical manual acceptance only.
- Created and verified R2 buckets: `sadiqabad-media-public` and `sadiqabad-media-private` (Standard class, APAC location hint, default jurisdiction). Owner confirmed both bucket names are visible in Cloudflare Dashboard.
- Attached `media.hellosadiqabad.com` only to the public bucket (enabled, minimum TLS 1.2); Cloudflare generated the managed proxied CNAME. Latest R2 API reports ownership and SSL both Active. Direct HTTPS verification from the assistant runtime remains outstanding because DNS resolution was unavailable; browser HTTPS must be checked before production URL cutover.
- Verified `r2.dev` public endpoint disabled on both buckets; private bucket has no custom domain.
- Configured production Pages R2 bindings `MEDIA_PUBLIC` and `MEDIA_PRIVATE`, preserving existing production variables and AI binding. Preview deliberately has no R2 bindings to avoid access to production media from preview deployments.
- Added read-only `/api/media/health` Pages Function and Node tests for both configured and missing-binding cases. This commit will trigger the deployment needed to activate the bindings.
- No R2 S3 API keys created. No Supabase Auth, DB, RLS, existing Storage objects, business data or existing uploads changed.
- Next: implement the secure bridge from existing Supabase Edge Functions to the Pages R2 API. Keep all existing business-specific authorization, ownership, plan, session, moderation and rate-limit checks; do not replace them with generic key-prefix checks. Manual acceptance remains pending.


## R2 media API foundation — 30 November 2026

- Owner confirmed both R2 buckets are visible and public media custom-domain HTTPS check passed.
- Live Supabase migration ledger, relevant media schema/RLS and pgcrypto were rechecked. Additive migration 20261130000818_r2_media_capabilities is applied.
- New r2_media_capabilities table is RLS-enabled with no anon/authenticated table grants. A dedicated Supabase Edge Function uses the existing server-side service-role secret to atomically consume a random, short-lived, single-use capability; raw tokens are never stored and the public SECURITY DEFINER RPC has been dropped.
- Added Pages Functions for upload, private media read and capability-gated object operations (copy private to public, inspect private, delete private/public). Existing R2 bindings and runtime Supabase publishable configuration are used; no R2 S3 or service-role credentials are exposed.
- No Edge Function currently issues capabilities and no existing app flow uses these routes yet. Existing Supabase Storage remains the live source of truth; no legacy media or user data was moved or deleted.
- Next: implement token issuance inside existing authorization-checked Edge Functions, then migrate one workflow at a time with regression tests. Owner manual verification of health and no-token private-read denial remains pending.


## R2 capability consumer security hardening — 30 November 2026

- Supabase Security Advisor identified an avoidable public SECURITY DEFINER RPC warning. The public RPC has been dropped in additive migration 20261130002209_r2_media_capability_consumer_edge_function; an index was also added for the created_by foreign key.
- New consume-r2-media-capability Edge Function is the only capability consumer. It uses SUPABASE_SERVICE_ROLE_KEY internally, requires the project's publishable API key, and atomically consumes one short-lived 256-bit token. No privileged key is exposed to Cloudflare or the browser.
- Pages Function now calls the Edge Function endpoint instead of a PostgREST SECURITY DEFINER RPC. The Edge Function is deployed ACTIVE, Pages deployment and GitHub CI passed, and Security Advisor no longer reports an anon-executable SECURITY DEFINER for this feature. End-to-end capability consumption remains unverified until an authorized issuer is integrated.


## R2 capability consumer release verification — 30 November 2026

- Commit c935751bcdaf1135c4903278d45584cbe90fbd58 deployed successfully to Cloudflare Pages (deployment ae0caab0-7c44-4041-8885-e6eabfd34e31); GitHub CI run 46328554979 passed.
- Supabase Edge Function consume-r2-media-capability is ACTIVE (verify_jwt=false) and uses SUPABASE_SERVICE_ROLE_KEY only server-side. Pages calls it with the project's publishable API key and a one-time random capability.
- Migration 20261130002209_r2_media_capability_consumer_edge_function removed the public SECURITY DEFINER RPC and added the created_by FK index.
- Security Advisor no longer reports an anon-executable SECURITY DEFINER for this feature; the RLS-enabled/no-policy INFO is intentional. Pre-existing authenticated SECURITY DEFINER warnings remain.
- Performance Advisor no longer reports an unindexed FK on r2_media_capabilities.
- The app has not yet issued capabilities or switched any media workflow to R2. No legacy objects or user media were changed.
- Owner manual checks still required: open /api/media/health and /api/media/private (expect 401 on the latter). Runtime upload/read/promotion/deletion testing follows after existing Edge Functions issue scoped tokens.

## Current workstream — Cloudflare R2 media migration (30 November 2026)

- Active plan: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`.
- Owner manually confirmed Phase C production checks passed: media health endpoint is ready, private media endpoint rejects access without a capability (401), and homepage loads normally.
- Phase C manual acceptance is confirmed. No live app upload path has switched to R2; existing Supabase Storage objects and workflows remain unchanged.
- Next: Phase D1 shared capability issuer with 256-bit random single-use tokens, five-minute expiry, SHA-256-only token storage, strict operation/bucket/key/type/size validation and regression tests. Then integrate a complete media lifecycle—not an isolated uploader—while preserving authorization, private previews, moderation promotion, cleanup and image compression.

## R2 migration — Phase D1 checkpoint (30 November 2026)

- Owner confirmed Phase C manual checks passed: media health endpoint ready, private endpoint denies unauthenticated access (401), homepage loads normally.
- Added shared capability issuance helper `supabase/functions/_shared/r2MediaCapability.ts`. It creates a 256-bit URL-safe random token, stores only SHA-256 hash, expires after five minutes, validates operation/bucket pairing, object key, image MIME/size and metadata, and fails closed if DB insertion fails.
- Seven automated regression tests passed in GitHub CI run `46329252015`; Edge Function typecheck, TypeScript, automated tests and production build all passed.
- Pages deployment `589ed9d0-91b6-4994-adeb-b11beafee29d` succeeded for commit `b61e08f0f06a0b478a3e81a6f5da8368f6511bf5`.
- Important: this is an unused shared primitive only. No Edge Function issues capabilities yet; no app upload/preview/review/cleanup flow has switched to R2. Existing Supabase Storage workflows and objects remain untouched.
- Next: integrate a single complete media lifecycle with upload, server validation, private preview, Admin approval/promotion, rejection cleanup and rollback before activating any client switch.

## Current workstream — Cloudflare R2 media migration / SDK Jobs first lifecycle (30 November 2026)

- Active plan: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`.
- Owner confirmed Phase C manual checks passed (health ready, no-token private endpoint denied, homepage loads normally).
- Phase D1 capability helper is in `supabase/functions/_shared/r2MediaCapability.ts`: 256-bit random URL-safe tokens, SHA-256-only persistence, five-minute expiry, strict scope/key/type/size/metadata validation.
- Phase D2 SDK Jobs poster lifecycle implemented. Live migration `20261130073413` allows the new R2 pending key prefix and `media.hellosadiqabad.com/sdk-jobs/...` approval URL while retaining legacy Supabase paths/URLs. No table/RLS/Auth change; no existing objects deleted.
- `create-sdk-job-poster-upload` is ACTIVE v2; `review-sdk-job-poster` is ACTIVE v5. Existing Owner/job/role/permission/rate-limit checks remain before issuing capabilities. Legacy signed upload and preview paths remain supported during rollout.
- Owner client uploads only the compressed WebP (and only if smaller than the original) to `/api/media/upload`; Admin preview uses a one-time private-read capability and blob URL; approval validates bytes, promotes to the public R2 bucket, uses the existing authorization RPC and rolls back public copy if authorization/database update fails; rejection uses scoped private deletion.
- Public media host added to PWA allow-list; legacy Supabase public media remains supported.
- GitHub CI `46374969482` passed; Pages production deployment `8df5fd55-bb27-4271-8060-c3b506b7ad63` succeeded for commit `bca881d57b76c21317a2ee9cf7282bf7c71b8941`. A follow-up commit records Edge Function source, migration file and documentation; verify its CI/deployment separately.
- Live SQL checks: RLS remains enabled on `r2_media_capabilities`; anon/authenticated cannot read it; only service_role can execute the Admin authorization RPC; the path and URL functions contain the new R2 rules. Security Advisor still reports the intentional RLS-enabled/no-policy capability table and pre-existing SECURITY DEFINER/Auth findings; no new client grants were added.
- **Owner manual end-to-end tests are still pending.** Use only designated test Owner/business/job data. Do not use real jobs. Confirm the upload, private preview, approval/public delivery, rejection cleanup, and that approving the poster does not publish the job.
- Next: wait for manual acceptance; then migrate another complete lifecycle. No bulk Supabase Storage object migration/deletion is authorized by this checkpoint.
- Follow-up UI safeguard: Owner Portal → SDK Jobs now shows **Upload / replace poster** on a pending-review job card when no poster is attached, so Owners can upload after Admin rejection or when they initially submit without a poster. This path uses the same compression and scoped R2 capability checks.

### Latest release verification — 30 November 2026

- Final `main` commit: `345c3378966be792088493a24be09518e9f8d9d9`.
- GitHub CI run `46375416147`: success (both build and Edge Function jobs).
- Cloudflare Pages production deployment `3178fb64-a678-44d4-b5bd-b5ec4802b0ab`: build/deploy success for the exact final commit; canonical domain alias attached.
- Supabase migration `20261130073413` is present. Edge Functions are ACTIVE: upload v2, review v5, verify_jwt=true.
- Owner manual end-to-end acceptance is the only outstanding checkpoint for this SDK Jobs R2 slice. Do not mark it accepted until Owner reports the tests passed.


## Current workstream — Cloudflare R2 media migration / Public Add Business lifecycle (30 November 2026)

- Active plan: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`. Read it together with `docs/PROJECT_WORKING_RULES.md`, this handoff, and `PROJECT_ROADMAP.md` before continuing.
- SDK Jobs feedback: Owner confirmed the approved poster direct URL opens and the same image now appears on the public SDK Jobs page. This is a targeted public-display pass only; full SDK Jobs upload, private preview, approval, rejection and job-publication acceptance remains pending.
- Phase D3 implemented for Public Add Business logo/cover:
  - Add Business compresses to WebP and blocks if processed output is not smaller than original.
  - `create-business-media-upload` issues scoped private R2 upload/cleanup capabilities after existing upload-session and rate-limit checks; the public form uploads through `/api/media/upload`.
  - `submit-suggestion` inspects the uploaded private R2 object and verifies exact size/content type before inserting the existing `business_media_assets` row with bucket ID `sadiqabad-media-private`.
  - Admin Business Field Approval requests one-time private-read capabilities and loads R2 previews through `/api/media/private` as browser blob URLs. Legacy Supabase previews remain supported.
  - `review-business-media` preserves current Admin/staff authorization, moderation and plan checks; R2 approval validates bytes/MIME/signature, promotes to the public bucket, rolls back failed publication and cleans private media after approval/rejection.
  - Failed public submission and protected Admin deletion both have R2 private cleanup paths. Legacy Supabase paths remain supported.
  - No database migration, schema/RLS/Auth change, old object migration or deletion was made. Owner-change/gallery uploads remain on Supabase Storage in this slice.
- Active Supabase Edge Functions: `create-business-media-upload` v5, `submit-suggestion` v15, `cleanup-business-media-upload` v6, `review-business-media` v10, `delete-business-submission` v2. JWT settings preserved: false/true/false/false/true respectively; functions perform their existing manual authorization where JWT gateway verification is false.
- Cloudflare Pages deployment `6d77a502-ad2b-42b2-b99c-aa0c40652b60` succeeded for app commit `01692263d8fd125e5b69ef8283451f943ae627df`, canonical alias `https://hellosadiqabad.com`.
- GitHub combined commit-status lookup returned no status entries for that app commit; do not claim GitHub CI passed. Pages build/deploy succeeded and Edge Function deployments returned ACTIVE.
- Owner manual acceptance remains pending. Only use a designated disposable test Owner/business submission. Never create test records or use real business data without explicit authorization.
- Manual steps are in the active R2 plan under “Phase D3 manual acceptance”. If no designated test Owner exists, stop before creating records.
- Next: wait for Phase D3 Owner manual acceptance; fix any reported failure before switching another workflow. After acceptance, inventory the next complete lifecycle (Owner logo/cover/gallery changes) before implementation. No bulk Supabase Storage migration/deletion is authorized.


## Current blocker — Public Add Business R2 submission error (30 November 2026)

- Owner reported form submission failure: “Edge Function returned a non-2xx status code”.
- Read-only production logs pinpointed create-business-media-upload: repeated POST 503s, followed by 429 rate-limit responses. Capability-table REST logs showed one successful insert (HTTP 201) per 503 attempt, confirming upload capability insertion succeeded and failure occurred before cleanup capability issuance.
- Root cause in supabase/functions/create-business-media-upload/index.ts: cleanup metadata referenced sessionKey, declared only inside the preceding else block. That out-of-scope reference threw after upload capability insertion.
- Fix committed/deployed: cleanup metadata now uses submissionSessionHash. Public Add Business IP/session rate limits use a v2 namespace with the same limits (8/IP/hour and 4/session/hour), clearing only counters consumed by the broken release. Owner-change limiter remains unchanged.
- Regression test added at src/lib/r2BusinessMediaUpload.test.ts; GitHub Actions CI run 46433002049 passed Edge Function typecheck, TypeScript, automated tests and production build.
- Exact fix commit d1b934f5b16430ae206ff20452656b3df1ce93af is live in Cloudflare Pages deployment 9feead88-e1a5-4e13-b5f2-9a2d30b69e36. Supabase create-business-media-upload is ACTIVE v6.
- Owner should now reload /add-business to obtain a fresh upload session and perform the manual test below; do not use a real business record.
- Manual acceptance still pending; use only a designated test submission. No existing business, Auth account, media object or submission was deleted or modified during diagnosis.


## R2 Phase D3 acceptance and Phase D4 start — 30 November 2026

- Owner explicitly confirmed all nine Public Add Business R2 manual tests passed: submission confirmation; Admin private logo/cover previews; approval and public profile rendering; separate image rejection/privacy; and deletion of an unapproved submission with private-object cleanup. Phase D3 is now Owner-accepted.
- The next approved R2 workflow is Owner business image changes (logo, cover and gallery) in docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md Phase D4. Existing Owner uploads still used the legacy signed Supabase Storage upload route at the start of this phase.
- Phase D4 preserves mandatory WebP compression/smaller-than-original, 5 MB validation, active Owner and own published business checks, Basic/Premium cover entitlement, existing gallery plan limits, two combined logo/cover changes per Pakistan calendar month, and existing IP/Owner rate limits.
- Keep the same business_media_assets and business_image_change_requests records, Admin Business Field Approval review flow, private previews, promotion, rejection and removal states. Legacy Supabase-backed media stays supported; no bulk migration/deletion.
- Implementation and Owner manual acceptance remain pending until code, migration, Edge Function deployment, Pages deployment, CI and Owner's designated-test-business checklist are verified.


## R2 Phase D4 implementation checkpoint — 30 November 2026

- Owner's Public Add Business manual acceptance is confirmed complete (all nine tests passed).
- Owner business image-change migration is implemented and deployed: new Logo, Cover and Gallery image changes upload to private R2 using single-use scoped capabilities; browser code does not fall back to Supabase Storage. Existing Supabase-backed images remain supported.
- Preserved current server-side active Owner / owned published business checks, cover plan entitlement, gallery plan cap, two combined logo/cover changes per Pakistan calendar month, and Owner/IP rate limits.
- The existing business_media_assets and business_image_change_requests tables and Admin review/promotion/rejection/gallery-removal lifecycle are retained. R2 assets record bucket_id sadiqabad-media-private.
- Additional cleanup hardening binds each R2 cleanup token hash to the exact object key and expected workflow/Owner/business or upload session before the Pages API consumes it.
- Verification: CI 46437598113 passed; Cloudflare Pages deployment a2205aaf-46d9-4a74-896c-6ca2ff2c214b succeeded; create-business-media-upload ACTIVE v7; cleanup-business-media-upload ACTIVE v8; database migration applied. Security advisor showed the existing intentional RLS-without-policy INFO for r2_media_capabilities and existing project warnings; no new public policy or client table access was added.
- Migration ledger contains two identical idempotent owner_business_media_r2 entries (20261130141741 and 20261130141801) due a successful migration call returning an error in the initial batched tool response and an explicit retry. No data was created or deleted by these DDL-only applications.
- Manual acceptance is still pending. Do not mark Phase D4 complete until the Owner runs the designated test-business checklist and confirms results.


## Current workstream — R2 Phase D4 public image display fix (30 November 2026)

- Owner manually completed Owner upload, Admin private preview and approval steps for the designated test business, but public Logo/Cover/Gallery display failed.
- Production read-only checks confirmed Owner Logo and Gallery public URLs match objects in the R2 public bucket; custom domain ownership/SSL are active.
- Source-level cause: the Service Worker uses `fetch()` to retrieve R2 public images, but the CSP on the Service Worker script did not allow `https://media.hellosadiqabad.com` in `connect-src`. The existing `img-src https:` alone did not authorize the Service Worker's fetch.
- Implemented on main: add only the exact R2 public host to `connect-src`; correct Owner Gallery History so R2 assets use R2 URLs and legacy assets continue using Supabase public URLs. Automated tests cover both URL selection and the CSP allow-list.
- GitHub CI run `46441230587` passed both build and edge-functions jobs. Cloudflare Pages deployment `a2f29eaa-f338-4796-a85b-2521e2073a74` succeeded for code commit `4bd786f605493d3049e2c8239f75e8cece3a899c`; documentation commit `e38e20a46570bfa56d14a3af4e582300695a8eda` also deployed successfully with the canonical domain alias.
- Production browser rendering has not been independently verified in this runtime; Owner manual re-test is required.
- Live test business cover asset remains `approved_pending_promotion` in private R2; no Owner cover-change request row is present. It must be retried through the existing Admin review workflow after the app fix, not modified directly.
- D4 manual acceptance remains pending until Owner rechecks public Logo, Cover and Gallery display, plus the remaining rejection/removal/legacy/limits scenarios.


## R2 Phase D4 public image display fix — Owner retest passed (30 November 2026)

- Owner confirmed all six supplied retest steps passed: public Logo and Gallery display, Owner Gallery History thumbnail, retry of the existing pending Cover approval, and public Cover display. Targeted display-fix manual acceptance is complete.
- Full Phase D4 lifecycle acceptance is not yet complete: rejection privacy, approved-gallery removal approval, monthly/plan-limit enforcement and existing legacy Supabase image visibility still need confirmation.
- Read-only inventory identified the next candidate after D4 acceptance: Admin Business Editor Logo/Cover uploads still use Supabase Storage via `src/lib/businessMedia.ts`. Government Jobs/Schemes posters and authority-profile image are other remaining Supabase upload paths. No next-workflow code changes have started.
- Continue from the R2 plan; do not start another upload lifecycle until the remaining Phase D4 manual scenarios pass.


## Latest handoff — Cloudflare R2 migration (30 November 2026)

### Canonical current state
- Read the Master Project Instructions, `docs/PROJECT_WORKING_RULES.md`, this handoff, `PROJECT_ROADMAP.md`, and `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md` before continuing.
- Work directly on GitHub `main` only. User explicitly approved continuing the R2 migration and requested continuous checklist, roadmap and handoff updates.
- Latest verified `main` head before D5 work: `f8e0af5e2711c4f283ff80285af9120af2f56e22`.
- Latest verified CI: run `46442270376`, conclusion `success`.
- Latest verified Cloudflare Pages production deployment: `707b1c4e-65a6-4556-9bfe-5dd318b2a05a`, success for the exact `f8e0af5` commit; canonical alias `https://hellosadiqabad.com`.
- Cloudflare account read access was rechecked: `sadiqabad-media-public` and `sadiqabad-media-private` both exist; Pages project `hello-sadiqabad` uses production branch `main`.
- No separate standalone Worker is needed: existing Pages Functions and R2 bindings are the production media API architecture.

### Phase D4 — fully Owner-accepted
- Owner explicitly confirmed all remaining Phase D4 manual checks passed: rejected Gallery media remained private; approved Gallery removal passed Admin approval; combined Logo/Cover monthly limit and Gallery plan cap were enforced; pre-existing legacy Supabase images remained visible.
- Owner had already confirmed the public Logo/Cover/Gallery display fix and Owner Gallery History thumbnail.
- Therefore full Phase D4 lifecycle and its public image display follow-up are Owner-accepted. This removes the gate for the next complete media workflow.
- Preserve all existing legacy Supabase media. No bulk object migration/deletion has been authorized.

### Phase D5 — next active workflow: Admin Business Editor Logo/Cover
- Scope: only Admin → Businesses → Edit → Logo/Cover direct uploads currently using `src/lib/businessMedia.ts` → Supabase Storage.
- The separate Admin Gallery uploader (`AdminImageUpload` / `src/lib/adminMedia.ts`) is explicitly out of scope for D5.
- Current source behavior: Admin Logo/Cover uploads are WebP-compressed in the browser; processed output must be smaller than original; max compressed output is 8 MB. Upload happens before saving the business form; cancel cleans new uploads; replaced/removed old images are deleted only after the business record save succeeds.
- Preserve the exact Admin permission boundary: active Super Admin or staff with `business.create` / `business.publish`, matching the existing Storage upload/delete policy. Use the canonical `public.my_permissions()` permission calculation, not user-editable metadata or a duplicated staff-type permission map.
- Target: issue five-minute single-use capability for the exact public R2 object key; browser sends the compressed image to `POST /api/media/upload`; public URL is `https://media.hellosadiqabad.com/business-media/...`.
- Deletion must be capability-scoped to an exact `business-media/{uploaderUserId}/{uuid}-{logo|cover}.webp` key. Never let this Admin Editor cleanup path delete Owner-managed R2 assets in other namespaces.
- Keep existing Supabase Storage URLs working and deletable. Preserve external HTTPS URLs and Owner-managed R2 namespaces. No database migration, RLS/Auth change, existing media migration, or bulk deletion is part of D5.
- Initial D5 implementation commit `49dae79110a2bf794fe3fa7102daf64570cffd75` is on `main`. Initial CI `46445957715` and Pages deployment `e85dfde1-7461-40f1-b079-a552cd96bb58` failed because the rewritten shared helper omitted the existing `getApprovedBusinessMediaUrl` export used by Owner Listing Editor. Restore that export before further checks. No production deployment occurred; the last successful production commit remains `f8e0af5e2711c4f283ff80285af9120af2f56e22`. No D5 manual acceptance.

### Other un-migrated workflows (do not bundle into D5)
- Admin gallery upload through `src/lib/adminMedia.ts` / `AdminImageUpload`.
- Government Jobs poster uploads.
- Government Schemes poster uploads.
- Authority profile photo uploads.
- Any other Supabase Storage workflow not explicitly named in the active phase.

### Manual acceptance rule
After D5 implementation and exact deployment verification, provide numbered production test steps using only the designated test business. Do not mark Owner acceptance until the user reports the tests passed.

### D5 follow-up after first compatibility fix
- Commit `e199d67270b16e18e3b0fe98df6a69e405ca7e48` restored the Owner Portal helper export. TypeScript, Supabase Edge Function type-check and Cloudflare Pages build/deployment passed. Deployment ID `a8202f75-0837-4cff-949a-57106cc36664` is successful and currently serves the app.
- GitHub CI run `46446387442` failed only in automated tests: the new valid R2 CDN URL parser test returned null; 197/198 tests passed. The next fix changes the CDN host check to exact hostname plus default HTTPS port, then reruns all tests.
- The app code has been deployed but the new Supabase Edge Function `create-admin-business-media-upload` is not yet deployed. Therefore do not test Admin Business Editor Logo/Cover uploads until the Edge Function is deployed and verified ACTIVE.
- Production manual acceptance remains pending; no media has been uploaded or deleted by this implementation.
- Follow-up commit `4873fe70c9cf57eca6c246ae392bd2bfd9a2af81` tightened host validation, but source review found the leading-slash removal was over-escaped. The next commit uses `parsed.pathname.slice(1)`; rerun CI and verify the exact production deployment before deploying the new Edge Function or asking for manual acceptance.
- Commit `00717da0bc7b04d254cb22cf8c91bf34f3c67197` successfully deployed to Pages; CI `46447285030` failed only on the same R2 parser unit test (197/198). `pathname.slice(1)` is present in source, so add direct assertions for hostname, port, parsed path and key pattern to isolate why the helper returns null. New Edge Function remains undeployed; no manual test.
- Diagnostic note: commit `f013dd9ed8f13387694fac2212cb5e2792398b57` added direct URL assertions, but the test's own regex was over-escaped. Correct that regex in the next commit; do not infer parser correctness from that diagnostic run.
- Commit `39d739447c37a04f599035ce34a4dc41af2f0c46` corrected the test regex but TypeScript still rejected the regex literal. Next commit replaces that diagnostic with exact decoded-path equality; hostname and port checks remain.
- Diagnostic assertions on commit `a01cbf061d60862efd1c2a7d0e36ef5659508853` passed for host, port and exact decoded path; only the combined key regex rejected the fixture. The next commit replaces it with explicit namespace/UUID/filename segment validation. Await CI before proceeding.

## Latest handoff checkpoint — 30 November 2026 (D5 code deployed)

### Current authoritative state
- Latest code commit: `3b30d5a5090e78806ed54b0be2ffab1758d4b041` on `main`.
- CI run `46448721366`: SUCCESS. Both `build` and `edge-functions` jobs passed.
- TypeScript check passed; Edge Function type-check passed; 198 automated tests passed with 0 failures; secondary suite 36 passed with 0 failures; npm audit reported 0 vulnerabilities; production Vite build passed.
- Cloudflare Pages deployment `f278b40c-6ce8-4b25-ab2e-6f8337d43cc7`: SUCCESS for exact commit `3b30d5a`, canonical alias `https://hellosadiqabad.com`.
- Supabase Edge Function `create-admin-business-media-upload`: ACTIVE v1, `verify_jwt=true`, ID `19820e1a-0905-4226-82ba-8ed5f3e5f8bb`.
- Read-only DB inspection confirmed `public.my_permissions()` returns `role`, `is_active`, `staff_types` and `permissions`. The deployed capability issuer uses the canonical RPC and allows active Super Admin or staff with `business.create` / `business.publish`.
- No schema migration, RLS/Auth change, business data mutation, existing media migration, or object deletion was performed. No test media was uploaded during implementation.

### Phase D5 implementation summary
- Scope is only Admin → Businesses → Edit → Logo/Cover direct uploads.
- New uploads are compressed to WebP in the browser; the compression utility rejects output that is not smaller than the original and enforces the existing 8 MB output ceiling.
- Browser requests a five-minute single-use capability from `create-admin-business-media-upload`, uploads bytes through `POST /api/media/upload`, and stores public URLs under `https://media.hellosadiqabad.com/business-media/...`.
- New uploads are cleaned up on Cancel. Old images are deleted only after the business record save succeeds.
- R2 deletion is limited to exact Admin Editor Logo/Cover object keys. Legacy Supabase Storage URLs continue to be recognized and removed through Supabase Storage.
- External HTTPS URLs and Owner-managed R2 namespaces outside `business-media/` are not treated as Admin Editor media.
- Separate Admin Gallery workflow remains on its existing path and is outside D5.

### Manual acceptance pending — next action
Use only the designated test business, not a customer business:
1. Log in as Super Admin at `https://hellosadiqabad.com`.
2. Open Admin → Businesses → designated test business → Edit. Record existing Logo/Cover URLs.
3. Upload a JPG/PNG Logo. Confirm WebP compression, preview and a URL beginning `https://media.hellosadiqabad.com/business-media/`.
4. Upload a Cover and confirm the same.
5. Click Cancel without saving. Reopen the business and verify old Logo/Cover remain. Copy the two temporary R2 URLs and send them to ChatGPT for server-side cleanup-capability/operation verification; CDN caching may temporarily serve an edge-cached copy.
6. Reopen, upload Logo and Cover again, Save, then confirm the public business profile displays both images.
7. If the designated test business already has legacy Supabase images, confirm they still display before replacement and unrelated legacy media remains intact. Do not create or modify a customer business for this check.
8. Confirm Admin Gallery remains unchanged.

Wait for the Owner's explicit test confirmation before marking D5 manually accepted or beginning the next R2 workflow.

## Latest handoff — Public Add Business image fix and Owner Photo Gallery (30 November 2026)

### Read-first / operating rules
- Before further work, re-read `/mnt/data/HELLO_SADIQABAD_MASTER_PROJECT_INSTRUCTIONS.md`, `docs/PROJECT_WORKING_RULES.md`, `PROJECT_ROADMAP.md`, this handoff, the active R2 plan and the relevant Owner Gallery/Add Business plans and source files.
- Work directly on GitHub `main` only. The user asked to keep checklists ticked as verified and continuously update the new-chat handoff.
- Manual acceptance remains separate from implementation/CI/deployment. Do not mark the current image/Gallery follow-up accepted until the Owner confirms the numbered production tests.

### Latest code and release evidence
- Latest verified functional code commit: `24370979176a773b83a61e1fdf69ac7b8c61ce5e` (Admin media retry / Owner Gallery count correctness). Latest main commit at this checkpoint: `ddb8609097efe7cdd522efa2e53f1b0fe847da29` (migration filename aligned to the live migration ledger).
- GitHub CI run `46478755760`: SUCCESS; both `build` and `edge-functions` jobs passed. The migration-filename alignment commit CI run `46479164276` also passed both jobs.
- Public Add Business smoke run `46478755786`: SUCCESS for functional code commit `24370979176a773b83a61e1fdf69ac7b8c61ce5e`.
- Cloudflare Pages production deployment `7f4ccf61-e929-4fc1-8dda-cd9cdb7d888b`: active for functional code commit `24370979176a773b83a61e1fdf69ac7b8c61ce5e`. Latest main commit `ddb8609097efe7cdd522efa2e53f1b0fe847da29` has active Pages deployment `369f1ca5-00de-4865-a72c-acd8621b06a7`. Canonical project/domain retained.
- Live Supabase migration version `20261130174210` is applied and repository file `supabase/migrations/20261130174210_free_plan_cover_image_entitlement.sql` now matches that ledger version. Verified Free plan `features.cover=true`; Free `features.gallery` remains false. Basic/Premium cover entitlements and all Gallery caps are unchanged.
- Direct public R2 Logo URL for the designated published test business returned HTTP 200 and `Content-Type: image/webp`. Browser Rendering now successfully loads that same designated test profile and shows its Logo image. Its Cover URL is still null because the approved Cover asset awaits Admin promotion; Owner normal-browser confirmation remains required.

### Public Add Business image issue — confirmed cause and fix
- Live plan data showed Free `features.cover=false`, while Basic/Premium were true. `review-business-media` correctly enforced that entitlement and left an approved Free Cover private as `approved_pending_promotion`; the Owner/business activation could still complete. This explains why a Cover was approved but never became public.
- Free Cover is now included by the additive migration above. Free Gallery remains excluded.
- Admin Select All now includes both `pending_review` and `approved_pending_promotion` assets. Existing deferred media can be retried without another upload.
- When a media item was deferred only because the business was not yet public, Admin review now retries that already-approved asset immediately after successful direct Owner activation/publication.
- Admin and Owner messages now correctly state that Cover is included in Free, Basic and Premium.

### Dedicated Owner Photo Gallery page
- New route: `/owner/gallery`, Owner Portal navigation label **Photo Gallery**, plus Dashboard shortcut.
- Shared component: `src/components/owner/OwnerPhotoGalleryManager.tsx`, reused in the standalone page and Listing Editor → Preview. No parallel queue or duplicate workflow.
- Displays public gallery photos and upload/approval history, including pending, approved, rejected and removal-requested states.
- Uploads continue through private R2 using `create-business-media-upload`, `POST /api/media/upload`, single-use capabilities and the existing `request_business_image_change` RPC. Owner removal continues through `request_business_gallery_removal` and Admin approval.
- Mandatory compression/re-encoding to WebP and strict smaller-than-original enforcement remain. Upload size is capped at 5 MB. Existing Owner/business authorization, plan gallery caps and legacy Supabase URL rendering are preserved.
- Free Gallery limit remains 0; Basic 5; Premium 15. Free Cover is now included.

### R2 migration checklist and remaining work
- Phase C foundation: complete and Owner-accepted.
- Phase D2 SDK Jobs poster: implementation/CI/deployment complete; Owner confirmed direct poster URL and public-card display, but full upload/private-preview/approval/rejection/job-publication manual acceptance remains pending.
- Phase D3 Public Add Business: fully Owner-accepted.
- Phase D4 Owner Logo/Cover/Gallery: fully Owner-accepted, including public display, rejection privacy, removal approval, limits and legacy images.
- Phase D5 Admin Business Editor Logo/Cover: implementation, CI and deployment complete; manual acceptance pending.
- After D5 manual acceptance, the remaining distinct Supabase upload workflows are Admin Gallery/site-media, Government Jobs posters, Government Schemes posters and Authority profile images. Migrate one complete workflow at a time; do not start another until D5 acceptance is confirmed.

### Owner manual acceptance — next action
Use the designated test Owner/business only; do not modify a customer listing just to test:
1. Super Admin → Admin → Business Field Approval. Open a designated test Add Business request with a Free plan and Logo/Cover images. Confirm both private previews load.
2. Use Select All and Save Approval with the required identity/authority verification. Confirm the Owner activates, the business becomes public, and both Logo and Cover become visible on the public profile. Free must not block Cover.
3. If an earlier approved Cover remains `approved_pending_promotion`, open its existing review card and save/retry the approval; do not upload a duplicate image.
4. Owner login → Owner Portal → **Photo Gallery** (`/owner/gallery`). Confirm public gallery photos and approval history load.
5. On a Basic/Premium designated test business, upload one JPG/PNG/WebP under 5 MB. Confirm the request success message and Pending status; it must not appear publicly before Admin approval.
6. Admin → Business Field Approval → approve the new Gallery image. Confirm Owner history changes to Public and the image appears on the public profile without a manual page refresh.
7. On a managed approved photo, request removal. Confirm it remains public until Admin approves removal, then disappears.
8. Confirm Free plan still cannot upload Gallery photos; Basic limit remains 5 and Premium 15. Confirm existing legacy Supabase gallery images still display.
9. Close/reopen the site/PWA and confirm Logo, Cover and Gallery images still render; if any image fails, report the business slug, field (Logo/Cover/Gallery) and exact step, not private credentials.

Do not mark this follow-up manually accepted until the Owner confirms the results. After acceptance, next R2 workflow is Admin Gallery/site-media upload migration, subject to the one-workflow-at-a-time rule.

### Existing approved Cover records needing one Admin retry
- Production aggregation still shows two previously approved Cover assets in `approved_pending_promotion`, both linked to completed public submissions (one Free plan, one Basic plan). The migration does not automatically publish old private objects.
- The Admin review UI now preselects these already-approved pending-promotion assets. Open each existing Business Field Approval submission and click Save Approval to retry promotion; do not upload duplicate images. Confirm the asset becomes `approved_published` and the business Cover URL is populated.

### Automatic data refresh (requested earlier)
- Implemented through `src/lib/realtimeDataSync.ts`, `src/lib/realtimeDataSyncConfig.ts`, `src/hooks/useRealtimeRefreshKey.ts` and live migration `20261130173051_realtime_data_refresh`.
- Public broadcast contains only `table`, `operation`, `scope`; it never forwards row data. Public pages invalidate the business cache and refetch. Authenticated Admin/Owner screens use Postgres Changes with existing RLS. `submissions` and private `owner_public_profiles` source rows remain excluded.
- Business triggers ignore view/call/WhatsApp/search counter-only changes and timestamp-only updates to prevent refresh loops.
- Public pages covered: Home, Search, Category/Area, Categories, Offers, News, Announcements, Local Authorities, Authority Profiles, Government Schemes, Emergency, SDK Jobs, Government Jobs, Owner Public Profile, Map, Favorites, Static Pages and Business Profile.
- Owner/Admin screens covered: Owner Businesses, Dashboard, Analytics, Notifications, Listing, Photo Gallery and Admin Business Field Review Queue.
- Implementation, CI and deployment are verified. Owner manual acceptance of cross-tab auto-refresh remains pending.

### Current production state and next safe action
- Latest verified functional code commit: `24370979176a773b83a61e1fdf69ac7b8c61ce5e`; migration-file alignment commit: `ddb8609097efe7cdd522efa2e53f1b0fe847da29`. Documentation checkpoint `11ada1182ab48db5f88f77706b2f9b135842f89d` passed CI and is deployed; this final handoff update follows it. Verify the exact current `main` SHA when resuming.
- Latest CI: `46479164276` SUCCESS (build + edge-functions). Public Add Business smoke: `46478755786` SUCCESS.
- Latest Pages deployment: `369f1ca5-00de-4865-a72c-acd8621b06a7` ACTIVE for the main head; functional code deployment: `7f4ccf61-e929-4fc1-8dda-cd9cdb7d888b` ACTIVE.
- The current work is implemented/deployed, but Owner manual acceptance remains pending for Free Cover, the two already-approved deferred Covers, the standalone Photo Gallery page and realtime auto-refresh.
- R2 progress: D3 and D4 fully Owner-accepted; D5 Admin Business Editor Logo/Cover implementation deployed but Owner acceptance pending; D2 SDK Jobs poster full lifecycle acceptance also pending. After D5 acceptance, four distinct upload workflows remain: Admin Gallery/site media, Government Jobs posters, Government Schemes posters and Authority profile images.

### Latest test-business image status
- The designated public submission business page now renders successfully in production Browser Rendering. Its Logo image is present in the rendered page, and its direct R2 object URL returns 200 `image/webp`.
- That business's Cover URL is still null because its existing approved Cover asset remains `approved_pending_promotion`. A second pending Cover belongs to a Free-plan published business. Both are already approved and linked to public submissions; open each existing Admin Business Field Approval card and click Save Approval to retry. No duplicate uploads.
- After Admin retries, re-open the public profiles and verify both Logo and Cover. Do not mark the image issue manually accepted until the Owner confirms.

### Documentation checkpoint
- Documentation checkpoint commit `11ada1182ab48db5f88f77706b2f9b135842f89d` passed GitHub CI run `46479404480` (build + edge-functions) and its Pages deployment `b5a397f1-7e79-483a-b3c5-bc52ea1aa26b` is active.
- This handoff update is committed after that checkpoint; always verify current main SHA and latest deployment on resume.


## SDK Jobs public poster display follow-up — 1 December 2026

- Owner reported that the SDK Jobs public page was not displaying its poster and explicitly authorized a fix.
- Read-only production query found the current published job in public.sdk_jobs_public with its approved R2 poster URL. No job row, database schema, RLS policy, Auth record or media object was changed.
- Cloudflare Browser Run inspected https://hellosadiqabad.com/sdk-jobs and the current published job detail page. In both routes the poster loaded successfully: HTTP 200, Content-Type image/webp, natural dimensions 1024 × 1024, no failed media requests. The reported failure was not reproducible in the clean production browser session.
- Hardened src/pages/SdkJobs.tsx with a local SdkJobPoster component. Missing image URLs and image load failures now render an accessible placeholder rather than a broken-image icon. Both listing cards and detail pages use this component.
- Added scripts/sdk-jobs-image-fallback.test.mjs and included it in npm test. App change commit: f0097b7520151606c49048c0ed99776e3d39cf78; test commit: 27d43677eba9691d30a39828878dca5df2cd100f; test-runner commit: caa6bd0bf019a4356b614eae8cc873e85a7612e8.
- Documentation updates are recorded in the R2 migration plan, SDK Jobs recruitment plan and roadmap. GitHub CI run 46494984183 passed both edge-functions and build jobs (TypeScript, automated tests and production build). Cloudflare Pages deployment 36a2550b-02b7-43c5-8064-dd2279a3418b succeeded for exact main commit 9fba83c3136fb9cb35b15d66486391ebcb5181c0 and is active on the canonical domain. A production Browser Run then verified the real poster loads and forced a missing-image URL on both listing and detail routes; both rendered the fallback correctly.
- Owner confirmed all post-deployment manual SDK Jobs display checks passed: listing card poster and detail-page poster both render on the Owner device. This confirms display hardening only; it does not close the separate full D2 upload/private-preview/approval/rejection/publication lifecycle acceptance.
- Full Phase D2 SDK Jobs upload/private-preview/approval/rejection/publication acceptance remains pending. Phase D5 Admin Business Editor Logo/Cover manual acceptance is also still pending; do not begin the next R2 media workflow until D5 is confirmed, as required by the active R2 plan.


## Latest R2 handoff — 1 December 2026 (supersedes older pending D5 notes)

- D5 Admin Business Editor Logo/Cover: Owner explicitly confirmed all requested manual tests passed. The two temporary Cancel URLs were not recorded, so independent server-side cleanup inspection is unverified; no broad R2 listing or deletion was attempted.
- Current active R2 workstream is D6: shared Admin Gallery/site-media upload migration. The shared `AdminImageUpload` call sites now upload compressed WebP files through `create-admin-site-media-upload` and the existing Pages `/api/media/upload` endpoint to `sadiqabad-media-public`.
- D6 scope includes the existing `directory`, `banner`, `profile`, `news`, `campaign`, `gallery` and `payment` purposes. Existing 58 Supabase `site-media` objects (about 4.22 MB at audit time) remain untouched. No bulk migration/deletion or Storage RLS change.
- New Edge Function `create-admin-site-media-upload` is ACTIVE version 1, `verify_jwt=true`; canonical `my_permissions()`, active Super Admin/Staff checks, existing permission union, rate limits and exact five-minute single-use R2 capabilities are used.
- Same-origin image proxy and offline-download helper now allow only the exact public R2 host, while retaining legacy Supabase and Google image support. Service Worker already handled R2 public media.
- Cleanup boundary: upload transport failures are cleaned with the exact temporary capability. Do not infer that a later Cancel in a deferred form deletes an uploaded object; the old Supabase workflow had no generic delete path, and callback errors cannot safely trigger deletion after a DB save may have succeeded.
- GitHub CI run `46498003976` passed for main commit `be13291001329fbe063fd74b0659cc486f927336`: TypeScript, automated tests, production build and Edge Function typecheck all passed.
- Cloudflare Pages deployment `baab5ee1-145a-4ff4-b289-8748d75ac9c3` succeeded for the exact same main commit; canonical alias `https://hellosadiqabad.com` is active.
- Owner must now perform the D6 manual checklist in `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md` using only the designated test business. D6 manual acceptance is pending.
- Next workflows after D6 acceptance: Government Jobs posters, Government Schemes posters, then Authority profile images. Continue one workflow at a time. Full SDK Jobs D2 upload/private-preview/approval/rejection/publication acceptance remains pending separately.


## Latest R2 media migration handoff — 1 December 2026

- Current main baseline before D7: 704dbb218801031c719e1263b07c28f6dbf5ea21.
- Owner explicitly confirmed all D6 Admin Gallery/shared site-media manual tests passed. D6 Owner acceptance is confirmed; preserve the documented limitation that deferred-form cancellation does not have generic cleanup and no legacy site-media objects were migrated/deleted.
- Active workstream is D7 Government Jobs poster uploads. Scope is only the Admin Government Jobs poster uploader; do not include Government Schemes or Authority profile uploads.
- Read-only live audit confirmed Supabase project efwohfzqitevkuybnyif is ACTIVE_HEALTHY, existing migration 20261120152313_government_jobs_optional_poster_image is applied, and Storage policies retain the exact Admin UID folder plus Super Admin/government_jobs.manage boundary. No schema/RLS change is needed.
- Current uploader compresses accepted JPG/PNG/WebP/AVIF originals up to 5 MB to WebP, max dimension 1800, quality 0.82, compressed output max 4 MB and strictly smaller than original. It currently uploads directly to Supabase Storage. New D7 path should use the existing Pages /api/media/upload and /api/media/ops capability system with public R2 object key government-jobs/{adminUid}/{uuid}.webp.
- Keep the existing government_jobs.image_url field, Admin save/publish behavior, public cards/detail pages, publication/source validation, and legacy Supabase poster URLs. Do not delete or bulk-migrate any old object or modify any existing job row.
- The Supabase skill and current docs were reviewed; verify_jwt=true remains enabled for the dedicated user-JWT capability issuer. Deploy only the new Edge Function after CI and commit are verified.
- Manual acceptance checklist is in the D7 section of docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md; only a designated test draft may be used.


## D7 Government Jobs poster R2 release — 1 December 2026

- Owner-confirmed D6 Admin Gallery/shared site-media tests are accepted.
- D7 app code and tests committed to main: bbc66c473f6ea81a436b9905b8655608a3897efb.
- CI run 46508104546 passed TypeScript, automated tests, production build and Edge Function checks.
- Deployed Supabase Edge Function create-admin-government-job-poster-upload is ACTIVE version 1 with verify_jwt=true.
- Cloudflare Pages deployment e0e87e57-3d40-4ddf-b4e0-23de8df34bf8 succeeded and is aliased to https://hellosadiqabad.com.
- New Admin Government Jobs poster uploads use exact Admin-scoped R2 public keys under government-jobs/{adminUid}/{uuid}.webp, mandatory compressed WebP, strict smaller-than-original validation, short-lived single-use capabilities and exact upload-failure cleanup.
- Existing government_jobs.image_url, draft/save/publish behavior, publication validation, RLS/Storage policies, old Supabase URLs and existing records were not changed. No existing poster was copied or deleted.
- Assistant runtime DNS resolution prevented direct production HTTP endpoint verification; do not describe live browser/upload behavior as verified.
- Owner manual acceptance remains pending. Follow D7 checklist in docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md using a designated test draft only. Do not mark accepted until Owner confirms.
- Next workflow after D7 acceptance: Government Schemes posters, then Authority profile images. Full SDK Jobs D2 lifecycle acceptance remains separately pending.

- Docs-only handoff commit fcf67af3b6e806b5452d9ea1c7601ae346238a1c was also CI-passed (46508402363) and deployed to Pages (11855970-1515-4821-b442-a1ec5e3a1a97) with canonical alias.

- D7 retained the prior Admin upload lifecycle: successful public R2 poster objects are not automatically deleted if the Admin later cancels or clears the form. Only an upload transport/response failure triggers exact-object cleanup. No bulk cleanup or delete UI was added.


## Latest R2 handoff — D7 accepted, D8 Government Schemes active (1 December 2026)

- Owner explicitly confirmed all D7 Government Jobs poster manual tests passed. D7 Owner acceptance is closed.
- Current main baseline at D8 start: 044d2fe454491c6765c4b40a4e6ae6d2229a8450.
- Mandatory docs were reread: docs/PROJECT_WORKING_RULES.md, this handoff, PROJECT_ROADMAP.md, and docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md. The master operating guide and separate Cloudflare R2 plan/rules upload were also reviewed.
- Supabase skill was reviewed; latest Supabase breaking-change changelog was checked. Relevant change: Supabase CLI v3 defaults DB operations to local unless explicitly using --remote; no CLI schema operation is needed for D8.
- D8 source audit: Admin uploader is src/components/admin/GovernmentSchemesManager.tsx. It currently uploads directly to Supabase Storage bucket Hello Sadiqabad at government-schemes/{actorId}/{uuid}.webp. Shared compressImageFile re-encodes to WebP, max dimension 1800, quality 0.82, max original 5 MB/output 4 MB, and refuses non-smaller output.
- Live government_schemes table already has image_url. my_permissions() includes government_schemes.manage; existing table/Storage RLS requires Super Admin or that permission, with uploads scoped to the caller's own UID folder.
- Read-only live DB audit: five government_schemes rows, all currently published and none has an image URL; zero legacy government-schemes/ objects in Supabase Storage. Do not edit these five records. D8 manual testing should create one clearly labelled non-public test Draft and archive it after tests (do not delete).
- No schema/RLS/Storage policy change or existing record/object mutation is required. Keep image_url, Admin publication rules and public scheme pages unchanged.
- D8 active scope: dedicated create-admin-government-scheme-poster-upload issuer; capability-scoped public R2 key government-schemes/{adminUid}/{uuid}.webp; mandatory smaller-than-original WebP; 5 MB original / 4 MB compressed limits; exact key/URL verification; exact upload-failure cleanup; tests. Do not include Authority images.
- Manual checklist is in the D8 section of the R2 plan. Owner acceptance remains pending until confirmed.
- After D8 acceptance, next workflow is Authority profile images. Full SDK Jobs D2 lifecycle acceptance remains separate.


## D8 Government Schemes poster R2 release — 1 December 2026

- D7 Government Jobs poster workflow: Owner explicitly confirmed all manual tests passed; D7 acceptance closed.
- D8 app code and tests are on main at commit 30b34edd053866e84f633528344573f80a9da71f.
- Final GitHub CI run 46510706608 passed build and edge-functions jobs, including TypeScript, automated tests, production build and Edge Function type-check. Earlier failed run 46510482870 was corrected; do not report it as passed.
- Supabase Edge Function create-admin-government-scheme-poster-upload is ACTIVE version 1 with verify_jwt=true. It checks the active Admin and government_schemes.manage boundary, rate-limits, and issues five-minute single-use upload/cleanup capabilities.
- Cloudflare Pages deployment ca994104-1b0b-4803-a3f9-73ecd72a1cb1 succeeded for the exact app commit and carries the canonical https://hellosadiqabad.com alias.
- New Admin Government Schemes posters use public R2 keys government-schemes/{adminUid}/{uuid}.webp. The browser still enforces mandatory WebP compression (1800px max dimension, quality 0.82, original max 5 MB, compressed max 4 MB and strictly smaller than original).
- Existing government_schemes.image_url, Admin Draft/save/publish behavior, publication validation, public pages, database schema, RLS and Storage policies remain unchanged. No existing scheme row or media object was modified. Live audit before implementation found five published rows, no poster URLs and zero legacy government-schemes/ objects in the Supabase bucket.
- Successful uploaded poster objects are not automatically deleted if an Admin later cancels or clears the form; exact cleanup is limited to upload transport/response failure. No bulk cleanup or delete UI was added.
- Owner manual acceptance is pending. Use only a clearly labelled non-public test Draft; do not edit any of the five existing published scheme records. After testing, archive the test draft rather than deleting it. Follow the checklist in docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md.
- Next after D8 acceptance: Authority profile images. Full SDK Jobs D2 lifecycle acceptance remains separately pending.


## Site-wide image reliability repair — 1 December 2026

- Owner reported a broken preview in Admin → Government Schemes after a poster upload reported success, and asked for broken images to be addressed across the site.
- Read master operating guide, Cloudflare R2 plan/rules, current docs/PROJECT_WORKING_RULES.md, PROJECT_ROADMAP.md, this handoff and docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md before the repair.
- Root-cause defects confirmed in current code: Pages /image cached SVG placeholders on upstream timeout/404/invalid content; Service Worker cached any HTTP-success image response, including those placeholders; Government Schemes Admin preview and several public content placements used raw <img> without shared fallback.
- First repair slice committed directly to main:
  - functions/image.js: do not cache failed/placeholder responses; placeholder has Cache-Control: no-store and X-Image-Placeholder: 1; valid upstream images have bounded cache freshness. Shared ImageWithFallback now retries exact allowlisted R2 and legacy Supabase public URLs through same-origin /image after direct URL failure (Google remains proxy-first).
  - functions/image.test.js: asserts missing/timeout placeholders are not cached.
  - public/sw.js: media cache namespace v2 and skip responses marked as placeholders. v1 is not deleted; v2 prevents reuse of the old namespace.
  - Shared ImageWithFallback now used in Government Schemes Admin/public cards/detail, Government Jobs public cards/detail, News cover/gallery, Home hero/collaboration banners, header logo, shared photo Lightbox/gallery thumbnails, Owner product/offer/payment-method images, Admin campaign/advertisement and Authority profile previews, Business Field Review Queue previews, Business/Moderation media previews, and Admin site-settings image previews.
- Final first-slice app commit: 3a9b92af6f0315df00aa89094cde1ad8c891ca06. GitHub CI run 46612781452 passed TypeScript, automated tests, production build and Edge Function type-check. Cloudflare Pages deployment a702360a-6ddc-41dd-81ea-d588096adf5d succeeded for the exact commit and canonical https://hellosadiqabad.com alias is active.
- An earlier CI run 46611963837 failed TypeScript because the Home banner passed native img-only props to ImageWithFallback; those props were removed and the final CI run passed. Do not report the earlier run as passed.
- Owner production/browser acceptance is pending. The Government Schemes broken preview from the screenshot must be retested after deployment.
- This is only the first repair slice. Continue searching for remaining raw image rendering, test the real R2/Supabase media delivery paths, and verify browser/service-worker cache behavior before declaring site-wide image reliability complete. The remaining raw <img> usages include local category SVGs, SDK Jobs' own error-handled poster component, generated QR code previews, and any not-yet-migrated screens discovered by a fresh main-branch search.
- D8 Government Schemes poster upload manual acceptance was later explicitly confirmed passed by the Owner (1 December 2026); the labelled test Draft was archived and the five existing published scheme records were not edited.


## Site-wide image reliability — Owner first-slice acceptance and follow-up

- Owner explicitly confirmed all manual checks from the first site-wide image reliability release passed. Covered Government Schemes preview, Government Jobs, News, homepage and Owner Portal images. This accepts the first repair slice only.
- Current first-slice release: app commit 3a9b92af6f0315df00aa89094cde1ad8c891ca06; CI 46612781452 passed; Pages deployment a702360a-6ddc-41dd-81ea-d588096adf5d succeeded for that exact commit.
- Fresh main-branch source audit found three remaining dynamic image placements outside the shared fallback: News listing cover, Admin Government Jobs poster preview and Admin SDK Jobs private poster preview. Static local category SVGs and the SDK Jobs public poster's dedicated error-handled component are intentionally retained.
- Follow-up changes migrate those three placements to ImageWithFallback and add an explicit fit=contain option to preserve poster layouts. Regression coverage is added to npm test.
- D8 Government Schemes upload lifecycle manual acceptance was separately confirmed passed by the Owner (1 December 2026). This was distinct from the earlier image-display acceptance; the test Draft was archived and the five existing published schemes were not edited.
- After follow-up CI/deployment, continue with production R2/Supabase delivery checks and Service Worker v2 cache-upgrade/mobile verification. Do not claim all-site image reliability complete until those checks pass.


## Site-wide image reliability follow-up release — 1 December 2026

- Owner confirmed all manual checks from the first repair slice passed (Government Schemes preview, Government Jobs, News, Home and Owner Portal images). This acceptance applies only to that first slice.
- Fresh main-branch audit found three remaining dynamic image placements outside the shared fallback: News listing cover, Admin Government Jobs poster preview and Admin SDK Jobs private poster preview.
- Follow-up commit ab9cf5a1a316bded4a6b964e1b7d415846c1a4f6 migrates all three to ImageWithFallback. The shared component now supports explicit contain/cover fit so job posters preserve their existing contain layout.
- Regression tests added in scripts/site-image-fallback.test.mjs and wired into npm test.
- GitHub CI run 46614268330 passed both build and edge-functions jobs, including TypeScript, automated tests, production build and Edge Function type-check.
- Cloudflare Pages deployment eab98f01-590f-4929-97c9-a29fdb8c4403 completed all stages successfully for the exact commit; canonical https://hellosadiqabad.com alias is active.
- Production browser/device acceptance of these three newly migrated placements and live R2/Supabase/Service Worker cache delivery checks remain pending.
- D8 Government Schemes poster upload lifecycle manual acceptance was later confirmed passed by the Owner (1 December 2026); the test Draft was archived and the five existing published schemes were left unchanged.
- After these acceptance checks, continue the active R2 plan in order. Authority profile image migration remains gated by D8 manual acceptance.


## Site-wide image reliability follow-up — Owner acceptance (1 December 2026)
- [x] Owner confirmed the three follow-up production checks passed: News listing cover images, Admin → Government Jobs poster preview, and Admin → SDK Jobs private poster preview.
- This confirmation applies only to these three placements. Independent live R2/Supabase delivery, Service Worker v2 cache-upgrade and mobile/device verification remain pending.
- D8 Government Schemes poster upload lifecycle manual acceptance was subsequently confirmed passed by the Owner (1 December 2026); D9 is now authorized and in progress.


## Cloudflare R2 migration — D8 accepted; D9 Authority Profiles in progress (1 December 2026)
- Owner explicitly confirmed all D8 Government Schemes manual tests passed: labelled non-public test Draft, R2 WebP URL, compression smaller than original, direct URL, save/reopen, five existing published schemes unchanged, and test Draft archived.
- D9 read-only production audit: two Authority Profile rows; both currently reference legacy Supabase photo URLs. Profile table RLS is enabled; public SELECT is limited to active profiles; Super Admin-only INSERT/UPDATE/DELETE policies remain unchanged.
- Existing legacy Storage policies for the `authority-profiles/` prefix remain unchanged. Five objects were found across the combined legacy Authority Profile and shared `site-media/*/profile/` prefixes; no object is copied/deleted by this D9 new-upload slice.
- The Admin Authority Profiles screen previously used generic AdminImageUpload purpose=profile; a stale direct-Supabase helper existed in `src/lib/api.ts` but had no active caller.
- D9 switches the screen to a dedicated Super Admin-only Edge Function and R2 key `authority-profiles/{adminUid}/{uuid}.webp`; retains `photo_url`, legacy URL display and existing database/RLS behavior.
- Compression: 900px maximum, WebP quality 0.86, max original 15 MB, max compressed 8 MB, strict smaller-than-original check.
- New uploads use the existing `/api/media/upload` and exact-object `/api/media/ops` cleanup capability. No R2 keys/service credentials are exposed to the browser.
- D9 app commit 4bfe663c7f2dd25a53d163507d1c62352f041bda is on main; CI 46619583744 passed both jobs; Supabase Edge Function create-admin-authority-profile-photo-upload is ACTIVE v1 with verify_jwt=true; Cloudflare Pages deployment 4f800fa2-055c-4334-9411-0144df5df63d succeeded for the exact commit and canonical alias. Owner authenticated upload/device acceptance remains pending.
- Separate outstanding work: full SDK Jobs D2 lifecycle manual acceptance; independent site-wide R2/Supabase delivery and Service Worker v2/mobile cache verification.


## D9 Authority Profile R2 release verification — 1 December 2026
- App commit: 4bfe663c7f2dd25a53d163507d1c62352f041bda.
- GitHub CI run 46619583744 passed build and edge-functions jobs.
- Supabase Edge Function create-admin-authority-profile-photo-upload is ACTIVE version 1 with verify_jwt=true.
- Cloudflare Pages deployment 4f800fa2-055c-4334-9411-0144df5df63d succeeded for the exact commit; canonical https://hellosadiqabad.com alias is active.
- No existing Authority Profile row/photo URL or legacy Supabase Storage object was changed. Existing legacy photos remain supported.
- Owner manual acceptance remains pending. Use a clearly labelled hidden test profile only; do not replace a real public profile's portrait solely for testing and do not delete the test profile or legacy objects.
- Follow the D9 checklist in docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md.


## Current workstream — Admin Business Field Approval queue loading + Read/Unread (1 December 2026)

- Active implementation plan: `docs/ADD_BUSINESS_APPROVAL_ACTIVE_IMPLEMENTATION_PLAN.md`, section 12.
- Root cause: private R2 preview capabilities and image bytes were requested sequentially before cards were rendered. The current queue renders request records first, then loads legacy previews in one signed-URL batch and R2 previews in background batches of four. Preview failures do not block cards; stale batches are ignored and object URLs are cleaned up.
- Persistent per-Admin state is stored in `public.admin_business_submission_reads`. Migration `20261201164548_admin_business_submission_read_tracking` is applied; RLS permits only the current authenticated Super Admin / staff with `moderation.review` to read or change their own markers. No direct delete grant exists; Mark unread sets `read_at` to null.
- Nine existing read markers were backfilled only where a reviewer is explicitly recorded in `business_field_reviews.reviewed_by`. Historical opens without a field decision cannot be reconstructed; they remain Unread.
- App commit `b843eff60b2ef241120dbeeb44d3389e8ae42118` is deployed successfully to Cloudflare Pages as deployment `89e362c1-8c1c-4355-a8da-f13b465f157e` with canonical alias `https://hellosadiqabad.com`.
- Focused queue helper tests: 3 passed locally. GitHub combined commit status returned no checks; full CI is unverified. Pages build and deploy stages succeeded for the exact app commit.
- Remaining: Owner must manually test the authenticated production queue on desktop/mobile: records appear before image previews finish, previews load progressively, All/Unread/Read counts and filters work, opening marks Read, Mark unread reverses it, and state survives Refresh and a new login session. Capture real load timing before claiming a measured speedup.


## Current workstream — GitHub Static Business Dataset Retirement (2 December 2026)

- Owner approved removing only the public 382-record GitHub static business dataset; demo fixtures must remain.
- Active plan: `docs/GITHUB_STATIC_BUSINESS_DATASET_RETIREMENT_PLAN.md`.
- Removed current-main files: `public/data/businesses/index.json`, `businesses-001.json`, `businesses-002.json`, `businesses-003.json`, and `new-seed-phase-1-part-1.json.gz.b64`. Git history is preserved; no history rewrite.
- Public business loader is now Supabase-only and fails closed if live Supabase cannot verify published listings. No GitHub crawl-only fallback remains.
- Retained 125 minimal old-slug + stable business-ID pairs in `src/lib/businessSlugAliases.ts` (123 extracted from the 333-record JSON chunks + 2 existing explicit aliases). Alias resolution always requires that exact ID to be currently published. This registry contains no business profile/image/contact details.
- Crawler QR redirect now uses this registry; it no longer fetches the retired static index/chunks. Existing sitemap already uses published Supabase rows only.
- Offline directory download is Supabase-only. Offline content version was salted to force old saved packages to show the update prompt; the existing local snapshot is not deleted and replacement remains atomic. Visitors need a fresh download to remove old snapshot-only listings from their local offline view.
- Demo fixtures in `src/lib/seedData.ts` are preserved.
- **Supabase untouched:** no SQL/MCP writes, migrations, database mutations, Storage, Auth, RLS or grants changed.
- App implementation commits: alias registry `4a9b3d625d78a2a4c90a6b1ccd955c17c125ee2d`; Supabase-only loader `9a22f447796c3bba1ff1f3143fa1b5674cc18a47`; crawler `ea9b9a9d1fb4ecd47b50d50adae83414e6bfb70a`; crawler tests `287a53286c68c9a2dac55111052d93fd49116e2f`; dataset deletion final data commit `4122b8de912ff777b78991bca16882d817aed195`.
- Documentation commit: roadmap `0c840dc6355e6c2d229a3c1ace34c4cc9bbc4724`; plan `03d3122fc0e010a819f49584948efec5f11d14ce`.
- Remaining: TypeScript/full tests/build, exact commit CI, exact commit Pages deployment, production route/QR/sitemap/offline-update smoke tests, and Owner manual acceptance. Do not claim completion until these pass.


### Verification update — GitHub static business dataset retirement (2 December 2026)
- Fixed duplicate loader declaration after inspecting the first Pages build failure logs. Final app commit `e9a936276dd362c78e1be9a35341c24be38a131a` passed Cloudflare Pages build and deploy; deployment `74548381-5f4d-4cfc-8dd9-69cac816ec9f` has canonical alias `https://hellosadiqabad.com`.
- Production homepage returned HTTP 200 and expected title. Additional Browser Rendering checks were rate-limited, so do not claim static-file 404, sitemap, legacy QR or client-side listing checks as passed.
- GitHub combined status endpoint returned no statuses. Full TypeScript/test suite and GitHub CI remain unverified.
- Owner manual acceptance remains pending. Continue with production smoke tests when Browser Rendering quota is available, then provide Owner numbered tests. Supabase remains untouched.


## Supabase Cached Egress / legacy media migration planning checkpoint — 2 December 2026

- Owner reports Supabase Free organization Cached Egress 5.79 GB / 5 GB included (0.79 GB over) and warning of possible project restrictions from 1 January 2027 if the organization remains over quota.
- Live read-only Supabase Storage metadata refreshed: public `Hello Sadiqabad` = 1,379 objects / 73,969,329 bytes; private `hs-pending-business-media` = 11 objects / 814,216 bytes; total 1,390 objects / 74,783,545 bytes (~71.3 MiB). This supersedes the old Phase A point-in-time count.
- Cloudflare R2 currently contains 19 public and 2 private objects at the latest read-only listing; the migration must reconcile/skip exact existing objects and avoid overwrites.
- Supabase organization plan confirmed Free. Official Supabase docs state Free projects do not receive automatic daily database backups and recommend off-site logical exports with `supabase db dump`. Database dumps do not contain Storage object bytes; object files need a separate manifest and copy.
- Detailed Phase E staged migration proposal, backup strategy, private/public classification, secure runner design, dry-run/pilot/full-copy/reference-cutover/rollback and acceptance gates are recorded in `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`.
- **Planning only; awaiting Owner approval.** No legacy Supabase object was copied/deleted; no database URL or business record was changed; no migration runner was deployed. Connected Supabase tools currently expose metadata/SQL but not direct Storage binary downloads. First prove a secure Pages R2-bound migration runner; otherwise use a local Node runner with secrets kept locally (never in chat).
- D9 Authority Profile manual acceptance and D2 SDK Jobs lifecycle acceptance remain separate outstanding checks. Do not mark them passed based on this planning checkpoint.


## 2 December 2026 — Phase E legacy Supabase media migration preflight

- Owner approved Phase E staged plan and authorized preflight + secure tooling only. Copy/pilot, DB URL cutover and deletion each remain separate approval checkpoints.
- Live source Storage inventory: public `Hello Sadiqabad` 1,379 objects / 73,969,329 bytes; private `hs-pending-business-media` 11 / 814,216 bytes; total 1,390 / 74,783,545 bytes. All current source paths have supported image MIME metadata, none exceeds 10 MiB, no unsafe names found.
- R2 existing inventory: 19 public, 2 private. The 2 private objects match the 2 `business_media_assets` `approved_pending_promotion` rows. Other R2-private asset rows are historical published/unpublished paths; don't count them as live R2 objects or copy candidates.
- Added Super Admin-only Edge Function `create-legacy-media-migration-read`, ACTIVE v2, `verify_jwt=true`; verifies active Super Admin, exact source bucket visibility, per-user/IP rate limits, object metadata and 120-second signed read URL.
- Added Pages `POST /api/media/migrate` and dry-run-first CLI `scripts/legacy-supabase-r2-migrate.mjs`. Hash-addressed destinations, exact byte/MIME/signature checks, no overwrite on collision, public/private bucket isolation. No DB writes/URL updates/source deletion.
- Pages deployment for commit `1cdfd6cdeb57bd3ea962bf0de927f7dc7ba025d9` succeeded and canonical alias was active. Supabase Edge Function v2 deployed. GitHub CI combined-status lookup had no entries; do not claim test-suite CI passed.
- No manifest finalized, no authenticated copy request, no object copied, no URL cutover, no deletion.
- Remaining pre-copy blockers: D9 Authority Profile manual acceptance and full D2 SDK Jobs lifecycle acceptance; exact paginated object/reference manifest and old-client compatibility freeze; migration runner authenticated Super Admin/dry-run verification.
- Active detailed record: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`.

- Additional safety lock: Edge Function `create-legacy-media-migration-read` is ACTIVE v4 / `verify_jwt=true`, but its source-read gate is hard-coded false. Pages `/api/media/migrate` requires `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true`; Cloudflare production and preview both have that variable absent. No signed source read or copy can start until the separate Owner copy approval is received and the gates are deliberately enabled.
- Added dry-run CLI regression tests and a server-side default-locked copy regression test. GitHub CI combined status still has no entries; tests are not claimed passed.

- Latest locked Pages endpoint deployment: `b30a09ce-c49b-455d-bd90-bbb82056b4f1`, commit `5d7ff26be8d91150e047e429bce08cf97c405aac`, canonical alias active. Supabase read-issuer Edge Function ACTIVE v4 / JWT required / hard-coded disabled.


## 2 December 2026 — D9 acceptance and D2 SDK Jobs submission blocker

- Owner explicitly confirmed D9 Authority Profile: **All Test Pass**. Manual acceptance now passed for hidden test profile upload, WebP compression smaller than original, save/reopen after refresh and legacy photo compatibility.
- D9 is no longer a Phase E pre-copy blocker.
- Owner reports SDK Jobs Owner Portal submission fails with “Job Couldn't Post”.
- Read-only live Postgres logs confirm repeated `sdk_jobs_description_en_length` check violations (SQLSTATE 23514). Live constraint: English description must be 20–12,000 characters. Current form's English description textarea lacks matching `minLength=20` and submit-handler validation.
- Temporary workaround: English description at least 20 characters. Do not weaken the database constraint.
- No code fix has been made yet; pending explicit approval for the narrow client-side validation + regression test change.
- Active checklist: `docs/SDK_JOBS_D2_R2_LIFECYCLE_CHECKLIST.md`.
- Active plans: `docs/SDK_JOBS_RECRUITMENT_PLAN.md` and `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`.
- Full D2 R2 private upload/Admin review/promotion/public retrieval/rejection-cleanup acceptance remains pending. No legacy media copying, DB URL cutover or source deletion has been authorized.


## SDK Jobs D2 Owner submission validation fix — 2 December 2026

- Owner approved the narrow fix for the confirmed `sdk_jobs_description_en_length` constraint error.
- Added shared validation: trimmed English description must be at least 20 characters; Owner form blocks invalid submission and displays a field-level explanation. Database constraint remains unchanged.
- Added tests for 19-character rejection, 20-character acceptance and whitespace trimming.
- Commits on `main`: `e4c5ee3e7f0f563f1522b18bc14397dc35adf1d6` (helper), `22c91e190d03f2bc003d18ffef479aeb56e8a769` (tests), `c6df3b222eb9a37b2cda698810bda66ba9b48e64` and `47a1fba3cb975f9e6710b53f2eadbfd0f111fc87` (Owner UI and validation follow-up).
- Automated checks, CI and exact Pages deployment are not yet verified; do not call the fix production-live until those checks are confirmed.
- Owner must manually retry a legitimate intended job submission after deployment. D2 private R2 upload/Admin approval/promotion/rejection-cleanup acceptance remains pending. No legacy Supabase media copy, URL cutover or source deletion is authorized.

## Latest checkpoint — 2 December 2026 (SDK Jobs D2 + R2 migration)

- Owner confirmed all targeted manual tests for the SDK Jobs English-description validation fix passed. A description under 20 trimmed characters is blocked with a clear message; a valid 20+ character description submits and appears in the Owner request list.
- The D2 **submission validation fix** is accepted. The full D2 R2 lifecycle is NOT yet accepted: private poster upload, Admin private preview/approval, public R2 promotion, rejection/retry and scoped cleanup remain pending. Do not conflate these two acceptance scopes.
- D9 Authority Profile manual acceptance is passed.
- Phase E next work: complete the read-only, paginated Supabase Storage + R2 object manifest and exact database-reference reconciliation; verify old-client compatibility, authenticated Super Admin migration endpoint behavior and the dry-run runner. No object copy/pilot is authorized by this update. Fresh approval is required before any copy; DB URL cutover and Supabase source deletion each remain separate approval checkpoints.
- The previous secure migration tooling remains hard-locked for copying. Do not set `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true` or open the Edge Function read gate during preflight.


## Latest verified checkpoint — 2 December 2026 (D2 + Phase E)

### D2 submission fix
- Owner confirmed all targeted manual submission tests pass: under-20-character English description is blocked; valid 20+ character description submits and appears in Owner requests.
- This accepts only the submission validation fix, not the full D2 R2 lifecycle. Private poster upload, Admin preview/approval, public promotion, public retrieval, rejection/retry and cleanup remain pending.
- CI run 46747076531 passed both build and Edge Function jobs. Exact Pages deployment 293237c3-e85a-49ad-9a98-a14146cdce25 succeeded for commit a9efb034a64b9a1b07e0559674272aa9d638be2a with canonical alias.

### Phase E pre-copy manifest
- Private inventory/reference backup exists at sadiqabad-media-private/migration-preflight/2026-12-02/phase-e-manifest.json (1,298,395 bytes; ETag 2a911da57f18df4edbd57bc5b8659b18). It contains exact source object metadata, database URL references, private storage paths and R2 destination inventory. Do not copy this manifest or its paths into public GitHub.
- Source inventory: 1,390 objects / 74,783,545 bytes (public 1,379 / 73,969,329; private 11 / 814,216). R2 snapshot: 21 public / 2 private.
- Reference sweep: 1,150 unique public source objects with current DB URL refs; 24 public objects referenced only historically; 205 public and 10 private source objects have no matching current DB URL/path reference. Of 14 private DB path refs, 3 match current objects and 11 do not. Six public R2 objects have no DB URL reference. All unresolved objects/paths require classification; do not copy or delete them.
- Old-client signed-upload responses remain available in create-business-media-upload and create-sdk-job-poster-upload; new current frontends use R2. Do not remove compatibility until the old-client rollout risk is resolved.
- Dry-run CLI sample test: 2 sample objects / 2,100 bytes, no network request and no copy. CI passes. Pages copy-enable variable absent; Supabase source-read gate hard-disabled.
- No legacy bytes copied, no database URLs changed, no Supabase source objects deleted.

### Next steps
1. Complete full D2 R2 poster lifecycle acceptance.
2. Reconcile unmatched source/R2 objects and stale private paths using the private manifest.
3. Resolve old-client compatibility and verify legacy Storage writes are no longer possible.
4. Only then present a dry-run/pilot proposal. Fresh explicit approval is required before copying; DB URL cutover and source deletion each require separate approvals.

Read first in a new chat: Master Project Instructions, docs/PROJECT_WORKING_RULES.md, this handoff, PROJECT_ROADMAP.md, docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md, and docs/SDK_JOBS_D2_R2_LIFECYCLE_CHECKLIST.md.


### Expanded reconciliation notes — 2 December 2026
- Complete media-related schema sweep found no additional legacy/R2 references in ancillary website/social/map/apply/source-document/link URL fields; public profile/job views are derived from base tables already included in the private manifest.
- The 205 unmatched public source objects break down into 193 business-media, 5 businesses, 1 government-jobs, 2 site-media and 4 root-level assets. Ten private pending objects are unmatched. Six public R2 objects without DB URL references are 1 business, 2 Government Jobs and 3 Government Schemes objects. These remain unresolved, not deletion candidates.
- Legacy signed-upload compatibility remains in two live Edge Functions only: create-business-media-upload ACTIVE v7 (verify_jwt=false but manually validates session) and create-sdk-job-poster-upload ACTIVE v2 (verify_jwt=true). New current frontends use R2; do not remove the legacy responses yet.


## 2 December 2026 — Phase E unmatched-object reconciliation checkpoint

- Reopened the private manifest at `sadiqabad-media-private` and ran a read-only aggregate reconciliation; exact object paths remain private and are not copied into GitHub.
- 205 public Supabase objects (17,352,036 bytes; ~16.55 MiB) have no scanned DB URL/path reference: 193 business-media, 5 businesses, 1 government-jobs, 2 site-media, 4 root-level; 201 WebP and 4 PNG. They are unresolved, not confirmed orphans.
- 10 private Supabase objects (791,114 bytes; ~772.6 KiB), all under pending/, have no matching DB private-path reference. They remain private and unresolved.
- 6 existing public R2 objects have no scanned DB URL reference (1 businesses, 2 government-jobs, 3 government-schemes); do not overwrite/delete.
- 24 public objects are referenced only by historical audit records. Preserve their source and historical mapping pending a retention decision.
- 14 private DB path refs: 3 match existing files (1 legacy private Supabase object + 2 R2 private objects); 11 are stale (10 approved_published, 1 unpublished), all in business_media_assets. No DB changes made.
- No object bytes copied, overwritten or deleted; no DB URLs/paths changed; source-read/copy gates remain locked.
- Next: semantic ownership/retention review, resolve stale private refs and old-client signed-upload compatibility, then dry-run/pilot proposal. Fresh approval required before copy; DB URL cutover and source deletion are separate approvals.
- D2 acceptance distinction remains: the confirmed 20-character submission validation test is accepted; do not mark the full private poster → Admin review → public promotion → rejection/cleanup lifecycle passed unless the Owner explicitly confirms that exact full sequence.


## Current workstream — Cloudflare R2 media migration (2 December 2026)

- Active plan: `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`.
- Architecture remains Supabase Auth + PostgreSQL/RLS, with public approved media in `sadiqabad-media-public` and private pending/moderation media in `sadiqabad-media-private`; public delivery host is `media.hellosadiqabad.com`.
- Private Phase E manifest is stored in the private R2 bucket. Current snapshot: 1,390 Supabase source objects (1,379 public + 11 private; 74,783,545 bytes), 21 public R2 objects and 2 private R2 objects.
- Semantic ownership review reconfirmed 205 unmatched public source objects and 10 unmatched private source objects. The public groups are 193 Admin-uploader-pattern files, 5 business-prefixed paths without a current business row, 1 Government Jobs object, 2 site-media objects and 4 root-level objects. All remain unresolved; path pattern alone is not proof of orphan status.
- Also unresolved: 6 public R2 objects without URL references; 11 stale private DB path references; legacy signed-upload compatibility for older open clients.
- The Owner's “All Test Pass” confirmation currently recorded for D2 covers only the submission-description validation fix. Full D2 R2 poster lifecycle acceptance remains pending until the Owner explicitly confirms private upload, Admin preview/approval, public retrieval, rejection/retry and scoped cleanup.
- No media bytes copied, no DB URL/path changed, no Supabase source object deleted. Supabase read gate is hard-disabled and Cloudflare Pages copy-enable variable is absent.
- Next safe work: finish D2 manual lifecycle acceptance and remaining read-only ownership/retention + old-client checks; then present dry-run/pilot candidates. **Fresh explicit approval is mandatory before pilot/full copy.** Database URL cutover and source deletion each require separate later approval.


### Old-client compatibility audit — 2 December 2026

- Current Owner SDK Jobs and Add Business upload clients use scoped R2 capabilities and `/api/media/upload`; current SDK client fails closed without R2 capability. No active application `uploadToSignedUrl` call was found (only a regression-test assertion).
- The two compatibility Edge Functions still issue legacy signed-upload responses. The service worker intentionally does not use `skipWaiting()`, so old open tabs may remain on the previous app shell.
- Last 24-hour Supabase log sample: 10 POST calls to `create-business-media-upload`, 1 POST to `create-sdk-job-poster-upload`, 7 signed-upload URL operations, and no Storage object-write operation observed. This does not prove all old tabs are closed.
- Keep compatibility responses until a controlled sunset plan and further telemetry justify removal. No code/config/data was changed.


### R2 migration — Owner D2 lifecycle acceptance update (2 December 2026)

- Owner explicitly confirmed: “D2 SDK Job Waly manual test pass Hain.” This answers the prior clarification about the full D2 SDK Jobs lifecycle; treat private poster upload, Admin private preview/approval, public promotion/retrieval, rejection/replacement/scoped cleanup, and vacancy-remains-unpublished tests as Owner-passed.
- This is Owner-reported manual acceptance, not an independent assistant-run authenticated browser test.
- D2 is no longer a pre-copy blocker. Remaining blockers: 205 unmatched public + 10 unmatched private Supabase objects, 6 unreferenced public R2 objects, 11 stale private DB path references, and legacy signed-upload compatibility for older open clients.
- No media bytes copied, DB URL/path changed, or Supabase source object deleted. Read/copy gates remain locked. Fresh explicit approval is still required before pilot/full copy; DB cutover and source deletion are separate approvals.


### R2 migration — read-only stale-path and access recheck (2 December 2026)

- Fresh Cloudflare connection check succeeded; both approved R2 buckets exist. The migration route is a Pages Function in the existing Pages project; there is no requirement for a separate standalone Worker.
- Read-only Supabase review found 10 stale private `approved_published` asset paths (7 logo, 3 cover); all 10 corresponding businesses are published and their current matching logo/cover URL fields already point to the public R2 host. One stale `unpublished` gallery path has no current public gallery URL. Preserve all 11 metadata rows; do not recreate/delete objects or rewrite DB.
- Keep the 205 unmatched public and 10 unmatched private source objects in their existing public/private destination class if copied; do not discard or change visibility based on inferred ownership.
- Legacy signed-upload compatibility remains for old tabs. A final delta inventory is required before a future DB URL cutover; this is not permission to cut over.
- Actual copy remains locked. The source-read Edge Function requires an authenticated active Super Admin user JWT, which the connected tools cannot extract from the Owner's browser session. Do not paste any secret into chat; use a secure authenticated trigger or a locally supplied user session JWT when the Owner performs the authorized copy step.
- No media bytes copied, no database URL/path changed, no source object deleted and no migration gate enabled.


### 2 December 2026 — Owner-approved R2 copy execution setup

- Owner explicitly approved copying the complete legacy source inventory (1,390 objects) to matching public/private R2 buckets. This approval excludes DB URL cutover and source deletion.
- Fresh SQL inventory: public 1,379 objects / 73,969,329 bytes; private 11 / 814,216 bytes; total 1,390 / 74,783,545 bytes. Max public 2,497,041 bytes; max private 340,254 bytes; no zero/missing size, missing MIME, unsupported MIME or >10 MiB objects.
- Supabase Edge Function `create-legacy-media-migration-read` is deployed as version 5 with `verify_jwt=true`, recursive manifest action and temporary source-read gate enabled. Each request still verifies an active Super Admin session and rate limits.
- New temporary Super Admin-only console: `https://hellosadiqabad.com/admin/media-migration`. It uses the logged-in Supabase session, loads a recursive manifest, copies sequentially below the per-user rate limit, verifies via the existing Pages migration API and supports pause/resume. No token/password should be shared in chat.
- Cloudflare Pages production project setting `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true` is configured with existing environment variables and R2 bindings preserved. The deployment that contains the console (`86f8bdc8-6622-4949-b52c-ca35f96bc519`, commit `6efcb91f54cd1d86d660d70c67f2e589a186c9df`) succeeded before the env var was added, so another main deployment is needed to activate it in runtime.
- CI build and Edge Function checks passed for commit `6efcb91f54cd1d86d660d70c67f2e589a186c9df`.
- **No media bytes copied yet.** The next deployment must include the Pages copy flag. Then the Owner must sign in as active Super Admin and click Start/Resume at `/admin/media-migration`; the assistant cannot access the browser session. Keep the tab open until done; progress is safe to resume.
- After copying, independently verify counts, bytes, SHA-256 metadata and visibility. Then disable Pages copy flag and hard-disable the Supabase source-read gate. No DB URL/path changes, Auth/RLS changes or Supabase source deletions are approved.


### 2 December 2026 — Copy console deployment is live; awaiting authenticated start

- Cloudflare Pages deployment `b33c4109-84d5-43a7-bacd-00ca7e711f83` succeeded for commit `2d5e4383761b487b61f7a4cd9d5a8bf4d67dbfa0`; canonical alias `https://hellosadiqabad.com` is attached.
- Verified the exact deployment has `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true` and both production R2 bindings `MEDIA_PUBLIC` / `MEDIA_PRIVATE`.
- Supabase Edge Function `create-legacy-media-migration-read` remains ACTIVE v5 with `verify_jwt=true`; source-read gate is temporarily enabled under the Owner's copy-only approval and every call still requires active Super Admin authorization.
- Fresh R2 inventory before the Owner starts copying: 21 public objects / 2,284,720 bytes and 3 private objects / 1,685,589 bytes. None carries `source=legacy-supabase-migration`; therefore **0 legacy source objects have been copied so far**. Existing R2 objects and the private manifest are preserved.
- The only remaining start dependency is the Owner's authenticated browser session. The assistant cannot impersonate or extract that session. Owner must sign in as active Super Admin, open `/admin/media-migration`, click **Refresh source inventory**, confirm 1,390 objects (1,379 public + 11 private), then click **Start / Resume copy** and leave the tab open. This is the secure alternative to sharing a JWT/password.
- After the UI reports completion, independently reconcile R2 destination counts, bytes and per-object SHA-256 metadata. Then disable both migration gates. DB URLs, database records, Auth/RLS and Supabase source objects remain untouched.

Production deployment `b33c4109-84d5-43a7-bacd-00ca7e711f83` succeeded for commit `2d5e4383761b487b61f7a4cd9d5a8bf4d67dbfa0` with canonical alias and Pages copy flag true. Pre-copy R2 inventory: 21 public / 3 private objects, zero legacy migration objects. The user must start the browser-authenticated migration at `/admin/media-migration` as active Super Admin. After completion, verify R2 hashes/counts and turn both gates off. Do not cut over DB URLs or delete source files.

### R2 migration request failure — CORS repair (2 December 2026)

- Owner reported “Failed to send a request to the Edge Function” from Admin → `/admin/media-migration`.
- Supabase function logs for `create-legacy-media-migration-read` showed OPTIONS preflight requests only; no corresponding POST reached the function handler.
- The deployed function previously hard-coded only four CORS request headers, while the app uses `@supabase/supabase-js` 2.119.0. Repaired by importing the SDK-maintained `corsHeaders` from `npm:@supabase/supabase-js@2/cors`; explicit allowed origins and all authentication/security checks remain.
- Commit on `main`: `405ae64bb3ebbf3790ed172da3818b2f545f2ad4`. Supabase function is ACTIVE v6, `verify_jwt=true`.
- GitHub status lookup returned no statuses; exact-commit CI is not confirmed. Direct OPTIONS probe from assistant runtime could not resolve the Supabase hostname, so Owner browser retest is required.
- No copy started; no DB URL/path, Auth/RLS, R2 object or Supabase source object changed.
- Next: Owner signs in as active Super Admin, opens `https://hellosadiqabad.com/admin/media-migration`, clicks **Refresh source inventory** once and confirms 1,390 total / 1,379 public / 11 private / 0 ineligible. Only after these exact counts load should Owner click **Start / Resume copy**. If Refresh still fails, report the new exact message/status; never share a JWT/password.


## Current workstream — R2 legacy media copy recovery (2 December 2026)

- Owner started /admin/media-migration; reported UI result: Copied 0 / Already verified 0 / Failed 31 / Previously completed 0, with generic HTTP 502 for each failed item.
- Supabase read-only logs for 1 December 2026 22:25–22:45 UTC show Edge Function authorization calls and signed URL creation returning HTTP 200. Available logs do not prove whether the subsequent signed-image download or R2 write failed. Exact root cause remains unconfirmed.
- Latest code changes add server-side stage/error-code/request-ID diagnostics, privacy-safe structured logs, a catch-all error response, and up to five bounded exponential-backoff retries for retryable 502/503/504 responses. The Admin console continues sequential processing and only remembers objects after the endpoint confirms copied/already-present with SHA-256 verification.
- Added migration endpoint tests for source download and R2 write failures.
- Latest code/test commits are on main; confirm CI and Pages deployment for the final docs/test commit before asking Owner to retry.
- **Do not ask Owner to retry yet** until CI is green, matching production deployment is active, and one authenticated pilot copy has succeeded.
- Copy-only scope remains: source-public → public R2; source-private → private R2. No database URL/path changes, Auth/RLS changes, source deletion, or R2 overwrite.
- Once safe to resume, Owner signs in as active Super Admin, opens https://hellosadiqabad.com/admin/media-migration, refreshes inventory (1,390 total / 1,379 public / 11 private / 0 ineligible), then starts/resumes. Assistant must independently verify all destination keys, byte counts and SHA-256 metadata and lock both gates only after full reconciliation.

### Latest recovery release — ready for one-object pilot (2 December 2026)

- Final code commit on main: 2689f70878779ab8b6a76f6276be61ecde776bd7.
- GitHub CI run 46762826840 passed for that exact commit (Edge Function checks, TypeScript, automated tests and production build).
- Cloudflare Pages production deployment 00d048f5-111a-4880-832b-dddd2b6dff6a succeeded for that exact commit and canonical alias https://hellosadiqabad.com is attached. The deployment retains LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true and MEDIA_PUBLIC / MEDIA_PRIVATE bindings.
- Admin console now has **Test one object**. It processes only the next pending object and stops; after success the object is marked completed only after R2 hash verification. Five bounded retries handle transient network/502/503/504 errors. Failure details include stage/code/reference without exposing tokens or signed URLs.
- Last independent R2 check: zero legacy/supabase- keys in both public and private buckets. No legacy source objects are yet verified copied.
- **Owner's next action:** sign in as active Super Admin, open https://hellosadiqabad.com/admin/media-migration, refresh inventory and confirm 1,390 total / 1,379 public / 11 private / 0 ineligible, then click **Test one object** only. Leave the tab open and report whether it says Copied or Already verified, or share the exact stage/error code/reference. Do not start the full batch until the assistant independently verifies the pilot object in the correct R2 bucket.
- After pilot passes, proceed with **Start / Resume copy**. Keep DB URLs/paths unchanged and never delete Supabase source objects; independently reconcile all 1,390 objects before locking both gates.


## Current continuation — R2 legacy media migration 502 (2 December 2026)

**Read these current source-of-truth files before continuing:** Master Project Instructions (provided in Project Sources), `docs/PROJECT_WORKING_RULES.md`, `PROJECT_ROADMAP.md`, `docs/CLOUDFLARE_R2_MEDIA_MIGRATION_PLAN.md`, and current migration endpoint/console/tests:
- `functions/api/media/migrate.js`
- `src/components/admin/LegacyMediaMigration.tsx`
- `functions/api/media/migrate.test.js`

### Latest owner-reported failure
- Admin migration console reports one recent failure: `Hello Sadiqabad / 156305.jpg`.
- UI text: `Migration endpoint ne HTTP 502 return kiya.`
- Cloudflare Ray ID: `a635a7134bf0f9ef-MCT`.
- The reported response was generic; no stage, error code or app request ID was supplied.
- Root cause remains unconfirmed. A Ray ID is for request correlation, not a diagnosis. Establish whether the request reached the Pages Function and correlate it with Cloudflare request/Worker logs before changing code.
- This is one failed object attempt; do not conclude all 1,390 objects will fail.

### Current safe state and boundaries
- **Do not start/resume the full batch yet.** First diagnose the Ray ID and retry a one-object pilot only after evidence supports the next step.
- Existing approved copy-only scope: 1,379 public Supabase objects → public R2; 11 private Supabase objects → private R2.
- Recorded source baseline: 1,390 objects / 74,783,545 bytes. This is the last recorded manifest, not a fresh post-error inventory.
- Preserve original Supabase objects. No DB URL/path or row changes, no Auth/RLS changes, no bucket visibility changes, no deletes and no overwrites.
- Do not paste JWTs, signed URLs, passwords, API tokens or secret values into chat.
- Do not mark a failed item completed. Idempotent SHA-256/no-overwrite behavior must remain intact.

### Recovery code previously verified
- Recovery code commit: `2689f70878779ab8b6a76f6276be61ecde776bd7`.
- GitHub Actions CI run `46762826840` passed for that exact commit (Edge Function checks, TypeScript, automated tests and production build).
- Cloudflare Pages production deployment `00d048f5-111a-4880-832b-dddd2b6dff6a` succeeded for that exact commit; canonical alias and both R2 bindings/copy flag were recorded as active.
- Console includes **Test one object**, bounded retries and stage/error/request-reference diagnostics. The currently reported generic 502 needs correlation to establish why no structured diagnostic was shown.
- Later documentation-only commits may be newer than this code commit. Re-check current `main`, latest CI and exact Pages deployment before any further code edit or Owner retry.

### Next-chat exact investigation sequence
1. Re-read the master rules and all current files listed above; inspect latest `main` head and relevant diff. Do not rely on this handoff alone.
2. Establish the failure's timestamp and timezone from the Owner/browser context if available, then correlate Ray ID `a635a7134bf0f9ef-MCT` with Cloudflare Pages/Workers logs.
3. Determine whether the request reached `/api/media/migrate`. If it did, find the structured `request_id`, stage and safe error category. If it did not, investigate edge/routing/deployment response before changing application code.
4. Do not infer source download or R2 write failure without log evidence. Do not expose signed URL/JWT/secret values.
5. If a code fix is justified, keep it narrow, add regression coverage, commit directly to `main`, verify CI and the exact Pages deployment.
6. Only after the endpoint response is diagnosable, ask the Owner to refresh the source manifest and click **Test one object** (not Start/Resume). Independently verify destination key, bytes, SHA-256 and bucket visibility.
7. Only after pilot verification may the Owner be asked to start/resume the full copy. Independently reconcile all 1,390 source objects and bytes/hashes/visibility before locking migration gates.
8. DB cutover and Supabase source deletion remain separate future approvals; neither is included in the copy approval.

**Manual action currently required from Owner:** none until the assistant has correlated the Ray ID and confirmed the correct next safe test. Do not ask the Owner to repeat a full migration attempt.


## Current R2 workstream — Owner stopped legacy copy; proceed with remaining phases (2 December 2026)

- Owner has explicitly abandoned the legacy Supabase Storage **copy-data migration**. Do not retry the 502 pilot, open /admin/media-migration, copy any legacy bytes, or ask the Owner to resume the 1,390-object batch unless they separately request it.
- Owner production test: on an existing business with old Supabase images, replaced Logo and Cover through Admin → Businesses → Edit. The application showed this Logo URL: https://media.hellosadiqabad.com/business-media/38ea8bc7-688c-408a-9e82-a148969be04d/e11de2b1-6013-4c59-b4f3-6ca5ced541b0-logo.webp . Owner reports Cover upload also succeeded. This confirms the tested Admin Business Editor Logo path uses the R2 custom domain; do not generalize it to every uploader.
- Owner plans to have team members re-upload locally available business images via Admin → Businesses → Edit. Use separate Staff accounts and least privilege; preserve local originals until each listing's saved images and public page are checked.
- **Immediate next task:** security closeout of the legacy-copy execution gates. Inspect and disable the Pages production LEGACY_MEDIA_MIGRATION_COPY_ENABLED flag and the Supabase create-legacy-media-migration-read source-read gate, then verify both are disabled. The documentation commit alone does not disable runtime gates. Do not delete the migration console, functions, manifests, buckets, objects, DB rows or source files without separate review/approval.
- Keep all old Supabase URLs and Storage objects intact. No database URL/path cutover or source deletion is approved. Phase E must be recorded as Owner-deferred/abandoned, not complete; last known verified legacy-copy count is zero, and the old 1,390-object inventory is historical rather than a fresh count.
- After gate closeout, continue remaining non-copy phases in order: audit Phases C–D integrations against current source (Government Jobs/Schemes, Authority Profile, public Add Business, Owner business media/gallery, SDK Jobs and PWA Service Worker); then Phase F caching/performance; then Phase G security/regression/release. Reuse accepted D5 Admin Logo/Cover and D6 shared Admin gallery integrations; do not redo them.
- Read the active R2 plan, canonical rules, roadmap and this handoff before each phase. Update all three documents with verified evidence. Do not claim every upload path is on R2 based on the one Admin test.
- Current gate state is **not yet re-verified after the Owner's stop decision**. Until closed, do not use the migration console or invoke the source-read endpoint.


## R2 phase status — gates closed; remaining cache verification (2 December 2026)

- Legacy copy-data is abandoned/deferred. Do not open /admin/media-migration, run a pilot, or copy legacy Supabase objects.
- Both copy gates are closed and verified: Pages production LEGACY_MEDIA_MIGRATION_COPY_ENABLED=false; Supabase create-legacy-media-migration-read ACTIVE v7, verify_jwt=true, hard-coded LEGACY_MEDIA_MIGRATION_READ_ENABLED=false.
- Gate-closeout code commits: fdb147b370c31899fc5cee45c22c4dc1ce63e40d (Edge Function source) and 1d01bcd213a7a11f84ad69a7dc8b8920bf10eb6a (regression test). GitHub CI run 46766939805 passed both build and edge-functions; Cloudflare Pages deployment 5eb08f8c-c200-4cb5-bd96-bdb68f80cdc6 succeeded for exact commit 1d01bcd... with canonical alias and Pages copy flag false. R2 public/private bindings preserved.
- Current new-client upload audit: Public Add Business, Owner business Logo/Cover/Gallery, SDK Jobs poster, Admin Business Editor Logo/Cover/Gallery/shared site-media, Government Jobs, Government Schemes and Authority Profile all use capability-scoped /api/media/upload paths. Their manual acceptance evidence is recorded in the active R2 plan (D2–D9).
- Legacy compatibility is deliberately retained: create-business-media-upload and create-sdk-job-poster-upload still return legacy Supabase signed-upload details for already-open pre-deployment clients. New clients use R2 and do not fall back. Do not remove those responses or legacy read/preview/cleanup support without a separate compatibility-sunset review.
- Phase F technical configuration: public R2 custom domain is active with SSL/ownership active; public object upload metadata is public, max-age=31536000, immutable; private objects are private, no-store, max-age=0; private bucket has no custom domain. Existing zone cache rules do not explicitly match media.hellosadiqabad.com, but R2 custom-domain static image caching and positive origin Cache-Control are already in effect by default. No Cache Everything override added.
- Smart Tiered Cache is currently off. Regional Tiered Cache is unavailable on the current Free Website plan. Do not enable Smart Shield/add-ons without verifying price and obtaining Owner approval.
- Next manual check: open a newly uploaded R2 WebP in browser DevTools → Network, inspect Cache-Control and CF-Cache-Status, then reload with browser cache disabled and check whether the second edge request is a HIT. Do not report a cache-hit ratio until this is observed.
- No legacy object copy, DB URL/path cutover, source deletion or broad legacy cleanup has been performed or authorized.


## Current workstream — Owner-approved Supabase Storage image purge (2 December 2026)

### Owner decision and scope
- Owner explicitly approved permanently deleting every image object from both Supabase Storage buckets and clearing only matching Supabase image references.
- Exact buckets: public \`Hello Sadiqabad\`, private \`hs-pending-business-media\`.
- Latest live pre-purge inventory: 1,379 public + 11 private = 1,390 images, 74,783,545 bytes; zero non-image objects.
- Preserve both bucket definitions/policies, R2 objects, external URLs, all business/Ad/Owner/Authority/News/Government/SDK Jobs/profile/submission rows, Auth and RLS. No image-byte backup is made because Owner explicitly waived preservation of the old images.
- This decision supersedes earlier notes saying no Supabase source-object deletion was authorized. The separate legacy copy-data migration remains abandoned and must not be restarted.

### Implementation and production state
- Applied migrations: \`20261201234538_purge_legacy_supabase_media_references\`, \`20261201234749_service_role_plan_trigger_context\`, \`20261201234814_fix_generated_owner_photo_url_purge\`, \`20261201234900_secure_media_purge_rpc\`.
- Ad \`image_url\` and legacy \`business_media_assets.bucket_id/storage_path\` are nullable; rows remain. The one legacy published media-asset row is marked unpublished and its bucket/path references cleared when the RPC executes. Generated \`owner_public_profiles.public_photo_url\` follows \`photo_url\`; do not update it directly.
- Cleanup RPC is SECURITY DEFINER with empty search_path, checks the signed \`service_role\` JWT claim, and is executable only by service_role. Authenticated/anon execute checks are false. Existing RLS policies were not modified.
- Existing SECURITY DEFINER business plan trigger now recognizes the signed service-role JWT claim for trusted backend updates. This is the intended server-only bypass; normal Owner/Staff plan and field checks remain.
- Synthetic JSON smoke test passed: only this project's Supabase Storage URLs were removed; external URLs and existing JSON nulls remained.
- Full reference-cleanup RPC ran in a transaction and was rolled back. It reported 1,102 affected rows/references: 543 business logos, 544 covers, 3 business gallery rows, 1 Ad image, 2 Authority photos, 2 News covers, 3 Owner public-profile photos, 3 site-settings JSON rows, and 1 legacy media asset. No data changes persisted. Post-rollback inventory still has all 1,390 images and original DB references; no purge audit row was retained.
- Deployed Edge Functions: \`purge-legacy-supabase-media\` v2 (\`verify_jwt=true\)); \`create-business-media-upload\` v8 (R2-only); \`create-sdk-job-poster-upload\` v3 (R2-only); \`review-business-media\` v11 (\`verify_jwt=true\`, cleared asset guard).
- New Admin page is \`Admin → Supabase Media Cleanup\`. It loads a server-generated fingerprint and count, blocks non-image/unknown-metadata objects, requires exact phrase \`PURGE SUPABASE IMAGES\`, clears DB references via the service-role RPC, then deletes only the two approved Supabase buckets through Storage API batches.
- R2 baseline rechecked and unchanged: public 23 objects / 2,572,634 bytes; private 3 objects / 1,685,589 bytes (2 images + existing JSON manifest). Purge function contains no R2 bucket references or R2 requests.
- **No Supabase Storage image has been deleted yet. No DB image reference has been cleared yet.** Do not mark purge complete.

### Mandatory pre-purge staff action
Supabase signed upload URLs remain valid for two hours. Close all old Hello Sadiqabad tabs on every staff/admin device, complete or abort any in-progress uploads, sign out/in after deployment, and wait at least two hours before purge. A signed upload whose final request started before expiry may still complete after expiry. Source: https://supabase.com/docs/guides/storage/uploads/faq

### Next steps
1. Verify latest exact-main commit CI and Cloudflare Pages production deployment; do not claim production UI is live until exact deployment success is confirmed.
2. Owner/staff close old tabs, sign out/in, wait the two-hour token window, and test a new Admin upload to confirm the R2 media domain.
3. Owner opens Admin → Supabase Media Cleanup, refreshes inventory, checks exact public/private counts and zero non-image/invalid objects.
4. Owner enters \`PURGE SUPABASE IMAGES\` and starts the already-approved permanent deletion.
5. Independently verify both Supabase buckets have zero objects, all approved DB Supabase image references are cleared, and R2 object counts/URLs are unchanged.
6. Verify Data Quality → Missing Logo includes businesses whose old Supabase logo references were cleared; existing R2/external logo URLs remain untouched.
7. Disable the one-time purge endpoint after success, update this handoff/R2 plan/roadmap with exact verification evidence, and wait for Owner manual acceptance.

Active plan: \`docs/SUPABASE_STORAGE_IMAGE_PURGE_PLAN.md\`. Do not remove buckets/policies, touch Auth/RLS, delete R2 objects, or restart the legacy copy-data migration.


### CI / production deployment confirmation

- Application commit: \`a15076437336be1b6181bbc1c9be9e5f4efecc22\`.
- GitHub CI run \`46773998876\` completed successfully: TypeScript type-check, all 66 automated tests, production build and Supabase Edge Function type-check passed.
- Cloudflare Pages production deployment \`66771dde-a442-4566-b941-c64c64c6fff0\` completed successfully for that exact application commit. The production bundle includes \`SupabaseMediaPurge\`.
- The previous CI run failed only on an Ad nullable-image type mismatch; \`upsertAd\` and Ad types were corrected before the successful run.
- Production manual interaction and purge execution are still unverified. All 1,390 Supabase images and DB image references remain intact at this checkpoint.


### Database-wide media-reference scan refinement

- Read-only scan across public text/array/JSON/JSONB columns found 3 additional \`submissions.payload.payment_icon_url\` values. Cleanup RPC now strips only this project's Supabase Storage URL values from those payloads; all submission rows and non-image fields remain. Applied migrations \`20261201235625\` and \`20261201235728\`.
- Final rollback-only cleanup RPC test reports 1,105 affected rows/references. No changes persisted.
- Global scan found 133 historical \`audit_logs.details\` snapshots containing old Storage URLs. Preserve these logs unchanged; they are historical audit records, not active media URLs. \`owner_public_profile_directory.photo_url\` is a view derived from \`owner_public_profiles.photo_url\`, so it follows the base-field cleanup.
- Expected post-purge check: zero active business/ad/authority/news/owner/profile/site-settings/submission payload and legacy storage-path references. Historical audit-log snapshots may remain and must not be rewritten without separate Owner approval.


### Latest main verification — 2 December 2026

- Latest main commit: \`378db689dc680eba000e578b5a252bf693793ca0\`; GitHub CI run \`46774806548\` passed and Cloudflare Pages production deployment \`4a5645c2-88a4-4259-b11a-2c951627f7ec\` succeeded for that exact commit.
- Latest implementation/test commit \`3c85e0f38246613536bd575b00ecf040e2b234f5\` passed CI run \`46774691562\`: 220/220 tests, TypeScript, Edge Function type-check and production build.
- Build output includes \`SupabaseMediaPurge-DCHaseAt.js\`.
- Supabase purge remains unexecuted. Current live Storage still has 1,390 images and all active DB references remain. 133 historical audit-log snapshots are intentionally preserved.


### RLS boundary note — preserve existing policies

- Existing Storage RLS INSERT policies remain unchanged for selected authenticated Admin/Staff prefixes in the two legacy buckets (business media, authority profiles, Government Jobs/Schemes and site media).
- Repository-wide upload-call search found no active direct Supabase Storage \`.upload()\` or \`createSignedUploadUrl()\` calls. Current website upload flows use R2 capabilities; the two remaining compatibility issuers now return R2 only.
- Because the Owner explicitly requires RLS preservation, this work does not remove or alter those Storage policies. A separately written authenticated client with a matching role/prefix could still upload directly to Supabase Storage. Absolute database-policy enforcement of R2-only writes would require a separate, explicitly approved RLS policy change. Do not describe the existing RLS layer as a complete direct-API upload lockout.


## Latest R2 closeout state — 2 December 2026

- Owner confirmed the approved Supabase Storage image purge completed and Admin inventory showed zero objects. Independent live SQL confirms both buckets are empty: `Hello Sadiqabad` 0 objects/0 bytes and `hs-pending-business-media` 0 objects/0 bytes.
- Independent read-only scan of 19 active media-reference locations returned zero Supabase Storage URL/path references. 133 historical `audit_logs.details` URL snapshots remain intentionally unchanged as audit history.
- Cloudflare live inventory: public R2 bucket 23 objects / 2,572,634 bytes; private bucket 5 objects / 2,156,757 bytes. Preserve all R2 objects. Public image Cache-Control is one-year immutable; private image metadata is private/no-store.
- Cloudflare confirms `media.hellosadiqabad.com` ownership/SSL active on the public bucket; private bucket has no custom domain. No explicit cache rule targets the media subdomain.
- One-time `purge-legacy-supabase-media` Edge Function is deployed as version 3 with `verify_jwt=true` and permanent HTTP 410 behavior; its deletion logic is removed. Admin → Supabase Media Cleanup is now read-only and no longer invokes it. The UI commit still needs CI and exact Pages deployment verification.
- Phase E legacy Supabase-to-R2 copy remains abandoned. Do not use the migration console or reopen either copy gate.
- Remaining R2 closeout: Owner uses browser DevTools on an R2 WebP to inspect `Cache-Control` and repeat request until `CF-Cache-Status: HIT` is observed; then report result. Do not claim edge cache HIT or performance uplift until observed.
- Existing Supabase Storage RLS policies remain unchanged by design. Current website uploads use R2, but matching authenticated direct Storage API writes are not globally blocked by this policy-preserving work.

### Endpoint retirement release verification — 2 December 2026

- [x] Latest documentation/source commit `c754b26a80fc0267c5db3c1546bf783733823a0b` was built and deployed successfully by Cloudflare Pages deployment `8cc025a4-fe7c-4520-ab36-edf53e692dd1`; the canonical `https://hellosadiqabad.com` alias is attached.
- [x] That exact Pages deployment reports successful queued, initialize, clone, build and deploy stages.
- [x] Supabase purge Edge Function version 3 is ACTIVE with `verify_jwt=true`; deployed source is the permanent HTTP 410 handler with no destructive code.
- [ ] GitHub Actions workflow-run/status lookup returned no run/status records for the new code/documentation commits, so CI is not independently marked passed. Pages build/deploy success is recorded separately and is not substituted for the automated test suite.
- [ ] Owner browser cache test and final manual R2 acceptance remain pending.


## Homepage branding image upload task — 2 December 2026
- Scope: Admin → Settings & Pages now includes Homepage Bottom Banner and Website Header Logo uploads directly below Homepage Hero Banner.
- Both use the shared Admin image pipeline, mandatory smaller-than-original WebP compression and R2-only upload capabilities. Purposes: `footer-banner` and `site-logo`.
- Homepage bottom banner is driven by public setting `homepage_footer_banner_url`; header logo by `site_logo_url`, defaulting to local `/site-logo.png`.
- Additive migration: `20261202190108_homepage_branding_image_settings.sql`; applied in production. No table schema/RLS/Auth changes.
- Manual acceptance pending: upload both images in Admin → Settings & Pages, verify homepage bottom and site header reflect the new images, refresh, and confirm persistence.
- Replacing/removing images does not delete prior R2 objects; this is intentional data preservation.

- Release evidence: Supabase migration `20261202190108` applied and both public settings rows verified; Edge Function `create-admin-site-media-upload` ACTIVE v2 with JWT verification enabled; Pages deployment `c9c9feec-f20a-4fc0-be28-eb6235481c11` succeeded for commit `1a377c5ac658ec526da149ce44909d137d710783` with canonical alias attached.
- GitHub Actions status lookup returned no runs/status entries for that commit. CI is not marked passed. Owner manual tests remain pending.


## Current workstream — Free WhatsApp & Business Profile mobile UX (3 December 2026)

- Active plan: docs/FREE_WHATSAPP_AND_BUSINESS_PROFILE_MOBILE_UX_PLAN.md.
- Live migration 20261203090140 applied: Free plans.features.whatsapp=true; Basic/Premium flags unchanged; other Free limits unchanged.
- Public BusinessProfile reads effective_features.whatsapp (with plan feature fallback) and requires a valid Pakistani WhatsApp number.
- Owner ListingEditor already reads activePlan.features.whatsapp, validates Pakistani numbers and saves only when enabled; database plan trigger and field-review checks remain authoritative.
- Gallery viewer updated for dynamic viewport/safe areas, separated mobile controls, swipe navigation, tap-to-zoom, horizontal thumbnails and body scroll lock. Keyboard controls and bilingual Close remain.
- Share Sheet updated to mobile bottom sheet, clear profile URL/copy action and large WhatsApp/SMS/Facebook/VCF targets. Sharing from viewer closes it first to prevent overlay stacking.
- CI, deployment and Owner manual acceptance pending.

- Follow-up polish: mobile sheet backdrop stays horizontally centered; gallery viewer shows Call only when no WhatsApp number exists; seed Advertise & Plans fallback copy reflects Free WhatsApp entitlement; acceptance checklist numbering corrected.


## Free WhatsApp & Business Profile mobile UX — release checkpoint (3 December 2026)
- Final commit: c2bd83d03af25d50c2e88b46570f8a92dd3687ca.
- Live migration 20261203090140: Free WhatsApp entitlement enabled; Basic/Premium unchanged and all other Free limits unchanged.
- GitHub Actions CI run 47074355774 passed build and edge-functions jobs, including dependency security gate, TypeScript, automated tests, production build and Supabase Edge Function type-check.
- Cloudflare Pages deployment 15338db2-c136-4514-bee2-1329e4845814 succeeded for the exact final commit; canonical alias https://hellosadiqabad.com attached.
- Manual Owner/device acceptance remains pending. Do not mark complete until the Owner confirms.



## Admin Business image upload issue — 3 December 2026

- Owner reported image selection failed during the compressing/uploading stage, before clicking Save.
- Production logs identified HTTP 429 from `create-admin-business-media-upload`; live `rate_limits` showed 182 user operations against a 120/hour ceiling. The counter included upload and delete capability requests.
- Source commit `53aa2fb2ce1442666c491ca42f03fdc888af3ba2` raises only the Admin Business media limits to 600/hour per IP and 480/hour per user. All auth/permission, WebP compression, 8 MB and single-use R2 safeguards remain.
- Supabase Edge Function `create-admin-business-media-upload` deployed ACTIVE v2 with `verify_jwt=true`.
- GitHub CI run `47105376244` passed build and edge-functions; Cloudflare Pages deployment `112bed96-37de-4070-9582-d326b5008f3f` succeeded for exact source commit `53aa2fb2ce1442666c491ca42f03fdc888af3ba2`. Supabase Edge Function ACTIVE v2 with `verify_jwt=true`. Owner manual upload acceptance remains pending; do not mark complete until the Owner confirms.

## Current umbrella workstream — Business Growth, Owner Operations & Store (Phase 0 audit complete, 4 December 2026)

- Umbrella requirements and Owner-confirmed decisions: [docs/BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md](BUSINESS_GROWTH_OWNER_STORE_MASTER_PLAN.md).
- Completed read-only audit: [docs/BUSINESS_GROWTH_PHASE_0_READ_ONLY_AUDIT.md](BUSINESS_GROWTH_PHASE_0_READ_ONLY_AUDIT.md). No app code, database, RLS, Auth settings, R2 objects or production records changed during Phase 0.
- Read the two documents above plus the canonical rules, roadmap, relevant active plans and current source before continuing this workstream.
- Production aggregate baseline: 566 published businesses; 17 Owner profiles (15 active, 2 inactive); 11 businesses linked to Owners and 555 published businesses unassigned. Existing multi-listing model and Admin Manage Listings workflow can support one Owner with multiple businesses.
- Phase 0 identified the Categories empty-state flash and full-directory count/profile loading. The first Categories and Business Profile slices have since improved those paths; remaining public cache-first/offline/reconnect work is tracked in Phase 1 and deferred to the final phase.
- Offline public directory is an explicit/manual download. IndexedDB/Cache Storage and public Realtime invalidation already exist, but first-visit automatic snapshots and slow-online cache-first fallback are not implemented. Never cache private Owner/Admin/customer/order/payment/evidence data.
- Existing foundations to reuse: Admin/Owner Finance ledger, immutable receipts and append-only corrections; Owner password-change requests; Owner multi-listing assignment; review replies; paid-plan business QR; analytics; R2 capability media uploads.
- Current gap/status: Owner heartbeat/presence is implemented and manually accepted; login-attempt lockout is skipped by Owner direction; Phase 3 per-business WhatsApp enable/disable, global contact setting/floating action and private audit metadata are implemented/deployed with manual acceptance pending. Customer order/checkout/inventory/variant/customer store schema remains future work; product cap is hard-coded at 2.
- Current plan catalog: Free forever; Basic Rs. 700/month; Premium Rs. 1,500/month. Existing Basic/Premium gallery/video/offer limits differ from the proposed store matrix. The existing daily expiry job downgrades expired paid plans to Free but does not implement Free six-month validity or the proposed grace/reminder/installment schedule.
- New intended prices: Basic Rs. 500/month or Rs. 4,500/year; Premium Rs. 1,200/month or Rs. 9,999/year. Free validity: 6 months from publication, reminders at 10/7/3/1 days, then 7-day grace and unpublish.
- Yearly paid plan: 40% first instalment, 30% within 1 month, final 30% within 2 months; overdue instalments receive reminders and 10-day grace, then paid features suspend while business/data remain on Free entitlements. Monthly instalments only by Admin decision per assignment.
- Customer manual order payment requires **both** transaction ID/reference and screenshot. It remains Pending until the Owner explicitly verifies it. Admin view of Owner dashboards must be strictly read-only and permission/audit protected.
- Critical existing Finance conflict: preserve historic Basic Rs. 700/Premium Rs. 1,500 assignment prices, all active assignments, immutable receipts and append-only adjustment history. New prices require an approved effective-dated transition.
- Supabase live migration ledger has 157 entries; repo has 135 SQL migration files. 133 live names match repo names; 24 live names have no same-name repo file and 3 repo migration filenames have no same-name live entry. Reconcile before any schema change; never replay baseline or assume timestamps match.
- RLS is enabled on all 48 public tables. Supabase Advisor has existing SECURITY DEFINER execution, leaked-password protection and performance-policy/index warnings; see audit for exact counts and safe review guidance. Do not blanket-revoke functions or change policies.
- R2 buckets `sadiqabad-media-public` and `sadiqabad-media-private` exist. Continue the current capability-based R2 upload pipeline and compression safeguards. The Owner stopped the legacy bulk media copy; do not reopen it.
- Phase 1 is Owner-approved, but on 4 December 2026 the Owner explicitly directed that all remaining Phase 1 work be deferred until after Phases 2–9. Previously completed slices remain deployed; do not resume Phase 1 until the other approved phases are complete unless the Owner changes the order. First implementation checkpoint: Categories route has initial skeleton/loading, real empty/search-no-match state, request-error and retry handling; no false empty-state flash on first load.
- `fetchCategoriesWithCounts()` now reads only published `category_id,tags` for online counts rather than loading the full published business directory, all offers, reviews and plans. Offline/demo mode retains the existing directory source.
- Added `src/lib/categoryListingCounts.ts` and `src/lib/categoryListingCounts.test.ts` covering primary category counts, valid tag counts, duplicate primary/tag values and malformed tags.
- Exact implementation commit: `ffffb3eada4e3b9501634da10cdbdbadd6ad50dc`. GitHub CI run `47201853859` completed successfully (build and edge-functions jobs).
- Cloudflare Pages production deployment `29bbf7da-c6fa-4583-9006-6ee983fccb59` succeeded for exact code commit `ffffb3eada4e3b9501634da10cdbdbadd6ad50dc`; canonical `https://hellosadiqabad.com` alias confirmed.
- No database schema, RLS, Auth, business records, offline snapshot format, Cloudflare configuration or R2 objects were changed in this first slice.
- [x] Owner manually confirmed the requested Categories loading/search/empty-state tests passed (4 December 2026).
- Business Profile query slice (4 December 2026): direct published-row lookup by slug, verified legacy slug fallback by stable ID, server-limited related listings, shared hydration for primary + related rows, and parallel products/public Owner-profile fetch. Existing offline snapshot path remains intact.
- Exact code commit `83b4c946ceb420d145bf6624a7d0784d4a12819d`; GitHub CI run `47203635820` passed TypeScript, automated tests, production build and Edge Function checks. Cloudflare Pages production deployment `e6c7927b-7d59-48b1-b02b-26354ab2f753` succeeded for that exact commit; canonical domain alias confirmed.
- Added legacy slug helper tests; ambiguous and unknown aliases safely return no ID. No schema/RLS/Auth/business records/offline snapshot/R2/Cloudflare configuration changed.
- Owner manual acceptance for the Business Profile slice remains pending; production browser behavior and numeric timings were not independently measured.
- Remaining Phase 1 work (deferred to the final phase): extend cache-first behavior to remaining public routes; implement full-package automatic refresh after content-version changes/reconnect using the existing downloader; verify private-data exclusion, interrupted refresh, stale tabs/workers and storage quota.
- Owner confirmed on 4 December 2026 that the Admin Create Owner form checks AND actual Owner account creation, published-business assignment, temporary-password reveal/copy and first-login password replacement all passed. Duplicate-email rejection and the later normal Admin-approved password-change workflow remain pending as separate negative/returning-user tests.
- Phase 2B-2 Owner presence implementation: migration 20261204084101_owner_presence_foundation applied; public.owner_presence has RLS deny-all for anon/authenticated and service-role-only table grants. Both JWT-protected Edge Functions are ACTIVE v1. Owner heartbeat is every 45 seconds while visible/online; Admin uses a 2-minute stale threshold and PKT last-seen. Release commit b9a442287cbbee1058f1fe6a999eac429f5fab74, CI run 47300359972 and Pages deployment 8811099c-7582-4d84-951a-9be3c299dbb0 passed. Owner confirmed all applicable manual acceptance tests passed on 4 December 2026.
- Phase 2B-1 login-attempt lockout was intentionally skipped by explicit Owner direction on 4 December 2026. The platform limitation remains documented: Supabase Free lacks the native per-account Password Verification Attempt Auth Hook. No billing upgrade and no bypassable gateway-only implementation was made.
- Next: complete Phase 3 Owner manual acceptance; do not resume login-attempt lockout unless the Owner explicitly reopens it. Then proceed to Phase 4. Phase 1 remains last, after Phases 2–9.


## Phase 2A — Admin Owner provisioning and first-login password checkpoint — 4 December 2026

- Admin → Owners now has **Create Owner Account** for a published business with no linked Owner. The form requires Owner name, Pakistani mobile, email, temporary password, business selection and identity/business-authority confirmation.
- Server-side checks revalidate the published status and null owner assignment at update time, reject duplicate Auth email without changing existing accounts, activate the new Owner profile and set `must_change_password=true`.
- The temporary password is only held in transient page state after success, with a copy action. The WhatsApp compose link includes the login email and first-login instruction but intentionally excludes the password; Admin manually shares the copied password.
- Fixed the first-login password path: when `must_change_password=true`, the Owner can replace the temporary password without a separate approval; the change is audited and the flag is cleared. Normal later password changes still require the existing Admin-approved request.
- Code commit `59ca839ab1eade29670c88b6485546e0cba1472f`; GitHub CI run `47223412330` passed (TypeScript, 69 automated tests, production build, Edge Function type-check). Cloudflare Pages deployment `bb8cc9cd-4212-4d7b-ac57-67b1ab0ed319` succeeded for that exact commit.
- Supabase Edge Functions ACTIVE: `admin-create-user` v8 and `complete-owner-password-change` v2; both retain `verify_jwt=true`.
- No production test Owner/business/account was created. Owner manually confirmed the Create Owner Account form, actual Owner account creation, business assignment, temporary-password reveal/copy and first-login password replacement on 4 December 2026. Duplicate-email rejection and normal later Admin-approved password-change checks remain pending.
- Next: complete those separate Phase 2A negative/returning-user checks when convenient; continue Phase 3 manual acceptance. Login-attempt lockout is skipped by Owner direction; Phase 1 remains last.

## Public cache-first route checkpoint — 4 December 2026

- Business Profile and Category Detail now render from the existing verified public IndexedDB snapshot before their normal online server revalidation.
- Both routes show a visible notice while saved data is being used or when offline. Successful online revalidation clears it.
- Profile refresh updates only cached public rows whose image/media URLs have not changed. Changed/new media waits for the full offline download.
- A successful server lookup confirming a business is no longer published evicts it from the local snapshot; transient network errors preserve cached data.
- Public snapshot mutations are serialized. Partial profile/taxonomy refreshes preserve the full-package download timestamp and content version.
- Added automated storage tests for profile refresh, changed-media protection, concurrent updates and local unpublish eviction.
- No schema/RLS/Auth/private-data/R2/Service Worker cache policy/Cloudflare configuration change.
- Latest code commit: `0f25b0673d73afa3aa5aa4462a3b4ec9f2d79e92`. User-initiated snapshot removal is also serialized with refreshes, with a regression test preventing a cleared package from reappearing. GitHub CI run `47208985396` passed for deployed main commit `c4c8dd4e9ef26de61d46fbd7fb20aef4c4e9f5ba` (Edge Function checks, dependency audit gate, TypeScript, automated tests and production build). Cloudflare Pages production deployment `df7aa298-46ef-4df1-92bf-fdce487203fe` succeeded for that exact commit; canonical alias confirmed.
- [x] Owner confirmed Business Profile and Category Detail cache-first manual tests passed on 4 December 2026.


## Area Detail cache-first route slice — 4 December 2026

- Area Detail (`/area/:slug`) now reads the saved public IndexedDB taxonomy and image map first, then revalidates from existing Supabase public reads.
- Matching area business cards now render from the saved public snapshot first and refresh from the existing search path. The stale-data notice remains visible until online refresh succeeds or while offline.
- Cached results are used only if the requested area slug exists in the saved snapshot, preventing a stale package from presenting an unverified empty area.
- Code commit: `95878ffc1c1a5dfddb8c2344f7226132dfd2bd78`; GitHub CI run `47213016434` passed TypeScript, automated tests, production build, dependency audit gate and Edge Function checks.
- [x] Owner confirmed Area Detail manual acceptance passed on 4 December 2026. Latest automatic-refresh release Pages verification remains pending.
- [x] Owner confirmed all Area Detail manual tests passed on 4 December 2026.
- Automatic full-package refresh after public content-version changes/reconnect is implemented using the existing downloader; CI passed, latest Pages deployment and owner acceptance remain pending.

 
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


## Automatic full-package refresh — owner manual acceptance (4 December 2026)

- [x] User confirmed all manual tests passed for changed public content, reconnect, background progress/cancel, interrupted refresh and quota-failure preservation.
- [x] GitHub CI run `47215360602` passed for main commit `ce70cb5b90bde07fe15e394d9562c208abd9df6a`.
- [ ] Exact Cloudflare Pages deployment for the automatic-refresh implementation and production behavior verification remain pending. Manual acceptance is recorded separately and is not a deployment claim.

## Categories cache-first route slice — 4 December 2026

- [x] Shared category-tree/count builder is used by both live category reads and saved public snapshots.
- [x] Categories page reads the validated IndexedDB snapshot first, displays cached parent/child categories and counts, and shows a stale-data notice while live revalidation runs.
- [x] Online revalidation refreshes the category/area taxonomy in the existing snapshot; a failed refresh preserves the saved view.
- [x] CI run `47220129923` passed for code commit `c48bbd735e5d5acc78e8c862310b2a071af2271b`.
- [ ] Cloudflare Pages deployment/canonical alias and production verification pending.
- [ ] Owner manual acceptance for Categories cache-first behavior pending.
- Next: wait for the Categories release, then ask the Owner to test cached-first rendering, listing counts, stale notice, online refresh and offline behavior. After acceptance, continue with the next public route slice (Home/Search) using the same snapshot architecture.


## Phase 4 current handoff — 4 December 2026

- Initial monthly pricing/cleanup slice: Owner confirmed all four manual tests passed.
- Owner Plan & Payment comparison and monthly/yearly selection UI: Owner confirmed all six manual tests passed. No real payment was submitted during that acceptance.
- Yearly Owner billing and Free lifecycle: implemented and controlled rollback-only tested, including 40/30/30 allocation, reminders/deduplication, grace/default, Free reminders and safe suspension while preserving business/Owner data.
- Admin-configured monthly schedule: Super Admin may configure 2–12 future monthly installments only after a genuine initial receipt and only if a balance remains. Existing initial receipt is represented as paid; remaining net balance is split evenly with final paisa reconciliation. First due date must be strictly future. One schedule per assignment.
- Admin Finance setup/history and Owner My Payments read-only schedule are implemented. Setup reuses the existing protected admin_record_plan_installment RPC; helper is private and not client-executable. Existing immutable receipt ledger and append-only adjustments remain authoritative.
- Monthly reminders run 02:10 PKT for 7-days-before, due-date and grace-final-day; after ten days the installment defaults but remains payable. Later genuine receipts can settle defaulted monthly installments. Monthly schedule does not alter plan period, entitlements or publication.
- Applied migrations: 20261204111323_phase4_admin_configured_monthly_installment_schedules, 20261204111856_phase4_consolidate_monthly_schedule_into_finance_rpc, 20261204112358_phase4_require_future_monthly_installment_due_date. Yearly cron 02:05 PKT and Free expiry 02:00 PKT verified active.
- Rollback-only SQL tests passed for schedule creation, Rs. 500 split (Rs. 100 + Rs. 133.33 + Rs. 133.33 + Rs. 133.34), future-date/count/duplicate/no-receipt/no-balance/yearly guards, reminder deduplication, grace/default and post-default receipt recovery. All synthetic records rolled back; live post-test counts are zero.
- Latest app commit 23832982ad92417d1d87df77e86645aa012da3e2, CI 47324920583 passed; Pages deployment 3a7f3bc3-3501-4ea5-ae0e-bc02c912766e succeeded for the exact commit with canonical alias.
- Security Advisor remains at 19 existing authenticated-callable SECURITY DEFINER warnings, 3 RLS-enabled/no-policy INFO findings and the leaked-password-protection warning. No new public monthly-schedule RPC was added.
- Live Finance ledger is empty (0 assignments, receipts and installments). Do not use real customer/business data or fabricate payment receipts. Monthly UI manual acceptance needs a separately approved, clearly labelled test assignment with a genuine verified payment and linked test Owner.
- [ ] Admin/Owner monthly schedule manual UI acceptance.
- [ ] Final Phase 4 regression and acceptance.
- Login attempts/lockout remain intentionally skipped by Owner instruction; Phase 1 remains last in the roadmap.


## Phase 6 continuation — live R2 bucket smoke test (5 December 2026)
- Current GitHub main before this documentation checkpoint: `8478979b998c3db4d7f056b711256d6eca968ed0`. Exact-commit CI run `47481674066` passed (Edge Function type-check, Pages Function syntax check, dependency gate, TypeScript, automated tests and production build); exact-commit Pages deployment `e34bd91a-db4e-47e5-ba1f-edb330acd44f` succeeded with canonical alias.
- Read current Phase 6 code: `store-payment-proof` issues five-minute single-use upload/inspect/read capabilities after workflow authorization; Pages `/api/media/upload` validates MIME signature, exact byte count and capability scope; private reads set no-store; `/api/media/ops` handles private inspect/delete. Client re-encodes accepted images to WebP and blocks uploads that are not smaller than the original.
- Cloudflare confirms private bucket `sadiqabad-media-private` exists (APAC, Standard), managed `r2.dev` endpoint disabled, and no custom domains. The `store-payment-proof/` prefix was empty before the isolated bucket test.
- Direct Cloudflare R2 API smoke test uploaded a uniquely named 64-byte synthetic WebP under `__hello-sadiqabad-phase6-verification/`, verified listed metadata (exact key, size and MIME), read back the bytes and checked RIFF/WEBP signature, deleted the object, then confirmed GET returned 404. No existing object was overwritten/deleted.
- This validates direct R2 bucket CRUD only. It does **not** prove Pages binding/capability consumption, the actual payment-proof upload/confirm endpoint, Owner/Admin browser preview, or cleanup retry/backoff. Browser compression and app-level lifecycle tests remain pending. Checkout frontend/server launch locks stay closed.

- Production `GET https://hellosadiqabad.com/api/media/health` returned HTTP 200 with `storage=ready` and `authorization=ready`. This verifies live Pages media binding/config readiness only; no single-use capability or payment-proof object flow was invoked.
- Docs checkpoint `2e6f56597f3296217f504c9d00dd231cff6f91c5`: CI run `47509034200` completed successfully; Pages deployment `24414ee2-61f3-49b6-80ce-37f8c7b85755` completed successfully for the exact commit with canonical alias.


## Phase 6 — production media authorization checks (5 December 2026)
- Production unauthenticated POST checks against `/api/media/upload`, `/api/media/private`, and `/api/media/ops` each returned HTTP 401 with the expected missing-capability message; no capability was supplied and no object was created.
- Supabase Edge Functions currently ACTIVE: `store-payment-proof` v5, `cleanup-expired-store-payment-evidence` v1, `consume-r2-media-capability` v1. Each deployed entrypoint source exactly matches the corresponding GitHub `main` file.
- Exact commit `d3ce444bee8f6cf8a7dbec1046eee6d040f8488b` CI run `47509134106` passed; Pages deployment `84f9eec2-91e8-48fd-83b9-8a944e549bd4` succeeded with canonical alias.
- Remaining: a real capability-scoped binary WebP upload, confirm/replay through the deployed payment-proof Edge Function, authenticated Owner/Admin private preview, actual R2 cleanup failure/retry/backoff and browser compression. No safe synthetic order fixture currently exists in production; do not create one from real customer data. Keep checkout locked.


## Phase 6 — live capability-scoped R2 private operations (5 December 2026)
- Created a synthetic 64-byte WebP object in the private R2 bucket and inserted only short-lived test capability rows with SHA-256 token hashes and test-workflow metadata.
- Production `/api/media/ops` successfully inspected the real object through `inspect_private` (HTTP 200; exact key, size, MIME and ETag). Replaying the same capability returned HTTP 404.
- Production `/api/media/private` successfully served the object through `read_private` (HTTP 200, `image/webp`, 64-byte Content-Length, `private, no-store, max-age=0`).
- Production `/api/media/ops` successfully deleted the object through a separate `delete_private` capability (HTTP 200); subsequent R2 GET returned 404.
- Deleted all test capability rows and verified count zero; R2 verification prefix is empty. No synthetic order, business, Owner, guest or customer data was created.
- Remaining: binary upload through `/api/media/upload`, guest payment-proof create/confirm, authenticated Owner/Admin preview, retention cleanup Edge Function retry/backoff, and browser image compression. Keep frontend and server checkout launch locks closed.


## Phase 6 — image compression and upload regression coverage (5 December 2026)
- Added `src/lib/imageCompression.test.ts` with five deterministic mocked-browser tests covering WebP re-encoding/downscaling, output-smaller-than-source enforcement, unsupported/oversized inputs, unavailable canvas context and missing `createImageBitmap`; bitmap cleanup is asserted.
- Extended `functions/api/media/media-api.test.js` with five upload failure-path tests: declared content-length mismatch before consuming capability, existing-object no-overwrite, expected-size mismatch, missing R2 bucket fail-closed and oversized body before capability consumption.
- Exact code commit `7c1309d0d80654e35a84e44ba38f00abf8e02b4e` CI run `47511331699` passed (dependency audit gate, TypeScript, all automated tests, production build and Supabase Edge Function type-check). Exact Pages deployment `e1c17466-b5d2-4376-b9fd-b7bb9b2ed9d2` succeeded for that commit with canonical alias.
- Important limitation: the production raw-binary POST to `/api/media/upload` with a valid one-time capability is still not live-verified; the connected request tools available here can issue JSON requests but cannot send the required raw binary body to the public Pages endpoint. No test bypass was added and capability validation was not weakened.
- Remaining: isolated synthetic guest order create/upload/confirm (without real customer/business records), authenticated Owner/Admin preview, actual cleanup Edge Function failure/retry/backoff, and physical-browser compression/upload. Keep both checkout launch locks closed.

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
