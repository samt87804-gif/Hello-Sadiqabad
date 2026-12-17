import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const helper=readFileSync(new URL('./ownerOfferPosterUpload.ts',import.meta.url),'utf8');
const upload=readFileSync(new URL('../../supabase/functions/create-business-media-upload/index.ts',import.meta.url),'utf8');
const admin=readFileSync(new URL('../components/admin/OfferPosterReviewQueue.tsx',import.meta.url),'utf8');
const moderation=readFileSync(new URL('../components/admin/BusinessAndModeration.tsx',import.meta.url),'utf8');
const ownerModules=readFileSync(new URL('../components/owner/OwnerModules.tsx',import.meta.url),'utf8');
const fieldReview=readFileSync(new URL('../components/admin/BusinessFieldReviewQueue.tsx',import.meta.url),'utf8');
const reviewer=readFileSync(new URL('../../supabase/functions/review-business-media/index.ts',import.meta.url),'utf8');
const migration=readFileSync(new URL('../../supabase/migrations/20261207213924_owner_offer_preapproval_poster_upload.sql',import.meta.url),'utf8');
const atomicMigration=readFileSync(new URL('../../supabase/migrations/20261216085118_owner_offer_submission_atomic_poster_review.sql',import.meta.url),'utf8');
const fixMigration=readFileSync(new URL('../../supabase/migrations/20261216085135_fix_owner_offer_submission_poster_atomic_link.sql',import.meta.url),'utf8');
const serviceMigration=readFileSync(new URL('../../supabase/migrations/20261216085516_restrict_atomic_offer_poster_review_to_edge_service.sql',import.meta.url),'utf8');
const lockMigration=readFileSync(new URL('../../supabase/migrations/20261217081600_offer_poster_review_lock.sql',import.meta.url),'utf8');
test('Owner poster upload compresses to smaller WebP and records a private review asset',()=>{
 assert.match(helper,/compressImageFile\(source/);assert.match(helper,/compressed\.compressedBytes >= compressed\.originalBytes/);
 assert.match(helper,/request_business_offer_poster/);assert.match(helper,/X-Media-Capability/);
});
test('Server authorizes a pending offer only for its submitting Owner and selected business',()=>{
 assert.match(upload,/\.filter\("payload->>id", "eq", offerId\)/);assert.match(upload,/\.eq\("submitted_by", auth\.user\.id\)/);
 assert.match(upload,/pendingOfferSubmission/);
});
test('Admin poster queue previews private media and explicitly approves or rejects',()=>{
 assert.match(admin,/review-business-media/);assert.match(admin,/approved_published/);assert.match(admin,/rejected/);
 assert.match(admin,/X-Media-Capability/);assert.match(admin,/Private image preview unavailable/);
});
test('Database links pending poster after parent approval and queues private cleanup after rejection',()=>{
 assert.match(migration,/link_owner_offer_submission_poster/);assert.match(migration,/set offer_id=v_offer_id,submission_id=null/);
 assert.match(migration,/business_media_cleanup_jobs/);assert.match(migration,/submission_id is not null/);
});

test('Pending Offer card previews its private poster and sends one combined Admin decision',()=>{
 assert.match(moderation,/sub\.type === 'owner_offer'/);
 assert.match(moderation,/offer_poster_asset/);
 assert.match(moderation,/offerPosterPreviewUrls/);
 assert.match(moderation,/reviewOwnerOfferSubmissionWithPoster\(asset\.id, action, note\)/);
 assert.match(admin,/Posters submitted with a pending Offer are reviewed on that Offer request card/);
});
test('Combined Offer poster reviewer validates private WebP and rolls back failed publication',()=>{
 assert.match(reviewer,/owner_offer_approve/);
 assert.match(reviewer,/owner_offer_reject/);
 assert.match(reviewer,/approve_owner_offer_submission_with_poster/);
 assert.match(reviewer,/imageSignatureMatches\(bytes, "image\/webp"\)/);
 assert.match(reviewer,/offer_poster_approval_rollback|owner_offer_submission_public_rollback/);
 assert.match(reviewer,/private_cleanup_pending/);
});
test('Database finalizes Offer fields and poster in one transaction and keeps private RPC inaccessible',()=>{
 assert.match(atomicMigration,/private\.approve_submission\(s\.id,'approve'\)/);
 assert.match(atomicMigration,/status='approved_published'/);
 assert.match(migration,/link_owner_offer_submission_poster/);
 assert.match(fixMigration,/where id=a\.id and submission_id is null and offer_id=v_offer_id and status='pending_review'/);
 assert.match(serviceMigration,/grant execute on function public\.approve_owner_offer_submission_with_poster[\s\S]*to service_role/);
 assert.match(serviceMigration,/revoke all on function public\.approve_owner_offer_submission_with_poster[\s\S]*authenticated/);
 assert.match(serviceMigration,/auth\.role\(\) is distinct from 'service_role'/);
 assert.match(reviewer,/p_actor_id: auth\.user\.id/);
 assert.match(reviewer,/await db\.rpc\("approve_owner_offer_submission_with_poster"/);
 assert.doesNotMatch(reviewer,/await userDb\.rpc\("approve_owner_offer_submission_with_poster"/);
});
test('All moderation request cards show server timestamps in Pakistan timezone',()=>{
 for(const source of [moderation,fieldReview,admin]){
  assert.match(source,/timeZone:\s*'Asia\/Karachi'/);
  assert.match(source,/timeStyle:\s*'medium'/);
  assert.match(source,/formatModerationTimestamp|formatPosterTimestamp/);
 }
});

test('Owner copy explains that Offer fields and attached poster share one Admin decision',()=>{
 assert.match(ownerModules,/Admin ek hi decision se dono approve ya reject karega/);
 assert.doesNotMatch(ownerModules,/Dono approvals ke baad public honge/);
});


test('Offer poster approval is serialized and duplicate copy failures cannot delete a published poster',()=>{
 assert.match(reviewer,/claim_owner_offer_poster_review/);
 assert.match(reviewer,/release_owner_offer_poster_review/);
 assert.match(reviewer,/already_exists === true/);
 const copyFailureStart=reviewer.indexOf('} catch (copyError)');
 const copyFailureEnd=reviewer.indexOf('const { error: decisionError }',copyFailureStart);
 const copyFailure=reviewer.slice(copyFailureStart,copyFailureEnd);
 assert.doesNotMatch(copyFailure,/deleteR2\("delete_public"/);
 assert.match(moderation,/submissionDecisionInFlight\.current\.has\(id\)/);
 assert.match(moderation,/busySubDecisions\[sub\.id\]/);
 assert.match(lockMigration,/offer_poster_review_locks/);
 assert.match(lockMigration,/expires_at/);
 assert.match(lockMigration,/enable row level security/);
 assert.match(lockMigration,/revoke all on function public\.claim_owner_offer_poster_review[\s\S]*authenticated/);
 assert.match(lockMigration,/grant execute on function public\.claim_owner_offer_poster_review[\s\S]*service_role/);
 assert.match(lockMigration,/expires_at>now\(\)/);
});


test('An approved Offer with a missing poster can be safely unpublished and receive a compressed replacement',()=>{
 assert.match(admin,/approved_published/);
 assert.match(admin,/Unpublish &amp; allow replacement/);
 assert.match(admin,/action==='unpublished'/);
 assert.match(ownerModules,/handleSubmitReplacementPoster/);
 assert.match(ownerModules,/uploadOwnerOfferPoster\(business\.id, editingId, posterFile\)/);
 assert.match(ownerModules,/editingId && !imageUrl/);
 assert.match(helper,/compressImageFile\(source/);
 assert.match(helper,/compressed\.compressedBytes >= compressed\.originalBytes/);
});
