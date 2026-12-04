import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, MessageCircle, Minus, Phone, Plus, Share2, ShoppingCart, Store } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Badge, Card } from '../components/ui/Surface';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';
import { ImageWithFallback } from '../components/ui/ImageWithFallback';
import { useToast } from '../components/ui/Toast';
import { useI18n } from '../lib/i18n';
import { fetchPublicProductBySlug, type PublicProductDetail } from '../lib/api';
import { useRealtimeRefreshKey } from '../hooks/useRealtimeRefreshKey';
import { buildProductJsonLd, buildProductSeoMetadata, safeProductImageUrl } from '../lib/productSeo';
import { updatePageSeo } from '../lib/seo';
import { buildTelUrl, buildWhatsAppUrl, formatPkPhoneDisplay, isValidPkMobile, isValidPkPhone } from '../lib/phone';
import { isPlanFeatureEnabled } from '../lib/searchFilter';
import { useStoreCart } from '../lib/storeCart';

function formatPrice(value: number): string {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 2,
  }).format(value);
}

export function ProductDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { lang } = useI18n();
  const { showToast } = useToast();
  const { addItem, itemCount } = useStoreCart();
  const [detail, setDetail] = useState<PublicProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const refreshKey = useRealtimeRefreshKey(['business_products', 'business_product_variants', 'businesses', 'plans']);

  const loadProduct = useCallback(async () => {
    if (!slug) {
      setDetail(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      setDetail(await fetchPublicProductBySlug(slug));
    } catch {
      setDetail(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { void loadProduct(); }, [loadProduct, refreshKey]);

  const product = detail?.product ?? null;
  const business = detail?.business ?? null;
  const metadata = useMemo(() => product && business
    ? buildProductSeoMetadata({ ...product, slug: product.slug ?? slug, business })
    : null, [product, business, slug]);

  useEffect(() => {
    if (!metadata || !product || !business) {
      updatePageSeo({
        title: 'Product not found',
        description: 'This product is not currently available on Hello Sadiqabad.',
        path: slug ? `/product/${slug}` : '/product',
        robots: 'noindex,follow',
      });
      return;
    }
    updatePageSeo({
      title: metadata.title,
      description: metadata.description,
      path: `/product/${product.slug ?? slug}`,
      image: metadata.image,
      jsonLd: buildProductJsonLd({ ...product, slug: product.slug ?? slug, business }),
    });
  }, [metadata, product, business, slug]);

  const images = useMemo(() => {
    if (!product) return [];
    return [...new Set([
      ...(product.photo_urls ?? []),
      product.image_url,
    ].map(safeProductImageUrl).filter((url): url is string => Boolean(url)))].slice(0, 6);
  }, [product]);

  const activeVariants = useMemo(
    () => (product?.variants ?? []).filter((variant) => variant.is_active !== false),
    [product],
  );
  useEffect(() => { setSelectedVariantId(''); setQuantity(1); }, [product?.id]);
  const prices = useMemo(() => {
    if (!product) return [];
    const values = activeVariants.length
      ? activeVariants.map((variant) => variant.price_override ?? product.price)
      : [product.price];
    return values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0);
  }, [product, activeVariants]);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;
  const selectedVariant = activeVariants.find((variant) => variant.id === selectedVariantId) ?? null;
  const selectedUnitPrice = activeVariants.length
    ? (selectedVariant ? selectedVariant.price_override ?? product?.price ?? null : null)
    : product?.price ?? null;
  const canAddToCart = Boolean(product && business && product.slug && typeof selectedUnitPrice === 'number' && Number.isFinite(selectedUnitPrice) && selectedUnitPrice >= 0);

  const canWhatsApp = Boolean(business
    && business.whatsapp_enabled !== false
    && isValidPkMobile(business.whatsapp)
    && isPlanFeatureEnabled(business.effective_features, 'whatsapp'));
  const whatsappUrl = canWhatsApp && product && business && metadata
    ? buildWhatsAppUrl(
        business.whatsapp,
        `Assalam-o-Alaikum, I am interested in ${product.name_en}. Product details: ${metadata.canonicalUrl}`,
      )
    : null;

  const shareProduct = async () => {
    if (!metadata || !product) return;
    const shareData = { title: metadata.title, text: metadata.description, url: metadata.canonicalUrl };
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(shareData);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(metadata.canonicalUrl);
        showToast(lang === 'ur' ? 'Product link copy ho gaya.' : 'Product link copied.', 'success');
        return;
      }
      if (typeof window !== 'undefined') window.prompt('Copy product link', metadata.canonicalUrl);
    } catch (error) {
      if (error instanceof Error && error.name !== 'AbortError') {
        showToast(lang === 'ur' ? 'Share nahi ho saka.' : 'Sharing is unavailable right now.', 'error');
      }
    }
  };

  const productName = product
    ? (lang === 'ur' ? product.name_ur || product.name_en : product.name_en)
    : '';
  const productDescription = product
    ? (lang === 'ur' ? product.description_ur || product.description_en : product.description_en || product.description_ur)
    : '';

  const handleAddToCart = () => {
    if (!product || !business || !product.slug || !canAddToCart) return;
    if (activeVariants.length > 0 && (!selectedVariant || !selectedVariant.id)) {
      showToast(lang === 'ur' ? 'Pehle product ki aik option select karein.' : 'Select a product option first.', 'error');
      return;
    }
    const added = addItem(business.id, business.slug, {
      productId: product.id,
      productSlug: product.slug,
      variantId: selectedVariant?.id ?? null,
      quantity,
    });
    if (!added) {
      showToast(lang === 'ur' ? 'Cart mein sirf aik business aur maximum 30 products ho sakte hain. Cart clear karein ya item remove karein.' : 'A cart supports one business and up to 30 different products. Clear the cart or remove an item first.', 'error');
      return;
    }
    showToast(lang === 'ur' ? 'Cart mein add ho gaya.' : 'Added to cart.', 'success');
  };

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-5">
        <Link to={business ? `/business/${business.slug}` : '/search'}
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="w-4 h-4" />
          {lang === 'ur' ? 'کاروبار کی تفصیل پر واپس جائیں' : 'Back to business'}
        </Link>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 animate-pulse">
            <div className="aspect-square rounded-2xl bg-surface-container-high" />
            <div className="space-y-4">
              <div className="h-8 rounded bg-surface-container-high w-3/4" />
              <div className="h-4 rounded bg-surface-container-high w-1/2" />
              <div className="h-24 rounded bg-surface-container-high" />
            </div>
          </div>
        ) : !product || !business || !metadata ? (
          <div className="max-w-xl mx-auto py-10 space-y-4">
            <ErrorState
              title={loadError
                ? (lang === 'ur' ? 'Product load nahi ho saka' : 'Product could not be loaded')
                : (lang === 'ur' ? 'Product available nahi hai' : 'Product not found')}
              description={loadError
                ? (lang === 'ur' ? 'Internet check karein aur dobara koshish karein.' : 'Check your connection and try again.')
                : (lang === 'ur' ? 'Yeh product publish nahi hai ya ab public ke liye available nahi.' : 'This product is unpublished or no longer available publicly.')}
              onRetry={() => void loadProduct()}
            />
            <div className="text-center">
              <Link to="/search" className="text-sm font-semibold text-primary hover:underline">
                {lang === 'ur' ? 'کاروبار تلاش کریں' : 'Browse businesses'}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
              <section className="space-y-3">
                {images.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {images.map((url, index) => (
                      <ImageWithFallback key={url} src={url}
                        alt={`${productName} — product photo ${index + 1}`}
                        className={`w-full rounded-2xl object-cover bg-surface-container-low ${index === 0 ? 'col-span-2 aspect-[4/3]' : 'aspect-square'}`} />
                    ))}
                  </div>
                ) : (
                  <div className="w-full aspect-[4/3] rounded-2xl bg-surface-container-low flex flex-col items-center justify-center gap-2 text-on-surface-variant">
                    <Store className="w-10 h-10 opacity-60" />
                    <p className="text-sm">{lang === 'ur' ? 'اس پروڈکٹ کی تصویر دستیاب نہیں' : 'No product photo available'}</p>
                  </div>
                )}
              </section>

              <section className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">{lang === 'ur' ? 'پروڈکٹ' : 'Product'}</Badge>
                  {business.category?.name_en && <Badge variant="neutral">{business.category.name_en}</Badge>}
                </div>
                <div className="space-y-2">
                  <h1 className={lang === 'ur' ? 'font-urdu text-3xl sm:text-4xl font-bold text-on-surface leading-relaxed' : 'text-3xl sm:text-4xl font-bold text-on-surface'}>
                    {productName}
                  </h1>
                  {product.name_ur && lang !== 'ur' && <p className="font-urdu text-xl text-on-surface-variant" dir="rtl">{product.name_ur}</p>}
                  {minPrice !== null && maxPrice !== null ? (
                    <p className="text-2xl font-bold text-primary">
                      {minPrice === maxPrice ? formatPrice(minPrice) : (lang === 'ur' ? 'شروع ' : 'From ') + formatPrice(minPrice)}
                      {minPrice !== maxPrice && <span className="text-sm font-normal text-on-surface-variant"> – {formatPrice(maxPrice)}</span>}
                    </p>
                  ) : (
                    <p className="text-lg font-semibold text-on-surface-variant">{lang === 'ur' ? 'قیمت کے لیے رابطہ کریں' : 'Contact for price'}</p>
                  )}
                </div>

                {productDescription && (
                  <p className={lang === 'ur' ? 'font-urdu text-base text-on-surface-variant leading-8' : 'text-base text-on-surface-variant leading-7'}>
                    {productDescription}
                  </p>
                )}

                {activeVariants.length > 0 && (
                  <Card className="p-4 space-y-3">
                    <h2 className="font-bold text-on-surface">{lang === 'ur' ? 'دستیاب اقسام' : 'Available options'}</h2>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {activeVariants.map((variant) => {
                        const label = lang === 'ur' ? variant.name_ur || variant.name_en : variant.name_en;
                        const price = variant.price_override ?? product.price;
                        return (
                          <button type="button" key={variant.id ?? variant.name_en}
                            disabled={!variant.id}
                            onClick={() => setSelectedVariantId(variant.id ?? '')}
                            className={'rounded-xl border p-3 text-left transition ' + (selectedVariantId === variant.id ? 'border-primary bg-primary/5' : 'border-outline-variant bg-surface-container-low hover:border-primary/60')}>
                            <span className={lang === 'ur' ? 'font-urdu font-semibold text-on-surface' : 'font-semibold text-on-surface'}>{label}</span>
                            {price !== null && price !== undefined && <span className="mt-1 block text-sm font-bold text-primary">{formatPrice(price)}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </Card>
                )}

                <Card className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-on-surface">{lang === 'ur' ? 'Cart mein add karein' : 'Add to cart'}</p>
                      <p className="text-xs text-on-surface-variant">{lang === 'ur' ? 'Checkout par price dobara server se verify hogi.' : 'The server re-checks current prices at checkout.'}</p>
                    </div>
                    <p className="text-lg font-bold text-primary">{typeof selectedUnitPrice === 'number' ? formatPrice(selectedUnitPrice) : (lang === 'ur' ? 'Option select karein' : 'Select an option')}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center rounded-xl border border-outline-variant">
                      <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1}
                        onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                        className="min-h-11 min-w-11 flex items-center justify-center disabled:opacity-40"><Minus className="h-4 w-4" /></button>
                      <span className="min-w-10 text-center font-semibold tabular-nums">{quantity}</span>
                      <button type="button" aria-label="Increase quantity" disabled={quantity >= 99}
                        onClick={() => setQuantity((value) => Math.min(99, value + 1))}
                        className="min-h-11 min-w-11 flex items-center justify-center disabled:opacity-40"><Plus className="h-4 w-4" /></button>
                    </div>
                    <button type="button" disabled={!canAddToCart} onClick={handleAddToCart}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                      <ShoppingCart className="h-4 w-4" />{lang === 'ur' ? 'Cart mein add karein' : 'Add to cart'}
                    </button>
                    <Link to="/cart" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-outline-variant px-4 py-2 text-sm font-bold text-on-surface hover:bg-surface-container-low">
                      <ShoppingCart className="h-4 w-4" />{lang === 'ur' ? 'Cart dekhein' : 'View cart'}{itemCount > 0 ? ' (' + itemCount + ')' : ''}
                    </Link>
                  </div>
                </Card>

                <div className="flex flex-wrap gap-2">
                  {whatsappUrl && (
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#128C7E] px-4 py-2 text-sm font-bold text-white hover:opacity-90">
                      <MessageCircle className="w-4 h-4" />
                      {lang === 'ur' ? 'WhatsApp پر پوچھیں' : 'Ask on WhatsApp'}
                    </a>
                  )}
                  {business.phone_primary && isValidPkPhone(business.phone_primary) && (
                    <a href={buildTelUrl(business.phone_primary)}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-outline-variant px-4 py-2 text-sm font-bold text-on-surface hover:bg-surface-container-low">
                      <Phone className="w-4 h-4" />
                      {lang === 'ur' ? 'کال کریں' : 'Call business'}
                    </a>
                  )}
                  <Button variant="outline" onClick={() => void shareProduct()} leftIcon={<Share2 className="w-4 h-4" />}>
                    {lang === 'ur' ? 'شیئر کریں' : 'Share'}
                  </Button>
                </div>

                <Card className="p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Store className="w-5 h-5 text-primary" />
                    <div className="min-w-0">
                      <p className="text-xs text-on-surface-variant">{lang === 'ur' ? 'فروخت کنندہ' : 'Business'}</p>
                      <Link to={`/business/${business.slug}`} className="font-bold text-on-surface hover:text-primary hover:underline">
                        {lang === 'ur' ? business.name_ur || business.name_en : business.name_en}
                      </Link>
                    </div>
                    <span className="flex-1" />
                    <Link to={`/business/${business.slug}`} aria-label="Open business profile" className="text-primary">
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>
                  {business.address_en && <p className="text-sm text-on-surface-variant">{business.address_en}</p>}
                  {business.area?.name_en && <p className="text-xs text-on-surface-variant">{business.area.name_en}</p>}
                  {business.phone_primary && <p className="text-sm text-on-surface-variant">{formatPkPhoneDisplay(business.phone_primary)}</p>}
                </Card>
              </section>
            </div>
            <div className="flex justify-start">
              <Link to={`/business/${business.slug}`} className="text-sm font-semibold text-primary hover:underline">
                {lang === 'ur' ? `مزید کاروباری تفصیل: ${business.name_en}` : `More from ${business.name_en}`}
              </Link>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
