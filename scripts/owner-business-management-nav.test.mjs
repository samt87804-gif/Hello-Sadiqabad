import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../src/components/owner/OwnerNav.tsx', import.meta.url), 'utf8');

test('Owner navigation groups existing destinations without dropping routes', () => {
  for (const section of ['Business Management', 'Business Profile', 'Product Catalogue', 'Engagement', 'Account']) {
    assert.ok(source.includes(`label: '${section}'`), `missing navigation section: ${section}`);
  }
  for (const route of [
    '/owner', '/owner/businesses', '/owner/listing', '/owner/gallery', '/owner/sdk-jobs',
    '/add-business', '/owner/products',
    '/owner/customers', '/owner/expenses', '/owner/offers', '/owner/reviews',
    '/owner/inquiries', '/owner/analytics', '/owner/plan', '/owner/payments',
    '/owner/notifications', '/owner/profile',
  ]) {
    assert.ok(source.includes(`to: '${route}'`), `existing Owner destination was removed: ${route}`);
  }
});

test('Owner Orders section is removed and store settings remain unavailable', () => {
  assert.doesNotMatch(source, /\/owner\/orders|Order History|ShoppingBag/);
  assert.doesNotMatch(source, /owner-store-settings/);
});

test('legacy Owner Orders URL redirects to dashboard without exposing the archive', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /OwnerOrders|OwnerOrderHistory/);
  assert.ok(app.includes('path="/owner/orders"'));
  assert.ok(app.includes('<Navigate to="/owner" replace />'));
});

test('Owner navigation retains mobile and desktop navigation landmarks', () => {
  assert.ok(source.includes('id="owner-mobile-navigation"'));
  assert.ok(source.includes('aria-label="Owner navigation"'));
  assert.ok(source.includes('lg:hidden'));
  assert.ok(source.includes('hidden lg:flex'));
});


test('Owner Edit Listing remains mounted while background data refreshes', () => {
  const pages = readFileSync(new URL('../src/pages/owner/OwnerPortalPages.tsx', import.meta.url), 'utf8');
  const editor = readFileSync(new URL('../src/components/owner/ListingEditor.tsx', import.meta.url), 'utf8');
  assert.match(pages, /keepChildrenMountedWhileRefreshing\?: boolean/);
  assert.match(pages, /loading && !keepChildrenMountedWhileRefreshing \? <Skeleton/);
  const listingStart = pages.indexOf('export function OwnerListing()');
  const listingEnd = pages.indexOf('\nexport function ', listingStart + 1);
  const listing = pages.slice(listingStart, listingEnd === -1 ? undefined : listingEnd);
  assert.match(listing, /keepChildrenMountedWhileRefreshing/);
  assert.match(listing, /data\.loading && !biz \? <Skeleton/);
  assert.match(editor, /useEffect\(\(\) => \{\s*setForm\(buildInitialForm\(business\)\);[\s\S]*?\}, \[business\.id\]\)/);
});

test('Owner public-profile self-service is retired while public and Admin profile controls remain', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const adminGrowth = readFileSync(new URL('../src/components/admin/GrowthAndOps.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /to: '\/owner\/public-profile'/);
  assert.doesNotMatch(app, /OwnerPublicProfileSettings/);
  assert.match(app, /<Route path="\/owner\/public-profile" element={<Navigate to="\/owner" replace \/>} \/>/);
  assert.match(app, /<Route path="\/owner-profile\/:ownerId" element={<OwnerPublicProfile \/>} \/>/);
  assert.match(adminGrowth, /Enable public owner profile/);
  assert.match(adminGrowth, /Save Privacy Settings/);
});
