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
- [ ] Verify public owner-profile redaction and selected/unselected field behavior in production after deployment.

### 3. Owner submission and Admin approval reliability
- [x] Show a dedicated bilingual submission-confirmation page after the claim endpoint confirms success; do not close the form immediately.
- [x] On transient claim-function transport errors, retry once with the same persisted idempotency key, preserving the no-duplicate design.
- [x] Make repeated Admin approval of an already-linked direct claim safe: verify the committed business assignment and retry account activation if necessary.
- [x] If the Admin browser loses the Edge Function response, re-read request, business and account state before showing an error; show success only when saved state confirms it.
- [ ] Verify claim success confirmation, interrupted-response retry, Admin success popup and activation retry in production.
- Production log baseline (last 7 days before this change): claim submission POSTs returned HTTP 201 (3 requests; 8.1s average, 9.4s maximum); Admin management POSTs returned HTTP 200 (19 requests; 2.8s average, 10.5s maximum) and HTTP 400 (6 requests). No HTTP 5xx responses were present in this sample. The long response times support adding idempotent client retry and saved-state confirmation; the 400 request bodies were not available in logs, so their exact cause is not claimed.

### 4. Admin sidebar queue notification badges
- [x] Separate Business Field Approval's new-business submission count from Moderation Queue's pending reviews plus non-business submissions.
- [x] Keep the general `new_submissions` dashboard metric unchanged.
- [x] Additive migrations `20261214091332_admin_review_sidebar_badges` and `20261214091859_admin_review_sidebar_pending_media_counts` replace only `admin_dashboard_counts()` and preserve its existing permission gate and other count fields. The final counts include actionable new-business requests, pending Owner password changes and standalone media reviews; Moderation Queue also includes pending offer posters.
- [ ] Verify live counts against the visible queue rows for both pages.

### 5. Public desktop header
- [x] Keep Portal Login and language/translation controls visible in the action area.
- [x] Reduce the primary desktop navigation to four high-priority links and put the remaining destinations plus Civic Services in an accessible More dropdown.
- [x] Expand the header content width and defer Add Business to wider desktop widths; mobile navigation remains unchanged.
- [ ] Verify at 100% browser zoom across common desktop widths and confirm all destinations remain accessible.

## Verification and release status

- [ ] GitHub CI for the completed application changes: TypeScript, automated tests, production build and Edge Function type-check.
- [ ] Deploy the updated `manage-owner-registration` Edge Function and verify its live version.
- [ ] Verify the additive badge migration and RPC output in the existing production Supabase project.
- [ ] Verify exact-commit Cloudflare Pages production deployment and canonical alias.
- [ ] Owner manual acceptance of all five changes.
- No business, owner, Auth, request, review, payment or media records were intentionally modified by this UI/code work. Existing public visibility defaults remain private unless Admin explicitly selects fields during approval.
