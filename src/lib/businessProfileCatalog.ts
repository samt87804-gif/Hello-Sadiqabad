import type { OfferRow, ProductRow } from '../types/database';

type ProfileLanguage = 'en' | 'ur';

function formatPkrAmount(value: number): string {
  return new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 2 }).format(value);
}

export function formatBusinessProductPrice(
  product: Pick<ProductRow, 'price' | 'variants'>,
  language: ProfileLanguage,
): string | null {
  const activeVariants = (product.variants ?? []).filter((variant) => variant.is_active !== false);
  const candidates = activeVariants.length ? activeVariants.map((variant) => variant.price_override ?? product.price) : [product.price];
  const prices = candidates.filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0);
  if (prices.length === 0) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  if (min === max) return formatPkrAmount(min);
  return language === 'ur'
    ? `قیمت: ${formatPkrAmount(min)} تا ${formatPkrAmount(max)}`
    : `Price range: ${formatPkrAmount(min)} – ${formatPkrAmount(max)}`;
}

export function formatOfferDiscountLabel(
  offer: Pick<OfferRow, 'discount_type' | 'discount_value'>,
  language: ProfileLanguage,
): string | null {
  const value = offer.discount_value;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  if (offer.discount_type === 'percentage' && value <= 100) return language === 'ur' ? `${value}% چھوٹ` : `${value}% off`;
  if (offer.discount_type === 'fixed_amount') {
    const amount = formatPkrAmount(value);
    return language === 'ur' ? `${amount} کی چھوٹ` : `${amount} off`;
  }
  return null;
}
