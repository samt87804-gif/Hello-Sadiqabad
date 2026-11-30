import assert from 'node:assert/strict';
import test from 'node:test';
import { cacheOfflineImages, getOfflineImageCacheUrl, getOfflineImageDisplayUrl } from './offlineImages';

const origin = 'https://hellosadiqabad.com';

test('allows public images from the existing Supabase public bucket', () => {
  const url = 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/public/Hello%20Sadiqabad/site-media/admin/banner.webp';
  const cached = getOfflineImageCacheUrl(url, origin);
  assert.ok(cached);
  assert.equal(new URL(cached).origin, origin);
  assert.equal(new URL(cached).pathname, '/image');
  assert.equal(new URL(cached).searchParams.get('url'), url);
  assert.equal(getOfflineImageDisplayUrl(url, origin), cached);
});

test('routes public R2 media URLs through the same-origin image proxy for offline downloads', () => {
  const url = 'https://media.hellosadiqabad.com/site-media/00000000-0000-4000-8000-000000000001/gallery/00000000-0000-4000-8000-000000000002.webp';
  const cached = getOfflineImageCacheUrl(url, origin);
  assert.ok(cached);
  const parsed = new URL(cached);
  assert.equal(parsed.origin, origin);
  assert.equal(parsed.pathname, '/image');
  assert.equal(parsed.searchParams.get('url'), url);
  assert.equal(getOfflineImageDisplayUrl(url, origin), cached);
});

test('rejects credentialed or custom-port R2 media URLs', () => {
  assert.equal(getOfflineImageCacheUrl('https://user@media.hellosadiqabad.com/site-media/test.webp', origin), null);
  assert.equal(getOfflineImageCacheUrl('https://media.hellosadiqabad.com:8443/site-media/test.webp', origin), null);
});

test('rejects other Supabase buckets and hosts', () => {
  assert.equal(
    getOfflineImageCacheUrl('https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/public/private/file.webp', origin),
    null
  );
  assert.equal(
    getOfflineImageCacheUrl('https://example.com/image.webp', origin),
    null
  );
});

test('routes existing Google-hosted images through the same-origin image proxy', () => {
  const source = 'https://lh3.googleusercontent.com/example-photo';
  const result = getOfflineImageCacheUrl(source, origin);
  assert.ok(result);
  const parsed = new URL(result);
  assert.equal(parsed.origin, origin);
  assert.equal(parsed.pathname, '/image');
  assert.equal(parsed.searchParams.get('url'), source);
});

test('rejects insecure image URLs', () => {
  assert.equal(
    getOfflineImageCacheUrl('http://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/public/Hello%20Sadiqabad/file.webp', origin),
    null
  );
});


test('does not proxy Supabase URLs outside the public Hello Sadiqabad bucket', () => {
  const url = 'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/public/private/file.webp';
  assert.equal(getOfflineImageDisplayUrl(url, origin), url);
  assert.equal(getOfflineImageCacheUrl(url, origin), null);
});

test('keeps unsupported external image hosts unchanged for display', () => {
  const url = 'https://example.com/category.webp';
  assert.equal(getOfflineImageDisplayUrl(url, origin), url);
});


test('includes same-origin static images and the approved image proxy in offline cache', () => {
  assert.equal(getOfflineImageCacheUrl('/site-logo.png', origin), origin + '/site-logo.png');
  const proxy = origin + '/image?url=https%3A%2F%2Fexample.com%2Fpublic-image.webp';
  assert.equal(getOfflineImageCacheUrl(proxy, origin), proxy);
});


test('counts unsupported and unavailable images without failing the offline image batch', async () => {
  const originalCaches = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  const stored: string[] = [];

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { origin } },
  });
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: {
      open: async () => ({
        match: async () => undefined,
        put: async (request: Request) => { stored.push(request.url); },
      }),
    },
  });
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async (request: Request) => {
      const url = new URL(request.url);
      const source = url.searchParams.get('url') ?? request.url;
      if (source.includes('unavailable')) {
        return new Response('not found', {
          status: 404,
          headers: { 'content-type': 'text/plain' },
        });
      }
      return new Response('image', {
        status: 200,
        headers: { 'content-type': 'image/webp', 'content-length': '5' },
      });
    },
  });

  try {
    const result = await cacheOfflineImages([
      'https://efwohfzqitevkuybnyif.supabase.co/storage/v1/object/public/Hello%20Sadiqabad/site-media/test.webp',
      'https://example.com/unsupported.webp',
      'https://lh3.googleusercontent.com/unavailable-photo',
    ], new AbortController().signal);

    assert.equal(result.total, 3);
    assert.equal(result.downloaded, 1);
    assert.equal(result.alreadyCached, 0);
    assert.equal(result.skipped, 2);
    assert.equal(result.bytes, 5);
    assert.equal(stored.length, 1);
  } finally {
    if (originalCaches) Object.defineProperty(globalThis, 'caches', originalCaches);
    else delete (globalThis as { caches?: CacheStorage }).caches;
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete (globalThis as { window?: Window }).window;
    if (originalFetch) Object.defineProperty(globalThis, 'fetch', originalFetch);
  }
});
