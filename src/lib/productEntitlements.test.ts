import assert from 'node:assert/strict';
import test from 'node:test';
import { getActiveProductLimit } from './productEntitlements';

test('returns the configured active-product entitlement for each plan', () => {
  assert.equal(getActiveProductLimit({ code: 'free', limits: { products: 0 } }), 0);
  assert.equal(getActiveProductLimit({ code: 'basic', limits: { products: 10 } }), 0);
  assert.equal(getActiveProductLimit({ code: 'premium', limits: { products: 80 } }), 80);
});

test('fails closed when product entitlement is missing or invalid', () => {
  assert.equal(getActiveProductLimit(null), 0);
  assert.equal(getActiveProductLimit(undefined), 0);
  assert.equal(getActiveProductLimit({ code: 'premium', limits: {} }), 0);
  assert.equal(getActiveProductLimit({ code: 'premium', limits: { products: -1 } }), 0);
  assert.equal(getActiveProductLimit({ code: 'premium', limits: { products: 1.5 } }), 0);
  assert.equal(getActiveProductLimit({ code: 'premium', limits: { products: '10' as unknown as number } }), 0);
});
