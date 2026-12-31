# Public Business Ownership Claim & Owner Registration Plan

**Approved:** 11 December 2026  
**Scope:** A visitor claims an already-published business that has no linked Owner, submits Owner registration details and credentials, and receives access only after Admin approval.

## User-approved workflow

1. A published business with `businesses.owner_id IS NULL` displays **Claim Ownership** directly below its Location map/location section.
2. The claimant submits full name, phone, email, profile photo, password and confirm password.
3. The photo is resized and re-encoded to WebP in the browser, then uploaded to private R2 storage. Confirm password is client-only.
4. A server-side Edge Function creates a Supabase Auth user, confirms the email for the manually reviewed workflow, applies a long ban, ensures the Owner profile is inactive, and inserts a pending `owner_registration_requests` row linked to the existing business.
5. Admin → Owner Registration Requests shows the submitted identity/contact details, business profile link and private photo preview. Admin must confirm independent identity and business-authority verification before approving a direct claim. Password is never shown to Admin or stored in application tables.
6. Rejection marks the request rejected, removes the locked Auth identity where possible, and cleans the private photo. If Auth deletion fails, the account remains banned and inactive.
7. Approval conditionally links the existing published business to the claimant, promotes the photo into `owner_public_profiles` and the account's private `profiles.avatar_url`, activates/unbans the same Auth user, and keeps all public owner-profile visibility flags disabled by default. The claimant signs in with the exact email/password submitted.
8. If Auth activation fails after ownership has been committed, Admin can retry account activation without repeating ownership assignment.

## Existing system preserved

- Existing legacy standalone Owner registration requests continue to use the email-invitation approval path.
- Add Business-linked Owner registrations continue through Business Field Approval and the existing direct-registration activation workflow.
- Existing business listing data, business IDs, submissions, published status, and owner assignments are not recreated or replaced.
- The existing `finalize_owner_registration` service-role RPC remains the single ownership assignment path and only links a published business whose `owner_id` is still null.

## Admin private-photo preview correction — 31 December 2026

- A fresh Claim Business submission was confirmed in production with a valid private WebP path, a successful server-side private-photo validation capability, and a pending request row. Admin preview capabilities were issued, but remained unconsumed because the browser never reached the private-media route.
- Root cause: `manage-owner-registration` returned the canonical absolute `https://hellosadiqabad.com/api/media/private` URL. When Admin was opened on the Cloudflare Pages preview hostname, the browser made a cross-origin fetch and failed before the single-use private R2 capability reached the media Worker. This presented as "Failed to fetch" and kept approval disabled.
- Admin preview now uses the relative same-origin `/api/media/private` route. The existing single-use private capability, Admin permission check, private R2 storage, image validation and identity/authority approval gate remain unchanged.
- Removed the Admin replacement-photo upload UI and its `prepare_photo_replacement` / `replace_photo` Edge Function actions. Admin cannot upload or substitute an applicant's photo. If a historical request truly has no saved photo or its original object is genuinely missing, it remains blocked; do not bypass verification or mutate its identity data.
- Added regression coverage for same-origin preview routing and the absence of Admin replacement controls/actions. No database migration or existing request/account/business/media data change is required.
- Application commit `25d3b8492e773943e09ad7ee998d1e227188126c` is on `main`. GitHub CI #3199 (`52934555133`) passed: TypeScript, automated tests, dependency gate, production build and Edge Function checks. Cloudflare Pages production deployment `79d268d0-52d4-468d-9e27-3f46047833b9` succeeded for the exact commit; canonical `https://hellosadiqabad.com` is assigned. Supabase `manage-owner-registration` v21 is ACTIVE with `verify_jwt=true`; live source read-back confirms same-origin preview and no Admin replacement actions. Production browser preview and Owner manual acceptance remain pending.

## Production incident diagnosis and reliability design — 11 December 2026

