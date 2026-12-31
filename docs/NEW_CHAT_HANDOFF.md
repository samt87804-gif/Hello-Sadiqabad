## Active increment — Owner claim private-photo preview correction — 31 December 2026

- Production evidence confirms a fresh Claim Business request has a saved private WebP photo path and passed server-side private-photo validation. Admin preview capabilities were issued but remained unconsumed, showing the browser failed before reaching the private media Worker.
- Root cause: the Admin preview response hardcoded the canonical absolute `https://hellosadiqabad.com/api/media/private` URL. Opening Admin on `hello-sadiqabad-2bs.pages.dev` caused a cross-origin browser fetch failure ("Failed to fetch").
- Fix: Admin preview now uses same-origin relative `/api/media/private`, so the current production/Pages host handles the private capability request. Existing Admin authorization, single-use capability, private storage and approval identity checks remain.
- Removed the Admin replacement-photo button/workflow and disabled its Edge Function actions. Admin cannot upload or substitute applicant photos. Requests with truly missing original photos remain blocked rather than bypassing photo/identity verification.
- No DB migration or existing Owner request/Auth/business/media data was changed.
- Regression tests added for same-origin private preview and no Admin replacement capability. GitHub CI #3199 (`52934555133`) passed TypeScript, automated tests, dependency gate, production build and Edge Function checks. Exact Cloudflare Pages production deployment `79d268d0-52d4-468d-9e27-3f46047833b9` succeeded for application commit `25d3b8492e773943e09ad7ee998d1e227188126c`; `hellosadiqabad.com` remains assigned. Supabase `manage-owner-registration` v21 is ACTIVE with `verify_jwt=true`; live source read-back confirms the relative preview URL and no replacement actions. Production browser photo rendering and Owner manual acceptance remain pending.
- Public Add Business password and Confirm Password eye controls remain as previously implemented; no credential/Auth behavior changed.
- Active plan: `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.


## Active increment — Offer poster duplicate-approval protection and replacement recovery — 17 December 2026

- Production trace confirmed the cause of the missing public poster: the Admin Offer decision was submitted twice while the first request was still running. The first request published the object and committed the Offer; the second stale request retried the same object after private cleanup, then the old copy-failure handler consumed a `delete_public` capability against the already-published destination. The audit log and R2 capability records confirm the first DB approval and the later public rollback. The affected poster's private and public delete operations both completed; its original image bytes cannot be reconstructed from the database row alone.
- Admin Moderation Queue now guards each submission with an immediate in-flight ref and disables both Approve/Reject buttons while the decision is running.
- Added private `private.offer_poster_review_locks` with RLS enabled and no client policies/grants. Service-role-only claim/release RPCs serialize each pending Offer poster review; the atomic finalizer requires the active lock and releases it on success. Expired locks allow recovery after an interrupted request.
- `review-business-media` Edge Function v20 is ACTIVE with JWT verification enabled. It rejects an active duplicate lock, treats a completed approval idempotently, detects an existing destination object, and never deletes a potentially shared public object from the copy-failure path.
- Admin → Moderation Queue → Offer Posters now includes already-published posters and offers **Unpublish & allow replacement**. This uses the existing secure media finalizer and removes the old public URL/asset state so an Owner can upload a replacement.
- Owner → Offers → Edit Offer now exposes a replacement-poster picker when the Offer has no public poster. Upload uses the existing mandatory image pipeline: convert to WebP, resize, compress, require the processed file to be smaller than the original and no larger than 5 MB, then submit privately for Admin review. Existing Offer fields are not resubmitted by the separate replacement-poster action.
- Recovery for the affected Offer: Admin unpublishes its broken poster from the Offer Posters tab; Owner edits that Offer and submits the original image again; Admin approves the replacement in the standalone Offer Posters queue. Do not delete the Offer or any historical media/database records.
- Live migration ledger version: `20261217082538` (`20261217082538_offer_poster_review_lock.sql`). The lock table has RLS enabled, zero client policies, anon/authenticated SELECT=false and service_role SELECT=true. Both lock RPCs are service-role-only. Security advisor showed only the expected INFO notice for a private RLS table with no policies; no new authenticated SECURITY DEFINER exposure.
- Supabase `review-business-media` v20 ACTIVE; `verify_jwt=true`.
- GitHub main latest commit: `7af6150da6cc3b50d1bbea128f8fdf508ae648b4`. CI #3185 passed: 368 TSX tests + 132 Node tests (500 total), TypeScript, dependency gate, production build and Edge Function checks.
- Cloudflare Pages production deployment `fe6e9424-e27b-409f-b4d5-48e7f55e1178` is ACTIVE for the exact commit; `hellosadiqabad.com` remains an assigned project domain.
- Owner manual acceptance for duplicate-click prevention, public poster display and replacement recovery is pending. Use only clearly labelled `[TEST]` Offers for the new approval tests; no real customer data is required.
- Rollback: first redeploy the previous Edge Function and revert the UI changes; only then drop the lock RPCs/table and restore the previous private finalizer from migration `20261216085516`. Do not remove the lock table while v20 is serving requests.

## Active increment — Offer poster combined moderation and exact PKT timestamps — 16 December 2026

- Pending `owner_offer` submissions now include their attached private poster asset in the Admin Submissions & Claims query. The same card previews the private WebP poster beside Offer details and offers one Approve/Reject action for both.
- A new service-role-only RPC performs the Offer submission approval/rejection and poster asset state transition in one Postgres transaction. The Edge Function authenticates the Admin/staff JWT, verifies the same Owner/business, active Offers entitlement, private R2 path, file size, WebP MIME/signature and exact destination URL, copies the public object only after the Admin decision, then calls the RPC. If the DB transaction fails, public-object rollback/cleanup is attempted. Rejection leaves the poster private and uses the existing cleanup-job lifecycle.
- The RPC cannot be executed by anon/authenticated clients; live privilege check confirms service_role=true, authenticated=false, anon=false, and no authenticated EXECUTE on the private implementation. The Edge Function invokes it using the service-role client only after its own Admin permission check and passes the verified actor ID; the SQL function independently rechecks active Admin/staff permission.
- Existing Offer Posters tab is now explicitly the legacy/standalone queue for posters uploaded after an Offer was already approved. Posters attached to pending Offer submissions are not listed there and do not require a second decision.
- Moderation timestamps now show the server-created `created_at` date/time, including seconds, in `Asia/Karachi` for Submissions & Claims, Pending Reviews, standalone Offer Poster cards, and Business Field Approval submissions/media.
- Regression tests added for poster preview, combined decision, byte/path/entitlement checks, rollback/cleanup, RPC grants and PKT formatting.
- Supabase migrations applied: `20261216085118_owner_offer_submission_atomic_poster_review`, `20261216085135_fix_owner_offer_submission_poster_atomic_link`, `20261216085516_restrict_atomic_offer_poster_review_to_edge_service`.
- Supabase `review-business-media` is ACTIVE v18. GitHub CI #3178 (`49759863493`) passed TypeScript, 498 automated tests (366 TSX + 132 Node), dependency gate, production build and Edge Function checks for exact source commit `820e6d8261aff8700604c2a2a8157be6ee37b5d0`. Cloudflare Pages deployment `f364ec2f-338d-4142-bcec-24ed2699e796` succeeded for that exact commit and assigned `https://hellosadiqabad.com`. Owner manual tests for this increment remain pending. Owner-facing success message clarifies that one Admin decision approves or rejects both.
- Do not mark complete until CI, exact-commit Pages deployment and Owner's manual tests pass.

