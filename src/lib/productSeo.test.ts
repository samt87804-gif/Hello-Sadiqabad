import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductJsonLd,
  buildProductSeoMetadata,
  safeProductImageUrl,
  serializeProductJsonLd,
  type ProductSeoRecord,
} from './productSeo';

const product: ProductSeoRecord = {
  slug: 'handmade-soap-a1b2c3d4',
  name_en: 'Handmade Soap',
  name_ur: 'ہاتھ سے بنا صابن',
  description_en: 'Gentle handmade soap for everyday use.',
  price: 250,
  photo_urls: ['https://media.hellosadiqabad.com/businesses/b1/products/p1/a.webp'],
  variants: [
    { name_en: 'Small', price_override: 200, is_active: true },
    { name_en: 'Large', price_override: 300, is_active: true },
    { name_en: 'Hidden', price_override: 999, is_active: false },
  ],
  business: {
    name_en: 'Example Store',
    slug: 'example-store',
    logo_url: 'https://media.hellosadiqabad.com/logo.webp',
    category: { name_en: 'Shopping' },
  },
};

test('product SEO metadata uses a stable canonical URL and approved image', () => {
  const metadata = buildProductSeoMetadata(product);
  assert.equal(metadata.canonicalUrl, 'https://hellosadiqabad.com/product/handmade-soap-a1b2c3d4');
  assert.match(metadata.title, /Handmade Soap/);
  assert.match(metadata.title, /Hello Sadiqabad/);
  assert.equal(metadata.description, 'Gentle handmade soap for everyday use.');
  assert.equal(metadata.image, product.photo_urls?.[0]);
});

test('Owner custom SEO fields override generated title and description', () => {
  const metadata = buildProductSeoMetadata({
    ...product,
    meta_title_en: 'Custom Soap Page | Hello Sadiqabad',
    meta_description_en: 'Custom description for this product.',
  });
  assert.equal(metadata.title, 'Custom Soap Page | Hello Sadiqabad');
  assert.equal(metadata.description, 'Custom description for this product.');
});

test('unsafe image URLs are rejected', () => {
  assert.equal(safeProductImageUrl('http://example.com/image.webp'), null);
  assert.equal(safeProductImageUrl('javascript:alert(1)'), null);
  assert.equal(safeProductImageUrl('https://user:pass@example.com/image.webp'), null);
});

test('Product JSON-LD includes real prices and active variants but no invented stock or ratings', () => {
  const graph = buildProductJsonLd(product);
  const json = JSON.stringify(graph);
  assert.match(json, /AggregateOffer/);
  assert.match(json, /200\.00/);
  assert.match(json, /300\.00/);
  assert.match(json, /Small/);
  assert.doesNotMatch(json, /Hidden/);
  assert.doesNotMatch(json, /availability/);
  assert.doesNotMatch(json, /aggregateRating|review/);
});

test('Product JSON-LD omits offers when no price data exists', () => {
  const graph = buildProductJsonLd({
    ...product,
    price: null,
    variants: [{ name_en: 'Standard', price_override: null, is_active: true }],
  });
  const node = (graph['@graph'] as Record<string, unknown>[])[0];
  assert.equal('offers' in node, false);
});

test('JSON-LD serialization escapes HTML-sensitive characters', () => {
  const serialized = serializeProductJsonLd({ name: '</script><script>alert(1)</script>' });
  assert.doesNotMatch(serialized, /<\/script>/i);
  assert.match(serialized, /\\u003c/);
});
