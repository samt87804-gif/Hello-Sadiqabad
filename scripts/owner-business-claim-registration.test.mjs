import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('public business profile exposes Claim Business directly below the owner map only for unowned businesses', () => {
  const profile = read('../src/pages/BusinessProfile.tsx');
  const ownerCard = profile.indexOf('Owner Profile');
  const map = profile.indexOf('Map location', ownerCard);
  const claim = profile.indexOf('Claim Business', map);
  assert.ok(ownerCard >= 0 && map > ownerCard && claim > map, 'Owner profile must precede map and Claim Business must follow it');
  assert.match(profile, /\{!business\.owner_id && \([\s\S]*?Claim Business/);
  assert.doesNotMatch(profile, /Claim Ownership|Claim Listing/);
});

test('background business-profile refresh keeps the claim form mounted and preserves its draft', () => {
  const profile = read('../src/pages/BusinessProfile.tsx');
  assert.match(profile, /const hasLoadedProfileRef = useRef\(false\)/);
  assert.match(profile, /if \(!hasLoadedProfileRef\.current\) setLoading\(true\)/);
  assert.match(profile, /else if \(!hasLoadedProfileRef\.current\) \{/);
  assert.match(profile, /!cachedBusinessFound && !hasLoadedProfileRef\.current/);
  assert.match(profile, /cachedBusinessFound \|\| hasLoadedProfileRef\.current/);
  assert.match(profile, /hasLoadedProfileRef\.current = true;\s*setLoading\(false\)/);
  assert.match(profile, /background refresh temporarily fails/);
});


test('Owner Portal registration searches and selects an eligible business before reusing the secure claim form', () => {
  const page = read('../src/pages/OwnerRegistration.tsx');
  const modal = read('../src/components/directory/ActionModals.tsx');
  assert.match(page, /Select Business/);
  assert.match(page, /\.eq\('status', 'published'\)/);
  assert.match(page, /\.is\('owner_id', null\)/);
  assert.match(page, /ilike\(column/);
  assert.match(page, /searchColumn\('name_en'\)/);
  assert.match(page, /searchColumn\('name_ur'\)/);
  assert.match(page, /AbortController/);
  assert.match(page, /setTimeout\(async/);
  assert.match(page, /ClaimBusinessModal/);
  assert.match(page, /Add a new business/);
  assert.doesNotMatch(page, /from\(['"]owner_registration_requests['"]\)\.insert/);
  assert.match(modal, /create-owner-registration-photo-upload/);
  assert.match(modal, /submit-owner-business-claim/);
  assert.match(modal, /compressImageFile\(file/);
  assert.match(modal, /business: Pick<BusinessPublicView, 'id' \| 'name_en' \| 'name_ur'>/);
});

test('claim form collects identity and credentials and compresses profile photos before private upload', () => {
  const source = read('../src/components/directory/ActionModals.tsx');
  const start = source.indexOf('export function ClaimBusinessModal(');
  const end = source.indexOf('export function QrCodeModal(', start);
  const modal = source.slice(start, end);
  for (const token of ['ownerName', 'ownerPhone', 'ownerEmail', 'password', 'confirmPassword', 'profilePhoto']) {
    assert.ok(modal.includes(token), `missing form field state: ${token}`);
  }
  assert.match(modal, /compressImageFile\(file/);
  assert.match(modal, /compressed\.compressedBytes >= compressed\.originalBytes/);
  assert.match(modal, /create-owner-registration-photo-upload/);
  assert.match(modal, /submit-owner-business-claim/);
  assert.match(modal, /password !== confirmPassword/);
  assert.match(modal, /profile_photo_path: r2\.path/);
  assert.match(modal, /showPassword/);
  assert.match(modal, /showConfirmPassword/);
  assert.match(modal, /claimSubmissionKey/);
  assert.match(modal, /submissionStarted = true/);
  assert.match(modal, /cleanupCapability && !submissionStarted/);
  assert.match(modal, /duplicate request create nahi hogi/);
  assert.match(modal, /already_submitted/);
  assert.match(modal, /reject the old request before submitting again/i);
  assert.match(modal, /mobileSheet/);
  assert.match(modal, /<Eye className=/);
  assert.match(modal, /<EyeOff className=/);
});

test('public claim endpoints keep the photo private and the Auth account inactive pending approval', () => {
  const upload = read('../supabase/functions/create-owner-registration-photo-upload/index.ts');
  const submit = read('../supabase/functions/submit-owner-business-claim/index.ts');
  const manage = read('../supabase/functions/manage-owner-registration/index.ts');
  const config = read('../supabase/config.toml');
  assert.ok(config.includes('[functions.create-owner-registration-photo-upload]\nverify_jwt = false'));
  assert.ok(config.includes('[functions.submit-owner-business-claim]\nverify_jwt = false'));
  assert.match(upload, /bucketScope: "private"/);
  assert.match(upload, /business\.status !== "published" \|\| business\.owner_id/);
  assert.match(upload, /Multiple applicants may submit claims/);
  assert.doesNotMatch(upload, /An ownership request already exists for this business/);
  assert.doesNotMatch(submit, /An ownership request already exists for this business/);
  assert.match(submit, /Ownership is decided atomically at Admin approval/);
  assert.match(submit, /auth\.admin\.createUser/);
  assert.match(submit, /owner_registration_status: "pending_admin_approval"/);
  assert.match(submit, /ban_duration: "876000h"/);
  assert.match(submit, /is_active: false/);
  assert.match(submit, /profile_photo_path: photoPath/);
  assert.match(submit, /read_private/);
  assert.match(submit, /replayed: true/);
  assert.match(submit, /retryable: !accountCleanupFailed/);
  assert.match(submit, /account_cleanup_failed/);
  assert.match(submit, /photoResponse\.status >= 500/);
  assert.match(manage, /result\.status >= 500/);
  assert.match(manage, /copyResponse\.status >= 500/);
  assert.match(submit, /commitCheckError/);
  assert.match(submit, /request_photo_preserved: preservePhoto/);
  assert.match(submit, /committedMatches/);
  assert.match(submit, /}, accountCleanupFailed \? 500 : 503\)/);
  assert.match(upload, /retryable: true/);
  assert.match(submit, /claim_submission_key: submissionKey/);
  assert.match(submit, /eq\("claim_submission_key", submissionKey\)/);
  assert.match(submit, /already_submitted: true/);
  assert.match(submit, /sameBusinessRequest/);
  assert.match(submit, /cleanupUploadedPhoto/);
  assert.match(submit, /revokeClientCleanupCapability\(photoPath\)/);
  assert.match(submit, /older browser tab must no longer be able/);
  assert.doesNotMatch(submit, /confirm_password|confirmPassword/);
  const insertAt = submit.indexOf('from("owner_registration_requests").insert({');
  const insertEnd = submit.indexOf('}).select("id")', insertAt);
  assert.ok(insertAt >= 0 && insertEnd > insertAt);
  assert.doesNotMatch(submit.slice(insertAt, insertEnd), /password/);
});

test('owner claim rate limits allow shared-IP households while retaining 50-per-day IP/email caps and photo abuse guards', () => {
  const submit = read('../supabase/functions/submit-owner-business-claim/index.ts');
  const upload = read('../supabase/functions/create-owner-registration-photo-upload/index.ts');
  assert.match(submit, /limited\("owner-business-claim:ip:" \+ await hash\(ip\), 50, 86400\)/);
  assert.match(submit, /limited\("owner-business-claim:email:" \+ await hash\(email\), 50, 86400\)/);
  assert.match(upload, /limited\("owner-claim-photo:ip:" \+ await hash\(ip\), 12, 3600\)/);
  assert.match(upload, /limited\("owner-claim-photo:business:" \+ businessId, 5, 86400\)/);
});

test('Admin review verifies identity, previews private photos and activates the same account after approval', () => {
  const manage = read('../supabase/functions/manage-owner-registration/index.ts');
  const admin = read('../src/components/admin/OwnerRegistrationRequests.tsx');
  assert.match(manage, /body\?\.identity_verified !== true/);
  assert.match(manage, /action === "preview_photo"/);
  assert.match(manage, /copy_private_public/);
  assert.match(manage, /is_public: showPhoto \|\| showName \|\| showPhone \|\| showEmail/);
  assert.match(manage, /show_photo: showPhoto/);
  assert.match(manage, /show_name: showName/);
  assert.match(manage, /show_phone: showPhone/);
  assert.match(manage, /show_email: showEmail/);
  assert.match(manage, /approved_request_retry/);
  assert.match(manage, /finalize_owner_registration/);
  assert.match(manage, /ban_duration: "none"/);
  assert.match(manage, /avatar_url: ownerPublicProfile\.photo_url/);
  assert.match(admin, /I have independently verified this applicant/);
  assert.match(admin, /Applicant profile photo/);
  assert.match(admin, /Retry Account Activation/);
  assert.match(admin, /photoPreviewErrors/);
  assert.match(admin, /photoReady/);
  assert.match(admin, /Retry photo preview/);
  assert.match(admin, /grid grid-cols-1 2xl:grid-cols-2/);
  assert.match(admin, /Load and inspect the submitted profile photo/);
  assert.match(admin, /account_removed === false/);
  assert.match(admin, /account_removed === true/);
  assert.match(admin, /Public Owner Profile — Approval Settings/);
  assert.match(admin, /public_profile_visibility/);
  assert.match(admin, /outcomeConfirmed/);
  assert.match(manage, /account_blocked: accountBlocked/);
  assert.match(manage, /rejection_account_lock/);
  assert.match(admin, /business_slug/);
  assert.match(admin, /business_owner_id/);
  assert.match(admin, /request\.business_owner_id/);
  assert.match(admin, /!request\.business_owner_id/);
  assert.match(manage, /ownershipConflict/);
  assert.doesNotMatch(manage, /photoMime !== "image\/webp"/);
  assert.match(manage, /private_photo_read/);
  assert.match(manage, /console\.error\("manage-owner-registration failed"/);
  assert.match(manage, /photoUnavailable/);
  assert.match(manage, /retryable: !rollbackFailed && !ownershipConflict && !photoUnavailable/);
  assert.match(admin, /isRetryableEdgeFunctionFailure/);
});

test('database allows multiple active claims per business and blocks public writes to direct-auth claim rows', () => {
  const migration = read('../supabase/migrations/20261211111441_owner_business_claim_registration.sql');
  assert.match(migration, /owner_registration_active_business_claim_uidx/);
  const reclaim = read('../supabase/migrations/20261211112443_allow_reclaim_after_owner_unlink.sql');
  assert.match(reclaim, /status in \('pending', 'processing'\)/);
  assert.doesNotMatch(reclaim, /'approved'/);
  const multipleClaims = read('../supabase/migrations/20261211132037_allow_multiple_business_claims.sql');
  assert.match(multipleClaims, /drop index if exists public\.owner_registration_active_business_claim_uidx/i);
  assert.match(multipleClaims, /atomic ownership gate/i);
  const idempotency = read('../supabase/migrations/20261211134735_owner_claim_submission_idempotency.sql');
  assert.match(idempotency, /claim_submission_key uuid/);
  assert.match(idempotency, /owner_registration_claim_submission_key_uidx/);
  assert.match(idempotency, /claim_submission_key is null/);
  assert.match(migration, /direct_auth_user_id is null/);
  assert.match(migration, /profile_photo_path is null/);
  assert.match(migration, /business_id is null/);
});

test('owner claim confirms submission and retries only with the same idempotency key', () => {
  const modal = read('../src/components/directory/ActionModals.tsx');
  assert.match(modal, /Request submitted successfully/);
  assert.match(modal, /submissionConfirmed/);
  assert.match(modal, /alreadySubmitted/);
  assert.match(modal, /const submitClaim = \(\) => client\.functions\.invoke\('submit-owner-business-claim'/);
  assert.match(modal, /Reuse the same uploaded object and idempotency key/);
  assert.match(modal, /retryR2\.path/);
  assert.match(modal, /isRetryableEdgeFunctionFailure/);
});

test('public business identity and desktop header keep primary details and actions visible', () => {
  const profile = read('../src/pages/BusinessProfile.tsx');
  const identity = profile.slice(profile.indexOf('Identity Header Row'), profile.indexOf('Business profile sections'));
  assert.match(identity, /<h1/);
  assert.match(identity, /business\.logo_url/);
  assert.match(identity, /flex items-center gap-4/);
  const header = read('../src/components/layout/AppHeader.tsx');
  assert.match(header, /navItems\.slice\(0, 4\)/);
  assert.match(header, /More/);
  assert.match(header, /<LanguageMenu \/>/);
  assert.match(header, /aria-label=\{user \? 'Open Portal' : 'Portal Login'\}/);
});

test('Admin sidebar badges use separate review queue counts from the additive migration', () => {
  const nav = read('../src/components/admin/AdminNav.tsx');
  const types = read('../src/types/directory.ts');
  const migration = read('../supabase/migrations/20261214091332_admin_review_sidebar_badges.sql');
  const detailedCounts = read('../supabase/migrations/20261214091859_admin_review_sidebar_pending_media_counts.sql');
  assert.match(nav, /badgeKey: 'business_field_approvals'/);
  assert.match(nav, /badgeKey: 'moderation_queue'/);
  assert.match(types, /business_field_approvals: number/);
  assert.match(types, /moderation_queue: number/);
  assert.match(migration, /'business_field_approvals'/);
  assert.match(migration, /'moderation_queue'/);
  assert.match(migration, /type is distinct from 'new_business'/);
  assert.match(detailedCounts, /owner_password_change_requests/);
  assert.match(detailedCounts, /business_media_assets/);
  assert.match(detailedCounts, /media_field = 'offer'/);
  assert.match(detailedCounts, /invitation_status is distinct from 'sent'/);
  const adminPortal = read('../src/pages/admin/AdminPortal.tsx');
  assert.match(adminPortal, /badgeRealtimeRefreshKey = useRealtimeRefreshKey/);
  assert.match(adminPortal, /business_media_assets/);
  assert.match(adminPortal, /window\.setInterval\(refreshWhenVisible, 30_000\)/);
  assert.match(adminPortal, /document\.addEventListener\('visibilitychange'/);
  assert.match(adminPortal, /fetchAdminDashboardCounts\(\)/);
});


test('Admin can safely replace only a missing private photo on the same pending direct Owner request', () => {
  const manage = read('../supabase/functions/manage-owner-registration/index.ts');
  const admin = read('../src/components/admin/OwnerRegistrationRequests.tsx');
  assert.match(manage, /prepare_photo_replacement/);
  assert.match(manage, /replace_photo/);
  assert.match(manage, /Private image was not found/);
  assert.match(manage, /existing private photo is still available/);
  assert.match(manage, /\.eq\("status", "pending"\)/);
  assert.match(manage, /\.eq\("profile_photo_path", request\.profile_photo_path\)/);
  assert.match(manage, /private WebP image validation/);
  assert.match(admin, /replaceMissingPhoto/);
  assert.match(admin, /compressImageFile\(sourceFile/);
  assert.match(admin, /compressed\.compressedBytes >= compressed\.originalBytes/);
  assert.match(admin, /prepare_photo_replacement/);
  assert.match(admin, /replace_photo/);
  assert.match(admin, /Upload replacement photo/);
  assert.match(admin, /The same request and inactive account are preserved/);
  assert.match(admin, /photoReady/);
  assert.match(admin, /identityVerified/);
});

test('Public Add Business password and confirmation fields have independent accessible visibility toggles', () => {
  const page = read('../src/pages/AddBusiness.tsx');
  const fields = read('../src/components/ui/FormFields.tsx');
  assert.match(page, /showOwnerPassword/);
  assert.match(page, /showConfirmOwnerPassword/);
  assert.match(page, /type=\{showOwnerPassword \? 'text' : 'password'\}/);
  assert.match(page, /type=\{showConfirmOwnerPassword \? 'text' : 'password'\}/);
  assert.match(page, /aria-label=\{showOwnerPassword \? 'Hide password' : 'Show password'\}/);
  assert.match(page, /aria-pressed=\{showOwnerPassword\}/);
  assert.match(page, /<EyeOff/);
  assert.match(page, /<Eye/);
  assert.match(fields, /rightAdornment\?: React\.ReactNode/);
  assert.match(fields, /rightAdornment \? 'pe-11' : ''/);
  assert.match(page, /owner_password: !isOwner \? ownerPassword : undefined/);
});
