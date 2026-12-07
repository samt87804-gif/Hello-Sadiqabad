import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeGuestStoreDeliveryInstructions } from './api';

test('guest delivery instructions are optional and normalized', () => {
  assert.equal(normalizeGuestStoreDeliveryInstructions(undefined), null);
  assert.equal(normalizeGuestStoreDeliveryInstructions(null), null);
  assert.equal(normalizeGuestStoreDeliveryInstructions('   '), null);
  assert.equal(normalizeGuestStoreDeliveryInstructions('  Call at the gate  '), 'Call at the gate');
});

test('guest delivery instructions enforce the 500-character limit', () => {
  assert.equal(normalizeGuestStoreDeliveryInstructions('x'.repeat(500)), 'x'.repeat(500));
  assert.throws(() => normalizeGuestStoreDeliveryInstructions('x'.repeat(501)), /500 characters/);
  assert.throws(() => normalizeGuestStoreDeliveryInstructions(42), /must be text/);
});
