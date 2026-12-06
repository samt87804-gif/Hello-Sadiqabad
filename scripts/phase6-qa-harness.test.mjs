import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const edge = read('../supabase/functions/create-guest-store-order/index.ts');
const migration = read('../supabase/migrations/20261206174120_phase6_guest_checkout_qa_harness.sql');
const component = read('../src/components/admin/Phase6GuestCheckoutQa.tsx');
const adminPortal = read('../src/pages/admin/AdminPortal.tsx');
const adminNav = read('../src/components/admin/AdminNav.tsx');

test('Phase 6 QA order creation never opens public guest checkout and requires active Super Admin auth', () => {
  assert.match(edge, /const STORE_CHECKOUT_LAUNCH_ENABLED = false/);
  assert.match(edge, /qaBody\.qa_test_mode !== true/);
  assert.match(edge, /db\.auth\.getUser\(accessToken\)/);
  assert.match(edge, /profile\?\.role !== "super_admin"/);
  assert.match(edge, /profile\.is_active !== true/);
  assert.match(edge, /a483c7b6-0eae-4172-b724-56279216da51/);
  assert.match(edge, /6f6a5d1b-7c31-4f25-9a3b-2c7e1d8a5f40/);
});

test('Phase 6 database QA wrapper is service-role-only and restores inactive fixtures', () => {
  assert.match(migration, /null,1\\.00,null,false,999/);
  assert.match(migration, /'bank_transfer',false,'QA TEST ONLY'/);
  assert.match(migration, /update public\.business_products\s+set is_active=true/);
  assert.match(migration, /set is_active=v_product\.is_active/);
  assert.match(migration, /set is_enabled=v_method\.is_enabled/);
  assert.match(migration, /revoke all on function private\.phase6_qa_create_guest_store_order\(uuid,text,text\) from public,anon,authenticated/);
  assert.match(migration, /grant execute on function public\.phase6_qa_create_guest_store_order\(uuid,text,text\) to service_role/);
});

test('Phase 6 QA proof upload re-encodes WebP, uses a capability and checks confirmation replay', () => {
  assert.match(component, /compressImageFile\(proofFile/);
  assert.match(component, /processed\.compressedBytes >= processed\.originalBytes/);
  assert.match(component, /'Content-Type': 'image\/webp'/);
  assert.match(component, /'X-Media-Capability': upload\.upload_capability/);
  assert.equal((component.match(/confirmGuestStorePaymentProofUpload\(/g) ?? []).length, 2);
  assert.match(component, /replayConfirmation\.replayed === true/);
});

test('Phase 6 QA Admin tab is protected by the Super Admin permission check', () => {
  assert.match(adminNav, /tab: 'phase6-qa'[^\n]*superAdminOnly: true/);
  assert.match(adminPortal, /case 'phase6-qa':\s*return isSuperAdmin \? <Phase6GuestCheckoutQa \/> : <PermissionDenied \/>;/);
});
