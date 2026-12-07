import test from 'node:test';
import assert from 'node:assert/strict';
import { injectProductMetadata, onRequest } from './[slug].js';

const productRow = {
  id: 'a483c7b6-0eae-4172-b724-56279216da51',
  business_id: 'b483c7b6-0eae-4172-b724-56279216da51',
  slug: 'handmade-soap-a1b2c3d4',
  name_en: 'Handmade Soap',
  name_ur: 'ہاتھ سے بنا صابن',
  description_en: 'Gentle handmade soap.',
  price: 250,
  photo_urls: ['https://media.hellosadiqabad.com/businesses/b483c7b6-0eae-4172-b724-56279216da51/products/a483c7b6-0eae-4172-b724-56279216da51/photo.webp'],
  meta_title_en: 'Handmade Soap — Example Store | Hello Sadiqabad',
  meta_description_en: 'Gentle handmade soap from Example Store.',
};
const businessRow = {
  name_en: 'Example Store',
  name_ur: 'مثالی دکان',
  slug: 'example-store',
  description_en: 'A local Sadiqabad shop.',
  logo_url: 'https://media.hellosadiqabad.com/businesses/logo.webp',
  cover_url: null,
  address_en: 'Sadiqabad, Pakistan',
  phone_primary: '+923001234567',
  category: { name_en: 'Shopping' },
  area: { name_en: 'Model Town' },
};
const html = '<!doctype html><html lang="en"><head><title>Hello Sadiqabad</title><meta name="description" content="Default"></head><body><div id="root"></div></body></html>';

test('product metadata injection adds canonical, social tags and Product JSON-LD', () => {
  const output = injectProductMetadata(html, { ...productRow, business: businessRow, variants: [{ name_en: 'Small', price_override: 200, is_active: true }] });
  assert.match(output, /<title>Handmade Soap/);
  assert.match(output, /rel="canonical" href="https:\/\/hellosadiqabad\.com\/product\/handmade-soap-a1b2c3d4"/);
  assert.match(output, /property="og:type" content="product"/);
  assert.match(output, /property="og:image" content="https:\/\/media\.hellosadiqabad\.com/);
  assert.match(output, /"@type":"Product"/);
  assert.match(output, /"@type":"BreadcrumbList"/);
  assert.doesNotMatch(output, /aggregateRating|availability/);
});

test('non-crawler visitors continue to the SPA without public metadata lookup', async () => {
  let nextCalls = 0;
  const response = await onRequest({
    request: new Request('https://hellosadiqabad.com/product/handmade-soap-a1b2c3d4', { headers: { 'user-agent': 'Mozilla/5.0' } }),
    params: { slug: 'handmade-soap-a1b2c3d4' },
    env: {},
    next: async () => { nextCalls += 1; return new Response(html, { headers: { 'content-type': 'text/html' } }); },
  });
  assert.equal(nextCalls, 1);
  assert.equal(response.status, 200);
});

test('unknown product crawler URL returns 404 and noindex', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json([]);
  try {
    let nextCalls = 0;
    const response = await onRequest({
      request: new Request('https://hellosadiqabad.com/product/missing-product-a1b2c3d4', { headers: { 'user-agent': 'WhatsApp' } }),
      params: { slug: 'missing-product-a1b2c3d4' },
      env: { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'public-key' },
      next: async () => { nextCalls += 1; return new Response(html, { headers: { 'content-type': 'text/html' } }); },
    });
    assert.equal(response.status, 404);
    assert.match(response.headers.get('x-robots-tag') || '', /noindex/i);
    assert.equal(nextCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('published product crawler response uses public product, business and variant rows', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const rawUrl = input instanceof URL ? input.href : input instanceof Request ? input.url : String(input);
    const url = new URL(rawUrl);
    if (url.pathname.endsWith('/business_products')) return Response.json([productRow]);
    if (url.pathname.endsWith('/businesses')) return Response.json([businessRow]);
    if (url.pathname.endsWith('/business_product_variants')) return Response.json([
      { name_en: 'Small', name_ur: 'چھوٹا', price_override: 200, is_active: true, sort_order: 0 },
    ]);
    return Response.json([]);
  };
  try {
    const response = await onRequest({
      request: new Request('https://hellosadiqabad.com/product/handmade-soap-a1b2c3d4', { headers: { 'user-agent': 'WhatsApp' } }),
      params: { slug: 'handmade-soap-a1b2c3d4' },
      env: { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'public-key' },
      next: async () => new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }),
    });
    const output = await response.text();
    assert.equal(response.status, 200);
    assert.match(output, /Handmade Soap/);
    assert.match(output, /rel="canonical"/);
    assert.match(output, /"Small"/);
    assert.match(response.headers.get('cache-control') || '', /s-maxage=300/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
