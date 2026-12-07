import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet } from './image.js';

async function withImageMocks(fetchImpl, cacheImpl, run) {
  const originalFetch = globalThis.fetch;
  const originalCaches = globalThis.caches;
  globalThis.fetch = fetchImpl;
  globalThis.caches = { default: { match: async () => null, put: async () => undefined, ...cacheImpl } };
  try { await run(); } finally {
    globalThis.fetch = originalFetch;
    if (originalCaches === undefined) delete globalThis.caches;
    else globalThis.caches = originalCaches;
  }
}

const request = (source = 'https://lh3.googleusercontent.com/test-photo') => ({
  request: new Request('https://hellosadiqabad.com/image?url=' + encodeURIComponent(source)),
});

test('image proxy returns upstream image content as 200', async () => {
  await withImageMocks(async () => new Response('image-bytes', { status: 200, headers: { 'content-type': 'image/webp' } }), {}, async () => {
    const response = await onRequestGet(request());
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/webp');
    assert.equal(await response.text(), 'image-bytes');
  });
});

test('image proxy allows only the exact public R2 media hostname', async () => {
  await withImageMocks(async (url) => {
    assert.equal(url, 'https://media.hellosadiqabad.com/site-media/test.webp');
    return new Response('r2-image', { status: 200, headers: { 'content-type': 'image/webp' } });
  }, {}, async () => {
    const response = await onRequestGet(request('https://media.hellosadiqabad.com/site-media/test.webp'));
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'r2-image');
  });
});

test('image proxy rejects lookalike R2 hosts and non-HTTPS R2 URLs', async () => {
  let fetched = false;
  await withImageMocks(async () => { fetched = true; return new Response('unexpected'); }, {}, async () => {
    const lookalike = await onRequestGet(request('https://media.hellosadiqabad.com.evil.test/site-media/test.webp'));
    const insecure = await onRequestGet(request('http://media.hellosadiqabad.com/site-media/test.webp'));
    const credentialed = await onRequestGet(request('https://user@media.hellosadiqabad.com/site-media/test.webp'));
    const customPort = await onRequestGet(request('https://media.hellosadiqabad.com:8443/site-media/test.webp'));
    assert.equal(lookalike.status, 403);
    assert.equal(insecure.status, 403);
    assert.equal(credentialed.status, 403);
    assert.equal(customPort.status, 403);
    assert.equal(fetched, false);
  });
});

test('image proxy returns a non-cacheable placeholder when the upstream image is missing', async () => {
  let cacheWrites = 0;
  await withImageMocks(async () => new Response('not found', { status: 404 }), { put: async () => { cacheWrites += 1; } }, async () => {
    const response = await onRequestGet(request());
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') || '', /^image\/svg\+xml/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-image-placeholder'), '1');
    assert.match(await response.text(), /Image unavailable/);
    assert.equal(cacheWrites, 0);
  });
});

test('image proxy returns a non-cacheable placeholder when upstream fetch times out', async () => {
  let cacheWrites = 0;
  await withImageMocks(async () => { throw new DOMException('Timed out', 'TimeoutError'); }, { put: async () => { cacheWrites += 1; } }, async () => {
    const response = await onRequestGet(request());
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-image-placeholder'), '1');
    assert.equal(cacheWrites, 0);
    assert.match(response.headers.get('content-type') || '', /^image\/svg\+xml/);
  });
});

test('image proxy still returns fallback if edge cache write fails', async () => {
  await withImageMocks(async () => new Response('missing', { status: 404 }), { put: async () => { throw new Error('cache unavailable'); } }, async () => {
    const response = await onRequestGet(request());
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') || '', /^image\/svg\+xml/);
  });
});
