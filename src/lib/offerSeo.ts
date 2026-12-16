export interface OfferSeoBusiness { name_en: string; name_ur?: string | null; slug: string; logo_url?: string | null; cover_url?: string | null; }
export interface OfferSeoProduct { name_en: string; name_ur?: string | null; slug: string; }
export interface OfferSeoRecord {
  slug: string; title: string; description?: string | null; meta_title_en?: string | null;
  meta_description_en?: string | null; image_url?: string | null; valid_from: string; valid_to: string;
  discount_type?: 'none' | 'percentage' | 'fixed_amount'; discount_value?: number | null;
  terms_and_conditions?: string | null; business: OfferSeoBusiness; products?: OfferSeoProduct[];
}
export interface OfferSeoMetadata { title: string; description: string; canonicalUrl: string; image: string; }
const SITE_ORIGIN = 'https://hellosadiqabad.com';
const FALLBACK_IMAGE = SITE_ORIGIN + '/site-logo.png';
function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}
export function safeOfferImageUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : null; }
  catch { return null; }
}
export function buildOfferSeoMetadata(offer: OfferSeoRecord, siteOrigin = SITE_ORIGIN): OfferSeoMetadata {
  const origin = siteOrigin.replace(/\/+$/, '');
  const name = cleanText(offer.title || 'Special offer', 100);
  const business = cleanText(offer.business.name_en || 'Local business', 90);
  const baseTitle = cleanText(offer.meta_title_en, 120) || `${name} — ${business}`;
  const title = baseTitle.includes('Hello Sadiqabad') ? cleanText(baseTitle, 120) : `${cleanText(baseTitle, 92)} | Hello Sadiqabad`;
  const fallback = `Explore ${name} from ${business} in Sadiqabad. Valid until ${offer.valid_to}. View terms and contact the business on Hello Sadiqabad.`;
  return {
    title, description: cleanText(offer.meta_description_en || offer.description || fallback, 160),
    canonicalUrl: `${origin}/offer/${encodeURIComponent(offer.slug)}`,
    image: safeOfferImageUrl(offer.image_url) || safeOfferImageUrl(offer.business.cover_url) ||
      safeOfferImageUrl(offer.business.logo_url) || FALLBACK_IMAGE,
  };
}
export function buildOfferJsonLd(offer: OfferSeoRecord, metadata = buildOfferSeoMetadata(offer)): Record<string, unknown> {
  const name = cleanText(offer.title, 160);
  const description = cleanText(offer.description || offer.meta_description_en, 1000);
  const seller = { '@type': 'LocalBusiness', name: cleanText(offer.business.name_en, 160),
    url: `${SITE_ORIGIN}/business/${encodeURIComponent(offer.business.slug)}` };
  const node: Record<string, unknown> = {
    '@type': 'Offer', '@id': metadata.canonicalUrl + '#offer', name, url: metadata.canonicalUrl,
    validFrom: offer.valid_from, validThrough: offer.valid_to, seller,
    ...(description ? { description } : {}),
    ...(safeOfferImageUrl(offer.image_url) ? { image: safeOfferImageUrl(offer.image_url) } : {}),
    ...(offer.products?.length ? { itemOffered: offer.products.map((p) => ({
      '@type': 'Product', name: cleanText(p.name_en || p.name_ur, 160),
      url: `${SITE_ORIGIN}/product/${encodeURIComponent(p.slug)}`,
    })) } : {}),
  };
  return { '@context': 'https://schema.org', '@graph': [node, { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN + '/' },
    { '@type': 'ListItem', position: 2, name: 'Offers', item: SITE_ORIGIN + '/offers' },
    { '@type': 'ListItem', position: 3, name, item: metadata.canonicalUrl },
  ] }] };
}
export function serializeOfferJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
