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

## Security and data safeguards

- Password is sent only to the server-side Supabase Auth Admin API; it is never inserted into `owner_registration_requests`, `submissions`, public business data, logs, or Admin UI.
- Confirm password is checked in the browser and is never sent to the server.
- Profile photos must be compressed WebP, at most 8 MB, and are uploaded to private R2 with single-use, short-lived capabilities.
- Admin photo previews require an authorized `owners.create` actor and a single-use private-read capability.
- Public upload/submission Edge Functions intentionally have gateway JWT verification disabled so anonymous visitors using the site's publishable key can reach them; they enforce origin checks, business eligibility, rate limits, compressed-photo validation and single-use private R2 capabilities server-side.
- Direct public inserts into `owner_registration_requests` cannot set `business_id`, `direct_auth_user_id`, or `profile_photo_path`; the server function creates those rows.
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
- [ ] Follow-up regression acceptance: two different applicants can submit claims for the same unowned business; both appear in Admin, and only the Admin-approved applicant receives the business.
- [ ] Owner manual rejection acceptance: submit a claim, reject it, and confirm it cannot log in or gain ownership.

## Verification record

- GitHub CI run `3007` completed successfully on code commit `4e8a5d1cdffc4bdfbf361bc70d43e2fd2e625e64`: frontend TypeScript, Deno Edge Function type-check, automated tests and production build passed.
- Cloudflare Pages production deployment `09efce39-f0f9-4656-94d6-d713514f8893` completed successfully from the same commit and is the canonical deployment for `https://hellosadiqabad.com`.
- Live Supabase Edge Functions: `create-owner-registration-photo-upload` v4 (`verify_jwt=false` public route), `submit-owner-business-claim` v6 (`verify_jwt=false` public route), `manage-owner-registration` v14 (`verify_jwt=true` Admin route).
- Live migrations `20261211111441_owner_business_claim_registration`, `20261211112443_allow_reclaim_after_owner_unlink` and `20261211132037_allow_multiple_business_claims` are present. The private-photo column and tightened public insert policy remain intact; `owner_registration_active_business_claim_uidx` is absent. Email and direct-Auth unique indexes remain in place.
- Live `finalize_owner_registration` definition was read back: it links only a published business where `owner_id IS NULL`, preserving one-owner-only assignment under concurrent Admin approvals.
- Existing Owner registration requests remained at 20 approved and 11 pending during the final read-only audit; no direct claim request was created by implementation or verification.
- Initial audit found 620 published unowned businesses; a later live count returned 621. No business rows were modified by these migrations.
- Owner confirmed the initial one-applicant approval journey passed on 11 December 2026. A subsequent repeat submission/Admin approval exposed generic Edge Function errors; live request state showed the claim remained pending after the approval attempt and the Admin function rolled back its processing lock after private-photo read.
- Follow-up changes are committed and deployed. GitHub CI #3011 and Cloudflare Pages production deployment succeeded; live migration and Edge Function versions were verified.
- The direct claim that was pending after the earlier failed approval remains pending and was not deleted or modified during this fix. It can be retried from Admin after refresh.
- Only two-applicant manual acceptance and rejection acceptance remain pending; do not mark those as passed until Owner confirms.
