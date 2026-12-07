import test from 'node:test';
import assert from 'node:assert/strict';
import { injectOfferMetadata, notFoundOfferResponse, onRequest } from '../../functions/offer/[slug].js';

const offer = {
  id: 'offer-1',
  business_id: 'business-1',
  slug: 'spring-sale',
  title: 'Spring Sale',
  description: 'Seasonal offer',
  image_url: 'https://media.hellosadiqabad.com/offers/spring.webp',
  valid_from: '2026-12-01',
  valid_to: '2026-12-31',
  status: 'active',
  business: { name_en: 'Sample Store', slug: 'sample-store' },
  products: [],
};

function jsonResponse(value: unknown) {
  return new Response(JSON.stringify(value), { status: 200, headers: { 'content-type': 'application/json' } });
}
function crawlerContext(next = () => new Response('<html><head><title>Old</title></head><body>Offer</body></html>', {
  headers: { 'content-type': 'text/html; charset=utf-8' },
})) {
  return {
    request: new Request('https://hellosadiqabad.com/offer/spring-sale', { headers: { 'user-agent': 'WhatsApp' } }),
    env: { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'public-test-key' },
    params: { slug: 'spring-sale' },
    next,
  };
}

test('crawler metadata includes canonical, social tags and Offer JSON-LD', () => {
  const html = injectOfferMetadata('<html><head><title>Old</title></head><body></body></html>', offer);
  assert.match(html, /canonical/);
  assert.match(html, /og:url/);
  assert.match(html, /twitter:card/);
  assert.match(html, /"@type":"Offer"/);
  assert.match(html, /\/offer\/spring-sale/);
});

test('published current offer receives crawler metadata using public business and plan rows', async () => {
  const originalFetch = globalThis.fetch;
  const responses = [
    [offer],
    [{ name_en: 'Sample Store', slug: 'sample-store', plan_code: 'premium', plan_expires_at: null, logo_url: null, cover_url: null }],
    [{ code: 'premium', limits: { offers: 10 } }],
    [],
  ];
  globalThis.fetch = async () => jsonResponse(responses.shift() ?? []);
  try {
    const response = await onRequest(crawlerContext());
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /og:url/);
    assert.ok(html.includes('https://hellosadiqabad.com/offer/spring-sale'));
    assert.match(html, /"@type":"Offer"/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('unknown offers and offers attached to unpublished businesses return 404/noindex', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => jsonResponse([]);
    const unknown = await onRequest(crawlerContext());
    assert.equal(unknown.status, 404);
    assert.match(unknown.headers.get('x-robots-tag') || '', /noindex/i);

    let requestCount = 0;
    globalThis.fetch = async () => {
      requestCount += 1;
      return requestCount === 1 ? jsonResponse([offer]) : jsonResponse([]);
    };
    const unpublished = await onRequest(crawlerContext());
    assert.equal(unpublished.status, 404);
    assert.match(unpublished.headers.get('x-robots-tag') || '', /noindex/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('unsafe crawler slugs return 404/noindex', async () => {
  const response = await onRequest({
    request: new Request('https://hellosadiqabad.com/offer/x', { headers: { 'user-agent': 'WhatsApp' } }),
    env: {},
    params: { slug: '<script>' },
    next: () => new Response('<html/>'),
  });
  assert.equal(response.status, 404);
  assert.match(response.headers.get('x-robots-tag') || '', /noindex/i);
  const missing = notFoundOfferResponse();
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /noindex/);
});
