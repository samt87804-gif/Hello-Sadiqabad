export interface ProductSeoVariant {
  name_en: string;
  name_ur?: string | null;
  price_override?: number | null;
  is_active?: boolean;
}

export interface ProductSeoBusiness {
  name_en: string;
  name_ur?: string | null;
  slug: string;
  address_en?: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
  category?: { name_en?: string | null } | null;
  area?: { name_en?: string | null } | null;
}

export interface ProductSeoRecord {
  slug: string;
  name_en: string;
  name_ur?: string | null;
  description_en?: string | null;
  description_ur?: string | null;
  meta_title_en?: string | null;
  meta_description_en?: string | null;
  price?: number | null;
  image_url?: string | null;
  photo_urls?: string[] | null;
  variants?: ProductSeoVariant[];
  business: ProductSeoBusiness;
}

export interface ProductSeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  image: string;
  imageAlt: string;
}

const SITE_ORIGIN = 'https://hellosadiqabad.com';
const FALLBACK_IMAGE = `${SITE_ORIGIN}/site-logo.png`;

function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[\*_~`#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function safeProductImageUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function productImages(product: ProductSeoRecord): string[] {
  const candidates = [
    ...(Array.isArray(product.photo_urls) ? product.photo_urls : []),
    product.image_url,
  ];
  return [...new Set(candidates.map(safeProductImageUrl).filter((url): url is string => Boolean(url)))].slice(0, 6);
}

function numericPrice(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const price = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(price) && price >= 0 ? Number(price.toFixed(2)) : null;
}

export function buildProductSeoMetadata(
  product: ProductSeoRecord,
  siteOrigin = SITE_ORIGIN,
): ProductSeoMetadata {
  const origin = siteOrigin.replace(/\/+$/, '');
  const productName = cleanText(product.name_en || product.name_ur || 'Product', 100);
  const businessName = cleanText(product.business.name_en || 'Local business', 90);
  const rawTitle = cleanText(product.meta_title_en, 120);
  const baseTitle = rawTitle || `${productName} — ${businessName}`;
  const title = baseTitle.includes('Hello Sadiqabad')
    ? cleanText(baseTitle, 120)
    : `${cleanText(baseTitle, 92)} | Hello Sadiqabad`;
  const sourceDescription = product.meta_description_en || product.description_en || product.description_ur;
  const fallbackDescription = `Explore ${productName} from ${businessName} in Sadiqabad. View product details and contact the business on Hello Sadiqabad.`;
  const description = cleanText(sourceDescription || fallbackDescription, 160);
  const canonicalUrl = `${origin}/product/${encodeURIComponent(product.slug)}`;
  const images = productImages(product);
  const image = images[0]
    || safeProductImageUrl(product.business.cover_url)
    || safeProductImageUrl(product.business.logo_url)
    || FALLBACK_IMAGE;

  return {
    title,
    description,
    canonicalUrl,
    image,
    imageAlt: productName,
  };
}

export function buildProductJsonLd(
  product: ProductSeoRecord,
  metadata = buildProductSeoMetadata(product),
): Record<string, unknown> {
  const productName = cleanText(product.name_en || product.name_ur || 'Product', 160);
  const description = cleanText(product.description_en || product.description_ur || product.meta_description_en, 1000);
  const images = productImages(product);
  const basePrice = numericPrice(product.price);
  const variants = (product.variants ?? []).filter((variant) => variant.is_active !== false);
  const prices = (variants.length
    ? variants.map((variant) => numericPrice(variant.price_override) ?? basePrice)
    : [basePrice]).filter((price): price is number => price !== null);
  const uniquePrices = [...new Set(prices)].sort((a, b) => a - b);
  const seller = {
    '@type': 'LocalBusiness',
    name: cleanText(product.business.name_en, 160),
    url: `${SITE_ORIGIN}/business/${encodeURIComponent(product.business.slug)}`,
  };

  let offers: Record<string, unknown> | undefined;
  if (uniquePrices.length === 1) {
    offers = {
      '@type': 'Offer',
      price: uniquePrices[0].toFixed(2),
      priceCurrency: 'PKR',
      url: metadata.canonicalUrl,
      seller,
    };
  } else if (uniquePrices.length > 1) {
    offers = {
      '@type': 'AggregateOffer',
      lowPrice: uniquePrices[0].toFixed(2),
      highPrice: uniquePrices[uniquePrices.length - 1].toFixed(2),
      offerCount: prices.length,
      priceCurrency: 'PKR',
      url: metadata.canonicalUrl,
      seller,
    };
  }

  const productNode: Record<string, unknown> = {
    '@type': 'Product',
    '@id': `${metadata.canonicalUrl}#product`,
    name: productName,
    url: metadata.canonicalUrl,
    mainEntityOfPage: metadata.canonicalUrl,
    inLanguage: ['en', 'ur'],
    ...(description ? { description } : {}),
    ...(images.length ? { image: images } : {}),
    ...(product.business.category?.name_en ? { category: cleanText(product.business.category.name_en, 100) } : {}),
    ...(offers ? { offers } : {}),
    ...(variants.length ? {
      hasVariant: variants.map((variant) => {
        const price = numericPrice(variant.price_override) ?? basePrice;
        return {
          '@type': 'Product',
          name: cleanText(variant.name_en || variant.name_ur || 'Product option', 100),
          ...(price !== null ? {
            offers: { '@type': 'Offer', price: price.toFixed(2), priceCurrency: 'PKR', seller },
          } : {}),
        };
      }),
    } : {}),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      productNode,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN + '/' },
          {
            '@type': 'ListItem',
            position: 2,
            name: cleanText(product.business.name_en, 160),
            item: `${SITE_ORIGIN}/business/${encodeURIComponent(product.business.slug)}`,
          },
          { '@type': 'ListItem', position: 3, name: productName, item: metadata.canonicalUrl },
        ],
      },
    ],
  };
}

export function serializeProductJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
