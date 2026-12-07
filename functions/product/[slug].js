import { fetchWithTimeout } from '../_shared/fetchWithTimeout.js';
import {
  buildProductJsonLd,
  buildProductSeoMetadata,
  serializeProductJsonLd,
} from '../../src/lib/productSeo.ts';

const SITE_ORIGIN = 'https://hellosadiqabad.com';
const FALLBACK_IMAGE = SITE_ORIGIN + '/site-logo.png';
const SAFE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CRAWLER = /facebookexternalhit|facebot|whatsapp|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|pinterest|googlebot|google-inspectiontool|googleother|bingbot|skypeuripreview/i;
const MAX_HTML_BYTES = 2_000_000;

function isCrawler(userAgent) {
  return CRAWLER.test(String(userAgent || ''));
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function setMeta(html, attribute, name, value) {
  const pattern = new RegExp('<meta\\b(?=[^>]*\\b' + attribute + '\\s*=\\s*["\\x27]' + name + '["\\x27])[^>]*>', 'i');
  const tag = '<meta ' + attribute + '="' + escapeHtml(name) + '" content="' + escapeHtml(value) + '" />';
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace(/<\/head>/i, tag + '\\n</head>');
}

function setCanonical(html, url) {
  const tag = '<link rel="canonical" href="' + escapeHtml(url) + '" />';
  const pattern = /<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>/i;
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace(/<\/head>/i, tag + '\\n</head>');
}

export function injectProductMetadata(html, product) {
  const metadata = buildProductSeoMetadata(product, SITE_ORIGIN);
  let output = /<title>[\s\S]*?<\/title>/i.test(html)
    ? html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtml(metadata.title) + '</title>')
    : html.replace(/<head[^>]*>/i, (head) => head + '<title>' + escapeHtml(metadata.title) + '</title>');

  const tags = [
    ['name', 'description', metadata.description],
    ['name', 'robots', 'index,follow,max-image-preview:large'],
    ['property', 'og:title', metadata.title],
    ['property', 'og:description', metadata.description],
    ['property', 'og:type', 'product'],
    ['property', 'og:site_name', 'Hello Sadiqabad'],
    ['property', 'og:url', metadata.canonicalUrl],
    ['property', 'og:image', metadata.image || FALLBACK_IMAGE],
    ['property', 'og:image:alt', metadata.imageAlt],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', metadata.title],
    ['name', 'twitter:description', metadata.description],
    ['name', 'twitter:image', metadata.image || FALLBACK_IMAGE],
    ['name', 'twitter:image:alt', metadata.imageAlt],
  ];
  for (const [attribute, name, value] of tags) output = setMeta(output, attribute, name, value);
  output = setCanonical(output, metadata.canonicalUrl);

  const jsonLd = serializeProductJsonLd(buildProductJsonLd(product, metadata));
  const script = '<script id="hs-json-ld" type="application/ld+json">' + jsonLd + '</script>';
  const existingJsonLd = /<script\b(?=[^>]*\bid=["']hs-json-ld["'])[^>]*>[\s\S]*?<\/script>/i;
  output = existingJsonLd.test(output)
    ? output.replace(existingJsonLd, script)
    : output.replace(/<\/head>/i, script + '\\n</head>');
  return output;
}

function notFoundResponse() {
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><title>Product not found | Hello Sadiqabad</title></head><body><main><h1>Product not found</h1><p>This product is unavailable or is not published.</p><a href="/">Hello Sadiqabad</a></main></body></html>';
  return new Response(html, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=60',
      'X-Robots-Tag': 'noindex, follow',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function publicHeaders(publicKey) {
  return { apikey: publicKey, Authorization: 'Bearer ' + publicKey, Accept: 'application/json' };
}

async function fetchPublicRows(baseUrl, publicKey, table, params) {
  const url = new URL(baseUrl + '/rest/v1/' + table);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetchWithTimeout(url, { headers: publicHeaders(publicKey) }, 8000);
  if (!response.ok) throw new Error('Public product metadata request failed (' + response.status + ').');
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

async function fetchPublishedProduct(env, slug) {
  const baseUrl = String(env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const publicKey = String(env.VITE_SUPABASE_PUBLISHABLE_KEY || '');
  if (!baseUrl.startsWith('https://') || !publicKey) throw new Error('Public Supabase configuration is unavailable.');

  const products = await fetchPublicRows(baseUrl, publicKey, 'business_products', {
    select: 'id,business_id,slug,name_en,name_ur,description_en,description_ur,price,image_url,photo_urls,meta_title_en,meta_description_en,updated_at',
    slug: 'eq.' + slug,
    is_active: 'eq.true',
    deleted_at: 'is.null',
    limit: '1',
  });
  const product = products[0];
  if (!product || typeof product.business_id !== 'string') return null;

  const businesses = await fetchPublicRows(baseUrl, publicKey, 'businesses', {
    select: 'name_en,name_ur,slug,description_en,description_ur,logo_url,cover_url,address_en,phone_primary,category:categories!businesses_category_id_fkey(name_en),area:areas!businesses_area_id_fkey(name_en)',
    id: 'eq.' + product.business_id,
    status: 'eq.published',
    limit: '1',
  });
  const business = businesses[0];
  if (!business) return null;

  let variants = [];
  try {
    variants = await fetchPublicRows(baseUrl, publicKey, 'business_product_variants', {
      select: 'name_en,name_ur,price_override,is_active,sort_order',
      product_id: 'eq.' + product.id,
      is_active: 'eq.true',
      order: 'sort_order.asc',
    });
  } catch {
    variants = [];
  }

  return { ...product, business, variants };
}

export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method !== 'GET' || !isCrawler(request.headers.get('user-agent'))) return context.next();

  const slug = String(params.slug || '');
  if (!SAFE_SLUG.test(slug) || slug.length > 120) return notFoundResponse();

  let product;
  try {
    product = await fetchPublishedProduct(env, slug);
  } catch (error) {
    console.error('[Hello Sadiqabad product SEO] Public metadata lookup failed.', error);
    return context.next();
  }
  if (!product) return notFoundResponse();

  const page = await context.next();
  if (!page.ok || !(page.headers.get('content-type') || '').includes('text/html')) return page;

  try {
    const html = await page.clone().text();
    if (new TextEncoder().encode(html).byteLength > MAX_HTML_BYTES) return page;
    const transformed = injectProductMetadata(html, product);
    const headers = new Headers(page.headers);
    headers.delete('content-length');
    headers.delete('content-encoding');
    headers.delete('etag');
    headers.set('cache-control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=60');
    headers.set('x-content-type-options', 'nosniff');
    return new Response(transformed, {
      status: page.status,
      statusText: page.statusText,
      headers,
    });
  } catch (error) {
    console.error('[Hello Sadiqabad product SEO] HTML metadata injection failed.', error);
    return page;
  }
}