- Live request logs, R2 capability records and private-bucket object inventory confirmed the failure chain: the browser's photo-cleanup capability was consumed while the claim submission was still finishing. The Edge Function subsequently committed the pending request, leaving its `profile_photo_path` pointing to an object that had already been deleted. The public form could therefore report a failure while Admin still received the request.
- A subsequent retry with the same email reached Supabase Auth's duplicate-email guard and returned HTTP 409 even though the earlier request was already in the Admin queue. This made the form's error misleading and encouraged repeat attempts.
- The missing private R2 object explains both Admin symptoms: the private preview endpoint returned “Private image was not found”, and approval failed while reading the same private object before ownership finalization.
- Two existing pending direct-claim records were read-only checked; both referenced private R2 objects that no longer exist. A later read-only aggregate check of pre-12-Dec direct claims showed 2 rejected, 9 pending and 2 approved. This aggregate does not identify whether the two rejected rows are exactly the stale-photo pair, and does not prove Auth deletion/block status. No request, Auth account, business owner assignment or photo record was changed by this follow-up. Verify the exact request IDs and Auth outcomes before any reuse; never approve a request whose private photo is missing.
- Reliability fix: a browser-generated `claim_submission_key` is persisted with a unique index; retries with the same key or same email/business return the existing request rather than creating a second Auth account. At the start of server submission, the server consumes/revokes the browser's cleanup capability for that object. After submission begins, the browser never deletes the photo; the server alone cleans photos for definitive failures.
- Admin review now loads private photos into an explicit preview state, reports missing/invalid photos, and disables approval until the photo is actually available and identity/authority verification is confirmed. The review cards use a responsive mobile-first layout with a two-column desktop grid, search and full-size photo inspection.
- Approval failures now carry a stage code and safe request correlation ID; server logs record the failure stage without logging applicant email, password, photo bytes or capability tokens. Rejection reports whether the Auth account was removed or remains blocked.


## Security and data safeguards

- Password is sent only to the server-side Supabase Auth Admin API; it is never inserted into `owner_registration_requests`, `submissions`, public business data, logs, or Admin UI.
- Confirm password is checked in the browser and is never sent to the server.
- Profile photos must be compressed WebP, at most 8 MB, and are uploaded to private R2 with single-use, short-lived capabilities.
- Admin photo previews require an authorized `owners.create` actor and a single-use private-read capability.
- Public upload/submission Edge Functions intentionally have gateway JWT verification disabled so anonymous visitors using the site's publishable key can reach them; they enforce origin checks, business eligibility, rate limits, compressed-photo validation and single-use private R2 capabilities server-side.
- Direct public inserts into `owner_registration_requests` cannot set `business_id`, `direct_auth_user_id`, `profile_photo_path`, or `claim_submission_key`; the server function creates those rows.
- Multiple applicants may submit pending/processing claims for the same business. The per-business unique index and request-time duplicate guards are removed. The existing `finalize_owner_registration` RPC remains the atomic final gate: it links only a published business whose `owner_id IS NULL`. After one applicant is approved, the other requests remain visible to Admin but cannot be approved because the business is already linked.
- Public owner-profile visibility flags (`is_public`, `show_photo`, `show_name`, `show_phone`, `show_email`) default to false. The same approved photo is saved to the private Owner account profile field `profiles.avatar_url`. Public profile directory access continues through the redacted view only.
- Email is manually confirmed by the Admin review workflow; this feature does not send a separate email-verification link. Admin must independently verify identity and authority before approval.

## Implementation checklist