## Completed increment — Owner Orders hidden and Product WhatsApp CTA restored — 16 December 2026

- Owner manually confirmed all tests passed: Orders menu absent on desktop/mobile; `/owner/orders` redirects to Owner Dashboard; eligible published Product shows WhatsApp after hard refresh; CTA opens WhatsApp with a prefilled message and does not auto-send.
- All historical order, order-item, Customer Book, payment, notification and audit records remain untouched.
- Exact implementation commit `dab07d544b14acc0d916a6f6c9145c6b040cd419`; CI `49750451532` passed; Cloudflare Pages deployment `cd9e0c6d-ca2c-466d-bd61-128464a61a19` succeeded for that commit.

## Completed increment — Remove Owner Orders page and restore eligible Product WhatsApp CTA — 16 December 2026

- Owner explicitly confirmed: keep all order records in the database; remove only the Owner Portal Orders section/page. No data cleanup is authorized or required.
- Owner navigation no longer includes Orders; `/owner/orders` is an authenticated Owner redirect to `/owner`. The page component source is retained but is not imported or routed. All other Owner modules remain.
- Product WhatsApp CTA root cause: public business hydration loaded `plan` but did not populate `effective_features`; ProductDetail checks `effective_features.whatsapp`, causing eligible product pages to hide the CTA. Fix supplies the effective plan row/features/limits and uses `effectivePlanCode()` so expired Premium falls back to Free.
- Existing Pakistani mobile validation and plan entitlement check remain unchanged. No database/RLS/Auth/plan/number setting was changed.
- Added regression assertions in `scripts/owner-business-management-nav.test.mjs` and `scripts/whatsapp-only-ordering.test.mjs`.
- Exact implementation commit `dab07d544b14acc0d916a6f6c9145c6b040cd419` is on `main`. GitHub CI run `49750451532` passed TypeScript, automated tests, production build, dependency gate and Edge Function checks. Exact-commit Cloudflare Pages deployment `cd9e0c6d-ca2c-466d-bd61-128464a61a19` succeeded and assigned canonical `https://hellosadiqabad.com`. Production browser behavior and Owner manual acceptance remain pending.
- Owner manual acceptance passed on 16 December 2026 for Orders removal and eligible Product WhatsApp CTA behavior.
- Next approved backlog after current moderation increment: combined Income & Expense register and customer-wise Udhar Book. Existing Expenses, Customer Book and subscription Finance must not be repurposed.

## Owner-confirmed implementation — Orders hidden and Product WhatsApp CTA fix — 16 December 2026

- [x] Owner confirmed all manual tests for Owner Public Profile self-service removal passed.
- [x] Removed the Owner-facing Orders navigation item and page route. Legacy `/owner/orders` now redirects authenticated Owners to `/owner`; the Owner Portal no longer exposes the read-only archive.
- [x] Historical order, order-item, Customer Book, payment, notification and audit records remain untouched in the database. No database migration or deletion was performed.
- [x] Diagnosed why the public Product page hid WhatsApp: `hydratePublicBusinessRows()` loaded the business's `plan` row but failed to populate `effective_features`. ProductDetail correctly checks `effective_features.whatsapp`, so the CTA was suppressed even for eligible businesses.
- [x] Corrected public business hydration to resolve the effective plan (including expired Premium fallback to Free) and expose its features/limits to the Product page. Pakistani mobile validation and the plan entitlement gate remain intact; no entitlement bypass.
- [x] Automated tests, TypeScript, production build, dependency gate and Edge Function checks passed in GitHub CI run `49750451532` for exact commit `dab07d544b14acc0d916a6f6c9145c6b040cd419`.
- [x] Cloudflare Pages production deployment `cd9e0c6d-ca2c-466d-bd61-128464a61a19` succeeded for the exact commit; canonical alias `https://hellosadiqabad.com` is assigned.
- [ ] Production browser behavior and Owner manual acceptance remain pending; automated checks/deployment do not replace the Owner's live UI test.
- [ ] Owner manual acceptance for Orders removal and WhatsApp CTA visibility is pending.
- Offer poster one-decision moderation and exact PKT moderation timestamps remain approved backlog items for the next increment. Combined Income & Expense register, customer-wise Udhar Book and the WhatsApp CTA manual retest remain pending.

## Current handoff — owner acceptance and new backlog — 16 December 2026

- Owner confirmed all manual tests for Owner Public Profile self-service removal passed. Mark owner acceptance as passed; public `/owner-profile/:ownerId` and Admin-only visibility controls remain.
- Implemented on main in the current increment: removed the Owner Orders navigation/page route; `/owner/orders` redirects to `/owner`. User clarified database order records should remain, so no order rows or related history were deleted. All other useful Owner modules remain.
- New approved backlog: show the private Offer poster preview inside the same pending Offer request card and make Offer + poster approval/rejection one Admin decision. Poster must remain private before approval; retain all image compression, private R2 capability, byte/MIME/signature validation, entitlement and authorization checks. Remove the separate poster decision only after atomic finalization and failure cleanup are proven.
- New approved backlog: show exact server-created moderation submission date/time in Pakistan Standard Time (UTC+05:00), not date-only; never trust client timestamps.
- Previously requested combined Income & Expense register, customer-wise Udhar Book and missing product WhatsApp CTA diagnosis remain pending. Existing Expenses/Customer Book/Finance must not be repurposed; request exact product URL for WhatsApp diagnosis.

## Current handoff — Owner Portal scope clarification — 16 December 2026

- Owner confirmed: preserve all useful Owner Portal modules; only order creation/management is retired. Existing order/history records remain read-only and must not be deleted.
- Owner Public Profile self-service is removed from Owner navigation; legacy `/owner/public-profile` redirects to Owner dashboard. Public visitor `/owner-profile/:ownerId` and Admin-only visibility controls remain. No profile data or visibility rows are modified.
- Requested future additions: combined Income & Expense register and customer-wise Udhar Book. Existing Expenses is expense-only/Premium-gated; Customer Book is contact/order-history CRM, not an Udhar ledger. A feature-specific data/workflow design is required before implementation.
- Owner reports WhatsApp CTA is still absent from a published product page. Manual acceptance remains pending; do not bypass number validation, `whatsapp_enabled` or plan entitlements. Request the exact product URL for diagnosis.
- Application/docs commit `3f21ea70a9e4d048fb3f6c4a0c88cc4bee8d8e9a`; GitHub CI run `49748241769` passed; exact Cloudflare Pages deployment `94907449-cb3a-45a2-a3b0-fb11c91b41f0` succeeded with canonical alias. The Owner Public Profile removal is UI-only; Admin controls, public profile route, profile data, RLS and database remain unchanged. Owner manual acceptance passed: Owner confirmed all Public Profile removal tests on 16 December 2026.

## Active task — Owner claim daily rate-limit increase — 14 December 2026

