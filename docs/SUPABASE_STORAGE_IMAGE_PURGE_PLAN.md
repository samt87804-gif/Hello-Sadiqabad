# Supabase Storage Image Purge — Implementation & Acceptance Plan

**Owner approval:** 2 December 2026 — permanently delete all image objects in the two existing Supabase Storage buckets and clear only matching Supabase image references. Preserve database records, Auth, RLS, external URLs and all existing R2 objects.

## Scope and verified starting inventory

- Supabase project: \`efwohfzqitevkuybnyif\`.
- Public bucket: \`Hello Sadiqabad\`.
- Private bucket: \`hs-pending-business-media\`.
- Last live inventory before implementation: 1,390 image objects, 74,783,545 bytes (1,379 public + 11 private); MIME inventory contained only JPEG, PNG and WebP.
- Existing R2 baseline to preserve: public bucket 23 objects; private bucket 2 images plus one JSON manifest. The purge utility does not call R2 APIs and its fixed allow-list contains only the two Supabase bucket IDs.

## Database reference scope

The reference cleaner targets only this project's \`https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/\` URLs and the known legacy SDK poster path prefix. It clears matching media values from:

- \`ads.image_url\`
- \`authority_profiles.photo_url\`
- \`business_products.image_url\`
- \`businesses.logo_url\`, \`cover_url\`, \`owner_photo_url\`, \`gallery_urls[]\`
- \`government_jobs.image_url\`, \`government_schemes.image_url\`
- \`news_articles.cover_image_url\`, \`image_urls[]\`
- \`offers.image_url\`
- \`owner_public_profiles.photo_url\`, \`public_photo_url\`
- \`profiles.avatar_url\`
- \`sdk_jobs.approved_image_url\`, legacy \`sdk_jobs.pending_media_path\`
- \`site_settings.hero_banner_url\`, nested \`directory_image_urls\`, and nested payment-method \`icon_url\` values
- Legacy \`business_media_assets\` rows: keep the row and request history, set \`bucket_id\` and \`storage_path\` null, and mark active legacy media as \`unpublished\`.

External URLs, R2 URLs, non-image business fields, account/payment details, business rows, ad rows, owner rows, submission rows and their non-image payload fields, Auth and RLS are preserved. Historical `audit_logs.details` snapshots are intentionally not rewritten; they are immutable audit history, not active media references. The one legacy Ad image field is made nullable so its Ad row can remain intact after clearing the old image URL.

## Safety and execution design

- A new Edge Function requires \`verify_jwt=true\`, validates the current session with Supabase Auth, and independently checks an active \`super_admin\` profile.
- Only the two exact bucket names are accepted. Public/private visibility is checked before each inventory.
- Inventory recursively lists all objects and refuses deletion if any object is non-image or has invalid size metadata.
- Purge requires a fresh server-generated inventory fingerprint, exact object count and the confirmation phrase \`PURGE SUPABASE IMAGES\`. The server rebuilds the inventory immediately before deletion and aborts if anything changed.
- Database references are cleared through a service-role-only SQL function before Storage removal. Storage removal uses the Supabase Storage API in small batches, never direct SQL against \`storage.objects\`.
- Partial failures are reported; refreshing inventory and retrying is idempotent. A final server-side inventory must show zero objects in both buckets.
- No image-byte backup is created, per the Owner's explicit instruction that legacy image files do not need to be preserved. The inventory fingerprint, counts and Admin audit-log summary provide an operation record, not an image recovery copy.
- R2 buckets and objects, external image URLs, database records, Auth and RLS are outside the deletion scope.

## R2-only upload enforcement

The two remaining compatibility issuers (\`create-business-media-upload\` and \`create-sdk-job-poster-upload\`) are changed to issue R2 capabilities only. New clients already upload through R2. Existing pre-deployment browser tabs may hold signed Supabase upload URLs for up to two hours; the Owner/staff must close old tabs, sign out and back in after deployment, finish no in-progress upload, then wait at least two hours before starting the purge. A signed upload already in progress may complete if its final request started before expiry.

## Checklist

- [x] Owner approved exact destructive scope and R2/database/Auth/RLS preservation.
- [x] Read current canonical project rules, handoff, roadmap and active R2 plan.
- [x] Re-inventory both Supabase buckets and verify image-only MIME inventory.
- [x] Audit direct URL references, JSON media URLs and the legacy private media-asset path.
- [x] Apply additive migrations and test the JSON URL scrubber with synthetic values.
- [x] Deploy Super Admin-only purge Edge Function with JWT verification.
- [x] Deploy R2-only compatibility-sunset versions of both upload issuer functions.
- [x] Commit UI, tests and documentation to main; verify CI and exact Pages deployment.
- [ ] Owner closes old sessions, signs out/in, waits for signed upload URL expiry, and confirms new upload flow uses R2.
- [ ] Owner loads fresh purge inventory and confirms the counts match the displayed buckets.
- [ ] Owner enters the exact confirmation phrase and starts the approved purge.
- [ ] Independently verify both Supabase buckets contain zero objects and approved DB media references are zero.
- [ ] Verify R2 inventories/URLs are unchanged and Data Quality Missing Logo shows businesses whose old Supabase logo URLs were cleared.
- [ ] Disable the one-time purge endpoint after successful verification; preserve the audit report and plan.
- [ ] Owner confirms manual acceptance.

## Rollback and recovery

- Before the purge runs, the utility and additive schema migration can be left in place or the UI/endpoint can be disabled; nullable columns do not change existing row values.
- The R2-only upload issuer change can be rolled back to the previous versions if a new R2 upload regression is found, but that would re-enable legacy Supabase signed uploads and must not be done after the purge without a new review.
- Once images are permanently deleted, the image bytes cannot be restored from this operation. The Owner explicitly waived image backup. Re-upload local originals through Admin/Owner workflows to R2.
- Database reference cleanup is idempotent and preserves rows. External URLs and R2 URLs do not match the exact Supabase host filter.
- Never drop either Supabase bucket, alter Storage policies/RLS, delete Auth users, or remove existing R2 objects as part of this work.


## Implementation checkpoint — 2 December 2026

- Applied live migration versions:
  - \`20261201234538_purge_legacy_supabase_media_references\` — nullable image-reference fields and service-role-only cleanup RPC foundation.
  - \`20261201234749_service_role_plan_trigger_context\` — the SECURITY DEFINER business-plan trigger now recognizes the signed \`service_role\` JWT claim as its intended trusted-server bypass. Existing Super Admin/Staff and Owner checks remain unchanged.
  - \`20261201234814_fix_generated_owner_photo_url_purge\` — generated \`owner_public_profiles.public_photo_url\` is not directly updated; it follows the base \`photo_url\`.
  - \`20261201234900_secure_media_purge_rpc\` — final cleanup RPC is SECURITY DEFINER, requires \`auth.role() = 'service_role'\`, and is executable only by \`service_role\`; anon/authenticated execute checks are false.
- Synthetic JSON cleaner test passed: this project's Supabase Storage URL strings were removed from nested objects/arrays while external URLs and pre-existing JSON null values remained.
- Full cleanup RPC was exercised in a transaction with a simulated service-role JWT and then rolled back. It completed and reported 1,105 affected database rows/references:
  - 543 business logos; 544 covers; 3 business gallery rows
  - 1 Ad image; 2 Authority profile photos; 2 News cover images
  - 3 Owner public-profile photo rows; 3 site-settings JSON rows; 3 submission payload rows
  - 1 legacy business-media asset row; zero linked image-change request rows
  - 3 completed submission payloads had embedded `payment_icon_url` values; the final RPC removes only those URL values
  - zero current matches in the other allowlisted image fields
- Independent post-rollback verification confirms no data was changed: 1,379 public + 11 private Supabase images remain; the legacy media asset still has its original path/status; no new purge audit-log row was retained by the rollback.
- The one Ad image column and the two legacy media-asset storage-reference columns are now nullable. Database rows are retained. The legacy media asset will be marked \`unpublished\` and have \`bucket_id\`/\`storage_path\` cleared when the purge runs.
- Deployed Edge Functions: \`purge-legacy-supabase-media\` v2 (\`verify_jwt=true\)); \`create-business-media-upload\` v8 (R2-only response); \`create-sdk-job-poster-upload\` v3 (R2-only response); \`review-business-media\` v11 (\`verify_jwt=true\`, returns 410 for a cleared legacy asset).
- Existing R2 inventory was rechecked and is unchanged: public 23 objects / 2,572,634 bytes; private 3 objects / 1,685,589 bytes (2 private images and the existing JSON manifest). The purge function contains no R2 bucket IDs and performs no R2 requests.
- No Supabase Storage object has been deleted yet. No production database media reference has been cleared yet. The rollback test created no retained audit log.

### Required pre-purge staff step

Supabase signed upload URLs remain valid for two hours. Close all old Hello Sadiqabad browser tabs on every staff/admin device, sign out and back in after the R2-only function deployment, finish/abort any in-progress upload, and wait at least two hours before starting the purge. Supabase notes that an upload whose final request began before expiry may still complete after the two-hour expiry: https://supabase.com/docs/guides/storage/uploads/faq

### Remaining acceptance

- [x] Exact application and latest main documentation commit CI/Pages deployments verified.
- [ ] Owner/staff confirm old sessions closed and two-hour signed-upload window elapsed.
- [ ] Owner verifies a new Admin media upload writes to \`media.hellosadiqabad.com\` / R2.
- [ ] Owner opens Admin → Supabase Media Cleanup, refreshes inventory and confirms the exact two-bucket image counts.
- [ ] Owner enters \`PURGE SUPABASE IMAGES\` and starts the approved deletion.
- [ ] Independent post-purge checks show both Supabase buckets empty, no approved database Supabase image references, and unchanged R2 inventories.
- [ ] Disable the one-time purge endpoint after successful post-purge verification.
- [ ] Owner manual acceptance confirmed.


### CI and deployment verification — 2 December 2026

- GitHub CI run \`46773998876\` passed on application commit \`a15076437336be1b6181bbc1c9be9e5f4efecc22\`: TypeScript type check, all 66 automated tests, production build, and Supabase Edge Function type-check all succeeded.
- Cloudflare Pages production deployment \`66771dde-a442-4566-b941-c64da72c1368\` succeeded for that exact application commit. The production bundle contains the new \`SupabaseMediaPurge\` Admin page.
- The earlier CI attempt caught a nullable Ad image type mismatch; it was corrected in the application commit above, and the full subsequent CI run passed.
- Production UI behavior and the actual destructive purge remain pending Owner manual acceptance. The Supabase inventory is still 1,390 images and all database references remain unchanged.


### Database-wide reference scan refinement

A read-only scan across every text, array and JSON/JSONB column found 3 additional \`submissions.payload.payment_icon_url\` references; these are now included in the cleanup RPC. The final rollback test reports 1,105 affected rows/references, including those 3 payload rows. The same scan found 133 \`audit_logs.details\` rows containing historical URL snapshots. Those audit records are intentionally preserved unchanged to protect audit history; they are not used as live media URLs. The \`owner_public_profile_directory\` view is derived from \`owner_public_profiles.photo_url\`, so it updates automatically when the base field is cleared.


### Latest-main verification — 2 December 2026

- Latest main documentation/handoff commit at this checkpoint: \`378db689dc680eba000e578b5a252bf693793ca0\`.
- GitHub CI run \`46774806548\` succeeded for that exact commit.
- Cloudflare Pages production deployment \`4a5645c2-88a4-4259-b11a-2c951627f7ec\` succeeded for that exact commit.
- The latest implementation/test commit \`3c85e0f38246613536bd575b00ecf040e2b234f5\` passed CI run \`46774691562\`: 220/220 automated tests, TypeScript check, Edge Function type-check and production build.
- The deployed purge UI is present in the build output as \`SupabaseMediaPurge-DCHaseAt.js\`.
- The purge has not been executed; the two Supabase buckets still contain 1,390 images and all live references remain unchanged.


### RLS boundary note — preserve existing policies

- Existing Storage RLS INSERT policies remain unchanged for selected authenticated Admin/Staff prefixes in the two legacy buckets (business media, authority profiles, Government Jobs/Schemes and site media).
- Repository-wide upload-call search found no active direct Supabase Storage \`.upload()\` or \`createSignedUploadUrl()\` calls. Current website upload flows use R2 capabilities; the two remaining compatibility issuers now return R2 only.
- Because the Owner explicitly requires RLS preservation, this work does not remove or alter those Storage policies. A separately written authenticated client with a matching role/prefix could still upload directly to Supabase Storage. Absolute database-policy enforcement of R2-only writes would require a separate, explicitly approved RLS policy change. Do not describe the existing RLS layer as a complete direct-API upload lockout.


## Final post-purge verification and endpoint retirement — 2 December 2026

This section supersedes the earlier pre-purge checkpoints and any statements above that say the 1,390 images remain or that the purge has not run.

- [x] Owner completed the already-approved image purge and confirmed the Admin inventory shows zero objects.
- [x] Independent live Storage SQL inventory confirms public bucket `Hello Sadiqabad`: 0 objects / 0 bytes; private bucket `hs-pending-business-media`: 0 objects / 0 bytes.
- [x] Independent read-only scan of 19 active image-reference locations returned zero matching Supabase Storage URL/path references, including business, Ads, Authority, Government Jobs/Schemes, News, Offers, profiles, SDK Jobs, site settings, submission payloads and legacy media paths.
- [x] Historical 133 `audit_logs.details` URL snapshots remain unchanged by design. They are audit history, not active media references.
- [x] R2 inventory is preserved and currently reads public 23 objects / 2,572,634 bytes and private 5 objects / 2,156,757 bytes. The private count is higher than the earlier 3-object baseline because new private media was subsequently uploaded; no R2 objects were deleted.
- [x] Public R2 objects carry `Cache-Control: public, max-age=31536000, immutable`; private image objects carry `Cache-Control: private, no-store, max-age=0`.
- [x] One-time purge Edge Function source has been replaced with a permanent HTTP 410 response; no service-role client, inventory, reference-cleanup RPC or Storage deletion logic remains. `verify_jwt=true` is retained. Supabase reports deployed function version 3, ACTIVE, JWT verification enabled.
- [x] Admin → Supabase Media Cleanup has been converted to a read-only completion notice and no longer invokes the purge endpoint.
- [ ] GitHub CI for the endpoint-retirement/UI commit and its matching Pages production deployment must pass before reporting the UI release as live.
- [ ] Browser DevTools verification of the public R2 object's response `Cache-Control` and repeat-request `CF-Cache-Status: HIT` remains pending. A direct runtime HTTP probe could not resolve `media.hellosadiqabad.com`; R2 object metadata and custom-domain configuration were verified through Cloudflare API.
- [ ] Owner manual cache test and final R2 closeout acceptance remain pending.

### Current R2 boundary and preservation notes

- Cloudflare confirms `media.hellosadiqabad.com` is enabled on `sadiqabad-media-public`, with ownership and SSL active; the private bucket has no custom domain.
- Current Cloudflare zone cache rules are scoped to `hellosadiqabad.com`; there is no explicit Cache Everything rule for `media.hellosadiqabad.com`. Do not add an override without measured need; the R2 custom domain and public object Cache-Control metadata are already configured.
- Existing Supabase Storage bucket definitions and RLS policies remain unchanged. Current website upload workflows use R2, but existing policies still permit matching authenticated direct Storage API writes. This closeout does not claim to globally disable direct Storage writes.
- The abandoned legacy copy-data migration remains abandoned. Do not run its Admin console or reopen either copy gate.

### Endpoint retirement release verification — 2 December 2026

- [x] Latest documentation/source commit `c754b26a80fc0267c5db3c1546bf783733823a0b` was built and deployed successfully by Cloudflare Pages deployment `8cc025a4-fe7c-4520-ab36-edf53e692dd1`; the canonical `https://hellosadiqabad.com` alias is attached.
- [x] That exact Pages deployment reports successful queued, initialize, clone, build and deploy stages.
- [x] Supabase purge Edge Function version 3 is ACTIVE with `verify_jwt=true`; deployed source is the permanent HTTP 410 handler with no destructive code.
- [ ] GitHub Actions workflow-run/status lookup returned no run/status records for the new code/documentation commits, so CI is not independently marked passed. Pages build/deploy success is recorded separately and is not substituted for the automated test suite.
- [ ] Owner browser cache test and final manual R2 acceptance remain pending.
