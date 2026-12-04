import test from 'node:test';
import assert from 'node:assert/strict';
import { injectOfferMetadata, notFoundOfferResponse, onRequest } from './[slug].js';

const sample = {
  slug: 'spring-sale-a1b2c3d4',
  title: 'Spring Sale',
  description: 'Seasonal offer',
  valid_from: '2026-12-01',
  valid_to: '2026-12-31',
  business: { name_en: 'Sample Store', slug: 'sample-store' },
  products: [],
};

test('crawler metadata includes canonical, social tags and Offer JSON-LD', () => {
  const html = injectOfferMetadata('<html><head><title>Old</title></head><body></body></html>', sample);
  assert.match(html, /canonical/);
  assert.match(html, /og:url/);
  assert.match(html, /twitter:card/);
  assert.match(html, /"@type":"Offer"/);
  assert.match(html, /\/offer\/spring-sale-a1b2c3d4/);
});

test('unsafe crawler offer slugs return 404 with noindex', async () => {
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