- Owner asked to raise both daily request limits to at least 50 after the previous 20/IP and 3/email thresholds remained restrictive.
- `submit-owner-business-claim` now enforces **50 requests per 24 hours per source IP** and **50 per 24 hours per normalized email**.
- Independent photo issuance limits remain 12 per source IP per hour and 5 per business per 24 hours; do not confuse these with the two submission quotas.
- Existing origin checks, idempotency, published/unowned business validation, private compressed WebP photo checks, inactive Auth account, Admin review and atomic ownership finalizer remain unchanged.
- No DB migration/schema, RLS/Auth policy, rate-limit counter reset, existing data mutation or frontend change.
- Regression test asserts both 50/day caps and retained photo upload guards.
- Function commit `aadeb7fc79a97d2b7b1a8ce7ebe9421356d69c1d`; final regression-test commit `622fa4bb4861a4e9e727420bb372c68e6e720d67` (asserts both 50/day caps).
- Supabase `submit-owner-business-claim` is ACTIVE v13 (`verify_jwt=false` unchanged); production source read-back confirms both 50/day limits. Photo-upload endpoint remains v5.
- GitHub CI run `49300242026` for the exact test commit was in progress during the implementation; verify CI for the final documentation commit before reporting.
- Owner confirmed on 15 December 2026 that manual testing of the genuine Owner registration/claim journey after this change passed. Do not create dummy Owner/Auth/request data.
- Active feature plan: `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.

---

## Active task — Login-page Owner Portal registration with searchable business selection — 14 December 2026

- Owner requested that **Request a new Owner Portal account** on Login opens the same secure registration form as Claim Business, with a searchable Select Business step first.
- `/owner-register` now searches the live public `businesses` table by English and Urdu names. Only published rows with `owner_id IS NULL` are eligible. Results show category/area labels, debounce input and abort stale requests.
- Selecting a result opens the existing `ClaimBusinessModal`; it reuses existing password validation, confirm password, WebP compression, private R2 photo capability, idempotent claim submission, inactive Auth account and Admin approval flow. The page does not insert directly into `owner_registration_requests`.
- If no matching unowned published listing exists, the page links to `/add-business`; that separate moderated new-listing flow remains unchanged.
- Live RLS was read-only inspected. No database migration, RLS, Auth policy, Edge Function, or existing record changes were made.
- Code commits: `6fff19cbf30475733c9bed6864cee7022f4ebacf` (initial prop update), `13815c71ebe147b91b6530472f8580bd2c590e30` (search/select page), `b9608569328d87262571035e98cb4c78ef9b7b2f` (regression test), `eaef19ec01037dbb7c55a49176687039528365af` and `1ef4605e6ba41a4a611cac4e541aed02a8faee1c` (claim-form prop correction), and final application commit `341d8694b20db1e2c0339890c74c1589690247c1` (search state cleanup).
- Plan: `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.
- GitHub CI #3102 (`49281547403`) passed TypeScript, automated tests, dependency gates, SDK syntax checks, Supabase Edge Function checks and production build for exact application commit `341d8694b20db1e2c0339890c74c1589690247c1`.
- Cloudflare Pages deployment `7b812c2f-4429-4f1c-98ba-a7ed5ee0cfc5` succeeded for the exact application commit and assigned canonical `https://hellosadiqabad.com`.
- Owner manual acceptance for the searchable business picker was confirmed passed by the Owner on 14 December 2026.

---

## Active task — Owner claim form draft preservation during background updates — 14 December 2026

- Owner reported that opening Claim Business and typing into the form led to the page refreshing, clearing the entered details, and requiring re-entry.
- Root cause confirmed in `BusinessProfile.tsx`: every realtime revalidation set `loading=true`, replacing the whole profile with a skeleton and unmounting `ClaimBusinessModal`.
- Fixed on `main`: only the initial profile load shows the full-page skeleton. Background refreshes keep the existing profile and modal mounted; transient background failures retain the visible profile.
- Form data remains in component memory. No password, private photo, or Owner personal data is persisted to browser storage.
- Application fix commit: `3c3ca6f244c15835b6cc5084dc10620920f6b526`; regression test commit: `7b3a9ea18caab566eed69ed9d5002dea36d651e4`.
- Feature plan and roadmap updated; automated verification, CI, Pages deployment and Owner manual acceptance are pending.
- Manual acceptance after deployment: open an unowned published business → Claim Business → enter several fields → wait for or trigger a relevant profile realtime update → confirm the form remains open and all entered values/photo preview remain; then verify validation and normal submission.
- Active plan: `docs/ADMIN_PUBLIC_UI_RELIABILITY_FIXES_PLAN.md`.

---

## Active task — Public Business Profile Owner and Contact Card Placement — 14 December 2026

- Owner requested that the validated business phone and Call/WhatsApp actions appear in At a glance; the former side contact card becomes the Owner Profile card, with map below Owner details and Claim Business below the map only for unowned businesses.
- Implemented on GitHub main: At a glance now includes validated primary/secondary phone display, Call Now, plan-gated WhatsApp and existing Premium inquiry action. The side card reads only the redacted `owner_public_profile_directory` public view; it never reads private Owner account data. The map follows Owner details and Claim Business is conditional on `business.owner_id` being empty.
- Existing address/landmark, map directions, website, social links, Suggest Edit and claim modal remain available. No database, RLS, Auth, Owner visibility flags, business records or media were changed.
- Exact application commit: `f93726a89e6327ad2d9bd2fe3ddc97a2172bd1a4`.
- GitHub CI #3081 (`49269575643`) passed: TypeScript, automated tests, dependency advisory gate, SDK syntax checks, Deno Edge Function checks and production build.
- Cloudflare Pages deployment `357abe37-0fbe-45f3-9d7e-e468ba458c2c` succeeded for the exact application commit and assigned canonical `https://hellosadiqabad.com`.
- [ ] Owner manual acceptance pending: desktop/mobile, English/Urdu, Call/WhatsApp visibility and actions, public Owner photo/name visibility settings, map placement, Claim Business shown only for unowned businesses, and preservation of inquiry/address/social links.
- Feature plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`.

---

## Active task — Admin, Owner Claim and Public UI Reliability Fixes — 14 December 2026

- Owner confirmed all manual tests for the previous Owner Claim reliability release passed on 14 December 2026.
- New owner-approved scope covers five issues: business profile title beside logo; same-card Admin approval of Owner public profile photo/name/phone/email; resilient Owner submit/Admin approval confirmation; accurate Business Field Approval and Moderation Queue sidebar counts; desktop Portal Login/Translate visibility at 100% zoom.
- Source changes are committed directly to GitHub `main`; latest main commit: `8eb2b81a83b86776e3a97a26a40c476941eee052`.
- Public business profile H1 is positioned beside the logo; the existing desktop header keeps Portal Login and Translate in the action area and groups secondary navigation under More. Both are included in the deployed Pages build; visual owner acceptance is still pending.
- Direct Owner claim Admin card contains the submitted details/photo and four visibility toggles. All fields default OFF. Live `manage-owner-registration` v19 now persists the selected flags; JWT verification remains enabled. Production `owner_public_profile_directory` reads generated `public_*` columns, which are NULL unless each matching visibility flag and `is_public` are true.
- Owner submit reliability: `create-owner-registration-photo-upload` v5 and `submit-owner-business-claim` v11 are ACTIVE. Transient server failures are separated from validation errors; safe failures return retryable 503, provisional Auth cleanup failure returns non-retryable 500 with the account blocked/inactive. The browser retries with the same idempotency key and a newly authorized private photo after a confirmed retryable server failure. Admin `manage-owner-registration` retries only responses explicitly marked retryable and rechecks persisted state before showing success.
- Sidebar badges now refresh from permitted Admin realtime events, focus/visibility return and a 30-second aggregate-RPC poll. Sensitive `submissions` rows remain excluded from Postgres Changes. Current production counts: Business Field Approval **18** (15 actionable business requests + 3 standalone media) and Moderation Queue **3**.
- Existing migrations `20261214091332_admin_review_sidebar_badges` and `20261214091859_admin_review_sidebar_pending_media_counts` are already applied; no new migration or production data change was made in this increment.
- Cloudflare Pages deployment `1e90fae7-047f-40a1-89e9-a57b58758488` succeeded for exact main commit `8eb2b81a83b86776e3a97a26a40c476941eee052`; `npm run build` passed and canonical alias `https://hellosadiqabad.com` is assigned.
- Supabase function deployments compiled and are ACTIVE at the versions above. GitHub CI is not yet associated with the latest commits; GitHub CI #3071 (`49262867951`) passed on exact main commit `8eb2b81a83b86776e3a97a26a40c476941eee052`: TypeScript, Deno checks, automated tests, dependency gates and production build all passed.
- [ ] Owner manually verifies public profile name/logo alignment; selected/unselected fields and public redaction; Owner claim success page; Admin approval success popup/retry; sidebar counts against visible queues; desktop header at 100% zoom and mobile layout.
- Feature plan: `docs/ADMIN_PUBLIC_UI_RELIABILITY_FIXES_PLAN.md`.

