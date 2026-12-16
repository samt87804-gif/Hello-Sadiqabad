import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatOwnerLastSeen,
  isOwnerPresenceOnline,
  OWNER_PRESENCE_ONLINE_WINDOW_MS,
} from './ownerPresence';

test('Owner presence is Offline when no heartbeat exists', () => {
  assert.equal(isOwnerPresenceOnline(null, 1_800_000_000_000), false);
  assert.equal(isOwnerPresenceOnline(undefined, 1_800_000_000_000), false);
});

test('Owner presence stays Online only while heartbeat is newer than two minutes', () => {
  const now = 1_800_000_000_000;
  const lastSeen = new Date(now - OWNER_PRESENCE_ONLINE_WINDOW_MS + 1).toISOString();
  assert.equal(isOwnerPresenceOnline(lastSeen, now), true);
  assert.equal(isOwnerPresenceOnline(new Date(now - OWNER_PRESENCE_ONLINE_WINDOW_MS).toISOString(), now), false);
  assert.equal(isOwnerPresenceOnline(new Date(now - OWNER_PRESENCE_ONLINE_WINDOW_MS - 1).toISOString(), now), false);
});

test('Invalid and future timestamps fail closed as Offline', () => {
  const now = 1_800_000_000_000;
  assert.equal(isOwnerPresenceOnline('not-a-date', now), false);
  assert.equal(isOwnerPresenceOnline(new Date(now + 1).toISOString(), now), false);
});

test('Last-seen timestamps are rendered in Pakistan time', () => {
  const rendered = formatOwnerLastSeen('2026-12-04T08:00:00.000Z');
  assert.match(rendered, /2026/);
  assert.doesNotMatch(rendered, /Invalid/);
  assert.equal(formatOwnerLastSeen(null), 'Never seen');
});
