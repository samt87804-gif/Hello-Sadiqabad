import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const edge = read('../supabase/functions/create-guest-store-order/index.ts');
const api = read('../src/lib/api.ts');
const portal = read('../src/pages/admin/AdminPortal.tsx');
const nav = read('../src/components/admin/AdminNav.tsx');
const migration = read('../supabase/migrations/20261206180222_phase6_remove_guest_checkout_qa_harness.sql');

test('guest checkout stays locked and the temporary Super Admin QA bypass is retired', () => {
  assert.match(edge, /const STORE_CHECKOUT_LAUNCH_ENABLED = false/);
  assert.match(edge, /if \(!STORE_CHECKOUT_LAUNCH_ENABLED\) return reply\(req, \{ ok: false, error: "Guest checkout is not open yet\." \}, 503\)/);
  assert.doesNotMatch(edge, /qa_test_mode|createPhase6QaOrder|phase6_qa_create_guest_store_order/);
});

test('temporary QA UI and API entry points are removed', () => {
  assert.doesNotMatch(api, /createPhase6QaGuestStoreOrder|qa_test_mode/);
  assert.doesNotMatch(portal, /Phase6GuestCheckoutQa|phase6-qa/);
  assert.doesNotMatch(nav, /Phase 6 QA|phase6-qa/);
  assert.equal(existsSync(new URL('../src/components/admin/Phase6GuestCheckoutQa.tsx', import.meta.url)), false);
});

test('forward-only cleanup migration removes only the temporary QA RPCs', () => {
  assert.match(migration, /drop function if exists public\.phase6_qa_create_guest_store_order\(uuid,text,text\)/);
  assert.match(migration, /drop function if exists private\.phase6_qa_create_guest_store_order\(uuid,text,text\)/);
});
