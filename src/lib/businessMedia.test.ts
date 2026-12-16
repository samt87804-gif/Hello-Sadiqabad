import test from 'node:test';
import assert from 'node:assert/strict';
import { getBusinessMediaObjectRef, getBusinessMediaObjectPath } from './businessMedia';

const legacy = 'https://example.supabase.co/storage/v1/object/public/Hello%20Sadiqabad/business-media/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002-logo.webp';
const r2 = 'https://media.hellosadiqabad.com/business-media/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002-cover.webp';

test('recognizes an Admin Business Editor image stored in the R2 public bucket', () => {
  const parsed = new URL(r2);
  const parsedPath = decodeURIComponent(parsed.pathname.slice(1));
  assert.equal(parsed.hostname, 'media.hellosadiqabad.com');
  assert.equal(parsed.port, '');
  assert.equal(parsedPath, 'business-media/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002-cover.webp');
  assert.deepEqual(getBusinessMediaObjectRef(r2), {
    provider: 'r2',
    path: 'business-media/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002-cover.webp',
  });
});

test('continues to recognize legacy Supabase Storage business images', () => {
  assert.deepEqual(getBusinessMediaObjectRef(legacy), {
    provider: 'supabase',
    path: 'business-media/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002-logo.webp',
  });
  assert.equal(getBusinessMediaObjectPath(legacy), 'business-media/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002-logo.webp');
});

test('does not classify external URLs or other R2 workflows as Admin Business Editor media', () => {
  assert.equal(getBusinessMediaObjectRef('https://example.com/logo.webp'), null);
  assert.equal(getBusinessMediaObjectRef('https://media.hellosadiqabad.com/businesses/public/logo.webp'), null);
  assert.equal(getBusinessMediaObjectRef('https://media.hellosadiqabad.com/r2-business/owners/private/logo.webp'), null);
});
