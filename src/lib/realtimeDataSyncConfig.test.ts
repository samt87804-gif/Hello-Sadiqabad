import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_PORTAL_REALTIME_TABLES,
  OWNER_PORTAL_REALTIME_TABLES,
  PORTAL_REALTIME_TABLES,
  getOwnerRealtimeFilter,
  isDirectoryDataTable,
  parsePublicDataChange,
} from './realtimeDataSyncConfig';

test('public realtime messages are allow-listed and contain only invalidation metadata', () => {
  assert.deepEqual(
    parsePublicDataChange({
      payload: {
        table: 'businesses',
        operation: 'UPDATE',
        scope: 'untrusted-scope',
        logo_url: 'https://private.example/should-not-be-forwarded',
      },
    }),
    { table: 'businesses', operation: 'UPDATE', scope: 'directory' }
  );
  assert.equal(parsePublicDataChange({ table: 'submissions', operation: 'INSERT' }), null);
  assert.equal(parsePublicDataChange({ table: 'unknown_table', operation: 'UPDATE' }), null);
  assert.equal(parsePublicDataChange(null), null);
});

test('directory cache invalidation is limited to directory-affecting tables', () => {
  assert.equal(isDirectoryDataTable('businesses'), true);
  assert.equal(isDirectoryDataTable('business_products'), true);
  assert.equal(isDirectoryDataTable('site_settings'), false);
  assert.equal(isDirectoryDataTable('site_analytics_events'), false);
});

test('Owner realtime filters scope identity-bearing rows to the signed-in Owner', () => {
  const userId = '123e4567-e89b-12d3-a456-426614174000';
  assert.equal(getOwnerRealtimeFilter('businesses', userId), 'owner_id=eq.' + userId);
  assert.equal(getOwnerRealtimeFilter('profiles', userId), 'id=eq.' + userId);
  assert.equal(getOwnerRealtimeFilter('notifications', userId), 'user_id=eq.' + userId);
  assert.equal(getOwnerRealtimeFilter('owner_password_change_requests', userId), 'user_id=eq.' + userId);
  assert.equal(getOwnerRealtimeFilter('inquiries', userId), null);
  assert.equal(getOwnerRealtimeFilter('businesses', 'not-a-user-id'), null);
});

test('portal publication excludes restricted submission and owner-profile source rows', () => {
  const published = new Set<string>(PORTAL_REALTIME_TABLES);
  for (const sensitiveTable of [
    'submissions',
    'owner_public_profiles',
    'audit_logs',
    'business_events',
    'r2_media_capabilities',
    'site_analytics_events',
    'site_analytics_sessions',
    'search_logs',
    'rate_limits',
  ]) {
    assert.equal(published.has(sensitiveTable), false, sensitiveTable + ' must stay outside Postgres Changes');
  }
  assert.equal(ADMIN_PORTAL_REALTIME_TABLES.includes('business_field_reviews'), true);
  assert.equal(OWNER_PORTAL_REALTIME_TABLES.includes('businesses'), true);
});