- [x] Read master instructions, repository working rules, current Owner registration plan and current production schema.
- [x] Confirm current unowned-business inventory and existing request/index state before changes.
- [x] Apply additive migration `20261211111441_owner_business_claim_registration`.
- [x] Refine the active-claim index in `20261211112443_allow_reclaim_after_owner_unlink` so approved history does not block a later claim after an Owner is unlinked.
- [x] Deploy private-photo capability endpoint `create-owner-registration-photo-upload`.
- [x] Deploy public claim submission endpoint `submit-owner-business-claim`.
- [x] Extend `manage-owner-registration` with private photo preview, direct Auth approval/rejection and activation retry.
- [x] Fix the first CI-discovered Edge Function type errors and redeploy the corrected function versions.
- [x] Correct the source-contract test to match the null-safe identity-verification check.
- [x] Remove the per-business active-claim unique index with additive migration `20261211132037_allow_multiple_business_claims`; keep email and direct-Auth uniqueness protections intact.
- [x] Remove request-time duplicate-business guards from both public photo-upload and claim-submission endpoints.
- [x] Keep `finalize_owner_registration` as the atomic ownership gate (`businesses.owner_id IS NULL`); Admin UI blocks approval of any request once the business is linked.
- [x] Adjust Admin photo approval to validate the WebP RIFF/WEBP signature and 8 MB size limit without depending on the private-read MIME response header.
- [x] Add Show/Hide Password controls to both credential fields and surface server response bodies in public/Admin error messages.
- [x] Commit frontend, tests, migration source and documentation to `main`; final verification commit `e8fd95fa98c71d8776fe50d8baf81cba026b7921`.
- [x] GitHub CI run `3011` passed on exact commit `e8fd95fa98c71d8776fe50d8baf81cba026b7921`: frontend TypeScript, Deno Edge Function type-check, automated tests and production build all passed.
- [x] Cloudflare Pages production deployment `6bf4512d-a3e7-48b6-8fc5-9a9e174b1b50` succeeded for the exact commit and carries canonical alias `https://hellosadiqabad.com`.
- [x] Verify live Supabase migrations/indexes and Edge Functions: migration version `20261211132037`; old per-business unique index absent; photo upload v4 (`verify_jwt=false`), claim submit v6 (`verify_jwt=false`), Admin management v14 (`verify_jwt=true`).
- [x] Owner confirmed the initial single-applicant end-to-end workflow passed on 11 December 2026: public claim, Admin review/photo preview, identity verification, approval, same email/password login, business link and default-hidden public photo.
- [x] Add additive migration `20261211134735_owner_claim_submission_idempotency`; persist unique browser submission keys and keep them unavailable to public direct inserts.
- [x] Public claim submit endpoint v8 revokes browser cleanup capabilities as soon as submission reaches the server, cleans only server-confirmed failures, and resolves same-key/same-email+business retries to the existing request.
- [x] Admin management endpoint v16 adds stage-based safe diagnostics, actionable missing-photo errors and explicit Auth removal/blocked status on rejection.
- [x] Admin UI auto-loads up to 12 pending private photos, exposes photo errors/retry/full-size inspection, blocks approval until photo and identity checks pass, and uses responsive searchable cards.
- [x] Public claim form uses a persistent per-form idempotency key, never performs browser photo cleanup after submit starts, explains uncertain network outcomes, and provides responsive mobile-sheet/desktop form layout.
- [x] GitHub CI run #3015 (`48796839571`) passed for exact final code commit `824bb7d2cc75ccfadf7e2294034fbd1a3e71986e`: TypeScript, automated tests, production build, dependency advisory gate, SDK Jobs syntax and Supabase Edge Function type-check.
- [x] Cloudflare Pages deployment `86f48d83-723d-480f-9976-e3edabb12c11` succeeded for the exact final commit and assigned canonical alias `https://hellosadiqabad.com`.
- [x] Owner confirmed on 14 December 2026 that all final manual tests passed: interrupted-response retry, Admin photo visibility, approval, responsive mobile/desktop review, two applicants for one business, one-owner-only approval, password visibility and rejection/account-removal behavior.
- [x] Admin direct-claim approval now includes four same-screen public-profile visibility controls (photo, name, phone and email); all default OFF and are saved only through the authenticated Admin Edge Function. Public fields are redacted unless explicitly selected.
- [x] Admin approval retries are idempotent after ownership has been committed; a repeated approval verifies the existing business link and safely retries account activation rather than failing as an already-reviewed request.
- Owner acceptance for the follow-up visibility controls is tracked in `docs/ADMIN_PUBLIC_UI_RELIABILITY_FIXES_PLAN.md`.

## Verification record

- GitHub CI run `3007` completed successfully on code commit `4e8a5d1cdffc4bdfbf361bc70d43e2fd2e625e64`: frontend TypeScript, Deno Edge Function type-check, automated tests and production build passed.
- Cloudflare Pages production deployment `09efce39-f0f9-4656-94d6-d713514f8893` completed successfully from the same commit and is the canonical deployment for `https://hellosadiqabad.com`.
- Current live Supabase Edge Functions: `create-owner-registration-photo-upload` v5 (`verify_jwt=false`), `submit-owner-business-claim` v9 (`verify_jwt=false`), `manage-owner-registration` v18 (`verify_jwt=true`). The 14-Dec release adds retryable server-failure handling, transient private-media error classification, same-key retry with a freshly authorized private photo, and commit reconciliation before provisional Auth cleanup.
- Live migrations `20261211111441_owner_business_claim_registration`, `20261211112443_allow_reclaim_after_owner_unlink`, `20261211132037_allow_multiple_business_claims` and `20261211134735_owner_claim_submission_idempotency` are present. The new UUID column/index and tightened public insert policy were read back from production; the per-business active-claim index remains absent and email/direct-Auth uniqueness protections remain intact.
- Live `finalize_owner_registration` definition was read back: it links only a published business where `owner_id IS NULL`, preserving one-owner-only assignment under concurrent Admin approvals.
- At the initial implementation audit, existing Owner registration requests were 20 approved and 11 pending; no test claim was created by the implementation itself. Subsequent Owner manual testing created direct claim requests, including the two pending requests whose private photos were later found missing.
- Initial audit found 620 published unowned businesses; a later live count returned 621. No business rows were modified by these migrations.
- Owner confirmed the initial one-applicant approval journey passed on 11 December 2026. A subsequent repeat submission/Admin approval exposed generic Edge Function errors; live request state showed the claim remained pending after the approval attempt and the Admin function rolled back its processing lock after private-photo read.
- Follow-up changes are committed and deployed. GitHub CI #3011 and Cloudflare Pages production deployment succeeded; live migration and Edge Function versions were verified.
- Two direct-claim requests with missing private photos were found during diagnosis. Read-only status totals for pre-12-Dec direct claims now show 2 rejected, 9 pending and 2 approved, but the aggregate does not establish whether the two rejected rows are the exact stale-photo requests or whether Auth cleanup succeeded. No records were changed during this follow-up. Verify exact IDs and Auth outcomes before reuse; missing-photo requests must never be approved.
- Previous release CI #3015 and Pages deployment `86f48d83-723d-480f-9976-e3edabb12c11` were verified for exact commit `824bb7d2cc75ccfadf7e2294034fbd1a3e71986e`. Owner confirmed all previous manual tests passed on 14 December 2026.
- Follow-on public-visibility, sidebar-badge and retry hardening is tracked in `docs/ADMIN_PUBLIC_UI_RELIABILITY_FIXES_PLAN.md`; its manual acceptance is still pending. Latest app Pages deployment is recorded there.


