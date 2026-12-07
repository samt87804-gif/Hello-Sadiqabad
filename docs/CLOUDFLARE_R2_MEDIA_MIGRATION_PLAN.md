# Hello Sadiqabad — Cloudflare R2 Media Migration Plan

**Status date:** 1 December 2026  
**Repository:** `samt87804-gif/Hello-Sadiqabad`  
**Branch:** `main` only  
**Production:** https://hellosadiqabad.com  
**Active Supabase project:** `efwohfzqitevkuybnyif` (Hello Sadiqabad)  
**Target media host:** `media.hellosadiqabad.com`

## 1. Approved direction and non-negotiable boundaries

The target architecture is hybrid:

- **Supabase Auth:** keep user registration, login, sessions and JWT issuance.
- **Supabase PostgreSQL:** keep all application records, relationships, existing RLS policies and database workflows.
- **Cloudflare R2:** store media objects.
- **Cloudflare Worker (`media-api`):** authorize upload, private preview/download and deletion operations; R2 credentials must never reach the browser.
- **Public media delivery:** use the custom domain `media.hellosadiqabad.com` and Cloudflare caching.
- **Private media:** pending submissions and moderation assets must remain private until the existing approval workflow explicitly publishes them.

Do not migrate the application database to D1 or replace Supabase Auth. Do not weaken or bypass Supabase RLS, current Edge Function authorization, moderation, business ownership, plan limits, rate limits or validation.

### Important security adjustment: separate public and private objects

The current application has a **public** bucket (`Hello Sadiqabad`) and a **private** bucket (`hs-pending-business-media`). A public R2 custom domain exposes objects in its bucket to public reads. Therefore, do not put pending/unapproved media in the same bucket that is attached to the public custom domain.

R2 layout (owner-approved 30 November 2026):

1. `sadiqabad-media-public` — approved public media only; attach `media.hellosadiqabad.com`.
2. `sadiqabad-media-private` — pending submissions, Owner change requests and private moderation previews; no public custom domain. Access only through authenticated Worker operations or short-lived signed URLs.

This is a deliberate safeguard beyond the single-bucket example in the source conversation. Confirm the two-bucket layout before bucket creation.

## 2. Step A — source and access audit

### 2.1 Application stack confirmed from GitHub `main`

- React 19
- Vite 8
- TypeScript 7
- Tailwind CSS 4 with the Vite plugin
- React Router 7
- `@supabase/supabase-js` 2.x
- Existing Cloudflare Pages deployment workflow
- Existing Supabase Edge Functions for privileged media authorization/review/cleanup

The current project is not a blank media uploader. It already has distinct public/private media lifecycles and server-side authorization. The R2 work must preserve those workflows rather than replace them with a generic `userId/folder` upload rule.

### 2.2 Supabase Storage buckets — live read-only inspection

| Bucket | Access | Objects | Stored bytes | Current purpose |
|---|---:|---:|---:|---|
| `Hello Sadiqabad` | Public | 1,202 | 67,869,051 | Approved/public images and site media |
| `hs-pending-business-media` | Private | 11 | 814,216 | Pending submissions, Owner changes and private SDK Jobs posters |
| **Total** | | **1,213** | **68,683,267** | |

Counts and sizes are a point-in-time read-only snapshot, not a migration manifest. Before copying, reconcile each object with its database references and classify it as public, private, legacy, orphaned or externally hosted.

### 2.3 Direct Storage upload/read/delete usage found

Line numbers below refer to the files inspected on GitHub `main` during this audit.

**Public bucket — `Hello Sadiqabad`**

- `src/lib/adminMedia.ts:11-38` — shared Admin image uploader; WebP conversion, resizing and upload under `site-media/{adminUserId}/{purpose}/...`.
- `src/components/admin/AdminImageUpload.tsx:8-62` — permission-gated Admin upload UI used by Admin settings/taxonomy screens.
- `src/lib/businessMedia.ts:29-66` — Admin business logo/cover upload, public URL generation, deletion and Supabase URL-to-object-path parsing.
- `src/components/admin/BusinessAndModeration.tsx:392-417,587` — business logo/cover upload and deferred cleanup.
- `src/lib/api.ts:977-987` — Authority profile photo upload.
- `src/components/admin/GovernmentJobsManager.tsx:85-99` — Government Jobs poster upload.
- `src/components/admin/GovernmentSchemesManager.tsx:58-71` — Government Schemes poster upload.
- `src/components/owner/ListingEditor.tsx:397-464,1173-1178` — Owner image-change/gallery workflow; approved gallery previews currently derive public Supabase URLs.
- `supabase/functions/review-business-media/index.ts:7-8,147-233` — copies approved private business media into the public bucket, updates public URLs and performs guarded cleanup.
- `supabase/functions/review-sdk-job-poster/index.ts:8-9,37-145` — promotes only approved SDK Jobs posters to public media and cleans pending objects.

**Private bucket — `hs-pending-business-media`**

- `src/pages/AddBusiness.tsx:346-379,411-434` — compresses logo/cover, obtains a server-authorized signed upload path, uploads privately and invokes guarded cleanup on failure.
- `supabase/functions/create-business-media-upload/index.ts:57,117-223` — validates the caller, media type/size, upload session, ownership/plan rules and rate limits before issuing a signed upload.
- `supabase/functions/submit-suggestion/index.ts:334-387` — verifies the uploaded object and metadata before recording a new-business media asset; removes uncommitted pending media on failure.
- `supabase/functions/cleanup-business-media-upload/index.ts:7,95-179` — narrowly scoped, rate-limited cleanup of eligible pending uploads.
- `src/components/admin/BusinessFieldReviewQueue.tsx:219-258` — generates short-lived signed previews for private media in Admin review.
- `src/pages/owner/OwnerSdkJobs.tsx:175-199` — compressed Owner poster upload to private storage.
- `supabase/functions/create-sdk-job-poster-upload/index.ts:7,49-80` — server-side Owner/job eligibility, type/size/rate-limit checks and signed upload creation.
- `src/components/admin/SdkJobsManager.tsx:72-85,143-149` — private poster preview and Admin approval/rejection UI.
- `supabase/functions/delete-business-submission/index.ts:92-97` — removes pending objects only after the protected submission-deletion RPC succeeds.
- `supabase/functions/review-business-media/index.ts` and `supabase/functions/review-sdk-job-poster/index.ts` — private-object listing/download/removal and public promotion, as noted above.

### 2.4 Other media references that must be included in migration planning

- `public/sw.js:4-6,99-138` — offline media cache is explicitly allow-listed to the current Supabase public bucket host/path. It must support the new public media host while retaining legacy Supabase URLs during transition; do not discard existing offline media cache unexpectedly.
- `src/pages/Home.tsx:267,804` — homepage banner/media references include the current public Storage host.
- `src/components/admin/SystemAndTaxonomy.tsx:1473-1556` — directory image and hero banner URLs are managed through Admin settings; some values can be externally hosted URLs, not uploaded objects.
- Business, product, offer, article, ad, directory and other records may store plain HTTPS image URLs. Do not assume every URL is a Supabase object or rewrite third-party URLs.
- The canonical PWA logo/favicon assets are already served from the website domain; do not move unrelated static build assets into R2 without a reason.

### 2.5 Live security and database baseline

- Existing Supabase project status: `ACTIVE_HEALTHY`; PostgreSQL 17.
- Live migration ledger was read. It is an incremental history and must not be replayed from the consolidated baseline.
- Existing Storage RLS policies include distinct Admin-only public-bucket upload/delete paths and Admin-only private-bucket reads. Owner upload authorization is enforced by the existing signed-upload Edge Functions and database workflows.
- Existing business media assets, pending submissions, approval states, gallery entitlements and SDK Jobs poster privacy must remain intact.
- No database schema, migration, RLS policy, Storage object, business record or Auth setting was changed during Step A.

### 2.6 Cloudflare access check

- Cloudflare connection authenticated successfully for the account recorded in the Master Project Instructions.
- `hellosadiqabad.com` zone is active in that account.
- R2 bucket-list API call succeeded and returned **zero existing R2 buckets**.
- Worker-script list API call succeeded and returned **zero scripts** in the account through this connection.
- Read access to the R2/Worker listing APIs is confirmed. No bucket or Worker was created in Step A. Write/deploy capability will be verified only when the approved setup step is performed; no test resource will be created just to probe permissions.

## 3. Implementation phases and progress checklist

### Phase A — audit and plan
- [x] Read the Master Project Instructions, Cloudflare R2 source conversation and canonical repository rules.
- [x] Read current handoff, roadmap and relevant media plans.
- [x] Confirm application stack from current `package.json`.
- [x] Inventory direct Supabase Storage upload/read/delete paths and related media workflows.
- [x] Read live Supabase bucket configuration, object counts/bytes, Storage policies and migration ledger.
- [x] Check Cloudflare account, zone, R2 bucket-list access and Worker-script-list access.
- [x] Record this active plan in the repository.
- [x] Owner confirmed the proposed public/private two-bucket security layout (30 November 2026).

### Phase B — R2 bucket and public-domain setup (assistant-managed Cloudflare setup)
- [x] Create the approved public R2 bucket (`sadiqabad-media-public`, Standard, APAC location hint).
- [x] Create the approved private R2 bucket (`sadiqabad-media-private`, Standard, APAC location hint).
- [x] Attach `media.hellosadiqabad.com` only to the public bucket (enabled, minimum TLS 1.2); Cloudflare created the managed proxied CNAME.
- [x] Cloudflare API reports custom-domain ownership and SSL Active; Owner manually confirmed the HTTPS URL opens without SSL errors (30 November 2026).
- [x] Keep `r2.dev` disabled for production delivery on both buckets.
- [ ] Configure CORS only if the final upload/read design requires browser cross-origin object requests; current preferred design proxies uploads through Pages Functions and uses the R2 binding.
- [x] No S3 credentials created; Pages Functions R2 bindings avoid long-lived S3 keys and browser exposure.
- [x] Owner manually confirmed both bucket names are visible in Dashboard and the custom-domain HTTPS check passed.

### Phase C — Worker media API
- [x] Inspected the existing Pages Functions routes/runtime and confirmed the current `hello-sadiqabad` Pages project can host the media API without a separate Worker or a new Wrangler config.
- [x] Configured production R2 bindings `MEDIA_PUBLIC` and `MEDIA_PRIVATE`; preserved existing production environment variables and AI binding. Preview has no production R2 bindings.
- [x] Added read-only `/api/media/health` readiness endpoint and Node tests for missing/present bindings.
- [x] Added the additive r2_media_capabilities table and consume-r2-media-capability Edge Function. Capability rows are service-role-only under RLS; public Edge Function execution consumes only a random, short-lived, single-use token and returns its narrowly scoped operation.
- [x] Added Pages Function endpoints for capability-scoped image upload, private media reads, private-to-public promotion, private/public deletion and private object inspection. Upload validates exact byte count, MIME signature, key safety and capability scope; private responses are no-store.
- [ ] Add Edge Function token issuance only after each workflow's existing authorization checks; no generic key-prefix authorization.
- [ ] Integrate the new endpoints into existing Owner/Admin/public-form upload, preview, approval, cleanup and deletion flows.
- [ ] Inspect the repository's existing Cloudflare Pages/Functions setup and choose the compatible Worker deployment/configuration approach; do not introduce Wrangler configuration blindly.
- [ ] Implement `media-api` endpoints for health, upload authorization, private preview/download and deletion.
- [ ] Verify Supabase JWTs using the project's actual signing-key configuration; do not assume JWKS is valid for every signing algorithm.
- [ ] Preserve existing server-side authorization: Admin/staff permissions, Owner-to-business linkage, published status, plan limits, submission-session rules, media moderation status and rate limits.
- [ ] Do not rely only on a user-ID prefix check for all media types; existing Admin, public-form and Owner workflows have different authorization rules.
- [ ] Validate actual file bytes/signature, MIME type, size, allowed extension and object key server-side. Never trust browser-supplied metadata.
- [ ] Keep R2 credentials in Worker secrets/bindings only; never expose them to the browser.
- [ ] Add clean JSON errors, request-size limits, origin allow-list, rate limits, audit-safe logging and abuse/cost guardrails.
- [ ] Verify public objects cannot be written to the private bucket and pending objects cannot be read anonymously.

### Phase D — application integration
- [ ] Build one shared media client/helper with progress, retry and clear error handling.
- [ ] Replace each direct Supabase Storage upload/read/delete path without changing its existing user journey or approval rules.
- [ ] Keep image processing mandatory: resize, re-encode and compress before upload; block if the processed output is not smaller than the original.
- [ ] Keep the existing image quality, dimensions, type and size constraints unless separately reviewed and approved.
- [ ] Preserve public URLs and old Supabase URL fallback during rollout.
- [ ] Update Admin, public Add Business, Owner logo/cover/gallery, SDK Jobs, Government Jobs/Schemes and Authority profile media paths.
- [ ] Update Admin private previews, approval promotion, rejection, removal and cleanup to use private/public R2 storage safely.
- [ ] Update the PWA Service Worker media allow-list/cache behavior for both new R2 and legacy Supabase public URLs.
- [ ] Keep externally hosted image URLs and current database source-of-truth behavior unchanged.

### Phase E — legacy object migration (copy first; no deletion)
- [ ] Build an idempotent dry-run migration tool with an object manifest and database-reference mapping.
- [ ] Back up the object inventory and relevant media URL/path references before copying.
- [ ] Classify objects as approved public, private pending, legacy, orphaned or unreferenced; do not publish private/pending content.
- [ ] Copy objects to the matching public/private R2 bucket, preserving required content type, cache metadata and stable object identity where safe.
- [ ] Verify object count, byte size, checksum/ETag where applicable, MIME type, access level and successful HTTP retrieval.
- [ ] Update database references only after the corresponding R2 object is verified; preserve a reversible mapping to the old Supabase URL/path.
- [ ] Test rollback by switching references back to the retained Supabase URLs.
- [ ] Keep all original Supabase objects and database references until the Owner separately approves a deletion plan.
- [ ] Never delete old Supabase Storage files, database rows, buckets or Workers without a fresh explicit confirmation and backup/recovery explanation.

### Phase F — caching and performance
- [ ] Use immutable long-lived cache headers only for versioned/randomized object keys that will never be overwritten.
- [ ] Configure and verify Cloudflare caching for the public custom media domain.
- [ ] Do not cache private media, signed URLs, authenticated responses or Owner/Admin data publicly.
- [ ] Review Tiered Cache and other paid/optional features only after checking current pricing and measured benefit.
- [ ] Consider public-data caching separately; never cache private or user-specific Supabase responses.
- [ ] Preserve responsive image rendering, lazy loading, alt text and offline behavior.

### Phase G — security, regression and release
- [ ] Test unauthenticated upload denial, invalid JWT, expired token and disallowed origin.
- [ ] Test wrong MIME/signature, oversized file, malformed key and rate-limit behavior.
- [ ] Test cross-owner/cross-business access denial and Admin/staff permission boundaries.
- [ ] Test pending media remains private and is not indexed or publicly retrievable.
- [ ] Test approval, rejection, removal, cleanup, retry and rollback flows.
- [ ] Test public media delivery, cache headers, cache hits and legacy URL fallback.
- [ ] Test image compression rule on every changed upload path.
- [x] Run TypeScript, automated tests, production build, Edge Function checks and GitHub CI.
- [ ] Verify the exact Cloudflare deployment and production behavior for the same commit.
- [ ] Provide the Owner numbered manual acceptance steps; leave manual acceptance unchecked until the Owner confirms.

## 4. Data-model and migration guardrails

The source conversation proposed adding `media_url`, `r2_key`, `media_type`, `size_bytes` columns and a possible `business_images` table. These are **not approved as automatic schema changes**. The current application already has business URL fields, `business_media_assets`, `business_image_change_requests`, SDK Jobs poster fields and media review RPCs. Inspect their live definitions and actual callers before deciding whether any additive column/table is genuinely needed.

Do not change Supabase Auth, database ownership, RLS or existing migration history for the sake of R2. Any necessary DB change must be additive, narrowly scoped, backed up, verified against the live migration ledger and have a rollback plan.

## 5. Pricing and usage discipline

The uploaded conversation contains estimates (including 60 GB example storage and a projected monthly cost). Those are illustrative assumptions, not verified Hello Sadiqabad usage or a current quote. Current live bucket inventory is about 65.5 MiB across 1,213 objects. Before enabling any paid feature or making a cost promise, verify current official Cloudflare pricing, request/storage-class operations, actual growth and expected traffic. Do not purchase a paid plan or enable a paid add-on without owner approval.

## 6. Current checkpoint and next action

**Completed:** Phase A audit; Phase B buckets and custom-domain setup; production Pages R2 bindings; read-only media health endpoint and its unit tests. No Supabase database, RLS, Auth, or existing Storage objects were changed. No R2 objects have been uploaded or migrated.

**Next:** Implement the secure authorization bridge and object operations. Existing Supabase Edge Functions remain responsible for their business-specific authorization, ownership, plan, session, moderation and rate-limit checks. Do not expose generic object-key authorization as a substitute.


## Step A documentation release verification

- GitHub commit `66201adfef810a568a3d5b3b8e5d9c3273292a20` contains the plan, roadmap and handoff updates on `main`.
- Cloudflare Pages production deployment `200f8b5b-e191-4d53-b16b-76adb6569c1b` completed all stages successfully for that exact commit; canonical alias `https://hellosadiqabad.com` is attached.
- GitHub combined commit status lookup returned no status entries for that commit. Do not describe GitHub Actions CI as passed; the Cloudflare Pages production build/deploy itself succeeded.
- Clarification: the account-level standalone Worker Scripts list returned zero scripts. The existing Pages project is present and uses Pages Functions; its generated Pages Worker is not evidence of a separately managed `media-api` Worker.


## Phase B — infrastructure setup checkpoint (30 November 2026)

Owner explicitly approved the separate public/private R2 bucket layout and instructed the assistant to perform all technical dashboard/API work where connected access permits.

