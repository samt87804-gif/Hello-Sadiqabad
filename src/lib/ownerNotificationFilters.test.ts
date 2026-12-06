import assert from 'node:assert/strict';
import test from 'node:test';
import type { NotificationRow } from '../types/database';
import { filterOwnerNotifications } from './ownerNotificationFilters';

const notifications: NotificationRow[] = [
  { id: 'n1', user_id: 'owner-a', type: 'inquiry', title_en: 'New customer inquiry', title_ur: 'نیا پیغام', body_en: 'Please reply to the customer', body_ur: 'جواب دیں', link_path: '/owner/inquiries', is_read: false, created_at: '2026-12-06T08:00:00Z' },
  { id: 'n2', user_id: 'owner-a', type: 'review', title_en: 'New review', title_ur: 'نیا تبصرہ', body_en: 'A customer left a review', body_ur: 'صارف نے تبصرہ کیا', link_path: '/owner/reviews', is_read: true, created_at: '2026-12-05T08:00:00Z' },
  { id: 'n3', user_id: 'owner-a', type: 'plan_expiring', title_en: 'Plan expires soon', title_ur: 'پلان جلد ختم ہوگا', body_en: 'Review your plan details', body_ur: 'اپنے پلان کی تفصیل دیکھیں', link_path: '/owner/plan', is_read: false, created_at: '2026-12-04T08:00:00Z' },
];

test('notification filters preserve source order and show all by default', () => {
  assert.deepEqual(filterOwnerNotifications(notifications, '', 'all', 'all').map((item) => item.id), ['n1', 'n2', 'n3']);
});
test('read state filter returns only unread notifications', () => {
  assert.deepEqual(filterOwnerNotifications(notifications, '', 'unread', 'all').map((item) => item.id), ['n1', 'n3']);
});
test('type and read filters can be combined', () => {
  assert.deepEqual(filterOwnerNotifications(notifications, '', 'read', 'review').map((item) => item.id), ['n2']);
});
test('search matches English title and body without case sensitivity', () => {
  assert.deepEqual(filterOwnerNotifications(notifications, 'CUSTOMER', 'all', 'all').map((item) => item.id), ['n1', 'n2']);
});
test('search matches Urdu title and body', () => {
  assert.deepEqual(filterOwnerNotifications(notifications, 'تبصرہ', 'all', 'all').map((item) => item.id), ['n2']);
});
test('search trims surrounding whitespace and returns no false matches', () => {
  assert.deepEqual(filterOwnerNotifications(notifications, '  missing  ', 'all', 'all'), []);
});