## Login-page Owner Portal registration with business picker — 14 December 2026

- [x] The `/owner-register` route now starts with a searchable **Select Business** step instead of creating a standalone invitation-only request.
- [x] Search runs against the live public business table, matches English and Urdu business names as the user types, and returns only `status = 'published'` rows where `owner_id IS NULL`. Results include the available category and area labels.
- [x] Search is debounced, stale requests are aborted, and each selected result is deduplicated by stable business ID. No offline snapshot or unverified listing is used for ownership selection.
- [x] Selecting a result opens the exact existing `ClaimBusinessModal`, reusing its validation, password confirmation, WebP compression, private photo upload, idempotency key, inactive Auth account creation, and `submit-owner-business-claim` flow.
- [x] If a business is not listed, the page directs the applicant to the existing `/add-business` workflow. The Login page's separate Add Business link remains intact.
- [x] No database migration, RLS change, Auth policy change, Edge Function change, or existing request/business record mutation was required. Live RLS was read-only verified: anonymous business reads are limited to published rows; public request INSERT continues to prohibit setting `business_id`, `direct_auth_user_id`, photo path or idempotency key. The trusted existing Edge Functions attach the selected business and validate current unowned/published status.
- [x] GitHub CI #3102 (`49281547403`) passed for exact application commit `341d8694b20db1e2c0339890c74c1589690247c1`: TypeScript, automated tests, dependency advisory gates, SDK syntax checks, Supabase Edge Function checks and production build.
- [x] Cloudflare Pages deployment `7b812c2f-4429-4f1c-98ba-a7ed5ee0cfc5` succeeded for the exact application commit and assigned canonical `https://hellosadiqabad.com`.
- [x] Owner manual acceptance confirmed on 14 December 2026: English/Urdu search, changing keywords quickly, selecting the correct business, form validation/photo compression, Admin request shows the selected business, duplicate-email behavior, and the Add Business fallback.
- Final application source commit: `341d8694b20db1e2c0339890c74c1589690247c1`.
- Historical standalone registration requests remain unchanged and reviewable in Admin; new submissions from `/owner-register` now use the selected-business direct claim workflow.



## Owner claim daily rate-limit increase — 14 December 2026

