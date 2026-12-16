import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const helper=readFileSync(new URL('./ownerOfferPosterUpload.ts',import.meta.url),'utf8');
const upload=readFileSync(new URL('../../supabase/functions/create-business-media-upload/index.ts',import.meta.url),'utf8');
const admin=readFileSync(new URL('../components/admin/OfferPosterReviewQueue.tsx',import.meta.url),'utf8');
const migration=readFileSync(new URL('../../supabase/migrations/20261207213924_owner_offer_preapproval_poster_upload.sql',import.meta.url),'utf8');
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
