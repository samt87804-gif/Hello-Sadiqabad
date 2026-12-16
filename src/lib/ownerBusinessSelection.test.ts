import assert from 'node:assert/strict';
import test from 'node:test';
import { ownerBusinessSelectionStorageKey, resolveOwnerBusinessSelection } from './ownerBusinessSelection';

const businesses = [{ id: 'business-a' }, { id: 'business-b' }];

test('route business context has highest priority when valid', () => {
  assert.equal(resolveOwnerBusinessSelection(businesses, 'business-b', 'business-a', 'business-a'), 'business-b');
});
test('current selection wins over persisted selection', () => {
  assert.equal(resolveOwnerBusinessSelection(businesses, 'unknown', 'business-b', 'business-a'), 'business-b');
});
test('last persisted selection is restored when no current choice exists', () => {
  assert.equal(resolveOwnerBusinessSelection(businesses, null, null, 'business-b'), 'business-b');
});
test('invalid selections fall back to the first server-returned business', () => {
  assert.equal(resolveOwnerBusinessSelection(businesses, 'other', 'invalid', 'stale'), 'business-a');
});
test('empty business list resolves to no selection', () => {
  assert.equal(resolveOwnerBusinessSelection([]), '');
});
test('selection storage key is scoped to the signed-in Owner', () => {
  assert.equal(ownerBusinessSelectionStorageKey('owner-123'), 'hs_owner_active_business_owner-123');
});
