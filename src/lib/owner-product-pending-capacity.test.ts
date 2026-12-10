import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const api = readFileSync(new URL('./api.ts', import.meta.url), 'utf8');
const ownerUi = readFileSync(new URL('../components/owner/OwnerModules.tsx', import.meta.url), 'utf8');
const migration = readFileSync(
  new URL('../../supabase/migrations/20261209145731_owner_product_pending_capacity.sql', import.meta.url),
  'utf8',
);
const imageMigration = readFileSync(
  new URL('../../supabase/migrations/20261209151149_owner_product_submission_primary_image.sql', import.meta.url),
  'utf8',
);

test('new product submissions reuse a stable idempotency key', () => {
  assert.match(api, /upsertBusinessProduct\([\s\S]*requestKey\?: string/);
  assert.match(api, /request_key: activeRequestKey/);
  assert.match(api, /primary_image_required: true/);
  assert.match(api, /compressImageFile\(primaryImageFile/);
  assert.match(api, /request_business_product_submission_photo/);
  assert.match(ownerUi, /setRequestKey\(crypto\.randomUUID\(\)\)/);
  assert.match(ownerUi, /const activeRequestKey = editing \? undefined : requestKey \?\? crypto\.randomUUID\(\)/);
  assert.match(ownerUi, /\}, activeRequestKey, editing \? null : primaryImageFile\)/);
});

test('new pending products reserve capacity under the business row lock', () => {
  assert.match(migration, /where b\.id=p_business_id for update/i);
  assert.match(migration, /v_active_products\+v_pending_products>=v_max_products/i);
  assert.match(migration, /s\.status in \('new','in_review'\)/i);
  assert.match(migration, /s\.payload->>'request_key'=p_payload->>'request_key'/i);
  assert.match(migration, /v_existing_payload-'request_key' is distinct from p_payload-'request_key'/i);
});

test('legacy duplicate protection and per-product edit protection remain', () => {
  assert.match(migration, /nullif\(p_payload->>'request_key',''\) is null and coalesce\(s\.payload->>'id',''\)=''/i);
  assert.match(migration, /\(v_id is not null or v_action='delete'\)[\s\S]*?coalesce\(s\.payload->>'id',''\)=coalesce\(p_payload->>'id',''\)/i);
});


test('primary product image is tied to the pending product submission', () => {
  assert.match(imageMigration, /request_business_product_submission_photo/);
  assert.match(imageMigration, /owner_business_product_submission/);
  assert.match(imageMigration, /submission_id=p_submission_id/);
  assert.match(imageMigration, /status='pending_review'/);
  assert.match(imageMigration, /Primary product image must be attached before approval/);
  assert.match(imageMigration, /primary_product_image_approved/);
  assert.match(imageMigration, /primary_product_image_rejected/);
});


test('product request retries compare the same canonical JSON fields on both sides', () => {
  const retryMigration = readFileSync(
    new URL('../../supabase/migrations/20261210130000_fix_owner_product_submission_retry_idempotency.sql', import.meta.url),
    'utf8',
  );
  assert.match(retryMigration, /v_existing_payload-ARRAY\\['request_key','id','image_url','primary_image_asset_id','primary_image_public_path'\\]::text\\[\\]\\s+is distinct from p_payload-ARRAY\\['request_key','id','image_url','primary_image_asset_id','primary_image_public_path'\\]::text\\[\\]/i);
  assert.doesNotMatch(retryMigration, /is distinct from p_payload-'request_key'/i);
});
