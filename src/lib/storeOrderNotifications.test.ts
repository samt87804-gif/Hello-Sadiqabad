import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_OWNER_STORE_NOTIFICATION_PREFERENCES, normalizeOwnerStoreNotificationPreferences } from './storeOrderNotifications';

test('normalizes all five enabled defaults for a business', () => {
  assert.deepEqual(normalizeOwnerStoreNotificationPreferences({ business_id: 'business-1', ...DEFAULT_OWNER_STORE_NOTIFICATION_PREFERENCES }), {
    business_id: 'business-1', new_order_enabled: true, payment_review_reminder_enabled: true,
    missing_payment_proof_reminder_enabled: true, unaccepted_order_reminder_enabled: true, processing_delay_alert_enabled: true,
  });
});
test('preserves individually disabled notification preferences', () => {
  assert.equal(normalizeOwnerStoreNotificationPreferences({
    business_id: 'business-1', ...DEFAULT_OWNER_STORE_NOTIFICATION_PREFERENCES, missing_payment_proof_reminder_enabled: false,
  }).missing_payment_proof_reminder_enabled, false);
});
test('rejects malformed preference responses', () => {
  assert.throws(() => normalizeOwnerStoreNotificationPreferences(null), /invalid/i);
  assert.throws(() => normalizeOwnerStoreNotificationPreferences({
    business_id: 'business-1', ...DEFAULT_OWNER_STORE_NOTIFICATION_PREFERENCES, processing_delay_alert_enabled: 'false',
  }), /invalid/i);
});