---
## Previous task — Ownership claim reliability, photo recovery and Admin responsive UX — 11 December 2026

- Owner confirmed the original one-applicant workflow passed, then reported three live symptoms: claim form error although Admin received the request, submitted profile photo missing in Admin, and Admin approval Edge Function error.
- Live diagnosis confirmed the failure chain: browser cleanup capability was consumed while claim submission was still completing; request rows were committed with profile_photo_path values whose private R2 objects had already been deleted. A retry with the same email then hit Auth duplicate-email HTTP 409. Admin photo preview and approval both failed because the private object was missing.
- Two pending direct-claim requests were found with missing private R2 objects. They were not modified. Admin must reject those stale requests; if the rejection response says the Auth account was removed, the applicant can resubmit using the same email and a fresh photo. If the account remains banned because deletion failed, Admin must resolve the Auth state before reuse.
- Live migration `20261211134735_owner_claim_submission_idempotency` applied: unique UUID submission key; public direct inserts are explicitly blocked from setting it.
- Live `submit-owner-business-claim` v8: idempotent same-key/same-email+business retry; server revokes browser cleanup capabilities at submit start; browser must not delete a photo after submission starts; server owns cleanup for known failures.
- Live `manage-owner-registration` v16: stage-based safe diagnostic response/logging, clear missing-private-photo failure, and explicit Auth removed/blocked status on rejection. Admin remains JWT-protected.
- Frontend implementation prepared on current main base: persistent form idempotency key; safe retry message; responsive mobile-sheet/desktop claim form; Admin searchable mobile-first cards, auto private photo preview for pending requests, retry/full-size photo viewing, explicit photo errors and approval gating until photo + identity checks pass.
- [x] Final frontend, tests and docs committed to main at `824bb7d2cc75ccfadf7e2294034fbd1a3e71986e`; GitHub CI #3015 (`48796839571`) passed TypeScript, Deno checks, automated tests, production build and dependency/SDK syntax gates.
- [x] Cloudflare Pages deployment `86f48d83-723d-480f-9976-e3edabb12c11` succeeded for the exact commit and assigned canonical alias `https://hellosadiqabad.com`; live migration `20261211134735` and Edge Functions submit v8/Admin v16 were verified.
- [x] Owner confirmed all manual tests for this previous release passed on 14 December 2026.
- Read-only status totals for pre-12-Dec direct claims now show 2 rejected, 9 pending and 2 approved; this does not prove the two rejected rows are exactly the missing-photo pair or that Auth cleanup succeeded. Verify exact IDs/outcomes before reuse; do not alter records without direction.
- Do not delete, approve or otherwise modify the two stale pending requests during code verification. Feature plan: `docs/OWNER_PUBLIC_BUSINESS_CLAIM_REGISTRATION_PLAN.md`.

---

## Previous milestone — Multiple applicants and password visibility — 11 December 2026

- Multiple applicants can submit for the same unowned business; the existing `finalize_owner_registration` RPC remains the atomic ownership gate (`owner_id IS NULL`).
- Password and Confirm Password eye controls were previously deployed and remain in the claim form.
- Initial one-applicant manual acceptance was confirmed by Owner; two-applicant/rejection acceptance remains pending.



## Phase 0 audit — Owner Portal, Moderation & Product Ordering Simplification — 9 December 2026