- [x] Created `sadiqabad-media-public` (Standard storage class, APAC location hint, default jurisdiction) through the Cloudflare R2 API.
- [x] Created `sadiqabad-media-private` (Standard storage class, APAC location hint, default jurisdiction) through the Cloudflare R2 API.
- [x] Verified both buckets exist through a fresh R2 bucket-list API call.
- [x] Attached `media.hellosadiqabad.com` to `sadiqabad-media-public` with public access enabled and minimum TLS 1.2. Cloudflare generated a managed, proxied CNAME DNS record targeting `public.r2.dev`; do not edit or delete this managed record manually.
- [x] Verified `r2.dev` managed public access remains disabled on both buckets.
- [x] Verified `sadiqabad-media-private` has no custom domain.
- [x] Cloudflare R2 API now reports `ownership=active` and `ssl=active` for `media.hellosadiqabad.com` (verified 30 November 2026). A direct HTTPS request could not be verified from the assistant runtime because DNS resolution was unavailable; verify browser HTTPS before switching any production media URL.
- [x] Configured production Pages R2 bindings `MEDIA_PUBLIC` and `MEDIA_PRIVATE`; preserved existing production environment variables and AI binding. Preview intentionally has no R2 bindings to prevent preview deployments writing to production media buckets.
- [x] No bucket CORS configured: current API is same-origin through Pages Functions, not direct browser-to-R2 access. Revisit only if the final design requires cross-origin object requests.
- [x] Owner manually confirmed both bucket names are visible in Cloudflare Dashboard; custom-domain status was API-verified, not manually confirmed.


### Architecture implementation decision

The repository already deploys Cloudflare Pages with Functions. To avoid an unnecessary second standalone Worker and separate deployment lifecycle, implement the `media-api` endpoints as Pages Functions in the existing production Pages project, bound to the two R2 buckets. This still runs on Cloudflare Workers infrastructure and keeps the existing site deployment model. Production bindings `MEDIA_PUBLIC` and `MEDIA_PRIVATE` are configured through the Pages project API. Preview intentionally has no R2 bindings; deployment must be triggered before production Functions can access the new bindings.


## Phase C — capability-based R2 media API foundation (30 November 2026)

- [x] Rechecked live Supabase migration ledger (latest before this step: 20261127194100), relevant media tables, RLS policies, active pgcrypto extension and current Owner/Staff permission helpers.
- [x] Tested capability schema and RPC inside an explicit transaction and rolled the test back. Assertions verified anon cannot SELECT the capability table, anon can consume a random token, and the same token cannot be consumed twice.
- [x] Applied additive migration 20261130000818_r2_media_capabilities. The table has RLS enabled and no anon/authenticated table privileges; a dedicated Supabase Edge Function uses the existing server-side service-role secret to atomically consume a token and return only scoped metadata.
- [x] Added Pages Function endpoints: POST /api/media/upload, POST /api/media/private, POST /api/media/ops and the health route. They use existing Pages R2 bindings and the site's public Supabase publishable key at runtime; no service-role key or R2 S3 credentials are exposed.
- [x] Upload endpoint enforces a 10 MB body cap, supported image MIME types, JPEG/PNG/WebP magic bytes, exact expected byte count, safe object keys and capability scope.
- [x] Private read endpoint requires a one-time capability in a request header and returns private, no-store. Tokens are not placed in URLs.
- [x] Operations endpoint supports private-to-public copy (without deleting the source), private/public delete and private object inspection; all require a matching capability.
- [ ] Edge Functions do not issue capabilities yet; new endpoints are not integrated into current application flows. Existing Supabase Storage remains the live source of truth.
- [x] Owner manually confirmed the deployed health endpoint is ready and private media without a capability is denied (401).


## Security hardening — capability consumer Edge Function (30 November 2026)

- [x] Supabase Security Advisor review identified that a public SECURITY DEFINER RPC was broader than necessary for this capability bridge. Replaced it with a dedicated consume-r2-media-capability Edge Function using the existing Supabase service-role secret server-side; no service-role key is exposed to Pages or browsers.
- [x] Applied migration 20261130002209_r2_media_capability_consumer_edge_function: dropped the public SECURITY DEFINER RPC and added an index for the capability created_by foreign key.
- [x] The consumer Edge Function requires the project's publishable API key and a valid random 256-bit capability; it atomically consumes the matching unexpired token and returns only its scoped operation metadata. JWT verification is disabled only for this token-authenticated endpoint.
- [ ] Deploy and verify the Edge Function, then recheck Supabase Security Advisor. RLS remains enabled with no direct anon/authenticated table policies or grants.


## Phase C security hardening release verification — 30 November 2026

- [x] Deployed consume-r2-media-capability Edge Function to the live Supabase project (status ACTIVE, version 1, verify_jwt=false). It requires the project publishable API key and a random 256-bit single-use capability; service-role access remains inside the function.
- [x] Pages Functions now call the Edge Function endpoint rather than a PostgREST SECURITY DEFINER RPC.
- [x] Applied migration 20261130002209_r2_media_capability_consumer_edge_function; dropped the public SECURITY DEFINER RPC and added the created_by foreign-key index.
- [x] Supabase Security Advisor no longer reports an anon-executable SECURITY DEFINER function for this capability system. The table's RLS-enabled/no-policy INFO is intentional because no direct client table access is allowed. Existing authenticated SECURITY DEFINER warnings elsewhere remain outside this task.
- [x] Supabase Performance Advisor no longer reports an unindexed foreign key for r2_media_capabilities.
- [x] GitHub CI run 46328554979 passed; Cloudflare Pages production deployment ae0caab0-7c44-4041-8885-e6eabfd34e31 succeeded for commit c935751bcdaf1135c4903278d45584cbe90fbd58.
- [ ] No real capability has been issued/consumed through the deployed API yet; do not switch any live upload or preview workflow until token issuance and end-to-end tests are complete.
- [x] Owner manually confirmed health and no-token private-read denial; Phase C manual acceptance is complete.

## Phase C owner manual acceptance — 30 November 2026

- [x] Owner confirmed all three production manual checks passed: `/api/media/health` readiness JSON, `/api/media/private` denies requests without a capability (401), and the homepage loads normally.
- [x] Phase C health/private-denial manual acceptance is confirmed. This does **not** mean a real upload, private preview, promotion or deletion workflow has been migrated; all existing app uploads still use Supabase Storage.

## Phase D1 — shared capability issuance primitive

