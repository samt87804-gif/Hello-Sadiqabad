import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getApprovedBusinessMediaUrl } from './businessMedia';

test('approved R2 business media uses the public media domain', () => {
  assert.equal(
    getApprovedBusinessMediaUrl(
      'sadiqabad-media-private',
      'businesses/example/logo/example.webp',
      null
    ),
    'https://media.hellosadiqabad.com/businesses/example/logo/example.webp'
  );
});

test('legacy approved business media keeps its existing Supabase public URL', () => {
  const legacyUrl = 'https://project.supabase.co/storage/v1/object/public/Hello%20Sadiqabad/businesses/example/gallery/example.webp';
  assert.equal(
    getApprovedBusinessMediaUrl(
      'hs-pending-business-media',
      'businesses/example/gallery/example.webp',
      legacyUrl
    ),
    legacyUrl
  );
});

test('Service Worker CSP permits fetches from the public R2 media host', () => {
  const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8');
  const policy = headers.match(/Content-Security-Policy:\s*([^\r\n]+)/)?.[1] ?? '';
  const connectSrc = policy.split(';').map((part) => part.trim()).find((part) => part.startsWith('connect-src ')) ?? '';
  assert.ok(connectSrc.split(/\s+/).includes('https://media.hellosadiqabad.com'));
});
