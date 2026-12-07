import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOwnerGlobalSearchDestination,
  normalizeOwnerGlobalSearchResults,
} from './ownerGlobalSearch';

const id = '123e4567-e89b-42d3-a456-426614174000';

test('global search routes each result type to its existing Owner module', () => {
  assert.equal(buildOwnerGlobalSearchDestination('order', 'AB-12'), '/owner/orders?search=AB-12');
  assert.equal(buildOwnerGlobalSearchDestination('customer', 'Ali Khan'), '/owner/customers?search=Ali%20Khan');
  assert.equal(buildOwnerGlobalSearchDestination('product', 'Milk'), '/owner/products?search=Milk');
  assert.equal(buildOwnerGlobalSearchDestination('expense', 'Electricity'), '/owner/expenses?search=Electricity');
});

test('global search destination trims and bounds query text', () => {
  assert.equal(buildOwnerGlobalSearchDestination('order', '  A  '), '/owner/orders');
  assert.equal(buildOwnerGlobalSearchDestination('order', '  AB  '), '/owner/orders?search=AB');
});

test('global search accepts only minimal, typed result fields', () => {
  assert.deepEqual(normalizeOwnerGlobalSearchResults([
    { id, type: 'customer', title: 'Ali Khan', subtitle: 'Customer', phone: '+923001234567', notes: 'private' },
    { id: 'bad-id', type: 'order', title: 'Order 1', subtitle: 'Order' },
    { id, type: 'unknown', title: 'Ignored', subtitle: 'Ignored' },
  ]), [{ id, type: 'customer', title: 'Ali Khan', subtitle: 'Customer' }]);
});

test('global search result normalization caps the result list at twenty', () => {
  const rows = Array.from({ length: 25 }, (_, index) => ({
    id: `123e4567-e89b-42d3-a456-${String(index).padStart(12, '0')}`,
    type: 'product',
    title: `Product ${index}`,
    subtitle: 'Product',
  }));
  assert.equal(normalizeOwnerGlobalSearchResults(rows).length, 20);
});

test('global search rejects non-array responses', () => {
  assert.throws(() => normalizeOwnerGlobalSearchResults({ id, type: 'order' }), /response was invalid/i);
});