- [x] Added `supabase/functions/_shared/r2MediaCapability.ts`: 256-bit random URL-safe token, five-minute expiry, SHA-256-only persistence, scoped operation/bucket metadata and fail-closed database insertion.
- [x] Validate operation/bucket pairing, safe object key, image MIME type, exact upload size (up to the API's 10 MiB hard cap) and metadata bounds before insertion.
- [x] Added seven automated tests covering token format/hash-only persistence, expiry, anonymous submissions, invalid scopes/keys/sizes, upload-only fields and database failures.
- [x] GitHub CI run `46329252015` passed (automated tests, TypeScript, production build and Supabase Edge Function typecheck); Pages production deployment `589ed9d0-91b6-4994-adeb-b11beafee29d` succeeded for commit `b61e08f0f06a0b478a3e81a6f5da8368f6511bf5`.
- [ ] The helper is not yet called by any live Edge Function; all live upload clients and downstream Supabase Storage validation/review/cleanup workflows remain unchanged until one complete lifecycle is migrated.

## Phase D2 — SDK Jobs poster R2 lifecycle (30 November 2026)

- [x] Applied additive live migration `20261130073413_sdk_jobs_r2_poster_media_paths`: preserve the existing Admin authorization checks and allow only the existing UUID-scoped legacy pending path or the new `r2-sdk-jobs/pending/{job_id}/{owner_id}/{uuid}.{ext}` path. The approval authorization accepts the exact public R2 media host path while retaining the old Supabase public URL pattern. No table, RLS policy, role grant or Auth setting was changed.
- [x] Updated `create-sdk-job-poster-upload` Edge Function: existing active-Owner, own-job, pending-review, MIME/size and IP/Owner rate-limit checks run before capability issuance. It issues a private R2 upload capability and one cleanup capability. The old signed-upload response remains during rollout for already-open legacy clients; the new app never falls back to Supabase if R2 capability issuance fails.
- [x] Updated Owner SDK Jobs poster upload to reuse mandatory WebP compression and require compressed output smaller than the original; upload goes through `POST /api/media/upload` and the database path is attached only after the R2 upload succeeds. If attaching fails, the scoped cleanup capability is used.
- [x] Updated Admin preview to request a one-time private-read capability, retrieve a no-store private response, and display it through a revocable browser blob URL. Legacy Supabase pending paths retain the previous signed-preview path.
- [x] Updated `review-sdk-job-poster` Edge Function to support R2 preview, server-side byte/type/size validation, private-to-public promotion, the existing service-role authorization RPC, rollback deletion and rejection cleanup. Legacy Supabase poster paths remain supported.
- [x] R2 copy operation now accepts a capability-scoped destination key and rejects pending/private destination prefixes. Public URLs use `https://media.hellosadiqabad.com/sdk-jobs/...`; the PWA media allow-list now includes the public R2 host while retaining legacy Supabase URLs.
- [x] Added automated tests for public destination-key promotion and rejection of pending destinations. GitHub CI run `46374969482` passed: Pages Functions syntax, Edge Function typecheck, TypeScript, all automated tests and production build.
- [x] Cloudflare Pages production deployment `8df5fd55-bb27-4271-8060-c3b506b7ad63` succeeded for app commit `bca881d57b76c21317a2ee9cf7282bf7c71b8941`. Supabase Edge Functions are ACTIVE: `create-sdk-job-poster-upload` v2 and `review-sdk-job-poster` v5. The live migration ledger records version `20261130073413`.
- [ ] Owner manual end-to-end acceptance is pending. Do not use a real/live job for testing; use a designated test Owner/business/job only. Confirm upload, private Admin preview, approval and public image retrieval, rejection cleanup, and that poster approval does not itself publish the job.
- [ ] No existing Supabase Storage object has been migrated or deleted. Existing legacy poster paths remain supported.
- [x] Added an Owner-side retry control on pending-review job cards when no pending/approved poster is attached. This covers initial poster upload after submitting without one and re-upload after Admin rejection; server-side ownership and status checks remain authoritative.

### Phase D2 final release verification — 30 November 2026

- [x] Added Owner card-level **Upload / replace poster** control for pending-review jobs without an attached poster, so first-time and post-rejection uploads are available without editing unrelated job fields.
- [x] Final source commit: `345c3378966be792088493a24be09518e9f8d9d9`.
- [x] GitHub CI run `46375416147` passed both jobs: Pages syntax checks, Supabase Edge Function typecheck, TypeScript, automated tests and production build.
- [x] Cloudflare Pages production deployment `3178fb64-a678-44d4-b5bd-b5ec4802b0ab` completed build and deploy successfully for the exact final commit; canonical alias is `https://hellosadiqabad.com`.
- [x] Supabase live state rechecked: migration `20261130073413` present; `create-sdk-job-poster-upload` ACTIVE v2 and `review-sdk-job-poster` ACTIVE v5, both with JWT verification enabled.
- [ ] Owner end-to-end manual acceptance remains pending. No R2 SDK Job poster has yet been manually uploaded/reviewed in production.


## Phase D2 — Owner manual feedback (30 November 2026)

- [x] Owner opened the approved SDK Jobs poster's direct `media.hellosadiqabad.com` URL and confirmed the image loaded.
- [x] Owner confirmed the same poster then displayed on the public SDK Jobs page.
- [ ] Full D2 end-to-end acceptance remains pending: the Owner has not yet confirmed every upload/private-preview/approval/rejection/job-publication scenario in the checklist above. Do not mark the whole D2 lifecycle accepted based only on the public image-display check.

## Phase D3 — Public Add Business logo/cover R2 lifecycle (30 November 2026)

- [x] Public Add Business now uses the existing mandatory WebP compression flow and blocks upload unless the processed image is strictly smaller than the original.
- [x] `create-business-media-upload` preserves its existing session/IP rate limits and upload validation, while issuing five-minute single-use R2 private-upload and scoped cleanup capabilities for the public submission mode. The legacy signed-upload response remains available for already-open legacy clients; the new form uses R2 and does not silently fall back.
- [x] `submit-suggestion` validates the session-bound R2 object through a one-time private-inspection capability, verifies actual object size and content type against the submitted metadata, and records the existing `business_media_assets` row with `bucket_id=sadiqabad-media-private`. Legacy Supabase pending paths remain accepted.
- [x] Admin Business Field Approval now obtains a one-time private-read capability for R2 assets, retrieves a no-store private response and displays it using a browser blob URL. Legacy Supabase previews remain available.
- [x] `review-business-media` preserves existing Admin/staff authorization, business/plan eligibility, gallery publication RPC and moderation states. R2 approval re-reads and validates byte count, MIME and image signature before private-to-public promotion; public copy is rolled back if URL validation or business update fails. Successful publication and rejection both attempt scoped private cleanup.
- [x] Failed public submissions can clean session-bound R2 uploads using per-object delete capabilities. Admin deletion of an unapproved submission now snapshots its media bucket/path references before the existing protected deletion RPC, then cleans legacy and R2 private objects separately.
- [x] Owner-change/gallery uploads that are outside this Public Add Business slice retain their existing Supabase Storage path. No shared Owner gallery workflow was switched.
- [x] No database migration, table/column change, RLS change, Auth change, existing media migration or existing object deletion was made.
- [x] Supabase Edge Functions deployed ACTIVE: `create-business-media-upload` v5 (verify_jwt=false), `submit-suggestion` v15 (true), `cleanup-business-media-upload` v6 (false), `review-business-media` v10 (false), and `delete-business-submission` v2 (true).
- [x] Cloudflare Pages deployment `6d77a502-ad2b-42b2-b99c-aa0c40652b60` completed build and deploy successfully for app commit `01692263d8fd125e5b69ef8283451f943ae627df`; canonical alias `https://hellosadiqabad.com`.
- [ ] GitHub Actions combined-status lookup returned no status entries for the latest app commit; do not claim GitHub CI passed. Cloudflare Pages build/deploy succeeded and the five Supabase Edge Function deployments returned ACTIVE.
- [x] Owner explicitly confirmed all nine designated-test Public Add Business checks passed, including private preview, approval/publication, rejection privacy and unapproved-request deletion cleanup.
- [x] Owner completed the full R2 Public Add Business media lifecycle on the designated test submission; no customer business was used for the acceptance test.

### Phase D3 manual acceptance — Owner-confirmed complete

1. Use only a designated test Owner/test submission. Submit a new business with a logo and cover image; confirm the upload succeeds and the submission stays private/pending.
2. Admin → Business Field Approval → open the same test submission; confirm both R2 private previews load.
3. Approve the business fields and images using the existing review process. Once the business becomes eligible for publication, confirm the approved logo/cover use `https://media.hellosadiqabad.com/businesses/...` and appear on the public business profile.
4. Use a separate disposable test submission and reject its image; confirm it never appears publicly and cleanup does not affect any other media.
5. Use the Admin delete-request action on a separate unapproved disposable test submission; confirm its pending R2 objects are cleaned up and the protected deletion workflow still behaves as before.
6. Confirm the public submission form still validates required fields, rate limits, owner registration and its success/error messages.
7. If no designated test Owner/test business is available, stop before creating any test record and tell the assistant; do not use a real business.


## Public Add Business submission error fix — 30 November 2026

- [x] Production Supabase logs identified the failure: create-business-media-upload returned 503 after the upload capability insert succeeded. Cleanup-capability metadata referenced block-scoped sessionKey outside its scope, throwing a ReferenceError before the second capability could be issued.
- [x] Corrected cleanup metadata to use the already-scoped submissionSessionHash; upload and cleanup capabilities now share the same hashed session binding.
- [x] Rotated only the public business-media IP/session rate-limit key namespace (v2) so failed internal attempts from this bug do not consume the user's retry allowance. Original limits remain unchanged: 8 uploads/IP/hour and 4 uploads/session/hour. Owner-change rate limiting is untouched.
- [x] Added a regression test for the out-of-scope cleanup-session reference and retained IP/session rate limits; GitHub Actions CI run 46433002049 passed both Edge Function typecheck and build/test jobs, including TypeScript, automated tests and production build.
- [x] Committed directly to main as d1b934f5b16430ae206ff20452656b3df1ce93af. Cloudflare Pages production deployment 9feead88-e1a5-4e13-b5f2-9a2d30b69e36 completed build/deploy successfully for this exact commit; canonical alias is https://hellosadiqabad.com.
- [x] Deployed create-business-media-upload Edge Function v6 (ACTIVE, verify_jwt=false) with the corrected capability metadata.
- [ ] Owner retry/manual acceptance pending. User should reload /add-business to obtain a fresh upload session, then retry with a designated test submission only.
- [ ] The failed requests did not create business submissions or uploaded R2 objects: logs show capability-row inserts and no /api/media/upload calls for this failed attempt. Existing data was not deleted or modified.


## Phase D4 — Owner business image-change R2 lifecycle (30 November 2026)

- [x] Owner manually confirmed the complete Public Add Business R2 acceptance checklist passed, including private preview, approval/publication, rejection privacy and deletion cleanup. This is the prerequisite for the next Owner upload workflow.
- [x] Move new Owner logo, cover and gallery uploads from Supabase Storage to the existing private R2 bucket. Keep the existing WebP compression requirement and 5 MB limit.
- [x] Preserve active Owner, own published business, cover-plan eligibility, gallery limits, two combined logo/cover changes per Pakistan calendar month, IP/Owner rate limits and all Admin review states.
- [x] Issue separate five-minute single-use private upload and cleanup capabilities only after the existing server-side authorization checks. The browser receives no R2 credentials and must not fall back to Supabase Storage.
- [x] Store the R2 bucket identifier and object key in the existing business_media_assets row only after the private upload succeeds and its consumed capability matches the authenticated Owner, business, field, MIME and exact byte count.
- [x] Keep Admin private preview, approval promotion, rejection cleanup and Owner gallery-removal approval on the existing review lifecycle; preserve old Supabase-backed assets and legacy Owner clients.
- [x] Owner confirmed all remaining Phase D4 manual scenarios passed: rejected Gallery media stayed private, approved Gallery removal completed through Admin approval, combined monthly Logo/Cover allowance and Gallery plan cap behaved correctly, and pre-existing legacy Supabase images remained visible. Full Phase D4 lifecycle is Owner-accepted (30 November 2026).

- Implementation checkpoint (30 November 2026): GitHub main commit 06287fb11cc31d6b7b87281db832a1d6b892d814; CI run 46437598113 passed Edge Function typecheck, TypeScript, automated tests and production build. Cloudflare Pages deployment a2205aaf-46d9-4a74-896c-6ca2ff2c214b completed successfully on the canonical site. Supabase create-business-media-upload is ACTIVE v7 and cleanup-business-media-upload is ACTIVE v8 (verify_jwt=false as before).
- Database migration is applied. Supabase migration ledger recorded two identical idempotent owner_business_media_r2 applications (versions 20261130141741 and 20261130141801) after the first tool batch returned an error despite its migration call succeeding; no business rows, Storage objects, R2 objects or user data were changed by either migration.
- Cleanup capabilities are checked server-side against their SHA-256 token hash, exact object key, operation, bucket scope, Owner/business or submission session, workflow, and unconsumed/expiry state before the R2 delete operation.


## Phase D4 — public image display defect follow-up (30 November 2026)

- Owner completed the initial upload, Admin private-preview and approval steps for the designated test business, but reported that the public Logo, Cover and Gallery images were not displaying.
- Read-only production inspection confirmed that the approved Owner Logo and Gallery URLs in `businesses` exactly match objects present in `sadiqabad-media-public`; both objects have `image/webp` content type. The R2 custom domain reports ownership and SSL active.
- Source-level cause identified in the deployed source: `public/sw.js` fetches public R2 images inside the Service Worker, but the CSP served to the Service Worker omitted `https://media.hellosadiqabad.com` from `connect-src`. The `img-src` directive already allowed HTTPS images; the worker's own `fetch()` was the missing permission.
- Fix: allow only the exact public media hostname in CSP `connect-src`; do not broaden it to all HTTPS hosts. Add regression coverage for this CSP requirement.
- Fix: Owner Portal Gallery History previously generated a Supabase public URL for every approved gallery asset. It now selects `bucket_id` and uses the R2 public URL only for `sadiqabad-media-private`, retaining the existing Supabase URL for legacy assets.
- Production record inspection found the business cover asset remains `approved_pending_promotion` and has no Owner image-change request row. Its private R2 object still exists; it is not yet a public cover. After the display fix is released, Admin should retry approval for this pending cover through the existing review workflow if the business is eligible. Do not change its status or object directly.
- [x] Regression tests cover R2-vs-legacy Owner Gallery URL selection and the exact Service Worker CSP host allow-list.
- [x] GitHub CI run `46441230587` passed both `build` and `edge-functions` jobs (TypeScript, automated tests and production build).
- [x] Cloudflare Pages deployment `a2f29eaa-f338-4796-a85b-2521e2073a74` succeeded for exact source commit `4bd786f605493d3049e2c8239f75e8cece3a899c`; the subsequent documentation-only commit deployment also succeeded for `e38e20a46570bfa56d14a3af4e582300695a8eda`, with canonical alias `https://hellosadiqabad.com`.
- [x] Owner retested the public Logo, Cover and Gallery display after the exact CSP/Gallery-history fix; targeted display acceptance passed.


### Phase D4 public image display fix — Owner retest confirmed (30 November 2026)

- [x] Owner closed/reopened the site and confirmed public Logo and Gallery render after the CSP fix.
- [x] Owner confirmed Owner Portal → Edit Listing → Preview → Manage photo gallery → Gallery History thumbnail renders correctly for the R2 asset.
- [x] Owner retried the existing pending Cover approval through Admin Business Field Approval and confirmed the public Cover renders; no duplicate upload was needed.
- [x] Owner explicitly confirmed all six steps in the public-image-fix retest checklist passed. This closes the display-defect follow-up acceptance.
- [x] Owner subsequently confirmed rejection privacy, approved Gallery removal, combined monthly Logo/Cover allowance, Gallery plan-cap enforcement and legacy Supabase image visibility. Full D4 lifecycle is Owner-accepted; D5 was then authorized and completed.
- Next workflow inventory (read-only): Admin Business Editor logo/cover uploads still use `src/lib/businessMedia.ts` → Supabase Storage; Government Jobs and Government Schemes poster uploads and authority-profile image upload also remain on Supabase Storage. The first candidate after D4 acceptance is Admin Business Editor media because it is the remaining business-logo/cover management path; inspect its direct-save/delete semantics before implementation. No changes to these workflows are authorized by this inventory.


## Phase D5 — Admin Business Editor Logo/Cover R2 lifecycle (30 November 2026)

**Approved next workflow:** migrate only the Admin → Businesses → Edit → Logo/Cover direct-upload path. The separate Admin Gallery uploader and all other media workflows remain outside this slice.

### Existing behavior and safeguards
- Admin Business Editor uploads use `src/lib/businessMedia.ts` and the public Supabase Storage bucket `Hello Sadiqabad`.
- Logo and Cover uploads are compressed to WebP before upload; the processed image must be smaller than the original. Keep existing dimensions, quality and 8 MB compressed-output limit.
- Uploads are public immediately, matching the current Admin direct-edit behavior; the business URL is saved only when the Admin saves the business form.
- Cancelled/unsaved new uploads are cleaned up. Replaced/removed old objects are deleted only after the business record save succeeds.
- Existing Supabase URLs, externally hosted HTTPS URLs, and Owner-managed R2 URLs outside the `business-media/` namespace must remain untouched.
- Existing Admin gallery uploads continue through their separate `AdminImageUpload` workflow and are not migrated in this phase.

### D5 checklist
- [x] Re-read canonical rules, current handoff, roadmap, active R2 plan and the Admin Business Editor/helper/permission/media API sources.
- [x] Verify Phase D4 complete Owner acceptance before starting D5.
- [x] Confirm Cloudflare R2 buckets, Pages production project, current `main` head, latest CI and matching production deployment.
- [x] Define the narrow scope: Admin Business Editor Logo/Cover only; no schema, RLS, Auth, business data or existing media migration.
- [x] Add a dedicated Admin capability issuer that uses the canonical `my_permissions()` result and allows only active Super Admin or staff with `business.create` / `business.publish`.
- [x] Issue five-minute, single-use capabilities for exact public-bucket upload and exact `business-media/` object deletion; keep R2 credentials out of the browser.
- [x] Switch new Admin Editor Logo/Cover uploads to `/api/media/upload`; keep mandatory WebP compression and strictly-smaller-than-original enforcement.
- [x] Preserve legacy Supabase Storage object recognition/deletion and all external/Owner-managed URLs.
- [x] Clean up newly uploaded R2 objects when the Admin cancels; delete old objects only after the business record save succeeds.
- [x] Add regression tests for R2 public upload/delete, legacy URL compatibility and protected Owner/external URL namespaces.
- [x] Run TypeScript, automated tests, production build, Edge Function checks and GitHub CI; run `46448721366` passed both `build` and `edge-functions`.
- [x] Deploy the new Supabase Edge Function and verify its ACTIVE version; verify the exact Cloudflare Pages deployment for the same GitHub commit.
- [x] Owner manual acceptance: Owner confirmed all requested D5 production checks passed. The temporary upload URLs were not recorded, so independent server-side inspection of the cancelled objects' deletion is not available; retain this as a separate verification limitation.
- [x] D5 Owner manual acceptance was confirmed on 1 December 2026. Do not treat the missing temporary URLs as proof of server-side cleanup; no broad R2 listing or deletion was performed.

### D5 implementation checkpoint
- Initial implementation commit `49dae79110a2bf794fe3fa7102daf64570cffd75` added the Admin capability issuer, R2 upload/delete client path, Admin Editor integration, regression tests and documentation.
- Initial GitHub CI run `46445957715` failed during Vite build because the shared helper rewrite omitted the existing `getApprovedBusinessMediaUrl` export consumed by Owner Listing Editor. This was an existing compatibility regression, not an R2/runtime issue.
- Cloudflare Pages deployment `e85dfde1-7461-40f1-b079-a552cd96bb58` failed at build for the same missing export; no new deployment reached production. The last successful production remains commit `f8e0af5e2711c4f283ff80285af9120af2f56e22`.
- Restoring the existing export is the narrow fix. Re-run CI/build and verify the exact Pages deployment before any manual test. No Supabase migration, RLS change, existing object deletion or production business-data mutation has been made.

### D5 CI compatibility follow-up — 30 November 2026
- Commit `e199d67270b16e18e3b0fe98df6a69e405ca7e48` restored the shared Owner Portal `getApprovedBusinessMediaUrl` export. TypeScript check, Edge Function type-check and production build passed; Cloudflare Pages deployment `a8202f75-0837-4cff-949a-57106cc36664` succeeded for this exact commit.
- GitHub CI run `46446387442` still failed because one new R2 URL-parser unit test returned `null` for a valid `media.hellosadiqabad.com/business-media/...` URL (197/198 tests passed). This is a test-discovered parser compatibility defect and is being fixed by checking the exact CDN hostname and rejecting non-default ports before validating the strict object-key pattern.
- New Supabase Edge Function has not yet been deployed. Do not run Owner manual acceptance until CI is green, the Edge Function is ACTIVE, and production behavior is verified.
- Commit `4873fe70c9cf57eca6c246ae392bd2bfd9a2af81` tightened the R2 host check. Source review found the leading-slash removal was over-escaped in that parser; the next commit uses `pathname.slice(1)` so the strict object-key regex receives the exact key. Await CI and Pages verification for this follow-up.
- Commit `00717da0bc7b04d254cb22cf8c91bf34f3c67197` changed the parser to strip the URL's leading slash using `pathname.slice(1)`, but CI still reports the same single parser test failure (197/198). The next diagnostic adds explicit hostname, port, path and key-pattern assertions to isolate the failing condition. No new Edge Function deployment or manual acceptance yet.
- The first diagnostic commit `f013dd9ed8f13387694fac2212cb5e2792398b57` also over-escaped its own test regex; the next commit corrects that diagnostic assertion to match slash-separated URL path segments. The hostname, port and decoded-path assertions remain in place.
- The diagnostic assertion itself did not parse under TypeScript because its regular-expression literal was escaped incorrectly. The next commit replaces that assertion with an exact decoded-path equality check; the hostname and port checks are retained.
- Direct diagnostic checks confirmed the CDN hostname, default port and decoded path were correct, but the helper's strict combined key regex still rejected the valid path. Replaced the combined regex with explicit namespace/UUID/filename-segment validation and an exact canonical R2 URL prefix check. CI must confirm the fix.

### D5 implementation and deployment verified — 30 November 2026

**Current code commit:** `3b30d5a5090e78806ed54b0be2ffab1758d4b041`

**Automated verification**
- GitHub CI run `46448721366`: SUCCESS; `build` and `edge-functions` jobs both passed.
- TypeScript type check: passed.
- Supabase Edge Function type-check: passed.
- Automated test suites: 198 tests passed, 0 failed; secondary suite 36 tests passed, 0 failed.
- `npm audit`: 0 vulnerabilities.
- Production Vite build: passed.

**Deployment verification**
- Cloudflare Pages production deployment: `f278b40c-6ce8-4b25-ab2e-6f8337d43cc7`, SUCCESS for exact commit `3b30d5a`, canonical alias `https://hellosadiqabad.com`.
- Supabase Edge Function `create-admin-business-media-upload`: ACTIVE version 1, `verify_jwt=true`, function ID `19820e1a-0905-4226-82ba-8ed5f3e5f8bb`.
- The function reuses `public.my_permissions()`; verified DB contract returns `role`, `is_active` and `permissions`. It permits only active Super Admin or Staff with `business.create` / `business.publish`.
- No Supabase migration, RLS/Auth change, business data mutation, existing object migration or object deletion was made. No test media was uploaded by implementation.

**Owner manual acceptance — still pending**
Use only the designated test business, never a customer business:
1. Super Admin login → Admin → Businesses → select the designated test business → Edit.
2. Record the current Logo and Cover URLs for comparison. Upload a JPG/PNG Logo and confirm it is compressed to WebP and the resulting URL starts with `https://media.hellosadiqabad.com/business-media/`.
3. Upload a Cover and confirm the same R2 CDN URL pattern and preview.
4. Click Cancel without saving. Reopen the test business and confirm its original Logo/Cover remain. Copy the two temporary R2 URLs and send them to ChatGPT so the cleanup capability/operation can be checked server-side; do not fail the test solely because the CDN may briefly serve a cached copy.
5. Reopen the test business, upload Logo and Cover again, then Save. Confirm the business form saves and the public business profile displays both new images.
6. If the test business has prior legacy Supabase images, confirm they display before replacement and that unrelated legacy images remain intact. Do not use a real business to create a legacy test.
7. Confirm the Admin Gallery tab/workflow remains unchanged; it is deliberately outside D5.

Do not mark D5 Owner-accepted until the Owner confirms these production checks passed.

## Public Add Business image promotion fix and Owner Photo Gallery page — 30 November 2026

### Confirmed Free-plan cover entitlement
- [x] Production plan inspection confirmed Free had `features.cover=false`, while Basic/Premium had cover enabled. This caused approved Free-plan Cover media to remain private in `approved_pending_promotion` even though the business/Owner activation could complete.
- [x] Owner requirement: Cover Image is included in Free, Basic and Premium. Free Gallery remains excluded; existing gallery limits remain Free 0, Basic 5, Premium 15.
- [x] Applied additive live migration `20261130174210_free_plan_cover_image_entitlement`; verified `plans.free.features.cover=true` and `features.gallery` remains false. Repository migration file records the same update. No existing business, Owner, Auth or media object was modified.

### Public Add Business media-review reliability
- [x] Admin Select All now includes both `pending_review` and previously approved `approved_pending_promotion` assets, so deferred media can be retried without re-uploading.
- [x] If media promotion was deferred because the business was not yet public, the Admin review flow retries that already-approved media immediately after successful direct Owner activation/publication.
- [x] Admin/Owner messages now describe Cover as included in all three plans.
- [x] Existing published R2 Logo URL from the designated test business returned HTTP 200 with `Content-Type: image/webp`. Browser Rendering now confirms the designated test business profile loads and shows its Logo image; its Cover remains pending promotion.
- [x] Browser Rendering of the designated Add Business test profile now loads successfully and shows its Logo image. Its Cover URL remains null because the already-approved Cover asset is still awaiting promotion; Owner normal-browser confirmation of the final Cover display remains pending.

### Dedicated Owner Photo Gallery page
- [x] Added Owner Portal → Photo Gallery at `/owner/gallery`, with navigation and Dashboard shortcut.
- [x] The standalone page reuses the same gallery manager as Edit Listing; it does not create a parallel upload or Admin approval queue.
- [x] Shows public gallery photos, private/pending/rejected history, and Admin decision status; supports private R2 upload requests and Admin-approved removal requests.
- [x] Keeps mandatory smaller-than-original WebP compression, 5 MB upload ceiling, short-lived single-use R2 capabilities, Owner/business authorization, existing gallery plan caps and legacy public image rendering.
- [x] GitHub CI run `46478755760` passed both `build` and `edge-functions`; public-form smoke run `46478755786` passed.
- [x] Cloudflare Pages deployment `7f4ccf61-e929-4fc1-8dda-cd9cdb7d888b` is active for functional code commit `24370979176a773b83a61e1fdf69ac7b8c61ce5e`; the later migration-filename alignment commit `ddb8609097efe7cdd522efa2e53f1b0fe847da29` also has active deployment `369f1ca5-00de-4865-a72c-acd8621b06a7`.
- [ ] Owner manual acceptance of the Free-plan Cover flow and dedicated Photo Gallery page remains pending. Do not mark this follow-up accepted until the Owner confirms the numbered production tests.

### R2 migration status after D5
- Phase C infrastructure and capability API: complete and Owner-accepted.
- Phase D2 SDK Jobs poster: implemented/deployed; direct poster URL and public-card display confirmed, but full upload/private-preview/approval/rejection/job-publication manual acceptance remains pending.
- Phase D3 Public Add Business: fully Owner-accepted.
- Phase D4 Owner Logo/Cover/Gallery: fully Owner-accepted, including display, rejection, removal, limits and legacy images.
- Phase D5 Admin Business Editor Logo/Cover: implemented, CI-passed and deployed; Owner manual acceptance remains pending.
- After D5 acceptance, remaining distinct Supabase upload workflows to assess/migrate one at a time are Admin Gallery/site-media uploads, Government Jobs posters, Government Schemes posters and Authority profile images. Do not start the next workflow until D5 manual acceptance is confirmed.

### Existing approved Cover promotion queue — verified 30 November
- Production aggregation shows two approved Cover assets remain in `approved_pending_promotion`, both linked to published public submissions: one Free plan and one Basic plan.
- The new Admin review flow preselects these assets when their existing submission is opened. Admin should click Save Approval to retry promotion; do not upload duplicates. Owner confirmation is still needed that both become public and their business Cover URLs are populated.


## SDK Jobs public poster display hardening — 1 December 2026

- [x] Read-only production query confirmed the currently published SDK Job has an approved public R2 poster URL under media.hellosadiqabad.com/sdk-jobs/; no database row or media object was changed.
- [x] Cloudflare Browser Run checked both /sdk-jobs and the published job detail page. The poster loaded in both places with HTTP 200, Content-Type: image/webp, natural dimensions 1024 × 1024 and no failed media requests. The reported missing-image issue was not reproducible in this clean production browser session.
- [x] Hardened src/pages/SdkJobs.tsx with a local SdkJobPoster component. Missing URLs and failed image loads now render an accessible poster placeholder instead of the browser's broken-image icon; both listing cards and detail pages use the component.
- [x] Added scripts/sdk-jobs-image-fallback.test.mjs and included it in npm test.
- [x] GitHub CI run 46494984183 passed both edge-functions and build jobs, including TypeScript, automated tests and production build. Cloudflare Pages deployment 36a2550b-02b7-43c5-8064-dd2279a3418b succeeded for exact main commit 9fba83c3136fb9cb35b15d66486391ebcb5181c0 and is active on https://hellosadiqabad.com.
- [x] Owner manually confirmed the SDK Jobs public listing and detail-page poster checks passed on their device after deployment. This closes only the display-hardening recheck; full R2 D2 upload/private-preview/approval/rejection/publication acceptance remains separate and pending.
- [ ] Full Phase D2 upload → private preview → approval → public promotion → rejection cleanup → publication manual acceptance remains pending; this display hardening does not close that lifecycle gate.


## Phase D6 — Admin Gallery / shared Admin site-media R2 upload migration (1 December 2026)

**Scope:** Replace the shared `AdminImageUpload` upload destination for the existing `site-media/{adminUserId}/{purpose}/...` workflow. This covers the existing Admin call sites for directory images, homepage banner, profile photos, News cover/additional images, sponsored campaign banners, business gallery images and payment-method icons. It does not migrate existing objects or change their database URLs.

### Read-only audit findings
- The existing shared uploader was `src/lib/adminMedia.ts` → public Supabase Storage bucket `Hello Sadiqabad`, with keys under `site-media/{adminUserId}/{purpose}/{uuid}.webp`.
- Live read-only aggregate at the start of D6: 58 site-media objects, approximately 4,217,898 stored bytes. Purpose counts: directory 47, profile 5, payment 3, campaign 1, news 1 and gallery 1. These objects remain in Supabase Storage and were not copied, edited or deleted.
- Existing browser compression accepts JPG/PNG/WebP/AVIF originals up to 15 MiB, resizes/re-encodes to WebP, requires the compressed result to be smaller than the original, and caps the compressed output at 8 MiB. These limits and purpose-specific dimensions/quality are preserved.
- The existing `site_media_admin_insert` Storage policy is limited to authenticated Admin uploads in the caller's own UID folder. Its current permission union is `settings.manage`, `business.create`, `business.publish`, `ads.review` and `announcements.manage`, plus Super Admin. The new capability issuer checks active Super Admin or active Staff using the canonical `my_permissions()` result and preserves this same effective permission boundary. No Storage policy or RLS change was made.
- The public bucket has public read; there is no dedicated `site-media` Storage DELETE policy. The old shared uploader did not have a generic delete lifecycle. D6 therefore does not bulk-delete old or replaced objects and does not claim automatic cleanup when a form is later cancelled. A short-lived exact-object cleanup capability is used only if the upload transport/response itself fails, before a URL is handed to the caller. Callback errors are not used as a deletion signal because a database save may have succeeded before a later refresh failed.
- The Service Worker already recognizes the exact public R2 media host for normal public image caching. The offline-download helper and same-origin `/image` proxy previously did not accept R2 URLs; both now route exact public R2 URLs through the same-origin proxy while retaining legacy Supabase and Google image support.

### Implementation
- [x] Added shared Admin media purpose/key validation and regression tests.
- [x] Added `create-admin-site-media-upload`, which checks the JWT, active Admin status, canonical permissions and rate limits; issues five-minute, single-use public upload and exact-object cleanup capabilities for `site-media/{adminUid}/{purpose}/{uuid}.webp`.
- [x] Deployed `create-admin-site-media-upload` to the existing Supabase project. It is ACTIVE version 1 with `verify_jwt=true`.
- [x] Switched `uploadAdminImage` to the existing same-origin `/api/media/upload` Pages Function and public R2 bucket. No R2 credentials or service-role key reach the browser.
- [x] Preserved all existing AdminImageUpload call sites and callback signatures; external HTTPS URL entry and legacy Supabase URLs remain supported.
- [x] Added exact-host R2 support to the same-origin image proxy and offline-download helper. Lookalike hosts, credential-bearing URLs and custom ports are rejected. Existing Service Worker R2 handling remains unchanged.
- [x] No database migration, RLS/Storage policy change, Auth change, legacy object copy, existing object deletion or business/content record mutation was performed.
- [x] Final GitHub CI run `46498003976` passed for main commit `be13291001329fbe063fd74b0659cc486f927336`: TypeScript typecheck, all automated tests, production build and Supabase Edge Function typecheck succeeded.
- [x] Cloudflare Pages deployment `baab5ee1-145a-4ff4-b289-8748d75ac9c3` succeeded for exact main commit `be13291001329fbe063fd74b0659cc486f927336`; canonical alias `https://hellosadiqabad.com` is active.
- [ ] Owner manual acceptance: use only the designated test business for Admin Business Gallery upload, verify WebP/R2 URL, save and public display; confirm existing legacy Supabase images still display and the other Admin image settings remain usable. Do not use a customer business or replace a live homepage/payment/profile image with test media.

### D6 manual test — pending
1. Super Admin login at `https://hellosadiqabad.com`.
2. Open **Admin → Businesses → designated test business → Edit** and find the Gallery images section.
3. Upload a JPG/PNG gallery photo. Confirm the upload succeeds, preview appears, and the generated URL starts with `https://media.hellosadiqabad.com/site-media/` and contains the `/gallery/` purpose folder.
4. Save the test business and open its public profile. Confirm the new Gallery image renders.
5. Confirm existing legacy Supabase-hosted business/gallery images still render. Do not remove or replace legacy objects during this test.
6. Open the other Admin image-upload screens and confirm their existing images/URL fields still load; do not upload a test image into live homepage, payment, authority or public campaign placements.
7. Report any failure with the Admin screen and step number. Do not share credentials or tokens.

**Next workflow after D6 acceptance:** Government Jobs poster uploads, then Government Schemes poster uploads, then Authority profile images—one complete workflow at a time. Full D2 SDK Jobs lifecycle acceptance remains a separate outstanding item.


## Phase D6 — Owner manual acceptance confirmed (1 December 2026)

- [x] Owner explicitly confirmed all D6 Admin Gallery/shared site-media manual tests passed. This includes the designated test business Gallery R2 upload, WebP compression, save/public display, legacy Supabase image compatibility and the other Admin upload screens' existing content/URL loading.
- [x] D6 Owner manual acceptance is closed. The earlier scope limitation remains: no bulk migration/deletion of the 58 legacy site-media objects and no automatic deletion when a deferred Admin form is later cancelled. This is intentional compatibility behavior, not a verified cleanup claim.

## Phase D7 — Government Jobs poster R2 upload migration (1 December 2026)

**Scope:** Move only new Admin Government Jobs poster uploads from Supabase Storage to the existing public R2 bucket. Keep the existing government_jobs.image_url field, Admin editor, dedicated government_jobs.manage permission, publication validation, public cards/detail pages, official-source checks and all legacy Supabase poster URLs. No scheme posters or Authority profile images are included.

### Read-only audit
- [x] Confirmed the live project remains ACTIVE_HEALTHY and migration 20261120152313_government_jobs_optional_poster_image is applied.
- [x] Confirmed the existing Storage INSERT/UPDATE/DELETE policies require bucket Hello Sadiqabad, government-jobs/{auth.uid()}/... and Super Admin or government_jobs.manage. These policies are not changed in this phase.
- [x] Confirmed Admin Government Jobs currently compresses JPG/PNG/WebP/AVIF originals up to 5 MB into WebP (max dimension 1800, quality 0.82, max output 4 MB), then uploads directly to Supabase Storage. The public page uses the existing image_url value and does not require a schema change.
- [x] Confirmed R2 public upload endpoint validates capability, MIME signature and exact bytes and sets immutable one-year cache metadata. The same-origin Pages Functions and media.hellosadiqabad.com host are already deployed.

### Implementation checklist
- [x] Added and deployed dedicated create-admin-government-job-poster-upload Edge Function. JWT/user verification, active Admin status, canonical my_permissions() Super Admin/government_jobs.manage check, IP/user rate limits and exact five-minute single-use public upload/cleanup capabilities are implemented.
- [x] Preserved the existing 5 MB original and 4 MB compressed WebP limits and strictly-smaller-than-original rule.
- [x] Switched only new Government Jobs poster uploads to /api/media/upload; the client validates the exact Admin-scoped key and canonical R2 URL before linking it to image_url.
- [x] Preserved the existing image_url field, Admin draft/save/publish workflow, public display contract and legacy Supabase URLs.
- [x] Added helper unit tests, uploader static regression test and public R2 media API test for the Government Jobs object key and immutable cache metadata.
- [x] No schema migration, Storage policy/RLS change, existing poster copy/deletion, job-row mutation or change to Government Schemes/Authority uploads.
- [x] GitHub CI run 46508104546 passed TypeScript, automated tests, production build and Supabase Edge Function type-check: https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/46508104546.
- [x] Supabase Edge Function is ACTIVE v1 with verify_jwt=true. Cloudflare Pages production deployment e0e87e57-3d40-4ddf-b4e0-23de8df34bf8 succeeded for app commit bbc66c473f6ea81a436b9905b8655608a3897efb and carries https://hellosadiqabad.com alias.
- [x] Owner explicitly confirmed all D7 Government Jobs poster production manual tests passed on 1 December 2026. D7 Owner acceptance is closed.

### D7 owner manual acceptance checklist (after release)
1. Super Admin login → Admin → Government Jobs → Add Government Job (use a designated test draft; do not edit a real published job for testing).
2. Select a JPG/PNG poster under 5 MB. Confirm it uploads, shows a preview, and its URL begins https://media.hellosadiqabad.com/government-jobs/.
3. Confirm the image is WebP, the compressed output is smaller than the original, and a direct open of the URL displays the poster.
4. Save the record as Draft, refresh Admin, reopen the same draft and confirm the poster remains linked and previewed.
5. Confirm existing published Government Jobs cards/details and any legacy Supabase poster URLs still display. Do not replace or delete any existing production poster for this test.
6. Confirm a staff account without government_jobs.manage cannot access the upload permission (do not change anyone's role/permissions to run this test).
7. Report the result. Do not share credentials, JWTs or capability tokens.

**Next after D7 acceptance:** Government Schemes posters, then Authority profile images. Full SDK Jobs D2 lifecycle acceptance remains a separate outstanding item.


### D7 release verification note (1 December 2026)
- App commit: bbc66c473f6ea81a436b9905b8655608a3897efb.
- GitHub CI run: 46508104546 — success.
- Cloudflare Pages deployment: e0e87e57-3d40-4ddf-b4e0-23de8df34bf8 — all stages successful; production alias https://hellosadiqabad.com.
- Supabase Edge Function: create-admin-government-job-poster-upload, ACTIVE version 1, verify_jwt=true.
- A direct production HTTP request from the assistant runtime could not resolve hellosadiqabad.com. Therefore production upload/browser behavior is not claimed verified; Owner manual acceptance is still required.
- No Government Jobs poster has been uploaded or changed as part of this deployment. Existing Government Jobs records and Supabase Storage objects remain unchanged.

- Docs-only handoff commit: fcf67af3b6e806b5452d9ea1c7601ae346238a1c. Its GitHub CI run 46508402363 passed; Pages docs-only deployment 11855970-1515-4821-b442-a1ec5e3a1a97 succeeded and retained the canonical production alias.


**D7 lifecycle limitation retained from the existing Admin uploader:** if an R2 upload succeeds but the Admin later cancels the form or clears/replaces the image URL before saving, the successfully uploaded public object is not automatically deleted. Exact-object cleanup is attempted only when the upload transport/response itself fails, before the URL is handed back. This avoids unsafe deletion after a later save/refresh callback error and does not claim a generic deferred-form cleanup lifecycle. No new delete UI or bulk cleanup was introduced.


## Phase D8 — Government Schemes poster R2 upload migration (1 December 2026)

**Scope:** Move only new Admin Government Schemes poster uploads from Supabase Storage to the existing public R2 bucket. Preserve the existing government_schemes.image_url field, Admin draft/save/publish workflow, government_schemes.manage permission, publication/source validation, public scheme pages, and legacy Supabase URL compatibility. Do not include Authority profile images, public business media, scheme records, or bulk media migration.

### D7 acceptance
- [x] Owner explicitly confirmed all D7 Government Jobs manual tests passed: designated draft poster upload, WebP/R2 URL, save/reopen, existing public poster display and permission-boundary checks. D7 is Owner-accepted.
- [x] No existing Government Jobs record or poster was changed by this acceptance. D7's documented limitation remains: successful uploads are not auto-deleted if a form is later cancelled or the image is cleared before save; exact cleanup is limited to upload transport/response failure.

### D8 read-only audit
- [x] Current Admin uploader: src/components/admin/GovernmentSchemesManager.tsx uploadSchemeImage; direct upload destination is Supabase Storage bucket Hello Sadiqabad, key prefix government-schemes/{actorId}/{uuid}.webp.
- [x] Existing browser compression accepts JPG/PNG/WebP/AVIF originals up to 5 MB, resizes/re-encodes to WebP (max dimension 1800, quality 0.82, max output 4 MB) and the shared compressImageFile helper rejects output that is not smaller than the original.
- [x] Existing live my_permissions() exposes government_schemes.manage; active Super Admin or active Staff with this permission is the current authorization boundary. Existing table and Storage policies also use Super Admin or government_schemes.manage and require the caller's own UID folder.
- [x] Live schema audit: government_schemes.image_url is the existing poster URL field. Five scheme rows are currently published; all five have no image URL. There are zero existing government-schemes/ objects in the legacy Supabase Storage bucket. All five existing scheme rows remain unchanged.
- [x] No database schema or RLS/Storage policy change is required. Existing public scheme pages already render the stored image_url; public R2 images can use the same field.
- [x] Existing Pages /api/media/upload and /api/media/ops accept short-lived, single-use capability tokens and enforce WebP signature/size; public objects receive immutable one-year cache metadata. Reuse the shared R2 capability system.

### D8 implementation checklist
- [x] Added and deployed dedicated create-admin-government-scheme-poster-upload Edge Function. It verifies Supabase JWT/user, active Admin status and canonical my_permissions() Super Admin/government_schemes.manage; rate-limits by IP/user; issues exact five-minute single-use upload and cleanup capabilities. Verify Supabase JWT/user, active Admin status and canonical my_permissions() Super Admin/government_schemes.manage; rate-limit by IP/user; issue exact five-minute, single-use upload and exact-object cleanup capabilities.
- [x] Moved only the Admin Government Schemes poster uploader to same-origin /api/media/upload; object key is government-schemes/{adminUid}/{uuid}.webp.
- [x] Preserved 5 MB original / 4 MB compressed WebP limits, 1800px maximum dimension, quality 0.82 and strict smaller-than-original requirement.
- [x] Client verifies the exact Admin-scoped object key and canonical R2 public URL before setting the existing image_url form field.
- [x] Preserved the existing draft/save/publish and public display workflow; old Supabase URLs remain valid.
- [x] Added helper unit tests, static uploader regression test, and R2 media API test for object key and immutable cache metadata.
- [x] No schema migration, RLS/Storage policy change, existing scheme record mutation, old object copy/deletion, or Authority profile changes.
- [x] GitHub CI run 46510706608 passed TypeScript, automated tests, production build and Supabase Edge Function type-check: https://github.com/samt87804-gif/Hello-Sadiqabad/actions/runs/46510706608.
- [x] Dedicated Edge Function is ACTIVE v1 with verify_jwt=true. Cloudflare Pages deployment ca994104-1b0b-4803-a3f9-73ecd72a1cb1 succeeded for exact app commit 30b34edd053866e84f633528344573f80a9da71f and has the canonical https://hellosadiqabad.com alias.
- [x] Owner explicitly confirmed all D8 production manual tests passed: test-only Draft poster upload, WebP/R2 URL and compression, direct URL, save/reopen, five existing published scheme checks, permission boundary where available, and archiving the test Draft (1 December 2026).

### D8 owner manual acceptance checklist (after release)
**Safety:** The live audit found five published schemes and no existing Draft rows. Do not edit any of the five published schemes. Create one clearly labelled non-public test Draft using title/slug beginning TEST-ONLY-DO-NOT-PUBLISH; do not enter fabricated public programme details or publish it. After testing, change that same test record to Archived (do not delete it).

1. Super Admin login → Admin → Government Schemes → Add scheme.
2. Create the clearly labelled test Draft; keep Publication set to Draft and do not publish.
3. Select a JPG/PNG poster under 5 MB. Confirm upload succeeds and preview appears.
4. Confirm the URL begins https://media.hellosadiqabad.com/government-schemes/, contains the Admin UID folder, and ends in .webp.
5. Confirm the image is WebP and compressed output is smaller than the original; open the URL directly and confirm the poster displays.
6. Save the Draft, refresh Admin, reopen the same Draft and confirm its poster remains linked and previewed.
7. Confirm the five existing published scheme pages still load normally. The pre-migration audit found no existing scheme poster URLs, so there are no legacy scheme poster objects to compare.
8. If an existing Staff account without government_schemes.manage is available, confirm it cannot upload; do not change any user's role or permissions for this test.
9. Change the test Draft to Archived and report the result. Do not delete it.

**Next after D8 acceptance:** Authority profile images. Full SDK Jobs D2 lifecycle acceptance remains a separate outstanding item.


### D8 release verification note (1 December 2026)
- App commit: 30b34edd053866e84f633528344573f80a9da71f.
- Initial CI run 46510482870 exposed two issues (missing helper import and key-validation test failure); both were corrected in the follow-up commit. Do not treat the initial failed run as a pass.
- Final GitHub CI run 46510706608 — success; build and edge-functions jobs passed.
- Supabase Edge Function create-admin-government-scheme-poster-upload — ACTIVE version 1, verify_jwt=true.
- Cloudflare Pages deployment ca994104-1b0b-4803-a3f9-73ecd72a1cb1 — all stages successful; canonical production alias https://hellosadiqabad.com.
- No scheme poster upload or existing scheme record/object mutation was performed by the deployment. Owner later completed the designated test-Draft lifecycle and explicitly confirmed all D8 manual checks passed (1 December 2026).
- Existing successful uploads are not automatically deleted if the Admin later cancels a form or clears/replaces the image before saving. Exact-object cleanup is attempted only when the upload transport/response fails before the URL is handed to the caller; no bulk cleanup/delete UI was added.


## Site-wide image reliability repair — 1 December 2026

**Owner-reported production defect:** Government Schemes Admin poster upload reported success but the preview rendered a broken-image icon. The Owner asked that broken images be fixed consistently across the website. This is a separate reliability repair; it does not close D8 poster manual acceptance.

### Root-cause findings
- [x] The same-origin `/image` Pages Function cached SVG placeholders returned for upstream 404/invalid content and fetch timeouts. This could preserve a transient failure as a cached successful (HTTP 200) image response.
- [x] The Service Worker cached any successful response with an `image/*` content type, including the proxy's SVG placeholder.
- [x] Government Schemes Admin preview used a raw `<img>` without the shared fallback component.
- [x] Public Government Schemes, Government Jobs, News article images and the public photo lightbox also had direct image rendering paths.

### Implemented first repair slice
- [x] Image proxy no longer caches timeout, 404 or invalid-content placeholders; placeholders now carry `Cache-Control: no-store` and `X-Image-Placeholder: 1`.
- [x] Successful upstream images retain edge caching, with bounded browser/CDN freshness instead of the previous long stale cache window.
- [x] Service Worker public media cache namespace advanced to v2 and explicitly refuses to cache marked placeholders. Existing v1 cache is left untouched; v2 naturally avoids reusing stale v1 entries.
- [x] Government Schemes Admin preview, public scheme poster, Government Jobs poster, News cover/gallery and shared Lightbox now use `ImageWithFallback`.
- [x] Homepage hero/collaboration banners and header brand logo use the shared fallback. No source URLs or database records were rewritten.
- [x] Owner product/offer/payment-method images, Admin campaign/advertisement previews, Authority profile previews, Business Field Review Queue previews, Business/Moderation media previews, and Admin site-settings image previews now use the shared fallback.
- [x] Government Schemes and Government Jobs listing-card thumbnails also use the shared fallback.
- [x] Added regression assertions that upstream 404/timeouts return no-store placeholders and never write them to edge cache.

### Verification and remaining acceptance
- [x] GitHub CI run 46612781452 passed TypeScript, automated tests, production build and Edge Function type-check for final first-slice commit 3a9b92af6f0315df00aa89094cde1ad8c891ca06.
- [x] Cloudflare Pages deployment a702360a-6ddc-41dd-81ea-d588096adf5d succeeded for exact commit 3a9b92af6f0315df00aa89094cde1ad8c891ca06; canonical alias https://hellosadiqabad.com is active.
- [x] Shared ImageWithFallback now tries the original R2/Supabase public URL first and then the allowlisted same-origin /image proxy if direct delivery fails; Google-hosted images continue using the proxy-first path.
- [x] Owner confirmed the first-slice production manual checks passed across Government Schemes preview, Government Jobs, News, Home and Owner Portal image placements (1 December 2026). This accepts the first repair slice only; it does not prove every media URL or every remaining screen is healthy.
- [x] Fresh main-branch audit identified three remaining dynamic image elements outside the shared fallback: News listing cover, Admin Government Jobs poster preview and Admin SDK Jobs private poster preview. Local category SVG icons and the SDK Jobs public poster component already have appropriate static/error-handled behavior and are intentionally retained.
- [x] Migrated those three dynamic placements to ImageWithFallback; added explicit fit=contain support for poster previews so their existing layout is preserved.
- [x] Added regression tests for the three migrated placements and shared contain/cover behavior; added the test file to npm test.
- [x] GitHub CI run 46614268330 passed both build and edge-functions jobs for exact commit ab9cf5a1a316bded4a6b964e1b7d415846c1a4f6 (TypeScript, automated tests, production build and Edge Function type-check).
- [x] Cloudflare Pages deployment eab98f01-590f-4929-97c9-a29fdb8c4403 completed all stages successfully for exact commit ab9cf5a1a316bded4a6b964e1b7d415846c1a4f6; canonical alias https://hellosadiqabad.com is active.
- [x] Owner confirmed the three newly migrated placements passed production manual checks: News listing covers, Admin Government Jobs poster preview, and Admin SDK Jobs private poster preview (1 December 2026).
- [ ] Independent live R2/Supabase image-delivery, Service Worker v2 cache-upgrade and mobile/device verification remain pending; the three placement checks do not close these broader checks.
- [x] Owner confirmed D8 Government Schemes poster upload lifecycle manual acceptance passed on 1 December 2026. The designated test Draft was archived; the five pre-existing published scheme records were not edited.
- [ ] Continue checking actual R2/Supabase public media retrieval, Service Worker v2 upgrade/cache behavior and mobile/browser journeys. Do not declare all-site image reliability complete until these checks are verified.


## Phase D9 — Authority Profile photo R2 upload migration (1 December 2026)

**Scope:** Move new Admin Authority Profile photo uploads to a dedicated capability-scoped public R2 workflow under `authority-profiles/{adminUid}/{uuid}.webp`. Preserve `authority_profiles.photo_url`, public profile pages, existing Super Admin-only profile CRUD, existing Storage/RLS policies, and legacy Supabase photo URLs. No database migration, bulk copy, record rewrite, or old-object deletion is included.

### Read-only audit
- [x] Live `authority_profiles` table has RLS enabled, two profile rows and two non-empty `photo_url` values. Both current URLs are legacy Supabase Storage URLs; no current profile photo URL is R2-backed.
- [x] Existing table INSERT/UPDATE/DELETE policies require `private.is_super_admin()`; public SELECT is limited to active profiles. These policies remain unchanged.
- [x] Existing Storage policies for `authority-profiles/` in the legacy public bucket also require Super Admin. They remain unchanged.
- [x] Current Admin screen used shared AdminImageUpload purpose=profile, which wrote new photos through generic `site-media/{uid}/profile/` capabilities. A stale direct-Supabase helper existed in `src/lib/api.ts` but had no active caller.
- [x] Live legacy Storage inventory found five objects under the combined `authority-profiles/` and `site-media/*/profile/` prefixes. These objects are not deleted or bulk-migrated by D9.
- [x] No database schema, profile record, RLS policy, Storage policy, existing media object, or Auth setting needs to change for the new-upload migration.

### D9 implementation
- [x] Added dedicated `create-admin-authority-profile-photo-upload` Edge Function. It verifies JWT/user, requires an active Super Admin (not the generic Admin permission union), rate-limits by IP/user, and issues five-minute single-use upload plus exact-object cleanup capabilities.
- [x] New object key is `authority-profiles/{adminUid}/{uuid}.webp`; upload uses the existing public R2 media endpoint and immutable one-year public cache metadata.
- [x] Authority profile photo compression preserves the profile-specific 900px maximum dimension, uses WebP quality 0.86, allows up to 15 MB original / 8 MB compressed and blocks upload unless compressed output is strictly smaller.
- [x] Rewired the actual Authority Profiles Admin screen to the dedicated uploader. Existing `photo_url` field and legacy Supabase image rendering remain compatible.
- [x] Added a regression test for the UI call path, compression guard, exact R2 key, Super Admin authorization, capability cleanup, and JWT config.
- [x] No DB migration, RLS/Storage policy change, existing photo copy/delete, or existing Authority Profile row update.
- [x] GitHub CI run 46619583744 passed both build and edge-functions jobs for exact app commit 4bfe663c7f2dd25a53d163507d1c62352f041bda.
- [x] Supabase Edge Function create-admin-authority-profile-photo-upload is ACTIVE version 1 with verify_jwt=true; deployed source SHA 79ad79974b94d49dd5d03bffe1a4e786edd83990cc3f2893001042da9f101175.
- [x] Cloudflare Pages production deployment 4f800fa2-055c-4334-9411-0144df5df63d succeeded for the exact app commit; canonical alias https://hellosadiqabad.com is active.
- [ ] Authenticated production upload/browser journey and Owner manual acceptance remain pending; assistant runtime could not run an authenticated browser session.

### D9 owner manual acceptance (after release)
1. Super Admin login → Admin → Authority Profiles → Add Profile. Use a clearly labelled hidden test profile if a new record is needed; do not publish fabricated public details.
2. Upload a suitable JPG/PNG photo to that hidden test profile. Do not replace a real public profile's current photo solely for testing.
3. Confirm the URL begins `https://media.hellosadiqabad.com/authority-profiles/` and ends `.webp`.
4. Confirm compressed WebP is smaller than original, direct URL opens, and preview appears.
5. Save the hidden test profile, refresh Admin, reopen it and confirm the R2 photo remains linked.
6. Confirm existing public Authority Profile pages and their legacy Supabase photos still load.
7. Do not delete existing Supabase objects or the test profile without separate approval.

**D9 compatibility note:** Successful upload objects are not automatically deleted if the Admin later cancels the form or replaces/clears the URL before saving. Exact cleanup is attempted only for upload transport/response failure before the URL is handed to the UI. Legacy Supabase objects remain untouched.


### D9 release verification note (1 December 2026)
- App commit: 4bfe663c7f2dd25a53d163507d1c62352f041bda.
- GitHub CI run: 46619583744 — success; both build and edge-functions jobs passed, including TypeScript, automated tests, production build and Edge Function type-check.
- Supabase Edge Function: create-admin-authority-profile-photo-upload — ACTIVE version 1, verify_jwt=true.
- Cloudflare Pages deployment: 4f800fa2-055c-4334-9411-0144df5df63d — all queued, initialize, clone, build and deploy stages succeeded for the exact app commit; canonical alias https://hellosadiqabad.com.
- No live Authority Profile row, photo URL or legacy Storage object was changed by the implementation or deployment.
- Authenticated browser upload and device-level behavior remain unverified pending Owner manual acceptance.


## Phase E — Legacy Supabase media migration execution proposal (2 December 2026)

**Status: OWNER-APPROVED PLAN — preflight and secure migration tooling in progress (2 December 2026). No legacy object has been copied, no database URL has been changed, and no Supabase object has been deleted.**

### Fresh live baseline (read-only)

- Supabase organization subscription: Free.
- Owner-reported Cached Egress: 5.79 GB used against 5 GB included; 0.79 GB overage. Supabase warned that projects may be restricted from 1 January 2027 if the organization remains over quota.
- Live Storage metadata query on 2 December 2026:
  - Public bucket `Hello Sadiqabad`: 1,379 objects; 73,969,329 bytes (about 70.5 MiB).
  - Private bucket `hs-pending-business-media`: 11 objects; 814,216 bytes (about 0.78 MiB).
  - Total: 1,390 objects; 74,783,545 bytes (about 71.3 MiB).
- Cloudflare R2 buckets are present. Read-only object listing returned 19 objects in `sadiqabad-media-public` and 2 in `sadiqabad-media-private` at this checkpoint. Existing R2 objects must be detected and skipped/reconciled, never blindly overwritten.
- These are current metadata counts, not a validated migration manifest. Every object must be reconciled with database references and classified before any copy.
- The original Phase A inventory was 1,213 objects; it is superseded by this refreshed snapshot.

### Backup answer and mandatory safeguards

- Supabase Free Plan does not include automatic daily database backups. Supabase recommends that Free projects regularly create off-site logical exports with the Supabase CLI `db dump`: https://supabase.com/docs/guides/platform/backups and https://supabase.com/docs/reference/cli/supabase-db-dump.
- A PostgreSQL dump does **not** contain the binary objects stored through Supabase Storage. Storage objects require a separate manifest and byte-for-byte copy/verification.
- A full database dump is recommended as an additional safety measure, but it is not a technical prerequisite for copying image files. Before changing any URL reference, export the exact affected rows and a reversible old-URL/new-URL mapping.
- No password, service-role key, Supabase S3 secret or Cloudflare R2 secret may be pasted into chat or committed to GitHub. If a local runner is required, credentials must be entered only into local environment variables/secure secret storage.
- Do not change Auth, RLS, Storage policies, business content, ownership, plan entitlements or moderation state.
- Do not recompress legacy objects during copy. Preserve original bytes, content type and metadata; compression rules continue to apply to new uploads.
- Never copy private/pending media into the public bucket. Do not rewrite externally hosted URLs.
- Keep every original Supabase object and old database URL until migration verification is complete and the Owner separately approves any deletion proposal.

### Proposed execution stages (each stage has a stop/checkpoint)

1. **Preflight and blockers**
   - Complete D9 Authority Profile manual acceptance and outstanding D2 SDK Jobs lifecycle acceptance, or explicitly record any owner-approved exception.
   - Re-read current upload call sites and confirm no remaining production image upload path writes new objects to Supabase Storage.
   - Reconcile the refreshed object inventory with live table/column references, including business logo/cover/gallery, products, offers, ads, news, profiles, authority profiles, jobs, schemes and any other discovered references.
   - Confirm public/private bucket visibility, current R2 bindings, custom domain, and existing R2 object collision behavior.
   - Stop on any unexplained object, conflicting reference, missing private access path or unexpected source/destination count.

2. **Manifest and backup (read-only)**
   - Produce a complete paginated source-object manifest with bucket, key, byte size, MIME type, timestamps, metadata and checksum/ETag where available.
   - Produce a database-reference manifest mapping exact source URLs/paths to table, primary key, column and current value.
   - Classify every object: referenced public, referenced private, pending/moderation, orphaned/unreferenced, externally hosted or unknown.
   - Export affected database rows and old URL mapping to an Owner-controlled local/private artifact; do not commit business/owner identifiers or private paths to the public repository.
   - Provide the optional full logical database dump instructions and confirm its output exists before the first database URL update.

3. **Secure migration mechanism**
   - Preferred design: a temporary, narrowly scoped, Super Admin-authorized batched migration runner using the existing Pages R2 bindings and existing Supabase server-side authorization. Public source objects are fetched from their exact source URLs; private source objects require short-lived authenticated read authorization. No long-lived R2 S3 key is exposed to the browser.
   - If the connected infrastructure cannot securely access the source bytes, stop and use a local Node.js migration runner with credentials stored locally only. Do not silently weaken RLS or request secrets in chat.
   - Runner must support dry-run, resumable batches, retries, idempotency, per-object result logs and a hard allow-list of source buckets and destination buckets.

4. **Dry-run and pilot copy (no database changes)**
   - Dry-run the entire manifest and show counts/bytes by classification and destination.
   - Copy a small pilot batch spanning public and private categories to their matching R2 buckets.
   - Use collision-safe keys such as a dedicated legacy namespace; never overwrite an existing R2 object unless exact checksum/identity proves it is the same object.
   - Verify byte count, checksum where applicable, MIME type, cache metadata, access control and actual HTTP retrieval.
   - Confirm private objects are not publicly retrievable and public objects are retrievable from `https://media.hellosadiqabad.com`.
   - Stop for Owner review before the full copy if pilot verification is incomplete.

5. **Full resumable copy**
   - Copy all approved public objects to `sadiqabad-media-public` and all private/pending objects to `sadiqabad-media-private`.
   - Do not publish pending media, copy unknown objects into the public bucket or mutate business records during this stage.
   - Produce a final report of copied, already-present, skipped, failed and unresolved objects plus total bytes.
   - Retry only failed objects after diagnosis; preserve the manifest and per-object checksums.

6. **Reference cutover (separate approval checkpoint)**
   - Only after every corresponding R2 object is verified, prepare an exact database update manifest.
   - Update only confirmed Supabase Storage URLs; retain external URLs and already-correct R2 URLs.
   - Use a narrowly scoped server-side operation with explicit Super Admin authorization, exact table/row/column allow-list and audit results. No RLS policy weakening.
   - Keep old URLs in the rollback mapping. Test a small approved batch first, verify production pages, then continue in batches.
   - Rollback means restoring the exact old Supabase URLs from the mapping; original Supabase files remain available.

7. **Production verification and monitoring**
   - Test representative published business logo/cover/gallery images, product/offer/news/ad images, authority profiles and public service images.
   - Test private pending previews and SDK Jobs moderation paths without making private media public.
   - Verify direct media URLs, Cloudflare cache headers/cache hits, Service Worker v2, mobile layout and legacy URL fallback.
   - Monitor Supabase Cached Egress after URL cutover; historical overage is not retroactively reversed by migration.
   - Keep legacy Supabase objects and the rollback manifest intact. Any later deletion requires a separate explicit approval, backup/recovery explanation and fresh inventory.

### Execution ownership and feasibility

- The assistant can inspect Supabase metadata, prepare code/docs, inspect Cloudflare R2 and deploy approved narrowly scoped tooling through connected integrations.
- The currently connected Supabase tools expose SQL/project metadata but do not provide a direct Storage binary download operation. Therefore, actual byte transfer must first be proven through the proposed server-side R2-bound runner; otherwise the local runner fallback is required. Do not claim assistant-executed copying until object bytes have actually been transferred and verified.
- No migration runner, manifest, copy, database URL cutover or deletion has been started in this planning-only checkpoint.

### Owner approval record

- Owner explicitly approved the staged Phase E plan and authorized Preflight plus secure migration tooling on 2 December 2026.
- This approval does **not** authorize any legacy object copy/pilot, database URL cutover, or deletion. Each remains a separate checkpoint requiring a fresh explicit Owner approval.
- D9 Authority Profile manual acceptance and full D2 SDK Jobs lifecycle manual acceptance remain outstanding pre-copy gates. Do not create test data in real customer/business records.


## Phase E preflight and secure tooling checkpoint — 2 December 2026

**Current status:** Secure single-object migration endpoint and dry-run-first CLI are implemented. A complete read-only source/R2 inventory and database-reference manifest has been backed up to the private R2 bucket. No legacy media object bytes have been copied.

### Refreshed Storage inventory and file safety

- Public source bucket `Hello Sadiqabad`: 1,379 objects / 73,969,329 bytes.
  - 1,368 WebP, 6 JPEG and 5 PNG objects.
  - Largest object: 2,497,041 bytes.
- Private source bucket `hs-pending-business-media`: 11 objects / 814,216 bytes.
  - All 11 are WebP.
  - Largest object: 340,254 bytes.
- All 1,390 current source objects have supported image MIME metadata; none exceeds the 10 MiB runner cap; no unsafe object names were found. These checks do not replace the later byte-signature and checksum verification.
- R2 inventory snapshot (2 December 2026) contains 21 public objects and 2 private objects. The two private R2 objects exactly match the two `business_media_assets` rows in `approved_pending_promotion`. Ten `approved_published` and one `unpublished` historical asset rows retain old private-path values but do not match the current private R2 listing; they are not additional live source objects. Preserve this distinction in the final reference manifest.
- `business_media_assets` currently has 14 rows: one legacy-private row and 13 R2-private historical/current rows. Its bucket/path fields are workflow history, not a direct list of files to copy.

### Database reference sweep (read-only)

- Current Supabase Storage URL references were found in business logo/cover/gallery fields, ads, Authority Profiles, News articles and Owner public-profile photo fields. View rows can duplicate their base-table references; do not add those counts as unique objects.
- Current R2 references already exist for business logos/covers, Government Jobs/Schemes posters and SDK Jobs approved posters. They must be preserved and not recopied from legacy buckets.
- Products/offers and several other candidate fields were checked; no legacy Supabase Storage URL was found in those queried columns at this checkpoint.
- The exact database-reference manifest now includes 1,437 URL-reference rows (including current settings and historical audit/submission snapshots) plus 14 private DB storage-path references. The private artifact contains the exact URL/path values and object metadata. Never rewrite external HTTPS URLs.

### Current upload-path compatibility finding

- Current Add Business, Owner business-image change and SDK Jobs frontend paths inspected here require R2 capabilities and upload through `/api/media/upload`; they do not use the legacy signed-upload token.
- `create-business-media-upload` and `create-sdk-job-poster-upload` still issue legacy Supabase signed-upload responses for already-open/legacy clients while also issuing R2 capabilities. Do not remove that compatibility response until the D2/D9 acceptance gates and old-client rollout risk have been reviewed. This remains a residual possibility of legacy writes from an old open client; monitor and reconcile before freezing the source manifest.
- D9 Authority Profile manual acceptance is passed. D2 submission validation is Owner-accepted, but the complete D2 R2 upload/private-preview/approval/rejection lifecycle remains pending.

### Secure tooling implemented

- Added `supabase/functions/create-legacy-media-migration-read/index.ts`. It requires a valid JWT and an active `super_admin` profile; checks the exact source bucket name and live bucket visibility; applies per-user/IP rate limits; validates the exact object path, image MIME type and 10 MiB maximum; and issues a 120-second signed source-read URL only after those checks.
- Supabase Edge Function `create-legacy-media-migration-read` is ACTIVE version 4 with `verify_jwt=true`. Its source-read gate is hard-coded `false` until the Owner separately approves copying. No Storage RLS policy was changed and no service-role key was added to Pages/browser code.
- Added Pages Function `POST /api/media/migrate`. It forwards the Super Admin session to the Edge Function, validates that the signed URL belongs to this Supabase project, downloads bytes server-side, checks exact size, MIME and image signature, computes SHA-256 hashes, and writes to the matching R2 bucket only.
- Destination keys are deterministic hashed paths under `legacy/supabase-public/` or `legacy/supabase-private/`. Public objects receive immutable cache headers; private objects receive private/no-store headers. Existing destination objects are never overwritten: exact hash/size matches are reported as already present; any mismatch stops with a collision error.
- The endpoint performs **no database writes, no URL updates and no source deletion**. It does not accept a client-supplied destination bucket/key and never returns a private signed source URL in its response. Its copy gate requires `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true`; this variable is absent in both Cloudflare Pages production and preview configurations. Both server-side gates are therefore locked; even a valid Super Admin session cannot start a copy at this stage.
- Added `scripts/legacy-supabase-r2-migrate.mjs`. It defaults to dry-run, processes one object at a time, and requires `--execute` plus a locally supplied `SUPABASE_ACCESS_TOKEN` before sending copy requests. No service-role/R2 secret is required in the local script; no token should be pasted into chat or committed.
- Added endpoint/security regression tests and included them in npm test, including a dry-run CLI check and a default-locked copy check. CI run 46747076531 passed both build and Edge Function jobs after the locked endpoint test was corrected to expect HTTP 423 before authentication.
- Latest exact Pages deployment 293237c3-e85a-49ad-9a98-a14146cdce25 succeeded for commit a9efb034a64b9a1b07e0559674272aa9d638be2a, with canonical alias https://hellosadiqabad.com; the server-side copy-disabled check remains active. Earlier Pages deployment `462c99a1-a002-4546-8d7a-4b1431b9b640` also succeeded for the initial endpoint implementation. Supabase Edge Function `create-legacy-media-migration-read` is ACTIVE v4 with `verify_jwt=true` and a hard-coded read gate of `false`.
- No authenticated production migration request, pilot, full copy, database cutover or deletion has been performed. Production migration endpoint manual behavior remains unverified.

### Remaining pre-copy work and approval gates

1. Owner completes the full D2 SDK Jobs lifecycle on a designated test Owner/business/job: compressed R2 private upload, Admin private preview, approve and public image retrieval, rejection/cleanup, and confirm poster approval does not publish the job. D2 submission validation alone does not clear this gate.
2. Review and classify every unmatched object before copy: 205 public Supabase objects, 10 private Supabase objects and 6 public R2 objects have no matching URL/path reference in the current sweep. Do not assume these are safe to copy or delete.
3. Reconcile the 11 stale private DB path references that do not match a current object. Preserve the 1 legacy private object and 2 R2 private objects that do match live paths.
4. Complete old-client compatibility review. The two legacy upload Edge Functions still return signed-upload data for already-open clients; do not remove this response until rollout risk is explicitly resolved.
5. Verify authenticated Super Admin read behavior only at the separately approved gate-opening checkpoint. Current Edge Function source-read gate is hard-disabled and Pages copy-enable variable is absent. The local dry-run runner has been tested with a sample manifest and made no network request.
6. Stop and show the dry-run/pilot proposal. **Fresh explicit Owner approval is required before any pilot or full object copy.** Database URL cutover and deletion remain separate later approvals.


## Owner acceptance update — D9 passed; D2 submission blocker found (2 December 2026)

### D9 — Authority Profile

- [x] Owner explicitly confirmed **All Test Pass** for the D9 Authority Profile test sequence: hidden test profile photo upload, WebP compression/smaller-than-original confirmation, save/reopen after refresh, and compatibility of existing legacy photos.
- [x] D9 manual acceptance is now passed. This clears the D9 manual-acceptance pre-copy gate.
- [ ] Other pre-copy gates remain: full D2 SDK Jobs R2 lifecycle acceptance, exact paginated object/reference manifest, old-client compatibility review and secure runner verification.

### D2 — SDK Jobs

- [ ] Full D2 R2 lifecycle manual acceptance remains pending.
- [x] Read-only investigation confirmed the current Owner submission failure is caused by the database constraint `sdk_jobs_description_en_length`: production Postgres logs show SQLSTATE `23514` for recent `sdk_jobs` inserts.
- [x] Live constraint requires English description length between 20 and 12,000 characters. The current Owner textarea is required but lacks a matching `minLength=20` and submit-handler validation.
- [ ] Narrow UI fix, regression tests, CI/deployment and Owner re-test are pending separate implementation approval.
- Active detailed test list: `docs/SDK_JOBS_D2_R2_LIFECYCLE_CHECKLIST.md`.
- Temporary workaround: provide at least 20 characters in English job description. Do not weaken the database constraint.

No media object was copied, no database URL was changed, and no Supabase Storage object was deleted as part of this acceptance update.


## Owner confirmation — SDK Jobs submission validation (2 December 2026)

- [x] Owner confirmed all targeted manual tests passed for the Owner SDK Jobs submission validation fix: under-20-character English descriptions are blocked with a clear error, and valid 20+ character descriptions submit and appear in the Owner request list.
- This clears the **submission blocker only**. It does not constitute acceptance of the complete D2 R2 lifecycle. Private poster upload, Admin private preview/approval, public R2 promotion, rejection/retry and scoped cleanup remain explicit pre-copy acceptance items.
- D9 Authority Profile acceptance remains passed. The complete D2 lifecycle remains a pre-copy gate until the detailed checklist is confirmed.
- No legacy Supabase object has been copied; no database URL/reference has been changed; no source object has been deleted.


## Latest pre-copy reconciliation checkpoint — 2 December 2026

This section supersedes earlier Phase E statements that the final manifest was outstanding or that D9/D2 submission validation remained unaccepted.

### Owner acceptance and CI/deployment

- [x] D9 Authority Profile manual acceptance: Owner confirmed All Test Pass.
- [x] D2 SDK Jobs submission validation only: Owner confirmed all targeted manual tests pass. Under-20-character English description is blocked with a clear field-level error; valid 20+ character description submits and appears in Owner requests.
- [x] D2 UI fix is on main; database constraint, RLS, triggers and authorization were not changed.
- [x] GitHub CI run 46747076531 passed both jobs (TypeScript, automated tests, production build, Edge Function type-check).
- [x] Cloudflare Pages deployment 293237c3-e85a-49ad-9a98-a14146cdce25 succeeded for exact commit a9efb034a64b9a1b07e0559674272aa9d638be2a, with canonical production alias.
- [ ] Full D2 R2 lifecycle acceptance remains pending: private upload, Admin private preview, approval/promotion, public retrieval, rejection/retry/cleanup, and confirmation that poster approval does not publish the job.

### Private full inventory and reference backup

- [x] Created and verified migration-preflight/2026-12-02/phase-e-manifest.json in private R2 bucket sadiqabad-media-private (1,298,395 bytes; ETag 2a911da57f18df4edbd57bc5b8659b18). It is not in the public repository and the bucket has no public custom domain.
- [x] Manifest includes all 1,390 Supabase Storage source objects with exact bucket/path, size, MIME, timestamps and metadata; 1,437 database URL-reference rows (including JSON settings and historical snapshots); 14 private DB storage-path references; and the current public/private R2 destination inventory.
- Source Storage snapshot: public Hello Sadiqabad 1,379 objects / 73,969,329 bytes; private hs-pending-business-media 11 objects / 814,216 bytes; total 1,390 / 74,783,545 bytes.
- R2 destination snapshot: 21 public objects and 2 private objects. Both private R2 objects match approved_pending_promotion asset rows.
- Reference reconciliation: 1,150 unique public source objects have current DB URL references; 24 additional public objects are referenced only by historical records; 205 public objects have no URL/path match in the scanned DB fields. For the private source bucket, one object matches a live private asset path and 10 have no matching DB path. These unmatched objects are unresolved, not approved for copying or deletion.
- The 14 private DB path references include 3 paths that match existing files (1 legacy private source object and 2 R2 private objects) and 11 paths with no current object. Do not recreate, delete or rewrite them without a separate reconciliation.
- Of 21 public R2 destination objects, 15 have a matching DB URL reference and 6 do not. Do not overwrite or delete any existing R2 object; reconcile the six unreferenced objects separately.
- All legacy Storage URLs found in the scanned current/historical DB fields matched an object in the source inventory. External HTTPS URLs are excluded from migration and must remain unchanged.

### Old-client compatibility and recent source writes

- New current frontend paths inspected use R2 capabilities and /api/media/upload; however create-business-media-upload and create-sdk-job-poster-upload still return legacy signed-upload responses for older open clients. Keep this compatibility until rollout risk is resolved.
- Read-only timestamp check found no source Storage objects created in the last 24 hours; 435 public and 11 private objects were created within the last seven days (latest public object 30 November 2026 20:48 UTC; latest private object 27 November 2026 19:34 UTC). This is only a point-in-time observation, not proof that old-client writes are impossible.

### Dry-run and security locks

- [x] Tested the local CLI with a two-object sample manifest (one public, one private): dry-run reported 2 objects / 2,100 bytes and explicitly made no network request or copy.
- [x] CI now asserts the migration endpoint's intentionally locked gate returns HTTP 423 before authentication; CI passed.
- The Pages copy-enable variable remains absent and the Supabase Edge Function source-read gate remains hard-disabled. No source signed-read or copy request was issued.
- No legacy object bytes copied; no database URL/reference changed; no Supabase source object deleted.

### Remaining work before copy approval

1. Complete the full D2 R2 lifecycle manual acceptance.
2. Classify the 205 public + 10 private unmatched source objects and 6 unreferenced public R2 objects; preserve all originals while doing so.
3. Reconcile the 11 stale private DB path references and review historical-only references without changing production data.
4. Resolve old-client compatibility and confirm no legacy Storage writes can resume from old sessions.
5. At a later separately approved checkpoint, verify authenticated Super Admin read behavior and present the final dry-run/pilot proposal.
6. Stop for fresh explicit approval before any object copy/pilot. DB URL cutover and Supabase source deletion remain separate approvals.


## Expanded schema and old-client audit — 2 December 2026

- A second information_schema sweep covered all public columns containing URL/image/photo/media/poster/logo/cover/avatar/banner/thumbnail/icon names. Ancillary link/apply/source-document/social/map/website URL fields were also scanned for Supabase Storage and the R2 media host; no additional legacy or R2 media references were found. owner_public_profile_directory and sdk_jobs_public are view projections; their base-table media fields are already in the manifest.
- Source public objects without a matching scanned URL reference by prefix: 193 under business-media/, 5 under businesses/, 1 under government-jobs/, 2 under site-media/ and 4 root-level assets (205 total). Source private unmatched objects: 10 under pending/. These remain unresolved; the prefix alone does not prove an object is safe to delete or copy.
- The 1,303 legacy public business-media objects include 193 unmatched and 1,110 with a URL reference; 58 site-media objects include 2 unmatched and 56 referenced; 6 businesses/ objects include 5 unmatched and 1 referenced. No exact source-key/R2-key matches were found; R2 uses distinct object identity and must not be overwritten based only on names.
- Current source write issuers identified by GitHub code search are limited to two compatibility Edge Functions: create-business-media-upload (ACTIVE v7, verify_jwt=false at gateway but validates the bearer session with auth.getUser and applies workflow/rate-limit checks) and create-sdk-job-poster-upload (ACTIVE v2, verify_jwt=true and checks active Owner/own pending job/rate limits). Both still create a legacy Supabase signed-upload URL/token for old open clients while issuing R2 capability data. Current frontend code paths use R2; no active uploadToSignedUrl call was found in main. Do not remove these legacy responses until old-client sessions/rollout risk are explicitly resolved.
- Six existing public R2 objects without a DB URL reference are grouped as 1 business object, 2 Government Jobs objects and 3 Government Schemes objects. They are not assumed orphaned and must not be deleted or overwritten.


## 2 December 2026 — unmatched-object reconciliation detail (read-only)

The private Phase E manifest was reopened directly from `sadiqabad-media-private` and analyzed without copying object bytes or changing source/destination data. This analysis is an inventory classification checkpoint, not an orphan/deletion decision.

- Public Supabase source objects without a matching scanned DB URL/path reference: **205 objects / 17,352,036 bytes** (~16.55 MiB): 193 `business-media/`, 5 `businesses/`, 1 `government-jobs/`, 2 `site-media/`, and 4 root-level objects. MIME: 201 WebP and 4 PNG. Prefix and MIME alone do not establish ownership or prove an object is disposable.
- Private Supabase source objects without a matching DB private-path reference: **10 objects / 791,114 bytes** (~772.6 KiB), all under `pending/`. They remain private and unresolved; do not copy to the public bucket.
- Existing public R2 objects without a matching scanned DB URL reference: **6 objects** — 1 `businesses/`, 2 `government-jobs/`, 3 `government-schemes/`. These are existing destination objects, not deletion or overwrite candidates.
- Public Supabase objects referenced only in historical audit records: **24**. Keep their historical URL mapping and source bytes until a separate retention/rollback decision; do not treat them as current public listing media by default.
- Private DB path references: 14 total; 3 match current files (1 legacy private Supabase object and 2 existing R2-private objects), while **11 are stale** (10 rows marked `approved_published`, 1 `unpublished`), all in `business_media_assets`. Do not rewrite these rows or recreate files based on path strings alone.
- Reconciliation used exact object-path/URL matching against the saved reference set. No object was copied, overwritten, deleted, or made public; no database URL/path was updated. The private manifest remains in private R2 and exact object paths are intentionally excluded from GitHub.

### Next safe action

Perform a semantic ownership/retention review of the unmatched groups using the existing business/media records and audit history, while preserving all originals. Separately resolve the 11 stale private paths and old-client signed-upload compatibility. Keep copy gates locked. After blockers are cleared, present a dry-run and pilot candidate list, then obtain fresh explicit approval before any copy. DB URL cutover and Supabase source deletion remain separate approvals.


## 2 December 2026 — semantic ownership review (read-only)

The private Phase E manifest was re-opened directly from the private R2 bucket and checked against the exact current/historical database-reference values and live database records. This was read-only; no object bytes, database rows, URLs, R2 objects, Storage policies or gates were changed.

- Reconfirmed the exact unmatched source set: **205 public Supabase objects** and **10 private Supabase objects**. The private object with a matching live private-path reference is excluded from the 10. The 11 stale private DB path references are a separate issue.
- Public unmatched breakdown: 193 `business-media/`, 5 `businesses/`, 1 `government-jobs/`, 2 `site-media/`, and 4 root-level objects.
- The 193 `business-media/` paths follow the current Admin uploader's key pattern (`business-media/{adminUserId}/{randomUUID}-{logo|cover}.webp`); the folder identity resolves to the Super Admin profile. The 193 filename UUIDs do not match current `business_media_assets.id` rows, and no current/historical URL reference was found. This identifies the upload path family, **not** the business/retention owner of each object. Keep all 193 unresolved.
- The 5 `businesses/` path-folder UUIDs do not match a current `businesses.id` record in the live database. Do not infer that these objects are disposable; historical ownership/retention remains unresolved.
- The remaining 1 Government Jobs object, 2 site-media objects and 4 root-level objects have no exact current/historical URL reference in the manifest. Their purpose/retention cannot be established from path names alone.
- The 10 unmatched private objects are all under the private `pending/` prefix. They remain private and unresolved; do not copy them to the public bucket or delete them.
- Existing 6 public R2 objects without URL references remain unresolved and must not be overwritten or deleted.
- The 11 stale private `business_media_assets` path references remain unresolved (10 rows marked `approved_published`, 1 `unpublished`). No row was rewritten and no object was recreated.
- Old-client compatibility remains open: the two upload Edge Functions still issue legacy signed-upload responses for older open clients. Keep these responses until the compatibility window and old-client risk are resolved.
- **No media bytes copied; no DB URL/path updated; no source object deleted; no public/private access changed.** The Supabase source-read and Pages copy gates remain locked.

### Next safe actions

1. Complete the designated test Owner's full D2 R2 poster lifecycle acceptance. The Owner's earlier confirmation covered the 20-character submission validation fix only; it did not confirm private poster upload, Admin private preview/approval, public promotion, rejection/retry and cleanup.
2. Continue read-only retention/ownership investigation for the 205 public and 10 private unmatched source objects, the 6 unreferenced public R2 objects, and the 11 stale private DB paths. Do not classify by prefix alone.
3. Resolve old-client signed-upload compatibility and verify that old open sessions cannot unexpectedly continue writing legacy Storage objects.
4. Prepare the final dry-run/pilot candidate list and checksum/rollback evidence. Obtain a **fresh explicit Owner approval before any pilot or full copy**.
5. Keep database URL cutover and Supabase Storage source deletion as separate later approvals.


## 2 December 2026 — old-client compatibility telemetry (read-only)

- Re-read the two current compatibility Edge Functions, the current Owner SDK Jobs and Add Business client flows, and `public/sw.js`.
- Current Owner SDK Jobs poster client requires an R2 capability and uploads through `/api/media/upload`; it fails closed if the R2 capability is absent. Current Add Business and Owner media paths likewise use R2 capabilities. Repository search found no active application call to `uploadToSignedUrl`; the remaining match is a regression test asserting that the Owner editor does not use it.
- Both `create-business-media-upload` and `create-sdk-job-poster-upload` still issue a legacy Supabase signed-upload response alongside the R2 capability for compatibility. The Pages service worker deliberately does not call `skipWaiting()`; old controlled tabs can remain on the previous app shell until they close.
- Read-only Supabase logs for 30 November 2026 21:45 UTC through 1 December 2026 21:45 UTC showed 10 POST requests to `create-business-media-upload`, 1 POST to `create-sdk-job-poster-upload`, and 7 `storage.object.sign_upload_url` operations. No Storage object-write operation appeared in that 24-hour log window. This is useful evidence that no legacy Storage upload was observed during that window, but it is not proof that all old tabs are closed or that future legacy writes are impossible.
- Decision: keep both legacy signed-upload responses for now. A safe retirement needs an explicit compatibility sunset plan and continued telemetry; do not remove the responses based only on this one-day log sample.
- No Edge Function, client, service worker, Storage setting or database object was changed during this audit.


## Owner confirmation — full D2 SDK Jobs R2 lifecycle passed (2 December 2026)

- [x] Owner explicitly confirmed: “D2 SDK Job Waly manual test pass Hain.”
- [x] This confirmation answers the immediately preceding clarification asking whether the complete D2 manual sequence passed; record full D2 lifecycle acceptance, not only the earlier description-length validation test.
- [x] D2 pre-copy manual acceptance gate is cleared: private poster upload, Admin private preview/approval, approved public retrieval, rejection/replacement/scoped cleanup, and confirmation that poster approval does not publish the job are recorded as Owner-confirmed.
- This is Owner-reported manual acceptance; no independent assistant-run authenticated browser test is claimed.
- Other Phase E blockers remain: 205 unmatched public and 10 unmatched private Supabase objects; 6 unreferenced public R2 objects; 11 stale private DB paths; and legacy signed-upload compatibility for older open clients.
- No migration gate was enabled. No legacy media bytes copied; no database URL/path changed; no Supabase source object deleted.


## Read-only recheck — private R2 references and connected access (2 December 2026)

- Fresh Cloudflare connection check succeeded. Both approved R2 buckets are present: `sadiqabad-media-public` and `sadiqabad-media-private`. The account-level standalone Worker Scripts list is empty; the migration route is implemented as a Cloudflare Pages Function in the existing `hello-sadiqabad` project, so a separate standalone Worker is not required for this flow.
- The private R2 bucket inventory contains the protected Phase E manifest and the two private pending-promotion poster objects. No object was changed.
- Rechecked the 11 `business_media_assets` rows whose recorded private R2 paths no longer exist: 10 are `approved_published` (7 logo + 3 cover) and each row's business is published with the corresponding current business logo/cover field pointing to the public R2 media host. These are stale private-path metadata after promotion, not missing live public source images.
- The remaining one row is an `unpublished` gallery asset. Its business exists and is published, but there is no current public gallery URL represented by that asset row. Preserve this historical row; do not recreate or delete the object based on the stale path.
- This read-only review resolves the 11 stale private paths as **not active Supabase-source copy candidates**. No DB row or URL was changed.
- The 205 unmatched public and 10 unmatched private Supabase source objects remain without DB URL/path matches. For a preservation-only copy, the safe destination mapping remains source-public → public R2 and source-private → private R2; do not infer ownership, alter visibility, rewrite DB records, or delete originals. They can be retained in the copy set as unreferenced objects rather than discarded.
- Legacy signed-upload compatibility remains enabled for older open clients. This does not prevent a non-cutover copy if a final delta inventory is taken before any later DB URL cutover; it remains a required cutover safeguard.
- **Execution constraint:** the copy endpoint and source-read Edge Function remain intentionally locked. Opening them requires the separately approved copy checkpoint and an authenticated active Super Admin user JWT. The connected Cloudflare/Supabase tools do not expose the Owner's browser session; no password, service-role key or token will be requested in chat. A user-authenticated trigger (existing local runner with a correctly supplied user session JWT, or a secure Admin-triggered workflow) is required to authorize actual object reads.
- No media bytes copied, no database URL/path updated, no source object deleted, and no migration gate enabled during this recheck.


## Owner approval and authenticated copy console — 2 December 2026

**Owner approval:** The Owner explicitly approved copying all inventoried legacy media objects to R2, with no database URL changes and no Supabase source deletion. This is a copy-only authorization; it does not approve a DB cutover or source cleanup.

### Fresh pre-copy validation
- [x] Rechecked live `storage.objects` inventory: public bucket `Hello Sadiqabad` = 1,379 objects / 73,969,329 bytes; private bucket `hs-pending-business-media` = 11 objects / 814,216 bytes; total = 1,390 objects / 74,783,545 bytes.
- [x] Maximum object size is 2,497,041 bytes in the public source and 340,254 bytes in the private source; no object exceeds the 10 MiB per-object migration limit.
- [x] No zero/missing-size objects, missing MIME types, or unsupported MIME types found; all 1,390 objects are JPEG, PNG or WebP.
- [x] Preserve all source objects including 205 public and 10 private objects with no current DB URL/path reference; no ownership inference, discard or visibility change.
- [x] Preserve historical-only referenced objects and all existing R2 objects. Existing R2 object names are not overwritten.

### Secure execution workflow
- [x] Extended `create-legacy-media-migration-read` with a Super Admin-only, rate-limited, recursive manifest action. It still validates JWT using `auth.getUser`, requires active `profiles.role=super_admin`, validates bucket visibility and uses short-lived (120-second) signed source URLs for individual reads.
- [x] Deployed Supabase Edge Function version 5 with `verify_jwt=true`. The source-read gate is temporarily open under the Owner's copy-only approval; every manifest/read request still requires an active Super Admin session.
- [x] Added a temporary Super Admin-only production Admin console at `/admin/media-migration`. It uses the logged-in Supabase session; no token/password is requested or stored in chat.
- [x] Console loads the complete source manifest, validates eligibility, copies objects sequentially below the 120/minute user rate limit, supports pause/resume, remembers verified source-path hashes for the current browser tab and reports failures.
- [x] Existing Pages migration endpoint still performs per-object source URL origin validation, exact byte count, MIME/signature checks, SHA-256, deterministic destination key, no-overwrite collision check and post-write R2 HEAD verification.
- [x] Public source objects map only to `sadiqabad-media-public`; private source objects map only to `sadiqabad-media-private`. Public cache metadata is immutable for one year; private objects are `private, no-store`.
- [x] Cloudflare Pages production project setting `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true` has been added while preserving all existing production variables and both R2 bindings. It is not yet present in the already-completed deployment; a subsequent main-branch deployment is required to activate it in the Pages runtime.
- [x] GitHub CI build and Edge Function checks passed for commit `6efcb91f54cd1d86d660d70c67f2e589a186c9df`; Cloudflare Pages deployment `86f8bdc8-6622-4949-b52c-ca35f96bc519` succeeded with the Admin console code. The production environment flag was added after that deployment and needs the next deployment.
- [ ] Deploy the Pages production environment flag and verify it is attached to the exact active deployment.
- [ ] Owner opens `https://hellosadiqabad.com/admin/media-migration` while signed in as active Super Admin, refreshes inventory, confirms expected counts, and clicks **Start / Resume copy**. Keep the tab open until completion; pause/resume is safe.
- [ ] Verify destination object counts, bytes, per-object source path hashes/content hashes and private/public visibility after the run.
- [ ] Re-lock both migration gates after final verification: Pages copy flag false/removed and Supabase source-read function hard-disabled. Do not leave temporary migration access open.
- [ ] Update this plan, roadmap and handoff with actual copied/already-present/failed counts and independent verification results.

### Explicitly outside this approval
- No database URL or storage-path updates.
- No Auth, RLS, business, media asset, submission or other database row changes.
- No Supabase Storage object/bucket deletion.
- No R2 overwrite or deletion.
- Database URL cutover and Supabase source deletion remain separate future approval checkpoints.

**Current copy status:** Source-read function v5 is deployed and Super Admin gated. Pages project copy-enable setting is configured, but not yet active in a deployment. No legacy media bytes have been copied yet.


### 2 December 2026 — Copy console deployment is live; awaiting authenticated start

- Cloudflare Pages deployment `b33c4109-84d5-43a7-bacd-00ca7e711f83` succeeded for commit `2d5e4383761b487b61f7a4cd9d5a8bf4d67dbfa0`; canonical alias `https://hellosadiqabad.com` is attached.
- Verified the exact deployment has `LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true` and both production R2 bindings `MEDIA_PUBLIC` / `MEDIA_PRIVATE`.
- Supabase Edge Function `create-legacy-media-migration-read` remains ACTIVE v5 with `verify_jwt=true`; source-read gate is temporarily enabled under the Owner's copy-only approval and every call still requires active Super Admin authorization.
- Fresh R2 inventory before the Owner starts copying: 21 public objects / 2,284,720 bytes and 3 private objects / 1,685,589 bytes. None carries `source=legacy-supabase-migration`; therefore **0 legacy source objects have been copied so far**. Existing R2 objects and the private manifest are preserved.
- The only remaining start dependency is the Owner's authenticated browser session. The assistant cannot impersonate or extract that session. Owner must sign in as active Super Admin, open `/admin/media-migration`, click **Refresh source inventory**, confirm 1,390 objects (1,379 public + 11 private), then click **Start / Resume copy** and leave the tab open. This is the secure alternative to sharing a JWT/password.
- After the UI reports completion, independently reconcile R2 destination counts, bytes and per-object SHA-256 metadata. Then disable both migration gates. DB URLs, database records, Auth/RLS and Supabase source objects remain untouched.

The production deployment and Pages copy flag are now active (deployment `b33c4109-84d5-43a7-bacd-00ca7e711f83`, commit `2d5e4383761b487b61f7a4cd9d5a8bf4d67dbfa0`, canonical alias attached). The Supabase read function remains v5 with `verify_jwt=true` and active Super Admin checks. Pre-copy R2 inventory: 21 public / 3 private objects; zero objects have `source=legacy-supabase-migration`. No legacy media has been copied yet. Owner must open `/admin/media-migration` while signed in as active Super Admin, refresh manifest, confirm 1,390 source objects, and click Start/Resume. After completion, verify R2 hashes/counts and re-lock both gates. DB URL cutover and source deletion remain unapproved.

### 2 December 2026 — Edge Function CORS repair

- [x] Investigated the Owner-reported “Failed to send a request to the Edge Function” error. Supabase logs for `create-legacy-media-migration-read` showed OPTIONS preflight requests only and no corresponding POST, indicating the browser request was being stopped before the function's authenticated handler.
- [x] Found that the function manually hard-coded only four Supabase request headers. The web app uses `@supabase/supabase-js` 2.119.0; Supabase's current CORS guidance recommends importing the SDK-maintained `corsHeaders` from `npm:@supabase/supabase-js@2/cors` for SDK 2.95.0+ so the allow-list stays synchronized with SDK headers.
- [x] Updated the function to use SDK-maintained CORS allow-headers/methods while retaining the explicit production/approved-origin allow-list, dynamic allowed-origin response, `Vary: Origin`, and `Cache-Control: no-store`. Disallowed origins remain rejected.
- [x] Committed the source change directly to `main`: `405ae64bb3ebbf3790ed172da3818b2f545f2ad4`.
- [x] Deployed `create-legacy-media-migration-read` as ACTIVE version 6; `verify_jwt=true` remains enabled. Active Super Admin validation, rate limits, source bucket visibility checks, copy-only gate and short-lived signed source URLs are unchanged.
- [ ] GitHub CI result for the exact commit is pending/unavailable at this checkpoint (connected status lookup returned no status entries).
- [ ] Live browser preflight and authenticated manifest request must be re-tested by the Owner. The assistant runtime could not independently reach the Supabase hostname for a direct OPTIONS probe because DNS resolution was unavailable.
- **Safety:** this repair did not start migration, copy or modify media, change database URLs/paths, alter Auth/RLS, or delete any Supabase source object. R2 copy endpoint flag and source-read gate remain as previously configured under the Owner's copy-only approval.
- **Next:** Owner refreshes the inventory once. Expected response: 1,390 total (1,379 public + 11 private), 0 ineligible. Do not click Start/Resume until the inventory loads and counts match. If it still fails, capture the exact new on-screen error and matching browser Network request status; do not share JWTs or passwords.


## 2 December 2026 — first owner-triggered copy attempt: 502 failures and recovery work

- Owner reported starting the authenticated console copy. The UI showed **Copied 0 / Already verified 0 / Failed 31 / Previously completed 0**; the visible error for each item was the generic HTTP 502 fallback. This is Owner-reported UI evidence.
- Read-only Supabase logs for the reported attempt window (1 December 2026 22:25–22:45 UTC) show the migration-read Edge Function requests returning HTTP 200 and Storage signed-URL creation operations returning HTTP 200. This confirms authentication/authorization and URL signing succeeded for the observed requests; it does not establish that image-byte downloads or R2 writes succeeded.
- The observed Storage log aggregates in that window include 102 successful storage.object.sign operations and no logged object-download operation. The exact failure point was not conclusively proven from the available logs.
- R2 inventory check found no legacy/supabase- destination keys at the time of investigation. No confirmed legacy object copy was counted.
- Implemented recovery diagnostics on main: each handled failure now returns a stage, stable error code, retryable flag and request reference; server logs include only stage/status/error category and request reference, not signed URLs, access tokens or raw object paths. Unexpected endpoint exceptions are caught and returned as safe retryable errors.
- Admin console now performs up to five bounded exponential-backoff attempts for retryable failures / HTTP 502, 503 and 504, while retaining sequential processing and the existing per-object idempotent no-overwrite/hash verification. Failure messages surface stage, error code, upstream status and request reference where available.
- Added regression tests for source-download and R2-upload failure diagnostics.
- [ ] CI must pass for the final diagnostics/test commit.
- [ ] Verify the exact Pages production deployment for the final commit and test one authenticated object end-to-end before the Owner resumes the full batch.
- [ ] After the pilot succeeds, Owner may resume the remaining batch; failed objects are not marked completed and will be retried.
- **Safety remains unchanged:** no DB URLs/paths, database rows, Auth/RLS or source Storage objects were changed/deleted. Public/private bucket mapping, no-overwrite behavior and copy-only approval remain in force. Do not disable either migration gate until all 1,390 objects have been independently reconciled.

### Recovery release verification — 2 December 2026

- [x] Final code commit: 2689f70878779ab8b6a76f6276be61ecde776bd7 (main).
- [x] GitHub Actions CI run 46762826840 passed for the exact commit: Edge Function checks, TypeScript, automated tests and production build.
- [x] Cloudflare Pages production deployment 00d048f5-111a-4880-832b-dddd2b6dff6a succeeded for the exact commit; canonical alias https://hellosadiqabad.com is attached.
- [x] Exact deployment configuration retains LEGACY_MEDIA_MIGRATION_COPY_ENABLED=true and both MEDIA_PUBLIC / MEDIA_PRIVATE R2 bindings.
- [x] Added a dedicated **Test one object** action. It attempts only the next pending source object; a successful result is recorded only after the endpoint's R2 hash verification. It does not automatically proceed to the remaining batch.
- [x] The console now retries retryable 502/503/504 and network errors up to five times with bounded exponential backoff, and shows diagnostic stage/error code/request reference where returned.
- [x] Final read-only R2 inventory still shows 0 objects under legacy/supabase- in both destination buckets; no legacy source copy has been verified yet.
- [ ] Owner must run **Test one object** first and report its result. Do not click **Start / Resume copy** for the full 1,390-object batch until the pilot succeeds and its destination hash/visibility is independently checked.
- No database URLs/paths, DB rows, Auth/RLS or Supabase source objects were changed/deleted. Both migration gates remain enabled under the existing copy-only approval and must be re-locked only after all objects are independently reconciled.


### Owner-reported 502 after one-object pilot attempt — 2 December 2026

- Owner reported the migration console's Recent failures list contains: `Hello Sadiqabad / 156305.jpg` — generic `Migration endpoint ne HTTP 502 return kiya`; Cloudflare Ray ID: `a635a7134bf0f9ef-MCT`.
- This is a failed object attempt, not evidence that the whole 1,390-object inventory is failing. The UI did not provide a structured `stage`, `error_code` or migration `request_id` in the reported message; only the Cloudflare Ray ID is available.
- Exact root cause is **not confirmed**. The Ray ID is a correlation handle for Cloudflare-side request investigation; it does not, by itself, identify whether the failure occurred before the Pages Function, during Supabase signed-source download, during R2 write, or in a network/upstream hop.
- The recovery endpoint already has stage-specific JSON diagnostics, privacy-safe request logging, catch-all handling, and bounded retries for retryable 502/503/504 responses. Because the observed UI error is still generic, first determine whether this Ray ID reached the deployed Pages Function and whether its diagnostic response/log was produced. Do not assume the earlier fix failed or invent a root cause.
- **Pause condition:** do not run the full batch. Keep the existing copy-only scope; do not change DB URLs/paths, database rows, Auth/RLS, source objects, or bucket visibility. Do not delete, overwrite, or manually recreate `156305.jpg`.
- Next safe investigation: correlate the Ray ID and timestamp/timezone with Cloudflare Pages/Workers request logs; check whether a matching Pages Function invocation/request ID and stage log exists. If no invocation exists, investigate the Cloudflare edge/deployment/routing layer. If an invocation exists, use its stage/error code to isolate source fetch vs R2 operation. Keep signed URLs, JWTs and secrets out of chat/log excerpts.
- After root-cause evidence, make only a narrowly scoped fix if required, add a regression test, run CI and verify the exact production Pages deployment. Then repeat **Test one object** and independently inspect the resulting object in the correct R2 bucket (key, size, SHA-256 metadata and public/private visibility) before authorizing the full batch.
- Current source inventory baseline remains 1,390 objects (1,379 public + 11 private; 74,783,545 bytes). This is the last recorded manifest baseline, not a fresh inventory taken after this failure.


---

## Owner decision — stop legacy copy-data migration; continue remaining R2 phases (2 December 2026)

**This decision supersedes earlier Phase E copy-execution instructions and any older handoff text asking the Owner to resume the copy.**

- [x] Owner has explicitly instructed that the legacy Supabase Storage **copy-data work is abandoned/paused**. Do not run the migration console, retry the 502 pilot, copy legacy bytes, or ask the Owner to resume the 1,390-object batch unless the Owner separately reopens that workstream.
- [x] Owner tested the Admin Business Editor on an existing business that previously used Supabase Storage: replaced the old Logo and Cover with new uploads. The Logo URL shown by the application was https://media.hellosadiqabad.com/business-media/38ea8bc7-688c-408a-9e82-a148969be04d/e11de2b1-6013-4c59-b4f3-6ca5ced541b0-logo.webp . This is owner-reported production evidence that the Logo upload flow now returns the R2 custom-domain URL. Owner also reports the Cover upload succeeded; its exact URL was not supplied here.
- [x] Operational decision: the Owner intends to have the team re-upload locally retained business images through Admin → Businesses → Edit rather than bulk-copy legacy objects. Team SOP should use separate Staff accounts with least-privilege permissions, preserve local originals until each listing is checked, save each business and verify the public listing.
- [x] **Security closeout completed:** Pages production copy flag is false; exact successful deployment 5eb08f8c-c200-4cb5-bd96-bdb68f80cdc6 for commit 1d01bcd213a7a11f84ad69a7dc8b8920bf10eb6a includes the false flag and canonical alias. Supabase create-legacy-media-migration-read is ACTIVE v7, verify_jwt=true, with LEGACY_MEDIA_MIGRATION_READ_ENABLED=false. Source change is committed on main (fdb147b370c31899fc5cee45c22c4dc1ce63e40d). Do not delete migration code, manifests, R2 objects, Supabase objects, database rows or functions without separate review/approval.
- [ ] Preserve legacy Supabase URLs and source objects. No DB URL/path cutover and no Supabase Storage deletion is authorized by this decision.
- [ ] Do not mark Phase E legacy copy as completed. Mark it **Owner-deferred / abandoned** with 0 verified legacy objects copied; historical inventory counts are not a fresh inventory.
- [ ] Continue the non-copy R2 workstreams in order: (1) close and verify the legacy-copy gates; (2) audit the remaining upload/read/preview/approval/cleanup integration gaps in Phases C–D against current main; (3) complete public-media caching/performance checks in Phase F; (4) complete security/regression/release checks in Phase G. Reuse already deployed D5 Admin Business Logo/Cover and D6 shared Admin Gallery R2 integrations; do not redo accepted work.
- [ ] Specifically audit remaining Government Jobs/Schemes, Authority Profile, public Add Business, Owner business-media/gallery, SDK Jobs and Service Worker paths. Their status must be based on current source, deployed behavior and recorded Owner acceptance—not inferred from the successful Admin Business Editor upload.
- [ ] After each material phase, update this plan, PROJECT_ROADMAP.md and docs/NEW_CHAT_HANDOFF.md; keep owner manual acceptance separate.

**Current safe state:** both legacy-copy execution gates are now verified locked (Pages flag false; Supabase Edge Function v7 source-read constant false, JWT required). GitHub CI run 46766939805 passed both build and edge-functions; Pages deployment 5eb08f8c-c200-4cb5-bd96-bdb68f80cdc6 succeeded for the exact CI commit and carries the canonical alias. No legacy bytes copied; no DB URL/path cutover; no Supabase source deletion. Do not use the migration console.


## Remaining R2 phases — live-source audit and security closeout (2 December 2026)

### Legacy copy stop and gate closure
- [x] Owner stopped legacy copy-data migration; Phase E is Owner-deferred/abandoned, not complete.
- [x] Pages production copy flag changed to false while preserving all other production variables and both R2 bindings.
- [x] New Pages production deployment 5eb08f8c-c200-4cb5-bd96-bdb68f80cdc6 succeeded for commit 1d01bcd213a7a11f84ad69a7dc8b8920bf10eb6a, with canonical alias and the deployed copy flag false.
- [x] Supabase create-legacy-media-migration-read deployed ACTIVE v7, verify_jwt=true, hard-coded LEGACY_MEDIA_MIGRATION_READ_ENABLED=false.
- [x] GitHub CI run 46766939805 passed both build and edge-functions jobs: Pages syntax checks, npm install/security gate, TypeScript, automated tests, production build and Supabase Edge Function typecheck.
- [x] No R2 binding, existing Pages variable other than the copy flag, DB record, DB URL, Supabase Storage object or Auth/RLS setting was changed.

### Phase C–D new-upload integration audit
- [x] Rechecked current frontend upload call sites: Public Add Business, Owner business Logo/Cover/Gallery, SDK Jobs poster, Admin Business Editor Logo/Cover/Gallery/shared site-media, Government Jobs poster, Government Schemes poster and Authority Profile photo all use scoped capabilities and same-origin /api/media/upload for the current client.
- [x] Confirmed public/private separation: new pending business/Owner/SDK Jobs media uses sadiqabad-media-private; only approved public media is promoted to sadiqabad-media-public and served through media.hellosadiqabad.com.
- [x] Owner manual acceptance is recorded for D2 full SDK Jobs lifecycle, D3 Public Add Business, D4 Owner image-change/gallery lifecycle, D5 Admin Business Logo/Cover, D6 Admin Gallery/shared Admin uploader, D7 Government Jobs, D8 Government Schemes and D9 Authority Profile. Preserve each feature's individual acceptance evidence; do not infer acceptance for an unrelated uploader.
- [ ] Legacy compatibility sunset remains intentionally open: create-business-media-upload and create-sdk-job-poster-upload still issue legacy Supabase signed-upload data for already-open pre-deployment clients. Current new clients use R2 and do not fall back. Do not remove compatibility until a separately reviewed rollout/sunset decision; preserve legacy read/preview/cleanup fallbacks because legacy objects remain in use.
- [x] Read-only search found no other active current-client direct Supabase signed-upload issuer beyond those two compatibility responses. Remaining Storage calls are legacy preview/read/cleanup/list paths or migration-read code (now hard-locked), not new current-client upload paths.

### Phase F — cache and performance audit
- [x] Cloudflare R2 public bucket custom domain media.hellosadiqabad.com is enabled; SSL and ownership are active; minimum TLS 1.2. The private bucket has no custom domain.
- [x] Current public R2 upload endpoint writes Cache-Control: public, max-age=31536000, immutable; private upload metadata is private, no-store, max-age=0. Private-to-public promotion also writes the public immutable policy. Object keys are UUID/randomized and uploads reject overwrites.
- [x] Cloudflare's existing zone Cache Rules ruleset is configured for the main site host and does not contain a separate explicit media.hellosadiqabad.com rule. R2 custom domains are served through Cloudflare cache; standard static image extensions are cacheable by default, and Cloudflare respects public positive max-age unless an Edge TTL rule overrides it. No unnecessary Cache Everything override was added.
- [x] Smart Tiered Cache currently reports off; Regional Tiered Cache API is unavailable on the current Free Website plan. Do not enable a Smart Shield/add-on or paid feature without checking current account pricing and obtaining Owner approval.
- [ ] Owner browser verification remains: inspect the uploaded WebP response headers and repeat a request to confirm Cache-Control: public, max-age=31536000, immutable and a Cloudflare cache status transition (for example, first MISS then HIT). Assistant runtime could not resolve the custom media hostname for an independent HTTP header probe.
- [ ] Do not claim a measured cache-hit ratio or performance improvement until actual production request analytics/logs or Owner browser evidence exists.

### Phase G — security/regression/release
- [x] Reconfirmed the upload endpoint enforces short-lived single-use capabilities, supported image MIME/signature, exact byte count and size limit; R2 credentials remain server-side.
- [x] Reconfirmed private media is served through authenticated capability-scoped no-store reads; the private R2 bucket has no public custom domain.
- [x] Current exact commit CI and Pages deployment passed as recorded above; Edge Function source-read gate is hard-locked.
- [ ] Remaining acceptance: Owner confirms public R2 image cache headers/cache-hit behavior in browser. No additional database migration or broad legacy cleanup is planned.


## Owner-approved Supabase image purge and R2-only upload sunset — 2 December 2026

This section is the current, explicit Owner decision and supersedes earlier statements in this plan that no Supabase source-object deletion had been authorized. It does **not** restart the abandoned legacy copy-data migration.

- Owner explicitly approved permanent deletion of every image object in the two Supabase Storage buckets and clearing only matching Supabase image references.
- Exact approved buckets: public \`Hello Sadiqabad\` and private \`hs-pending-business-media\`. The latest live pre-purge inventory is 1,379 public + 11 private = 1,390 images, 74,783,545 bytes, with zero non-image objects.
- Keep both bucket definitions and all Storage policies/RLS. Do not drop buckets, alter bucket visibility, or delete unrelated Storage records.
- Preserve all business, Ad, Owner, Authority, News, Government, SDK Jobs, profile, submission, Auth and other database rows. Only approved image URL/path references are cleared. Existing external URLs and R2 URLs are preserved.
- The Ad image URL and legacy \`business_media_assets.bucket_id/storage_path\` fields are nullable so their rows remain intact when references are cleared. One legacy published gallery-media row is marked unpublished and has its Supabase bucket/path cleared; its record remains.
- The nested \`site_settings\` cleaner removes only this project's Supabase Storage URL strings from the hero, directory image maps and payment-method icon metadata. A synthetic SQL smoke test confirmed external URLs and existing JSON nulls remain intact.
- The cleanup RPC is service-role-only, SECURITY DEFINER with empty search_path, and checks the signed \`service_role\` JWT claim. The purge Edge Function independently validates the caller's active Super Admin profile and requires JWT verification. It targets only the two exact Supabase buckets, refuses non-image/unknown-metadata objects, compares a fresh inventory fingerprint and exact count, and deletes through the Supabase Storage API in batches. It never calls R2.
- The SQL cleanup function passed a full transaction rollback test and reported 1,105 affected database rows/references. The transaction was rolled back; independent checks confirm all 1,390 Supabase images and all original references remain at this checkpoint.
- The last legacy Supabase signed-upload issuers were sunset: \`create-business-media-upload\` v8 and \`create-sdk-job-poster-upload\` v3 now return R2 capability details only. Existing app clients already consume the R2 capability response. \`review-business-media\` v11 is JWT-verified and rejects purged asset references with HTTP 410.
- Existing R2 inventory remains unchanged: public 23 objects / 2,572,634 bytes; private 3 objects / 1,685,589 bytes, including the existing JSON manifest. Preserve all these objects.
- Supabase signed upload URLs are valid for two hours. Staff must close old browser tabs, sign out/in after deployment, ensure no upload is in progress, then wait at least two hours before purge. Supabase notes an upload may still finish after expiry if its final request began before expiry: https://supabase.com/docs/guides/storage/uploads/faq
- Purge utility: Admin → Supabase Media Cleanup. It is not yet run. Owner must refresh and inspect the inventory, enter \`PURGE SUPABASE IMAGES\`, and start the already-approved deletion. Afterward independently verify zero objects/references and unchanged R2 inventory, then disable the one-time purge endpoint.
- No image-byte backup is made, per the Owner's explicit instruction. Re-upload locally retained originals through the R2-backed Admin workflows after deletion.
- Keep Phase E copy-data migration marked abandoned/deferred. No legacy bytes are to be copied to R2.


### Build/deployment checkpoint — 2 December 2026

- GitHub CI run \`46773998876\` passed for application commit \`a15076437336be1b6181bbc1c9be9e5f4efecc22\`: TypeScript type-check, 66 automated tests, production build and Supabase Edge Function type-check all passed.
- Cloudflare Pages production deployment \`66771dde-a442-4566-b941-c64da72c1368\` succeeded for the same application commit. The new Admin cleanup page is included in the production bundle.
- An earlier CI attempt found a nullable Ad image type mismatch; the type was corrected and the complete subsequent CI passed.
- No deletion has run. The two Supabase buckets still contain all 1,390 images; all original DB references remain. Owner/staff session expiry, new-upload acceptance, purge click and post-purge verification remain open.


### Submission snapshot and audit-history refinement — 2 December 2026

- A database-wide read-only scan across public text, array and JSON/JSONB columns found 3 additional \`submissions.payload.payment_icon_url\` values. The cleanup RPC now removes only those embedded Supabase image URL values while preserving each submission row and all non-image payload data. Migrations \`20261201235625\` and \`20261201235728\` add and report this cleanup.
- The final full RPC rollback test reports 1,105 affected rows/references, including the 3 submission payload rows. The transaction was rolled back; these references remain until Owner runs the purge.
- The same scan found 133 \`audit_logs.details\` rows containing historical URL snapshots. These audit records are intentionally preserved unchanged to protect audit history; they are not active media URL references. The \`owner_public_profile_directory\` view is derived from \`owner_public_profiles.photo_url\` and will reflect the cleared base field.
- Post-purge global scans should therefore expect historical audit-log snapshots to remain; the acceptance criterion is zero active media-field, site-setting, submission-payload and storage-path references, not rewriting immutable audit history.


### RLS boundary note — preserve existing policies

- Existing Storage RLS INSERT policies remain unchanged for selected authenticated Admin/Staff prefixes in the two legacy buckets (business media, authority profiles, Government Jobs/Schemes and site media).
- Repository-wide upload-call search found no active direct Supabase Storage \`.upload()\` or \`createSignedUploadUrl()\` calls. Current website upload flows use R2 capabilities; the two remaining compatibility issuers now return R2 only.
- Because the Owner explicitly requires RLS preservation, this work does not remove or alter those Storage policies. A separately written authenticated client with a matching role/prefix could still upload directly to Supabase Storage. Absolute database-policy enforcement of R2-only writes would require a separate, explicitly approved RLS policy change. Do not describe the existing RLS layer as a complete direct-API upload lockout.


---

## Latest live R2 closeout verification — 2 December 2026

This addendum is the latest verified operational state and supersedes stale historical notes elsewhere in this plan that say the Supabase purge is pending or that R2 has only three private objects.

### Supabase purge and retirement
- [x] Owner confirmed Admin cleanup inventory reached zero.
- [x] Independent live SQL inventory: public `Hello Sadiqabad` = 0 objects / 0 bytes; private `hs-pending-business-media` = 0 objects / 0 bytes.
- [x] Independent active-reference scan across 19 current media-reference locations returned zero Supabase Storage URL/path matches. 133 historical `audit_logs.details` snapshots remain intentionally preserved.
- [x] One-time `purge-legacy-supabase-media` Edge Function is now deployed as version 3 with `verify_jwt=true`; it returns HTTP 410 and contains no service-role client, Storage inventory, database cleanup RPC or deletion logic.
- [x] Admin cleanup page is now a read-only completion notice and no longer calls the retired endpoint. Its production release awaits CI and the matching Pages deployment.

### Current R2 inventory and object metadata
- [x] Public bucket `sadiqabad-media-public`: 23 objects / 2,572,634 bytes.
- [x] Private bucket `sadiqabad-media-private`: 5 objects / 2,156,757 bytes (one existing JSON manifest and four private media images). Preserve every object.
- [x] Public image objects have `Cache-Control: public, max-age=31536000, immutable`.
- [x] Private image objects have `Cache-Control: private, no-store, max-age=0`; the private bucket has no public custom domain.
- [x] `media.hellosadiqabad.com` custom domain remains enabled on the public bucket, with ownership and SSL active and minimum TLS 1.2.
- [x] Current zone Cache Rules contain rules for `hellosadiqabad.com` assets/data/images/HTML only; no explicit rule targets `media.hellosadiqabad.com`. No unnecessary Cache Everything override or paid cache feature was enabled.
- [ ] Browser verification of response `Cache-Control` and repeat-request `CF-Cache-Status: HIT` remains pending. Assistant-side HTTP probe was blocked by runtime DNS resolution; Cloudflare object metadata is not proof of an observed edge cache HIT.
- [ ] Final owner cache test and manual R2 closeout acceptance remain pending.

### Safety boundaries
- Phase E legacy copy-data migration remains Owner-abandoned; do not use its Admin console or reopen its gates.
- Preserve Supabase Auth, Postgres records, Storage bucket definitions and existing RLS policies. Existing policies may still permit matching authenticated direct Storage API writes; do not claim an absolute R2-only lockout.
- No R2 objects, Supabase buckets, Auth users, database rows or historical audit records were deleted as part of this closeout.

### Endpoint retirement release verification — 2 December 2026

- [x] Latest documentation/source commit `c754b26a80fc0267c5db3c1546bf783733823a0b` was built and deployed successfully by Cloudflare Pages deployment `8cc025a4-fe7c-4520-ab36-edf53e692dd1`; the canonical `https://hellosadiqabad.com` alias is attached.
- [x] That exact Pages deployment reports successful queued, initialize, clone, build and deploy stages.
- [x] Supabase purge Edge Function version 3 is ACTIVE with `verify_jwt=true`; deployed source is the permanent HTTP 410 handler with no destructive code.
- [ ] GitHub Actions workflow-run/status lookup returned no run/status records for the new code/documentation commits, so CI is not independently marked passed. Pages build/deploy success is recorded separately and is not substituted for the automated test suite.
- [ ] Owner browser cache test and final manual R2 acceptance remain pending.


## Homepage bottom banner and website header logo — 2 December 2026

- [x] Added Admin upload controls directly below the existing Homepage Hero Banner section in **Admin → Settings & Pages** for the homepage bottom banner and website header logo.
- [x] Both controls use the shared Admin image pipeline: resize/re-encode to WebP, require output smaller than source, obtain the existing permission-checked single-use R2 capability, and upload to the public R2 bucket through `/api/media/upload`.
- [x] Added narrowly scoped purposes `footer-banner` and `site-logo` to both client and server allow-lists. Logo images are limited to 512px; footer banners use the 1920px banner dimension limit.
- [x] Added public `site_settings` keys `homepage_footer_banner_url` and `site_logo_url` without changing table schema, RLS, Auth, or existing settings.
- [x] Homepage now renders the configurable bottom banner instead of the retired hard-coded Supabase Storage URL. The header reads the public logo setting and falls back to the existing local `/site-logo.png` asset.
- [x] Applied migration `20261202090000_homepage_branding_image_settings`; production rows verified after apply.
- [ ] GitHub CI, TypeScript, full tests, production build, exact Pages deployment and live upload checks.
- [ ] Owner manually uploads a test footer banner and logo, verifies both appear, then confirms acceptance.
- **Preserve:** Existing hero banner, current site settings, existing public media objects, and default static logo remain intact. No old R2 object is deleted when a branding image is replaced or removed.


### Homepage branding release verification — 2 December 2026

- [x] Production Supabase migration version `20261202190108` is recorded; `homepage_footer_banner_url` and `site_logo_url` rows are present and `is_public=true`.
- [x] `create-admin-site-media-upload` is ACTIVE v2 with `verify_jwt=true`; server allow-list includes `footer-banner` and `site-logo`.
- [x] Cloudflare Pages deployment `c9c9feec-f20a-4fc0-be28-eb6235481c11` succeeded for exact `main` commit `1a377c5ac658ec526da149ce44909d137d710783`; canonical alias `https://hellosadiqabad.com` is attached.
- [ ] GitHub Actions workflow/status lookup returned no run/status records for the exact commit; do not mark CI or automated suite as passed.
- [ ] Owner browser checks and upload lifecycle acceptance remain pending.



## Admin Business image upload rate-limit fix — 3 December 2026

- [x] Production logs confirmed Admin Business Editor capability requests began returning HTTP 429 after the dedicated per-user hourly rate counter crossed 120. During the observed 11:47–12:10 UTC window, 98 upload capabilities and 22 delete capabilities were issued for the Admin account; the same rate counter also counts delete/cleanup operations.
- [x] Updated only `create-admin-business-media-upload`: IP ceiling is now 600 operations/hour and per-user ceiling is 480 operations/hour, allowing legitimate bulk business-media maintenance while retaining bounded abuse protection.
- [x] Preserved JWT verification, active Super Admin/authorized Staff permission checks, hashed IP/user keys, rate-limit RPC, compressed WebP requirement, 8 MB maximum, R2 capability scope, five-minute single-use capabilities and server-side R2 storage.
- [x] Supabase Edge Function `create-admin-business-media-upload` deployed ACTIVE v2 with `verify_jwt=true`.
- [x] GitHub CI run `47105376244` passed both `build` and `edge-functions` jobs (dependency security gate, TypeScript, automated tests, production build and Supabase Edge Function type-check). Cloudflare Pages production deployment `112bed96-37de-4070-9582-d326b5008f3f` succeeded for exact source commit `53aa2fb2ce1442666c491ca42f03fdc888af3ba2`. Supabase Edge Function is ACTIVE v2 with JWT verification enabled.
- [ ] Owner manually verifies logo and cover uploads from Admin Business Editor / Data Quality workflow; no Save action is needed to test the upload stage.
- **Preserve:** No database schema, RLS, Auth, existing media object, business record, or other Admin/site upload rate limit was changed.
