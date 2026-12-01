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

External URLs, R2 URLs, non-image business fields, account/payment details, business rows, ad rows, owner rows, submissions, Auth and RLS are preserved. The one legacy Ad image field is made nullable so its Ad row can remain intact after clearing the old image URL.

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
- [ ] Apply additive migration and test the JSON URL scrubber with synthetic values.
- [ ] Deploy Super Admin-only purge Edge Function with JWT verification.
- [ ] Deploy R2-only compatibility-sunset versions of both upload issuer functions.
- [ ] Commit UI, tests and documentation to main; verify CI and exact Pages deployment.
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
