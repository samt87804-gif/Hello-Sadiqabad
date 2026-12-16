# Admin, Owner Claim and Public UI Reliability Fixes

**Requested:** 14 December 2026  
**Owner approval:** Explicitly granted in the request to solve all five listed issues.  
**Repository:** GitHub `main` only.  
**Scope:** Public business identity header, one-screen Owner claim approval/privacy controls, Edge Function response reliability, Admin queue badges, desktop public header layout.

## Requirements and implementation record

### 1. Public business profile identity header
- [x] Move the business name into the open space to the right of its logo.
- [x] Keep one semantic H1 and preserve verified/Premium badges.
- [x] Keep the established-year detail without duplicating it below the identity row.

### 2. Unified Owner claim review and public profile approval
- [x] Keep the submitted name, phone, email, business and private profile-photo preview together in the same Admin request card.
- [x] Add Admin checkboxes for public profile photo, name, phone and email.
- [x] Default every public field to OFF; only explicitly selected fields are exposed.
- [x] Persist choices server-side in `owner_public_profiles` through the JWT-protected `manage-owner-registration` function.
- [x] Derive `is_public` from whether at least one field was selected. The private Owner account photo remains in `profiles.avatar_url`.
- [x] Production `owner_public_profile_directory` reads only generated `public_*` columns; database generated columns return NULL unless the matching `show_*` flag and `is_public` are true. All four flags and `is_public` default false.
- [ ] Owner manually verifies selected/unselected fields on a test claim before accepting the public presentation.

### 3. Owner submission and Admin approval reliability
- [x] Show a dedicated bilingual submission-confirmation page after the claim endpoint confirms success; do not close the form immediately.
- [x] On uncertain transport failure, retry once with the same persisted idempotency key and uploaded object.
- [x] On a server-declared retryable 5xx, safely re-authorize/re-upload a fresh private photo and retry with the same claim idempotency key; server rolls back the provisional Auth account/photo first.
- [x] Rate-limit/database availability errors are no longer misreported as normal validation/rate-limit failures; safe rollback returns retryable 503, while failed provisional-account cleanup returns non-retryable 500 with the account kept blocked/inactive.
- [x] Secure photo-upload authorization returns a safe retryable response for transient server exceptions; Admin approval retries only when the JWT-protected function explicitly marks the 5xx retryable.
- [x] Make repeated Admin approval of an already-linked direct claim safe: verify the committed business assignment and retry account activation if necessary.
- [x] If the Admin browser loses the Edge Function response, re-read request, business and account state before showing an error; show success only when saved state confirms it.
- [ ] Verify claim success confirmation, interrupted-response retry, Admin success popup and activation retry in production.
- Production log baseline (last 7 days before this change): claim submission POSTs returned HTTP 201 (3 requests; 8.1s average, 9.4s maximum); Admin management POSTs returned HTTP 200 (19 requests; 2.8s average, 10.5s maximum) and HTTP 400 (6 requests). No HTTP 5xx responses were present in this sample. The long response times support adding idempotent client retry and saved-state confirmation; the 400 request bodies were not available in logs, so their exact cause is not claimed.

### 4. Admin sidebar queue notification badges
- [x] Separate Business Field Approval's new-business submission count from Moderation Queue's pending reviews plus non-business submissions.
- [x] Keep the general `new_submissions` dashboard metric unchanged.
- [x] Additive migrations `20261214091332_admin_review_sidebar_badges` and `20261214091859_admin_review_sidebar_pending_media_counts` replace only `admin_dashboard_counts()` and preserve its existing permission gate and other count fields. The final counts include actionable new-business requests, pending Owner password changes and standalone media reviews; Moderation Queue also includes pending offer posters.
- [x] Production read-only count check: Business Field Approval = 18 (15 actionable business requests + 3 standalone media items); Moderation Queue = 3. Counts are from the existing permission-gated RPC and do not modify records.
- [x] Sidebar counts now refresh from relevant Admin realtime events, on browser focus/visibility, and every 30 seconds. Sensitive `submissions` rows remain excluded from Postgres Changes; only the aggregate RPC result is polled.
- [ ] Owner visually verifies the two badges against the live queues and confirms they change after an item is reviewed.

### 5. Public desktop header
- [x] Keep Portal Login and language/translation controls visible in the action area.
- [x] Reduce the primary desktop navigation to four high-priority links and put the remaining destinations plus Civic Services in an accessible More dropdown.
- [x] Expand the header content width and defer Add Business to wider desktop widths; mobile navigation remains unchanged.
- [ ] Owner visually verifies at 100% browser zoom across common desktop widths and confirms Portal Login, Translate and all destinations remain accessible.

## Verification and release status

- [x] Cloudflare Pages production deployment `1e90fae7-047f-40a1-89e9-a57b58758488` succeeded for exact main commit `8eb2b81a83b86776e3a97a26a40c476941eee052`; `npm run build` passed and canonical alias `https://hellosadiqabad.com` is assigned.
- [x] Supabase Edge Functions are ACTIVE: `create-owner-registration-photo-upload` v5 (JWT false), `submit-owner-business-claim` v11 (JWT false), and `manage-owner-registration` v19 (JWT true). Live source read-back confirms public-field selections and retryable response contracts.
- [x] Existing additive badge migrations `20261214091332_admin_review_sidebar_badges` and `20261214091859_admin_review_sidebar_pending_media_counts` are applied; production aggregate read-back returned 18 and 3.
- [x] Production owner public-profile generated columns enforce field-level redaction at database level; no owner profile row was modified during verification.
- [x] Latest claim endpoint reconciles a possible committed request before deleting the provisional Auth user; when the database commit cannot be confirmed, it preserves the private photo and keeps the account blocked/inactive for manual recovery.
- [x] R2 private-photo verification now distinguishes transient 5xx/429 service failures from missing/invalid photos; transient failures use the safe retry path rather than a permanent photo-validation response.
- [ ] GitHub CI for latest code commit: GitHub CI #3071 (`49262867951`) passed for exact main commit `8eb2b81a83b86776e3a97a26a40c476941eee052`: TypeScript, Deno Edge Function type-check, automated tests, dependency advisory gates and production build all passed. Cloudflare Pages deployment also succeeded for this exact commit.
- [ ] Owner manual acceptance of all five changes.
- No business, owner, Auth, request, review, payment or media records were intentionally modified by this UI/code work. Existing public visibility defaults remain private unless Admin explicitly selects fields during approval.

### 6. Preserve Owner claim form while public profile refreshes — 14 December 2026

- [x] Diagnosed the draft-loss path: a relevant realtime event reruns `BusinessProfile.loadProfile()`, which previously set the entire page to its initial loading skeleton. That unmounted `ClaimBusinessModal` and discarded its in-memory form state.
- [x] Background revalidation now keeps the already-rendered profile mounted; only the initial profile load shows the full-page skeleton. A transient background fetch failure or a temporarily unavailable listing also keeps the current profile and open form visible.
- [x] Claimant text fields and the compressed photo preview remain in the mounted modal across realtime revalidation. Passwords, private photos and other Owner data are not written to browser storage.
- [x] Added a regression test for the background-refresh loading guard and preservation path.
- [ ] Run automated tests, TypeScript and production build; verify CI and exact Pages deployment. (A first CI run was cancelled by subsequent rapid main commits; rerun/verification remains pending.)
- [ ] Owner manually verifies that typing in the claim form survives a realtime profile update and that normal submit/validation behavior still works.