- Owner requested that both daily submission guards be raised to at least 50 after the earlier shared-IP adjustment did not provide enough headroom.
- Updated `submit-owner-business-claim`: source-IP cap is now **50 requests per 24 hours** and normalized-email cap is now **50 requests per 24 hours**.
- The prior 5/IP and 3/email values and the intermediate 20/IP value are historical only; the active production thresholds are 50 and 50.
- Separate photo issuance protections remain unchanged: **12 per source IP per hour** and **5 per business per 24 hours**. These protect the private photo-capability path independently of the claim-submit IP/email quotas.
- Idempotency, origin validation, published/unowned business validation, compressed WebP/private-photo checks, inactive Auth account creation, Admin approval and atomic ownership finalization remain unchanged.
- No database migration/schema, RLS, Auth policy, rate-limit counter reset, existing request/business/user/media mutation, or frontend change was made.
- Regression assertions updated in `scripts/owner-business-claim-registration.test.mjs` to require 50/day for both submission guards and preserve the photo-upload limits.
- Application commit: `aadeb7fc79a97d2b7b1a8ce7ebe9421356d69c1d`; final regression-test commit: `622fa4bb4861a4e9e727420bb372c68e6e720d67` (asserts both 50/day limits).
- Supabase `submit-owner-business-claim` deployed ACTIVE as version **13** with `verify_jwt=false` unchanged. Production source read-back confirms both 50/day limits. Photo-upload function remains ACTIVE v5.
- GitHub CI run `49300242026` for exact test commit `622fa4bb4861a4e9e727420bb372c68e6e720d67` was in progress when this documentation update began; verify the final documentation commit's CI before reporting.
- [x] Owner confirmed on 15 December 2026 that the genuine Owner registration/claim manual tests after the 50/50 daily-limit change passed.
- [x] Final documentation commit `fb4b4e2d6dd66461ef4701223a6e766a8dcaf32d` CI #3119 (`49300389039`) passed build and Edge Function jobs; exact Cloudflare Pages production deployment `9f8a8881-ccad-4c37-b649-afd11bfabc52` succeeded for the same commit and assigned `https://hellosadiqabad.com`.


## Admin recovery for a missing private Owner registration photo — 31 December 2026

- Live production diagnosis found one pending standalone direct-Owner request with a saved photo path, but the corresponding object was absent from the private R2 bucket. Historical capability records show the cleanup capability was consumed shortly after submission; the original photo bytes are not recoverable from the database record.
- Admin can request a short-lived, single-use upload capability for a replacement photo only when the request is still pending, belongs to a direct Owner account, and its linked business remains published and unowned.
- Admin replacement upload uses the existing image pipeline: resize, re-encode to WebP, compress, reject output that is not smaller than the original, and enforce the 8 MB private-photo limit.
- The service verifies the new private object and WebP signature. It also checks that the old object is genuinely missing before replacing the path; if the old image still exists, replacement is refused and Admin must retry the preview instead.
- A compare-and-swap update changes only `profile_photo_path` on the same pending request. No new Auth user, request, ownership assignment, public profile, or database migration is created. The request remains pending and Admin must still verify identity/authority and approve it.
- Replacement uploads are Admin-permission-gated, idempotent for a confirmed committed path, and cleaned up when a request/business eligibility check or compare-and-swap fails. Ambiguous database outcomes preserve the uploaded object rather than risk deleting a committed photo.
- Admin approval remains blocked until the replacement image is successfully loaded and independently verified. Reject remains available for a pending request.
- Manual acceptance pending: Admin upload a replacement photo supplied/confirmed by the applicant, verify it renders, then complete the existing identity and approval checks. Also verify an existing valid photo cannot be overwritten through this recovery action.


### Verification and deployment — 31 December 2026

- GitHub main final application/test commit: `d22ab1ddd7db4b99d0e4859c10ab5613d7443401`; documentation release evidence is being recorded in this follow-up.
- GitHub CI #3191 passed: Edge Function type checks, TypeScript, 368 TSX tests, 134 Node tests, production build, dependency security gate and npm audit. The transitive `ws` dependency was patched from 8.23.0 to 8.23.4; `npm ci` and the high/critical audit gate now pass.
- Cloudflare Pages production deployment `39447f28-60ea-4c98-8365-d988e17cda4a` succeeded for exact commit `d22ab1ddd7db4b99d0e4859c10ab5613d7443401`; `hellosadiqabad.com` remains assigned to the project.
- Supabase `manage-owner-registration` Edge Function v20 is ACTIVE with `verify_jwt=true`. Existing `submit-owner-business-claim` v13 remains ACTIVE and retains the server-side cleanup-capability revocation safeguard for new claim submissions.
- Public Add Business Browser Smoke #81 ran against production: mobile and desktop both passed taxonomy, responsive layout, preview privacy, consent, image retry **and the new independent Password/Confirm Password visibility checks**. The overall smoke workflow then failed in its separate pre-existing Government Jobs share test: it expected one WhatsApp link but found two on `/government-jobs/network-support-consultant-cga-2026`. No Government Jobs feature or smoke assertion was changed because it is outside this requested scope.
- No database migration, Auth account, profile, business, RLS policy or existing request row was changed during implementation or diagnosis.
- Admin replacement-photo end-to-end manual acceptance remains pending. The original missing R2 object is unrecoverable; the applicant must supply/confirm the replacement image. Admin approval remains gated by successful preview plus identity/authority verification.