- Owner approved Phase 0 read-only audit. Umbrella plan: `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.
- Phase 0 completed by inspecting current main source, relevant migrations, live Supabase schema/migration ledger/RLS, media Edge Functions, Guest Store Order path, Owner Store Orders, Admin queues, Owner navigation and public profile.
- Confirmed server-side blocker: `private.submit_owner_content_request` locks the business and rejects a duplicate pending request using `coalesce(payload.id,'')`; all new products have no ID, so a second pending new product for the same business is rejected. Owner UI counts pending capacity, but backend does not yet reserve multiple pending new-product slots. Active product trigger only counts active products.
- Product form has no file picker. It rejects owner-set `image_url`; product photos are separate compressed WebP → private R2 → media request → Admin media review and require an existing product ID. Live `business_media_assets_product_link_check` also requires a product ID for pending product media. A submission-scoped media link and coordinated approval/finalization are needed.
- Admin Moderation Queue's All filter does not aggregate new-business field review, reviews, business/product media or offer posters. Those are separate tabs/routes. Product payload cards are generic; correction cards show current → proposed values. Offer poster preapproval storage linking exists, but poster review remains separate after the parent offer is approved.
- Product Detail has Add to Cart and WhatsApp inquiry, not Buy Now. Existing Guest Store Order backend already rate-limits, idempotently creates orders, validates products/prices/payment/delivery, stores private order snapshots, and triggers Customer Book sync + Owner notification. Owner Store Orders reuses these records. WhatsApp must be prefilled only after save and manually sent; never expose guest access token in the message.
- Owner navigation has 5 groups/20 destinations; dashboard and Store Orders expose many KPIs, filters and advanced actions. Simplify top-level destinations and use progressive disclosure without removing capabilities.
- Public profile already has conditional section navigation and four-product initial display with View All. No single critical reason for wholesale redesign was found in code audit; remaining UX review should be evidence-based and Phase 5 manual acceptance is still pending.
- Live Supabase project is healthy; live migration ledger last version `20261207213924`. Reviewed tables have RLS enabled; private order/customer tables have no direct anon/authenticated grants/policies. No live schema/data/security changes made.
- No application code, database, Auth, RLS, storage, customer/order data or production behavior changed during Phase 0. Phase 1 implementation was separately approved by the Owner on 9 December 2026; it is now the only authorized active implementation scope.

---

## New Owner request — Owner Portal, Moderation & Product Ordering Simplification — 9 December 2026

- Owner requested a connected workflow review covering Public Business Profile complexity, product creation with image in the same submission, multiple concurrent pending product requests within plan limits, one complete Admin request card/decision, public Buy Now → saved Owner order → prefilled WhatsApp message, and a simpler but capable Owner Portal.
- Active umbrella plan: `docs/OWNER_PORTAL_PRODUCT_ORDERING_SIMPLIFICATION_PLAN.md`.
- Read-only source audit confirmed the existing public product detail pages, Add to Cart, single-business Guest Store Order backend, private Owner Store Orders and Customer Book synchronization. Reuse these; do not create a second order/customer system.
- Current Owner product form has an image URL field while primary/additional product photos are handled through a separate product-photo manager and separate media moderation. Plan proposes bundling the primary image into the complete product request using the existing compressed private-R2 pipeline.
- Current Moderation Queue uses tabs/filters; product photos, offer posters and new business field review have separate workflows. Plan proposes one All Requests inbox with type-aware complete cards while preserving secure type-specific decision handlers.
- Product detail currently offers Add to Cart and WhatsApp inquiry, not the requested Buy Now checkout + order-save + WhatsApp handoff. Plan proposes reuse of Guest Store Order creation and redirect only after server-confirmed save; WhatsApp is prefilled, never auto-sent.
- Centralized Shopping Marketplace remains cancelled. Direct buying from one business's own product page is a separate narrow workflow and does not revive that project.
- No code, migration, RLS, Auth, storage, customer/order data or production behavior changed in this planning commit.
- Next step: Owner review/approval of the plan, then Phase 0 read-only audit and one implementation increment at a time. Owner manual acceptance is not applicable to this docs-only plan and remains pending for future implementation.

---

## Current handoff — Owner Edit Listing unsaved draft preservation — 9 December 2026

- Latest implementation commits: `1985c3891e38bf36ccd2503964afb09e161d9519` (OwnerShell keeps Edit Listing mounted during background refresh) and `71ff657a55a9d07ccc524d192f487817577defce` (regression test).
- Root cause: returning to a tab triggers the existing visibility/lifecycle resync. OwnerListing refreshes its business data; OwnerShell previously replaced the editor subtree with a skeleton while loading, unmounting ListingEditor and losing unsaved React state.
- Fix: OwnerShell has an opt-in `keepChildrenMountedWhileRefreshing` behavior; OwnerListing opts in. Initial loading still shows a skeleton until a business is available. During background refresh, the existing editor remains mounted. ListingEditor still resets when business ID changes, isolating drafts between businesses.
- No localStorage/sessionStorage/IndexedDB persistence was added for private Owner data. No database, migration, RLS, Auth, business record, media upload or SEO change.
- Regression source-contract test added to `scripts/owner-business-management-nav.test.mjs`.
- [x] GitHub CI run #2933 (`48262937870`) passed TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function type-check for exact `main` commit `3740a1f52f7fd53fd0c9b65a1fb723c52c76c844`.
- [x] Cloudflare Pages deployment `808d237a-6517-4710-9e6e-723b83ad9392` succeeded for that exact commit; canonical alias `https://hellosadiqabad.com` assigned.
- [ ] Owner manual acceptance and real authenticated browser behavior confirmation pending. Test by typing in multiple Edit Listing fields without saving, switching to another Chrome tab, returning after a few seconds, and confirming every value remains; then switch businesses and confirm the other business does not inherit the unsaved values. Finally save and verify normal save behavior.

---

## Current handoff — Phase 5 post-fix SEO check — 9 December 2026

- Owner confirmed Phase 4 increment 2 manual acceptance: keyboard-only focus, screen-reader map description, direct Google Maps directions, Urdu RTL map, verified/unverified status and mobile/desktop. Phase 4 increments 1 and 2 are manually accepted.
- Owner approved the two malformed published business URL repairs. Live records were updated in place: پرویز موبائل `-fja` → `parvez-mobile-shop-sadiqabad-main-fja`; فیصل موبائل `-rvi` → `faisal-mobile-shop-khalid-bazar-rvi`. No row was inserted/deleted and no migration/RLS/Auth change was made.
- Verified legacy aliases retain both old slugs and resolve only to the matching currently published stable business ID. Browser routing replaces the old path with the current canonical slug; Googlebot/social crawler requests receive HTTP 301.
- Post-update DB audit: 585 published businesses, 585 valid slugs, zero leading-hyphen slugs.
- Production Googlebot checks: both old URLs returned HTTP 301 to their new canonical URLs; final responses were HTTP 200 with correct business title, self-canonical and LocalBusiness/BreadcrumbList JSON-LD.
- Production sitemap: HTTP 200 XML, 715 unique URLs and 585 business URLs; both canonical slugs included, old malformed slugs excluded.
- Latest URL-repair application commit: `6782176d83f373dad4db30a37dd283cbfb7689de`; GitHub CI #2925 (`48164402617`) passed TypeScript, tests, production build, dependency advisory gate, SDK Jobs syntax and Edge Function type-check. Exact-commit Pages deployment `87818fb6-a840-44e1-9163-8f4d5be8476d` succeeded and canonical alias is assigned.
- Owner confirmed all manual tests passed on 9 December 2026 for both old and new URLs: each old URL opened the correct business and changed to its canonical address; both new URLs opened the matching business. Manual acceptance for the two malformed-slug repairs is complete. Google indexing/ranking is not claimed.

