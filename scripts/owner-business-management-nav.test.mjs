import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../src/components/owner/OwnerNav.tsx', import.meta.url), 'utf8');

test('Owner navigation groups existing destinations without dropping routes', () => {
  for (const section of ['Business Management', 'Business Profile', 'Store Setup', 'Engagement', 'Account']) {
    assert.ok(source.includes(`label: '${section}'`), `missing navigation section: ${section}`);
  }
  for (const route of [
    '/owner', '/owner/businesses', '/owner/listing', '/owner/gallery', '/owner/sdk-jobs',
    '/add-business', '/owner/products', '/owner/store-settings', '/owner/orders',
    '/owner/customers', '/owner/expenses', '/owner/offers', '/owner/reviews',
    '/owner/inquiries', '/owner/analytics', '/owner/plan', '/owner/payments',
    '/owner/notifications', '/owner/profile', '/owner/public-profile',
  ]) {
    assert.ok(source.includes(`to: '${route}'`), `existing Owner destination was removed: ${route}`);
  }
});

test('Owner navigation retains mobile and desktop navigation landmarks', () => {
  assert.ok(source.includes('id="owner-mobile-navigation"'));
  assert.ok(source.includes('aria-label="Owner navigation"'));
  assert.ok(source.includes('lg:hidden'));
  assert.ok(source.includes('hidden lg:flex'));
});
