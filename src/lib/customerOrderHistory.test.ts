import test from 'node:test';
import assert from 'node:assert/strict';
import { getCustomerOrderHistoryIndicator } from './customerOrderHistory';

test('customer with no linked orders is not incorrectly labelled first-time', () => {
  const result = getCustomerOrderHistoryIndicator(0);
  assert.equal(result.kind, 'none');
  assert.equal(result.label, 'No linked orders');
});

test('one linked order is described as first recorded, not first-ever purchase', () => {
  const result = getCustomerOrderHistoryIndicator(1);
  assert.equal(result.kind, 'first');
  assert.equal(result.label, 'First recorded order');
  assert.match(result.description, /not the customer’s first-ever purchase/);
});

test('two or more linked orders are identified as repeat without implying paid or completed', () => {
  const result = getCustomerOrderHistoryIndicator(2);
  assert.equal(result.kind, 'repeat');
  assert.equal(result.label, 'Repeat customer');
  assert.match(result.description, /unpaid or cancelled/);
  assert.equal(getCustomerOrderHistoryIndicator(7).kind, 'repeat');
});

test('invalid counts never produce a first-time or repeat classification', () => {
  for (const value of [null, undefined, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '2']) {
    assert.equal(getCustomerOrderHistoryIndicator(value).kind, 'unknown');
  }
});
