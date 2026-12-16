import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('public product details use WhatsApp enquiry instead of cart, checkout or phone call', () => {
  const source = read('../src/pages/ProductDetail.tsx');
  assert.match(source, /Mujhe is product ke baare mein mazeed info chahiye/);
  assert.match(source, /metadata\.canonicalUrl/);
  assert.match(source, /buildWhatsAppUrl\(business\.whatsapp, whatsappMessage\)/);
  assert.match(source, /formatPkPhoneDisplay\(business\.whatsapp\)/);
  const api = read('../src/lib/api.ts');
  assert.match(api, /effectivePlanCode\(row\.plan_code, row\.plan_expires_at\)/);
  assert.match(api, /effective_features: effectivePlan\?\.features/);
  assert.match(api, /effective_limits: effectivePlan\?\.limits/);
  assert.doesNotMatch(source, /Add to cart|View cart|useStoreCart|buildTelUrl|Call business/);
});

test('cart route and provider are removed from the application entry', () => {
  const source = read('../src/App.tsx');
  assert.doesNotMatch(source, /StoreCartProvider|StoreCartPage|path="\/cart"/);
  assert.doesNotMatch(source, /OwnerOrderHistory|OwnerOrders/);
  assert.ok(source.includes('path="/owner/orders"'));
  assert.ok(source.includes('<Navigate to="/owner" replace />'));
});

test('Owner dashboard no longer loads or presents order operations', () => {
  const workspace = read('../src/components/owner/OwnerDashboardWorkspace.tsx');
  const portal = read('../src/pages/owner/OwnerPortalPages.tsx');
  assert.doesNotMatch(workspace, /recentOrders|Add Order|Store Orders|\/owner\/orders/);
  assert.doesNotMatch(portal, /fetchOwnerStoreOrders|recentOrders|loadRecentOrders/);
});

test('Owner order archive is no longer routed; database history and mutation safeguards remain intact', () => {
  const history = read('../src/pages/owner/OwnerOrderHistory.tsx');
  const migration = read('../supabase/migrations/20261215135313_disable_owner_store_order_mutations.sql');
  const reminders = read('../supabase/migrations/20261215135650_disable_owner_store_order_notification_reminders.sql');
  assert.match(history, /Past order history/);
  assert.match(reminders, /cron\.unschedule\('owner-store-order-notification-reminders'\)/);
  assert.doesNotMatch(history, /owner_create|owner_update|owner_archive|owner_review/);
  for (const fn of ['owner_create_manual_store_order','owner_create_store_order','owner_duplicate_store_order','owner_update_store_order','owner_update_store_order_fulfillment','owner_bulk_update_store_order_fulfillment','owner_mark_store_order_cash_received','owner_review_store_payment_proof','owner_record_store_order_dispatch','owner_add_store_order_internal_note','owner_archive_store_order']) {
    assert.ok(migration.includes('revoke execute on function public.' + fn), 'missing mutation revoke: ' + fn);
  }
});