- Phase 4 final trust audit passed read-only: public review query/RLS exposes approved reviews only; recalculate_business_rating recalculates from approved rows; 585 published business aggregates had zero mismatches; guard_business_columns protects verified/rating fields. No database, RLS, Auth or business data changed.
- Phase 5 increment 1 changes on main: Leaflet JS/CSS dynamically load only when the deferred map component mounts; profile cover image loads eagerly; map dynamic-load failure has a bilingual fallback; profile contact label/WhatsApp contrast improved; LanguageMenu and directions accessible names align with visible text; footer All Links button minimum height increased to 28px.
- Regression tests added for map asset deferral, cover loading, approved-review-only hydration, protected verified field source, contrast, accessible labels and footer target size.
- Latest application commit: b39a47555d84b90b394b69e5abbbd1f69184a24e (Phase 5 regression-test syntax fix; application behavior is the same deployed Phase 5 increment).
- Cloudflare Pages deployment dc7a80d5-1181-4db8-b95f-03f53566b8e9 succeeded for exact main commit b39a47555d84b90b394b69e5abbbd1f69184a24e; canonical alias https://hellosadiqabad.com assigned.
- GitHub CI run #2921 (48161857229) passed TypeScript, automated tests, production build, SDK Jobs syntax and Supabase Edge Function type-check for exact application commit b39a47555d84b90b394b69e5abbbd1f69184a24e. The earlier regression-test syntax error was fixed before this passing run.
- Project docs were updated on main; documentation CI #2923 (48162327147) and Pages deployment 5790b229-3904-434a-b44b-11121d8a0279 both succeeded.
- Owner manual acceptance for Phase 5 changes is pending. Test: map loads when scrolled into view and fallback works if unavailable; cover loads normally; contact/WhatsApp text is legible; language menu label is clear; directions link still opens the right business; All Links footer control is easy to tap; keyboard/screen-reader and English/Urdu mobile/desktop.
- Production SEO checks: Googlebot profile response HTTP 200 with business-specific title/description, self-canonical, OG title, one LocalBusiness/BreadcrumbList JSON-LD graph and H1. robots.txt HTTP 200 allows crawling and references sitemap. After slug repair, sitemap HTTP 200 with 715 unique URLs, 585 business URLs.
- Desktop Lighthouse baseline for one profile: Performance 90, Accessibility 91, Best Practices 100, SEO 100; LCP 1,454 ms, CLS 0.0036, TTFB 136 ms. Mobile profile Lighthouse and post-fix Lighthouse rerun were unavailable due OpenSEO credits; no mobile score or speed improvement claimed.
- Historical Phase 5 baseline issue resolved on 9 December 2026: both malformed published slugs now have valid canonical URLs and verified 301 aliases; sitemap includes all 585 published businesses. Owner manual acceptance is complete.
- Plain non-JS OpenSEO crawl flagged SPA-shell content/canonical warnings; direct Googlebot Browser Rendering verified the profile metadata. JavaScript-rendered crawl was not run because available credits were insufficient. No Google indexing/ranking claim.
- No schema/RLS/Auth, image-upload/compression pipeline, business/customer/order data or plan entitlement changes.
- Phase 5 post-fix SEO follow-up (9 Dec 2026): Search Console property sc-domain:hellosadiqabad.com returned data for 8 Nov–5 Dec 2026. Homepage 353 clicks/556 impressions (avg position 2.8); /map 28/1,613 (CTR 1.74%, avg position 7.8); Main Street area 6/256 (CTR 2.34%, avg position 6.2). /add-business is correctly excluded by noindex (Google last crawled 5 Dec).
- New Parvez/Faisal canonical URLs currently show “URL is unknown to Google”; they were only deployed 9 Dec, so indexing is not expected to be immediate. Google inspection still shows the Inspire (-1h0) and Bakhtawar (-gn7) canonical URLs as 404 based on last crawl 8 Dec, before the 9 Dec redirects; re-inspect after Google recrawls. No indexing claim.
- Plain OpenSEO audit `2f0e3843-4212-4b17-8d5b-098616921cd7` completed a 50-page non-JS sample: 0 critical issues, 50 JavaScript-rendering warnings, 48 canonical-to-home informational rows, 665 URLs not crawled. The tool read the SPA shell only (0 words/H1/links), so these warnings are not evidence of Google exclusion or actual rendered canonical defects. Lighthouse failed on all 20 mobile/desktop samples with `INSUFFICIENT_CREDITS`; JS-rendered crawl attempt was refused for insufficient credits. No post-fix Lighthouse score or speed gain is claimed.
- OpenSEO project research log updated with this evidence. Next safe action: obtain sufficient OpenSEO credits or another approved equivalent measurement source, then rerun mobile/desktop Lighthouse and a JavaScript-rendered representative crawl.

---

## Public Business Profile — profile layout refinements — 9 December 2026

- [x] Keep the cover image at 16:9 on mobile and use a shorter 16:4 frame from the desktop breakpoint upward.
- [x] Keep the complete Home / Category / Business breadcrumb and PKT Open Now status in one clean row immediately below the cover, never over the cover image.
- [x] Avoid repeating Category, primary phone and address facts in the quick-facts area; keep category in the breadcrumb, area in quick facts, and contact/address information in the dedicated contact section. The primary phone value is rendered once as a validated clickable tel link.
- [x] Remove the duplicate mobile sticky action bar (Call, WhatsApp and Bookmark); retain the single phone link, WhatsApp and Inquiry actions in the contact section and the existing share/save/QR controls in the cover header.
- [x] Show only the first four existing published products initially. Add an accessible View All / Show Less control that expands or collapses the already-fetched catalogue; reset the expanded state when navigating to another business.
- [x] Preserve existing product query bounds, entitlement checks, product detail links, variants, prices, image fallbacks, cart/store checkout, business data, SEO and offline behavior. No database, RLS, Auth or image-upload changes.
- [x] Add regression coverage for responsive cover ratios, breadcrumb/status placement, single phone/address display, no duplicate sticky actions and four-product View All behavior.
- [x] GitHub CI run #2900 (`48143681653`) passed for exact application commit `7d16634c11bc6b6ffe58a2dd62a261ed23b1b4e3`.
- [x] Cloudflare Pages production deployment `379948c1-d71c-463c-954e-c5c65f40bbd0` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed desktop/mobile cover, breadcrumb/Open Now, duplicate-information/actions and four-products-plus-View-All checks passed in English and Urdu.
- [x] Owner confirmed gallery Lightbox open/swipe/zoom/close and deferred video/map loading/playback/marker checks passed.
- Latest application commit: `7d16634c11bc6b6ffe58a2dd62a261ed23b1b4e3` on main.
- No database/schema/RLS/Auth/business/customer/order/image-upload changes were made.

- CI run #2900 (48143681653) passed all jobs for the exact application commit.
- Exact-commit Cloudflare Pages production deployment 379948c1-d71c-463c-954e-c5c65f40bbd0 succeeded; canonical alias https://hellosadiqabad.com is assigned.
- Owner confirmed all profile-layout, gallery Lightbox and deferred video/map manual checks passed on 9 December 2026; Phase 3 manual acceptance is recorded. Next active work is Phase 4 increment 1 manual acceptance.
---

## Public Business Profile — Phase 3 increment 2 — current checkpoint — 8 December 2026

