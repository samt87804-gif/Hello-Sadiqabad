import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBusinessReviewQueueView } from './businessReviewQueue';

const submissions = [
  { id: 'read-old', created_at: '2026-11-20T10:00:00Z' },
  { id: 'unread-old', created_at: '2026-11-21T10:00:00Z' },
  { id: 'read-new', created_at: '2026-11-25T10:00:00Z' },
  { id: 'unread-new', created_at: '2026-11-26T10:00:00Z' },
];

test('Business Field Approval queue sorts unread requests first and newest first within each group', () => {
  const view = buildBusinessReviewQueueView(submissions, new Set(['read-old', 'read-new']));
  assert.deepEqual(view.items.map((item) => item.id), [
    'unread-new',
    'unread-old',
    'read-new',
    'read-old',
  ]);
  assert.equal(view.unreadCount, 2);
  assert.equal(view.readCount, 2);
  assert.equal(view.totalCount, 4);
});

test('Business Field Approval queue filters unread and read requests without losing counts', () => {
  const readIds = new Set(['read-old', 'read-new']);
  const unread = buildBusinessReviewQueueView(submissions, readIds, 'unread');
  const read = buildBusinessReviewQueueView(submissions, readIds, 'read');

  assert.deepEqual(unread.items.map((item) => item.id), ['unread-new', 'unread-old']);
  assert.deepEqual(read.items.map((item) => item.id), ['read-new', 'read-old']);
  assert.equal(unread.unreadCount, 2);
  assert.equal(read.readCount, 2);
});

test('all requests are unread when the Admin has no saved read markers', () => {
  const view = buildBusinessReviewQueueView(submissions, new Set());
  assert.equal(view.unreadCount, 4);
  assert.equal(view.readCount, 0);
});
