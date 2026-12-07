import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const owner = readFileSync(new URL('../components/owner/OwnerOfferPosterManager.tsx', import.meta.url), 'utf8');
const upload = readFileSync(new URL('../../supabase/functions/create-business-media-upload/index.ts', import.meta.url), 'utf8');
const review = readFileSync(new URL('../../supabase/functions/review-business-media/index.ts', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../../supabase/migrations/20261204134129_phase5_offer_posters_moderated_r2.sql', import.meta.url), 'utf8');
const admin = readFileSync(new URL('../components/admin/BusinessFieldReviewQueue.tsx', import.meta.url), 'utf8');

test('Owner offer poster processing requires compressed WebP smaller than the original', () => {
  assert.match(owner, /compressImageFile\(file/);
  assert.match(owner, /compressed\.compressedBytes >= compressed\.originalBytes/);
  assert.match(owner, /compressed\.file\.type !== 'image\/webp'/);
  assert.match(owner, /maxOutputBytes: 5 \* 1024 \* 1024/);
});

test('Offer poster upload requires an approved same-business offer and paid entitlement', () => {
  assert.match(upload, /field === "offer" && \(mode !== "owner_change" \|\| !isValidUuid\(body\.offer_id\) \|\| mime !== "image\/webp"\)/);
  assert.match(upload, /\.eq\("id", offerId\)\.eq\("business_id", business\.id\)/);
  assert.match(upload, /plan\.features\?\.offers !== true/);
  assert.match(upload, /\.eq\("media_field", "offer"\)/);
});

test('Offer poster DB RPC binds one private R2 capability to the offer and owner', () => {
  assert.match(migration, /owner_business_offer_poster/);
  assert.match(migration, /media_field='offer'/);
  assert.match(migration, /status in \('pending_review','approved_pending_promotion','approved_published','removal_requested'\)/);
  assert.match(migration, /on delete set null \(offer_id\)/i);
  assert.match(migration, /grant execute on function public\.finalize_business_offer_poster_review[\s\S]*to service_role/);
});

test('Admin moderation routes offer poster approve, reject and unpublish through the shared media reviewer', () => {
  assert.match(admin, /'logo' \| 'cover' \| 'gallery' \| 'product' \| 'offer'/);
  assert.match(admin, /offer_id/);
  assert.match(review, /finalize_business_offer_poster_review/);
  assert.match(review, /offer_poster_unpublish/);
  assert.match(review, /offer_poster_approval_rollback/);
});
