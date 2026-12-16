import { fetchWithTimeout } from '../_shared/fetchWithTimeout.js';
import { buildOfferJsonLd, buildOfferSeoMetadata, serializeOfferJsonLd } from '../../src/lib/offerSeo.ts';

const SITE_ORIGIN = 'https://hellosadiqabad.com';
const SAFE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CRAWLER = /facebookexternalhit|facebot|whatsapp|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|pinterest|googlebot|google-inspectiontool|googleother|bingbot|skypeuripreview/i;
const MAX_HTML_BYTES = 2_000_000;

function isCrawler(userAgent) {
  return CRAWLER.test(String(userAgent || ''));
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}
function setMeta(html, attribute, name, value) {
  const pattern = new RegExp('<meta\\b(?=[^>]*\\b' + attribute + '\\s*=\\s*["\\x27]' + name + '["\\x27])[^>]*>', 'i');
  const tag = '<meta ' + attribute + '="' + escapeHtml(name) + '" content="' + escapeHtml(value) + '" />';
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace(/<\/head>/i, tag + '\n</head>');
}
function setCanonical(html, url) {
  const tag = '<link rel="canonical" href="' + escapeHtml(url) + '" />';
  const pattern = /<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>/i;
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace(/<\/head>/i, tag + '\n</head>');
}

export function injectOfferMetadata(html, offer) {
  const metadata = buildOfferSeoMetadata(offer, SITE_ORIGIN);
  let output = /<title>[\s\S]*?<\/title>/i.test(html)
    ? html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeHtml(metadata.title) + '</title>')
    : html.replace(/<head[^>]*>/i, (head) => head + '<title>' + escapeHtml(metadata.title) + '</title>');
  const tags = [
    ['name', 'description', metadata.description],
    ['name', 'robots', 'index,follow,max-image-preview:large'],
    ['property', 'og:title', metadata.title],
    ['property', 'og:description', metadata.description],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Hello Sadiqabad'],
    ['property', 'og:url', metadata.canonicalUrl],
    ['property', 'og:image', metadata.image],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', metadata.title],
    ['name', 'twitter:description', metadata.description],
    ['name', 'twitter:image', metadata.image],
  ];
  for (const [attribute, name, value] of tags) output = setMeta(output, attribute, name, value);
  output = setCanonical(output, metadata.canonicalUrl);
  const jsonLd = serializeOfferJsonLd(buildOfferJsonLd(offer, metadata));
  const script = '<script id="hs-json-ld" type="application/ld+json">' + jsonLd + '</script>';
  const existing = /<script\b(?=[^>]*\bid=["']hs-json-ld["'])[^>]*>[\s\S]*?<\/script>/i;
  return existing.test(output)
    ? output.replace(existing, script)
    : output.replace(/<\/head>/i, script + '\n</head>');
}

export function notFoundOfferResponse() {
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><title>Offer not found | Hello Sadiqabad</title></head><body><main><h1>Offer not found</h1><p>This offer is unavailable or is not published.</p><a href="/offers">Hello Sadiqabad offers</a></main></body></html>';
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

async function fetchPublicRows(baseUrl, publicKey, table, params) {
  const url = new URL(baseUrl + '/rest/v1/' + table);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetchWithTimeout(url, {
    headers: { apikey: publicKey, Authorization: 'Bearer ' + publicKey, Accept: 'application/json' },
  }, 8000);
  if (!response.ok) throw new Error('Public offer metadata request failed (' + response.status + ').');
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}
function getPakistanDateString(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}
async function fetchPublishedOffer(env, slug) {
  const baseUrl = String(env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const publicKey = String(env.VITE_SUPABASE_PUBLISHABLE_KEY || '');
  if (!baseUrl.startsWith('https://') || !publicKey) throw new Error('Public Supabase configuration is unavailable.');
  const today = getPakistanDateString();
  const offers = await fetchPublicRows(baseUrl, publicKey, 'offers', {
    select: 'id,business_id,slug,title,description,image_url,valid_from,valid_to,status,discount_type,discount_value,terms_and_conditions,meta_title_en,meta_description_en',
    slug: 'eq.' + slug, status: 'eq.active', deleted_at: 'is.null', valid_from: 'lte.' + today, valid_to: 'gte.' + today, limit: '1',
  });
  const offer = offers[0];
  if (!offer || typeof offer.business_id !== 'string') return null;

  const businesses = await fetchPublicRows(baseUrl, publicKey, 'businesses', {
    select: 'name_en,name_ur,slug,plan_code,plan_expires_at,description_en,logo_url,cover_url,address_en,phone_primary,whatsapp,whatsapp_enabled',
    id: 'eq.' + offer.business_id, status: 'eq.published', limit: '1',
  });
  const business = businesses[0];
  if (!business) return null;
  const planCode = business.plan_expires_at && Date.parse(business.plan_expires_at) < Date.now()
    ? 'free' : business.plan_code;
  const plans = await fetchPublicRows(baseUrl, publicKey, 'plans', {
    select: 'code,limits', code: 'eq.' + planCode, is_active: 'eq.true', limit: '1',
  });
  if (Number(plans[0]?.limits?.offers || 0) <= 0) return null;

  const links = await fetchPublicRows(baseUrl, publicKey, 'offer_products', {
    select: 'product_id,sort_order', offer_id: 'eq.' + offer.id,
    business_id: 'eq.' + offer.business_id, order: 'sort_order.asc',
  });
  let products = [];
  if (links.length) {
    const ids = links.map((link) => link.product_id).filter((id) => typeof id === 'string');
    if (ids.length) {
      products = await fetchPublicRows(baseUrl, publicKey, 'business_products', {
        select: 'name_en,name_ur,slug', id: 'in.(' + ids.join(',') + ')',
        business_id: 'eq.' + offer.business_id, is_active: 'eq.true', deleted_at: 'is.null',
      });
    }
  }
  return { ...offer, business, products };
}

export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method !== 'GET' || !isCrawler(request.headers.get('user-agent'))) return context.next();
  const slug = String(params.slug || '');
  if (!SAFE_SLUG.test(slug) || slug.length > 120) return notFoundOfferResponse();

  let offer;
  try {
    offer = await fetchPublishedOffer(env, slug);
  } catch (error) {
    console.error('[Hello Sadiqabad offer SEO] Public metadata lookup failed.', error);
    return context.next();
  }
  if (!offer) return notFoundOfferResponse();

  const page = await context.next();
  if (!page.ok || !(page.headers.get('content-type') || '').includes('text/html')) return page;
  try {
    const html = await page.clone().text();
    if (new TextEncoder().encode(html).byteLength > MAX_HTML_BYTES) return page;
    const transformed = injectOfferMetadata(html, offer);
    const headers = new Headers(page.headers);
    headers.delete('content-length');
    headers.delete('content-encoding');
    headers.delete('etag');
    headers.set('cache-control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=60');
    headers.set('x-content-type-options', 'nosniff');
    return new Response(transformed, { status: page.status, statusText: page.statusText, headers });
  } catch (error) {
    console.error('[Hello Sadiqabad offer SEO] HTML metadata injection failed.', error);
    return page;
  }
}