- Owner confirmed all Phase 2 quick-facts manual tests passed on 8 December 2026. Phase 1 navigation and Phase 2 quick facts are manually accepted.
- Phase 3 increment 1 now renders every active offer returned by the existing published-business query, with its available image, valid discount label, validity end date and canonical offer-detail link when a slug exists.
- Product cards use a consistent image area, fall back to the first existing product photo, de-duplicate additional photos, show active variant chips and calculate the price from active variant overrides/base price. Unknown or invalid prices are omitted.
- Existing bounded product query, business plan entitlement, active offer source, publication/moderation rules, product/offer canonical URLs, offline snapshot behavior, image upload/compression pipeline, cart/store checkout and Store Orders are preserved. No database, RLS, Auth, business or customer/order data changed.
- Added `src/lib/businessProfileCatalog.ts` and unit tests for accurate variant price ranges and discount validation; source-contract tests added to `scripts/business-profile-mobile-ux.test.mjs`.
- GitHub CI run `48130130286` (run #2890) passed TypeScript, automated tests, production build, dependency advisory gate, Cloudflare SDK syntax and Supabase Edge Function type-check for exact application commit `88bc8804444fc602a2ec4fbeb0b1bc9d30837e6d`.
- Exact-commit Cloudflare Pages deployment `c880551c-3cd5-4c70-8eb7-30f99a8a3953` succeeded and assigned canonical alias `https://hellosadiqabad.com`.
- Owner confirmed all eight manual acceptance checks for Phase 3 increment 1 passed on 8 December 2026, including offers, product cards, variants, missing image/price states, Urdu/English on mobile/desktop, product details and existing Cart. Increment 1 is manually accepted.
- Phase 3 increment 2 now defers video iframe loading using native lazy loading and defers Leaflet map creation/tile requests until the map approaches the viewport. Gallery images already had native lazy loading and async decoding; Lightbox remains unchanged.
- Increment 2 preserves the existing OpenStreetMap provider, coordinates/marker, map dimensions, section anchors, public offline snapshot and Free/Premium gates.
- GitHub CI run `48132096844` (run #2892) passed build and Edge Function jobs for exact commit `7e676939f3a6d9c02fbcfa299610b4233c923efc`.
- Exact-commit Cloudflare Pages deployment `ce2c1c2a-56d5-4968-a1f8-441ae6969be5` succeeded and assigned canonical alias `https://hellosadiqabad.com`.
- Owner manual acceptance for increment 2 remains pending.

### Owner-reported gallery and cover fixes — 8 December 2026

- [x] Fix gallery viewer placement by rendering the Lightbox through a portal directly under `document.body`; this prevents transformed page-entry ancestors from trapping the fixed overlay and interfering with page scroll.
- [x] Add an explicit image-loading option to the shared image component. The active full-size Lightbox image now loads eagerly while normal profile/gallery thumbnails retain lazy loading and async decoding.
- [x] Change the public business cover viewing frame from fixed heights to a responsive 16:9 aspect ratio; existing source image and cover fallback behavior remain unchanged.
- [x] Add regression source-contract tests for portal rendering, eager active-photo loading, default lazy loading and the 16:9 cover frame.
- [x] GitHub CI run `48138671310` passed automated tests, TypeScript, production build and Edge Function checks for final exact commit `9702cc1c2d361f0ee447d72a71f2266e0e640b36`.
- [x] Cloudflare Pages deployment `33636654-56c6-4585-a2bf-7243319d8fe9` succeeded for that exact commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed gallery Lightbox no-freeze, close/next/previous/swipe/zoom and responsive cover checks passed.
- [ ] Production browser behavior and Owner manual acceptance remain pending until Owner confirms the tests.
- Active plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`.

## Owner decision — Centralized Shopping Marketplace CANCELLED — 8 December 2026

- The separate Centralized Shopping Marketplace plan is cancelled. Do not resume, implement, or schedule work for it unless the Owner explicitly gives fresh approval.
- This cancellation does not cancel existing individual product detail pages, existing cart/store checkout code or approved Owner Store Orders. Preserve those workflows; do not expand them into a centralized cross-business marketplace.
- Public Business Profile Phase 3 is a presentation improvement to existing business-owned products/services/offers only. It does not authorize a new marketplace, checkout or delivery network.

---

## Public Business Profile UI/UX — initial release checkpoint — 8 December 2026

- Owner approved the roadmap and directed work to start with Phase 1 Public Business Profile.
- Read-only audit completed against latest main. Existing profile already supports bilingual identity, verification, hours, products, active offers, services, gallery/videos, reviews, contact actions, map/location, sharing/favourites, public Owner profile, offline snapshot and SEO metadata/schema.
- Initial UI increment adds top-level in-page navigation to available profile sections and anchor targets; it also gates the desktop Call Now action on existing Pakistani phone validation. No database/RLS/Auth/plan/business-record/media changes.
- Store payment methods are not displayed: the public BusinessRow contract does not include a business payment-method field, and Store checkout configuration's public visibility has not been approved/verified for this profile use.
- Active plan: `docs/PUBLIC_BUSINESS_PROFILE_UX_PLAN.md`. Remaining profile hierarchy, device testing, performance and Owner manual acceptance are tracked there.
- Baseline before this work: main commit `56cd4d29e631d33ea1e40345d551198bc446b908`; GitHub CI run `48025513214` passed; exact-commit Cloudflare Pages production deployment `4338afd9-3390-4b11-8087-1f3e2980ac84` succeeded and canonical alias was assigned.
- Final verification: GitHub CI run `48072164898` passed all jobs for main commit `6ec2030a929824fc14e5db49e8ab4177c34a85ff`; exact-commit Cloudflare Pages deployment `1b2b2a79-4a91-4678-947a-05e48a9fc5c4` succeeded with canonical alias `https://hellosadiqabad.com`. Automated checks are passed; production UI and Owner manual acceptance are still pending.
- Runtime could not resolve github.com for a local clone, so no separate local command run is claimed. Exact-commit GitHub CI passed all required jobs and Pages production deployment succeeded. Production browser/device and Owner manual acceptance remain pending.

---

## Owner Premium Free Trial — implementation checkpoint — 8 December 2026

- Owner confirmed lifetime policy: one approved trial per Owner account, for exactly one selected business; rejected applications do not consume the trial.
- Live Supabase migrations `20261207204026_owner_premium_free_trial`, `20261207204103_guard_premium_trial_submission_workflow`, `20261207204653_premium_trial_pending_owner_unique_guard` and `20261207204831_premium_trial_finance_metrics_and_action_guard` applied.
- Database foundation includes private RLS-protected trial ledger, server-validated Owner request RPC, moderation-authorized Admin review RPC, one-time Owner uniqueness, immutable trial identity/period, submission insert/update guards, notifications/audit events and a 15-minute expiry-status job.
- Approval activates Premium only for the selected published Free business for one calendar month. Existing effective-plan expiry behavior falls back to Free without deleting saved data.
- Paid Premium request/payment verification remains separate; verified paid period starts after the trial expiry. Free trial approval creates no Finance receipt and trial-only access is excluded from paid Finance subscription counts. Guest Checkout remains locked.
- Owner Plan & Payment and Admin Moderation Queue UI are deployed. Automated CI and Pages deployment pass on commit `c1b0e2418e4fdad7cb1bac033dce465dfb8f2765`; Owner manual acceptance remains pending.
- No real Owner/business/trial request or Finance/payment record was created for testing.
- Feature plan: `docs/OWNER_PREMIUM_FREE_TRIAL_PLAN.md`.

---

## Current handoff — Owner Premium UI and offer poster fixes (8 December 2026)

- Owner confirmed all previously supplied Premium Free Trial manual tests passed. The lifetime-one-trial-per-Owner rule and paid-upgrade path remain in force.
- Latest source commit: `d8ed88192641388478cf02b42ad30d085da223a0` on `main` (Admin private poster previews are loaded in batches of four and the review queue has an explicit Refresh action).
- GitHub CI run `47930111977` passed both jobs: TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax check and Supabase Edge Function type-check.
- Exact-commit Cloudflare Pages production deployment `ba41e0e0-1d82-4eda-9e06-0de84ce421d6` succeeded and the canonical alias `https://hellosadiqabad.com` is assigned.
- Supabase migration `20261207213924_owner_offer_preapproval_poster_upload` applied. `create-business-media-upload` deployed as version 11; JWT verification remains enabled.
- Implemented: Products loads plan limits; Premium Analytics has KPIs/chart/search terms/daily breakdown/CSV; Owner can select a poster during Offer creation; Admin → Moderation Queue → Offer Posters reviews and publishes it after the parent Offer is approved.
- Next required step: Owner/Admin manual acceptance for Products, Analytics, offer poster upload, parent offer approval/rejection, poster approve/reject and private cleanup.
- Analytics note: the live `owner_dashboard_stats` RPC currently returns an empty `top_search_terms` array because existing search logs do not attribute a query to an individual business. The UI intentionally shows a truthful empty state; no search terms are fabricated. Per-business search-term attribution remains a separate future increment.
- Relevant docs: `docs/OWNER_DASHBOARD_ANALYTICS_REPORTS_PLAN.md`, `docs/PHASE_5_ADVANCED_OFFERS_AND_PRODUCT_LINKING_PLAN.md`, `docs/OWNER_PORTAL_AUDIT_AND_IMPROVEMENT_PLAN.md`, `docs/OWNER_PLAN_PAYMENT_ACCEPTANCE_CHECKLIST.md`.


## Owner decision — WhatsApp-only product enquiries and order-system retirement — 15 December 2026

- Owner explicitly chose a WhatsApp-only product enquiry workflow: remove Add to Cart, cart, checkout, Buy Now and customer order forms. Product detail retains approved images, bilingual product information, price/variants, canonical URL and sharing; the primary action opens the business WhatsApp chat with the exact prefilled text “Mujhe is product ke baare mein mazeed info chahiye”, product title, short details and canonical URL. The customer still presses Send.
- Product Detail no longer offers a phone-call CTA; it shows the business WhatsApp contact when the existing number validation, whatsapp_enabled setting and plan entitlement permit it. Existing checks validate Pakistani mobile format and business configuration; they do not prove WhatsApp account ownership by OTP.
- Owner order creation and order-management workflows are retired. Existing order/customer/payment/history data must remain intact. The Owner can view historical order summaries in a read-only archive; Owner order write RPC access is revoked while read-only queries remain available. No historical row, Customer Book row, payment evidence, notification or audit entry is deleted or rewritten.
- Guest checkout was already launch-locked; this change does not unlock it. Public cart route/provider are removed. Owner dashboard no longer fetches or displays recent-order, payment-snapshot and buyer-insight panels. Store payment setup is removed from Owner navigation/routing; Customer Book, Expenses, subscription Finance and product catalogue remain separate.
- Rollback is reversible: restore the Owner RPC grants, restore the prior application commit/route and re-enable cart/provider only through a separately reviewed release. Database records remain untouched.
- [ ] Application changes and migration committed to main.
- [ ] Automated checks, CI and exact Pages deployment.
- [ ] Live migration applied and authenticated function grants verified.
- [ ] Production browser behavior and Owner manual acceptance.


## Additional order-reminder retirement — 15 December 2026

- Live cron audit found the active job owner-store-order-notification-reminders running every minute. It is now scheduled for retirement because no new store orders or Owner order operations are supported.
- Migration removes only this scheduled job. It does not delete notification history or order rows. Rollback recreates the same named job with its original one-minute schedule and command.


## Current handoff — WhatsApp-only product enquiry and Owner order retirement (15 December 2026)

- Owner explicitly confirmed: **WhatsApp enquiry only**. Public product details retain approved product information, photos, price/variants and canonical URL. The main CTA opens WhatsApp with “Mujhe is product ke baare mein mazeed info chahiye”, product title, short details and canonical product URL prefilled. Customer must press Send. Product Detail no longer shows a phone-call CTA.
- Cart provider, cart route and cart page source removed. Owner Store Payment Setup route/navigation removed. Owner dashboard no longer fetches recent order/payment/customer insight panels. Owner can open **Order History (Read-only)**; Customer Book, Expenses, historical Finance and catalogue remain.
- Owner order create/update/duplicate/fulfilment/payment/dispatch/note/archive RPC execute grants revoked for authenticated. Read-only order query remains granted. Guest checkout was already launch-locked and remains locked.
- Scheduled cron job owner-store-order-notification-reminders (every minute) unscheduled. Existing notification/history rows were not deleted.
- Live data verification after migrations: 1 store order, 1 order item, 1 Customer Book record remain. Authenticated Owner order mutation function check=false; read-only query check=true; reminder cron count=0.
- Supabase migration ledger versions: 20261215135313 (disable_owner_store_order_mutations), 20261215135650 (disable_owner_store_order_notification_reminders). Repository filenames are aligned with these exact versions.
- Implementation commit f9885c018f26121dacad80e222c98b6fc1bf574e; GitHub CI #3127 / run 49556731173 passed; exact-commit Cloudflare Pages production deployment b10a0f1a-f5bf-43b0-afa5-31bd4d685722 succeeded. Follow-up migration-filename alignment commit: fd998b769ac9355fab15ccc4f8d34bb32e4ad34d.
- **Manual acceptance is still pending.** Do not mark the task complete until the Owner verifies the public product detail/WhatsApp flow and read-only Owner history in production.
- Important caveat: existing WhatsApp checks validate Pakistani mobile format and business settings/plan entitlement; they do not prove WhatsApp account ownership by OTP. Do not describe the account as OTP-verified.
- Rollback preserves all rows: restore the exact authenticated grants in the first migration and recreate the named one-minute cron schedule in the second; reintroduce cart only through a separately approved release.

### Manual tests awaiting Owner confirmation
1. Open a published business product detail page on https://hellosadiqabad.com/product/<slug>: confirm images, title, details, price and variants remain visible; no Add to Cart, View Cart, Buy Now, checkout or phone Call button appears.
2. Confirm the WhatsApp button displays the business WhatsApp number and opens the correct chat with the predefined Roman Urdu message, product title, short details and product URL prefilled. Confirm the message is not auto-sent.
3. Owner login → Order History (Read-only): confirm the old record is visible and no create/edit/status/payment/dispatch/archive controls exist.
4. Owner dashboard: confirm Store Activity, payment snapshot, buyer insights and Add Order shortcuts are absent; Products, Customer Book, Expenses and historical Finance remain available.
5. Try opening the old /cart and /owner/store-settings paths directly: cart must not expose a checkout page and Store Settings must no longer be accessible.


### Verification and deployment — 31 December 2026

- GitHub main final application/test commit: `d22ab1ddd7db4b99d0e4859c10ab5613d7443401`; documentation release evidence is being recorded in this follow-up.
- GitHub CI #3191 passed: Edge Function type checks, TypeScript, 368 TSX tests, 134 Node tests, production build, dependency security gate and npm audit. The transitive `ws` dependency was patched from 8.23.0 to 8.23.4; `npm ci` and the high/critical audit gate now pass.
- Cloudflare Pages production deployment `39447f28-60ea-4c98-8365-d988e17cda4a` succeeded for exact commit `d22ab1ddd7db4b99d0e4859c10ab5613d7443401`; `hellosadiqabad.com` remains assigned to the project.
- Supabase `manage-owner-registration` Edge Function v20 is ACTIVE with `verify_jwt=true`. Existing `submit-owner-business-claim` v13 remains ACTIVE and retains the server-side cleanup-capability revocation safeguard for new claim submissions.
- Public Add Business Browser Smoke #81 ran against production: mobile and desktop both passed taxonomy, responsive layout, preview privacy, consent, image retry **and the new independent Password/Confirm Password visibility checks**. The overall smoke workflow then failed in its separate pre-existing Government Jobs share test: it expected one WhatsApp link but found two on `/government-jobs/network-support-consultant-cga-2026`. No Government Jobs feature or smoke assertion was changed because it is outside this requested scope.
- No database migration, Auth account, profile, business, RLS policy or existing request row was changed during implementation or diagnosis.
- Admin replacement-photo end-to-end manual acceptance remains pending. The original missing R2 object is unrecoverable; the applicant must supply/confirm the replacement image. Admin approval remains gated by successful preview plus identity/authority verification.
