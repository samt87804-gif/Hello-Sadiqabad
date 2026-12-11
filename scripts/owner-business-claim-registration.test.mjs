import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('public business profile exposes Claim Ownership below the location map for unowned businesses', () => {
  const profile = read('../src/pages/BusinessProfile.tsx');
  const map = profile.indexOf('Map location');
  const claim = profile.indexOf('Claim Ownership');
  assert.ok(map >= 0 && claim > map, 'Claim Ownership must follow the map section');
  assert.match(profile, /\|\| !business\.owner_id\) && \(/);
  assert.doesNotMatch(profile, /Claim Listing/);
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
  assert.match(modal, /<Eye className=/);
  assert.match(modal, /<EyeOff className=/);
});

test('public claim endpoints keep the photo private and the Auth account inactive pending approval', () => {
  const upload = read('../supabase/functions/create-owner-registration-photo-upload/index.ts');
  const submit = read('../supabase/functions/submit-owner-business-claim/index.ts');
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
  assert.doesNotMatch(submit, /confirm_password|confirmPassword/);
  const insertAt = submit.indexOf('from("owner_registration_requests").insert({');
  const insertEnd = submit.indexOf('}).select("id")', insertAt);
  assert.ok(insertAt >= 0 && insertEnd > insertAt);
  assert.doesNotMatch(submit.slice(insertAt, insertEnd), /password/);
});

test('Admin review verifies identity, previews private photos and activates the same account after approval', () => {
  const manage = read('../supabase/functions/manage-owner-registration/index.ts');
  const admin = read('../src/components/admin/OwnerRegistrationRequests.tsx');
  assert.match(manage, /body\?\.identity_verified !== true/);
  assert.match(manage, /action === "preview_photo"/);
  assert.match(manage, /copy_private_public/);
  assert.match(manage, /is_public: false/);
  assert.match(manage, /show_photo: false/);
  assert.match(manage, /finalize_owner_registration/);
  assert.match(manage, /ban_duration: "none"/);
  assert.match(manage, /avatar_url: ownerPublicProfile\.photo_url/);
  assert.match(admin, /I have independently verified this applicant/);
  assert.match(admin, /View submitted profile photo/);
  assert.match(admin, /Retry Account Activation/);
  assert.match(admin, /business_slug/);
  assert.match(admin, /business_owner_id/);
  assert.match(admin, /Boolean\(request\.business_owner_id\)/);
  assert.match(manage, /ownershipConflict/);
  assert.doesNotMatch(manage, /photoMime !== "image\/webp"/);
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
  assert.match(migration, /direct_auth_user_id is null/);
  assert.match(migration, /profile_photo_path is null/);
  assert.match(migration, /business_id is null/);
});
