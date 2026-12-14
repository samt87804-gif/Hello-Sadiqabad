import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRealtimeRefreshKey } from '../hooks/useRealtimeRefreshKey';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Camera,
  Clock3,
  Bookmark,
  CheckCircle2,
  Crown,
  ExternalLink,
  Flag,
  Globe,
  Info,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  QrCode,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Wrench,
} from 'lucide-react';
import {
  fetchBusinessProfileBySlug,
  fetchCachedBusinessProfileBySlug,
  fetchBusinessProducts,
  fetchPublicOwnerProfile,
  trackBusinessEvent,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import {
  bilingualText,
  buildGoogleMapsDirectionsUrl,
  isSafeGoogleMapsUrl,
  extractSafeEmbedUrl,
  formatDateShort,
} from '../lib/format';
import { buildTelUrl, buildWhatsAppUrl, formatPkPhoneDisplay, isValidPkPhone, isValidPkMobile } from '../lib/phone';
import { updatePageSeo } from '../lib/seo';
import { buildBusinessJsonLd, buildBusinessSeoMetadata } from '../lib/businessSeo';
import { effectivePlanCode, isPlanFeatureEnabled } from '../lib/searchFilter';
import {
  addRecentlyViewed,
  getFavorites,
  toggleFavoriteId,
} from '../lib/offlineStorage';
import type { BusinessPublicView, OwnerPublicProfileView } from '../types/directory';
import type { ProductRow } from '../types/database';
import { formatBusinessProductPrice, formatOfferDiscountLabel } from '../lib/businessProfileCatalog';
import { AppShell } from '../components/layout/AppShell';
import { OpenNowBadge, OpeningHoursTable } from '../components/directory/OpenNowBadge';
import { BusinessCard } from '../components/directory/BusinessCard';
import {
  ClaimBusinessModal,
  QrCodeModal,
  SendInquiryModal,
  ShareSheet,
  SuggestCorrectionModal,
  WriteReviewModal,
} from '../components/directory/ActionModals';
import { Button } from '../components/ui/Button';
import { ImageWithFallback } from '../components/ui/ImageWithFallback';
import { Lightbox, StarRating } from '../components/ui/DataDisplay';
import { ErrorState, Skeleton } from '../components/ui/Feedback';
import { Badge, Card, Container } from '../components/ui/Surface';

function MiniBusinessMap({ lat, lng, name, lang }: { lat: number; lng: number; name: string; lang: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let map: import('leaflet').Map | null = null;

    setLoadError(false);
    void Promise.all([
      import('leaflet'),
      import('leaflet/dist/leaflet.css'),
    ])
      .then(([leafletModule]) => {
        if (cancelled || !ref.current) return;
        const Leaflet = leafletModule.default;
        map = Leaflet.map(ref.current, {
          center: [lat, lng],
          zoom: 15,
          zoomControl: false,
          attributionControl: false,
          dragging: false,
          scrollWheelZoom: false,
        });
        Leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
        Leaflet.circleMarker([lat, lng], {
          radius: 8,
          color: '#ffffff',
          weight: 2.5,
          fillColor: '#006948',
          fillOpacity: 1,
        })
          .bindTooltip(name)
          .addTo(map);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lng, name]);

  return (
    <div
      ref={ref}
      role="img"
      aria-label={loadError
        ? (lang === 'ur' ? `${name} کا نقشہ دستیاب نہیں` : `Map preview unavailable for ${name}`)
        : (lang === 'ur' ? `${name} کا نقشہ` : `Map showing ${name}`)}
      dir="ltr"
      className="relative w-full h-36 rounded-xl overflow-hidden border border-outline-variant/40 z-0"
    >
      {loadError && (
        <span className="absolute inset-0 flex items-center justify-center bg-surface-container text-sm font-semibold text-on-surface-variant">
          {lang === 'ur' ? 'نقشہ دستیاب نہیں' : 'Map preview unavailable'}
        </span>
      )}
    </div>
  );
}

function DeferredBusinessMap({ lat, lng, name, lang }: { lat: number; lng: number; name: string; lang: string }) {
  const [isVisible, setIsVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-36 rounded-xl overflow-hidden border border-outline-variant/40 bg-surface-container z-0"
      role="region"
      aria-busy={!isVisible}
      aria-label={lang === 'ur' ? `${name} کا نقشہ لوڈ ہو رہا ہے` : `Map preview for ${name}`}
      dir="ltr"
    >
      {isVisible && <MiniBusinessMap lat={lat} lng={lng} name={name} lang={lang} />}
    </div>
  );
}

export function BusinessProfile() {
  const realtimeRefreshKey = useRealtimeRefreshKey(["businesses","business_products","offers","reviews","owner_public_profiles","owner_public_profile_businesses","plans"]);
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { lang, urduHints, t } = useI18n();
  const viewedSlugRef = useRef<string | null>(null);
  const hasLoadedProfileRef = useRef(false);

  const [business, setBusiness] = useState<BusinessPublicView | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<OwnerPublicProfileView | null>(null);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [related, setRelated] = useState<BusinessPublicView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [usingCachedSnapshot, setUsingCachedSnapshot] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [showAllProducts, setShowAllProducts] = useState(false);

  useEffect(() => { setShowAllProducts(false); }, [slug]);

  // Action modal states
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('Phone number changed');
  const [claimOpen, setClaimOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const loadProfile = useCallback(async () => {
    // Realtime revalidation must not replace the mounted profile with a
    // skeleton: doing so unmounts open action modals and discards their drafts.
    if (!hasLoadedProfileRef.current) setLoading(true);
    setLoadError(false);
    setUsingCachedSnapshot(false);
    let cachedBusinessFound = false;

    const applyProfile = (found: BusinessPublicView, relatedBusinesses: BusinessPublicView[]) => {
      if (found.slug !== slug) {
        navigate(`/business/${encodeURIComponent(found.slug)}`, { replace: true });
      }
      setBusiness(found);
      setRelated(relatedBusinesses);
      const seoMetadata = buildBusinessSeoMetadata(found);
      updatePageSeo({
        title: seoMetadata.title,
        description: seoMetadata.description,
        canonicalPath: `/business/${found.slug}`,
        image: seoMetadata.image,
        jsonLd: buildBusinessJsonLd(found, seoMetadata),
      });
      addRecentlyViewed({
        id: found.id,
        slug: found.slug,
        name_en: found.name_en,
        name_ur: found.name_ur,
        area_name: found.area?.name_en ?? 'Sadiqabad',
        category_name: found.category?.name_en ?? '',
        icon: found.category?.icon ?? 'Store',
        logo_url: found.logo_url,
      });
    };

    try {
      // Render a verified local public snapshot first; network revalidation follows.
      const cached = await fetchCachedBusinessProfileBySlug(slug, 3).catch(() => null);
      if (cached?.business) {
        cachedBusinessFound = true;
        applyProfile(cached.business, cached.related);
        setOwnerProfile(null);
        setProducts([]);
        setUsingCachedSnapshot(true);
        setLoading(false);
      }

      const { business: found, related: relatedBusinesses } = await fetchBusinessProfileBySlug(slug, 3);
      if (found) {
        applyProfile(found, relatedBusinesses);
        setUsingCachedSnapshot(typeof navigator !== 'undefined' && !navigator.onLine);
        const [nextProducts, nextOwnerProfile] = await Promise.all([
          fetchBusinessProducts(found.id, false, found.plan_code, found.plan_expires_at).catch(() => []),
          found.owner_id
            ? fetchPublicOwnerProfile(found.owner_id).catch(() => null)
            : Promise.resolve(null),
        ]);
        setProducts(nextProducts);
        setOwnerProfile(nextOwnerProfile);
        if (typeof navigator === 'undefined' || navigator.onLine) {
          if (viewedSlugRef.current !== found.slug) {
            viewedSlugRef.current = found.slug;
            void trackBusinessEvent(found.id, 'view').catch(() => {});
          }
        }
      } else if (!hasLoadedProfileRef.current) {
        setBusiness(null);
        setRelated([]);
        setOwnerProfile(null);
        setProducts([]);
        setUsingCachedSnapshot(false);
        setLoadError(false);
      }
    } catch {
      if (!cachedBusinessFound && !hasLoadedProfileRef.current) {
        setBusiness(null);
        setRelated([]);
        setLoadError(true);
      } else if (cachedBusinessFound || hasLoadedProfileRef.current) {
        // Keep the already-rendered public profile and any open form mounted
        // when a background refresh temporarily fails.
        setUsingCachedSnapshot(true);
      }
    } finally {
      hasLoadedProfileRef.current = true;
      setLoading(false);
    }
  }, [navigate, slug]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile, realtimeRefreshKey]);

  const openCorrectionWith = (reason: string) => {
    setCorrectionReason(reason);
    setCorrectionOpen(true);
  };

  if (loading) {
    return (
      <AppShell>
        <Container className="py-6 space-y-4">
          <Skeleton className="h-56 w-full rounded-3xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </Container>
      </AppShell>
    );
  }

  if (!business) {
    return (
      <AppShell>
        <Container className="py-10">
          <ErrorState
            title={loadError
              ? (lang === 'ur' ? 'لسٹنگ لوڈ نہیں ہو سکی' : 'Could not load this listing')
              : (lang === 'ur' ? 'کاروبار کی لسٹنگ نہیں ملی' : 'Business listing not found')}
            description={
              loadError
                ? (lang === 'ur' ? 'انٹرنیٹ کنکشن چیک کریں اور دوبارہ کوشش کریں۔' : 'Please check your connection and try again.')
                : (lang === 'ur'
                  ? 'ہو سکتا ہے یہ لسٹنگ منتقل ہو گئی ہو یا ماڈریشن کے انتظار میں ہو۔'
                  : 'This listing may have moved or is awaiting moderation.')
            }
            onRetry={loadError ? () => { void loadProfile(); } : () => navigate('/search')}
          />
        </Container>
      </AppShell>
    );
  }

  const effPlan = effectivePlanCode(business.plan_code, business.plan_expires_at);
  const canWhatsApp = business.whatsapp_enabled !== false && isValidPkMobile(business.whatsapp) && isPlanFeatureEnabled(
    business.effective_features ?? business.plan?.features,
    'whatsapp'
  );
  const canGallery = effPlan === 'premium';
  const canVideos = effPlan === 'premium';
  const canQr = effPlan === 'premium';
  const canInquiry = effPlan === 'premium';
  const canWriteReview = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(business.id);
  const canSocial = effPlan === 'premium';
  const canWebsite = effPlan === 'premium';
  const callPhone = isValidPkPhone(business.phone_primary)
    ? business.phone_primary
    : isValidPkPhone(business.phone_secondary) ? business.phone_secondary : null;
  const isSaved = favorites.includes(business.id);
  const gallery = canGallery
    ? business.gallery_urls.length > 0
      ? business.gallery_urls
      : business.cover_url
      ? [business.cover_url]
      : []
    : [];
  const directionsUrl = isSafeGoogleMapsUrl(business.map_url)
    ? business.map_url
    : buildGoogleMapsDirectionsUrl(
        business.lat,
        business.lng,
        `${business.name_en} ${business.address_en ?? ''}`
      );
  const activeOffers = business.active_offers ?? [];
  const visibleProducts = showAllProducts ? products : products.slice(0, 4);
  const reviews = business.approved_reviews ?? [];
  const displayedServices =
    lang === 'ur' && business.services_ur.length > 0 ? business.services_ur : business.services_en;

  const socialLinks = canSocial
    ? [
        { label: 'Facebook', url: business.facebook_url },
        { label: 'Instagram', url: business.instagram_url },
        { label: 'YouTube', url: business.youtube_url },
        { label: 'TikTok', url: business.tiktok_url },
      ].filter((s): s is { label: string; url: string } => Boolean(s.url))
    : [];

  const profileSections: Array<{ id: string; label: string; icon: React.ReactNode }> = [
    ...(business.description_en || business.description_ur
      ? [{ id: 'profile-about', label: lang === 'ur' ? 'تعارف' : 'About', icon: <Info aria-hidden="true" className="h-4 w-4" /> }]
      : []),
    ...(activeOffers.length > 0
      ? [{ id: 'profile-offers', label: lang === 'ur' ? 'آفرز' : 'Offers', icon: <Tag aria-hidden="true" className="h-4 w-4" /> }]
      : []),
    ...(displayedServices.length > 0
      ? [{ id: 'profile-services', label: lang === 'ur' ? 'خدمات' : 'Services', icon: <Wrench aria-hidden="true" className="h-4 w-4" /> }]
      : []),
    ...(products.length > 0
      ? [{ id: 'profile-products', label: lang === 'ur' ? 'مصنوعات' : 'Products', icon: <Package aria-hidden="true" className="h-4 w-4" /> }]
      : []),
    ...(gallery.length > 0
      ? [{ id: 'profile-gallery', label: lang === 'ur' ? 'تصاویر' : 'Photos', icon: <Camera aria-hidden="true" className="h-4 w-4" /> }]
      : []),
    ...(canVideos && business.video_urls.length > 0
      ? [{ id: 'profile-videos', label: lang === 'ur' ? 'ویڈیوز' : 'Videos', icon: <Smartphone aria-hidden="true" className="h-4 w-4" /> }]
      : []),
    { id: 'profile-hours', label: lang === 'ur' ? 'اوقات' : 'Hours', icon: <Clock3 aria-hidden="true" className="h-4 w-4" /> },
    { id: 'profile-reviews', label: lang === 'ur' ? 'تبصرے' : 'Reviews', icon: <Star aria-hidden="true" className="h-4 w-4" /> },
    { id: 'profile-contact', label: lang === 'ur' ? 'رابطہ اور مقام' : 'Contact & Location', icon: <MapPin aria-hidden="true" className="h-4 w-4" /> },
  ];

  return (
    <AppShell hideBottomNav>
      <div className="pb-24 md:pb-8 [&_a:focus-visible]:outline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-primary [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-primary">
        {usingCachedSnapshot && (
          <Container className="pt-4">
            <div role="status" className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
              {lang === 'ur'
                ? 'محفوظ شدہ عوامی معلومات دکھائی جا رہی ہیں؛ تازہ معلومات دستیاب نہ بھی ہوں تو یہ ڈیٹا پرانا ہو سکتا ہے۔'
                : 'Showing the saved public profile. This information may be out of date until a fresh server copy is available.'}
            </div>
          </Container>
        )}
        {/* Hero Cover */}
        <div className="relative w-full aspect-video md:aspect-[16/4] bg-surface-container-high overflow-hidden">
          <ImageWithFallback
            src={business.cover_url || business.logo_url}
            alt={business.name_en}
            loading="eager"
            className="w-full h-full"
            onReportBroken={() => openCorrectionWith('Broken image / photo')}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30 pointer-events-none" />

          <Container className="absolute inset-0 flex flex-col justify-between py-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Go back"
                onClick={() => navigate(-1)}
                className="w-10 h-10 rounded-full bg-surface-container-lowest/85 backdrop-blur-md text-on-surface flex items-center justify-center shadow-sm cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5 rtl:rotate-180" />
              </button>

              <div className="flex items-center gap-2">
                {canQr && (
                  <button
                    type="button"
                    aria-label="Show QR Code"
                    onClick={() => setQrOpen(true)}
                    className="w-10 h-10 rounded-full bg-surface-container-lowest/85 backdrop-blur-md text-on-surface flex items-center justify-center shadow-sm cursor-pointer"
                  >
                    <QrCode className="w-5 h-5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Share business"
                  onClick={() => setShareOpen(true)}
                  className="w-10 h-10 rounded-full bg-surface-container-lowest/85 backdrop-blur-md text-on-surface flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <Share2 className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label={isSaved ? 'Remove bookmark' : 'Save business'}
                  onClick={() => setFavorites(toggleFavoriteId(business.id))}
                  className="w-10 h-10 rounded-full bg-surface-container-lowest/85 backdrop-blur-md text-secondary flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>

          </Container>
        </div>

        <Container className="relative space-y-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-2 pt-3 pb-1 text-xs text-on-surface-variant">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Link to="/" className="font-semibold hover:text-primary">
                {lang === 'ur' ? 'ہوم' : 'Home'}
              </Link>
              {business.category?.slug && business.category.name_en && (
                <>
                  <span aria-hidden="true">/</span>
                  <Link to={`/category/${business.category.slug}`} className="font-semibold hover:text-primary">
                    {bilingualText(lang, business.category.name_en, business.category.name_ur)}
                  </Link>
                </>
              )}
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="font-bold text-on-surface truncate">
                {bilingualText(lang, business.name_en, business.name_ur)}
              </span>
            </div>
            <OpenNowBadge
              openingHours={business.opening_hours}
              isOpen24h={business.is_open_24h}
            />
          </nav>
          {/* Identity Header Row */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative w-24 h-24 shrink-0 rounded-2xl bg-surface-container-lowest p-1.5 shadow-lg border border-outline-variant/40">
              <ImageWithFallback
                src={business.logo_url || business.cover_url}
                alt={business.name_en}
                className="w-full h-full rounded-xl"
              />
              {business.is_verified && (
                <span className="absolute -bottom-1.5 -end-1.5 w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md">
                  <BadgeCheck aria-hidden="true" className="w-4 h-4" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-on-surface tracking-tight break-words">
                {bilingualText(lang, business.name_en, business.name_ur)}
              </h1>
              {lang === 'en' && urduHints && business.name_ur && (
                <p className="font-urdu text-base sm:text-lg font-bold text-primary leading-[1.8]" dir="rtl">
                  {business.name_ur}
                </p>
              )}
              {business.established_year && (
                <p className="text-xs font-semibold text-on-surface-variant">
                  {lang === 'ur' ? `قائم شدہ ${business.established_year}` : `Established ${business.established_year}`}
                </p>
              )}
              <div className="flex items-center gap-2 flex-wrap">
              {business.is_verified && (
                <Badge variant="primary">
                  <BadgeCheck aria-hidden="true" className="w-3.5 h-3.5" />{' '}
                  {lang === 'ur' ? 'تصدیق شدہ' : 'Verified تصدیق شدہ'}
                </Badge>
              )}
              {effPlan === 'premium' && (
                <Badge variant="gold">
                  <Crown className="w-3.5 h-3.5" />{' '}
                  {lang === 'ur' ? 'پریمیم پلان' : 'Premium Plan'}
                </Badge>
              )}
              </div>
            </div>
          </div>

          <nav
            aria-label={lang === 'ur' ? 'کاروباری پروفائل کے حصے' : 'Business profile sections'}
            className="relative -mx-4 -mb-2 rounded-2xl border border-outline-variant/40 bg-gradient-to-r from-primary/5 via-surface-container-lowest to-secondary/10 p-2.5 shadow-sm sm:mx-0 sm:p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <div className="flex min-w-0 items-center gap-2 text-xs font-extrabold text-on-surface">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Sparkles aria-hidden="true" className="h-4 w-4" />
                </span>
                <span>{lang === 'ur' ? 'کاروبار کی معلومات دیکھیں' : 'Explore this business'}</span>
              </div>
              <span className="shrink-0 text-[10px] font-semibold text-on-surface-variant sm:hidden">
                {lang === 'ur' ? 'مزید کے لیے سوائپ کریں' : 'Swipe to explore'}
              </span>
            </div>
            <div
              dir={lang === 'ur' ? 'rtl' : 'ltr'}
              className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-2.5 md:flex-wrap md:overflow-visible md:pb-0"
            >
              {profileSections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="group inline-flex min-h-14 shrink-0 snap-start items-center gap-2.5 rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 text-xs font-bold text-on-surface shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/5 hover:shadow-md active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-on-primary">
                    {section.icon}
                  </span>
                  <span className="whitespace-nowrap">{section.label}</span>
                </a>
              ))}
            </div>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left / Main Info Column */}
            <div className="lg:col-span-8 space-y-5">
              <div>
                <section
                  id="profile-contact"
                  aria-label={lang === 'ur' ? 'کاروبار کا مختصر تعارف اور رابطہ' : 'Business quick facts and contact'}
                  className="mt-4 rounded-2xl border border-outline-variant/40 bg-gradient-to-br from-primary/5 via-surface-container-lowest to-secondary/5 p-4 sm:p-5 space-y-3"
                >
                  <h2 className="text-sm font-extrabold text-on-surface">
                    {lang === 'ur' ? 'ایک نظر میں' : 'At a glance'}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {business.area && (
                      <div className="flex min-w-0 items-start gap-2 rounded-xl bg-surface-container-low p-3">
                        <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                        <div className="min-w-0">
                          <span className="block text-[10px] font-bold text-on-surface-variant">
                            {lang === 'ur' ? 'علاقہ' : 'Area'}
                          </span>
                          <span className="text-sm font-semibold text-on-surface">
                            {bilingualText(lang, business.area.name_en, business.area.name_ur)}
                          </span>
                        </div>
                      </div>
                    )}
                    {(isValidPkPhone(business.phone_primary) || isValidPkPhone(business.phone_secondary)) && (
                      <div className="flex min-w-0 items-start gap-2 rounded-xl bg-surface-container-low p-3">
                        <Phone className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                        <div className="min-w-0">
                          <span className="block text-[10px] font-bold text-on-surface-variant">
                            {lang === 'ur' ? 'فون نمبر' : 'Phone Number'}
                          </span>
                          {isValidPkPhone(business.phone_primary) && (
                            <a href={buildTelUrl(business.phone_primary)} className="block text-sm font-semibold text-on-surface hover:text-primary" dir="ltr">
                              {formatPkPhoneDisplay(business.phone_primary)}
                            </a>
                          )}
                          {!isValidPkPhone(business.phone_primary) && isValidPkPhone(business.phone_secondary) && (
                            <a href={buildTelUrl(business.phone_secondary)} className="block text-sm font-semibold text-on-surface hover:text-primary" dir="ltr">
                              {formatPkPhoneDisplay(business.phone_secondary)}
                            </a>
                          )}
                          {isValidPkPhone(business.phone_primary) && isValidPkPhone(business.phone_secondary) && (
                            <a href={buildTelUrl(business.phone_secondary)} className="mt-1 block text-xs font-medium text-on-surface-variant hover:text-primary" dir="ltr">
                              {formatPkPhoneDisplay(business.phone_secondary)}
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {callPhone && (
                      <a
                        href={buildTelUrl(callPhone)}
                        onClick={() => trackBusinessEvent(business.id, 'call')}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-on-primary shadow-sm transition-colors hover:bg-primary-container"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        <span>{lang === 'ur' ? 'ابھی کال کریں' : 'Call Now'}</span>
                      </a>
                    )}
                    {canWhatsApp && (
                      <a
                        href={buildWhatsAppUrl(business.whatsapp, `Assalam o Alaikum! I found ${business.name_en} on HelloSadiqabad.com`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackBusinessEvent(business.id, 'whatsapp')}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-whatsapp text-slate-950 px-3.5 py-2 text-xs font-bold shadow-sm transition-colors hover:brightness-95"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        <span>{lang === 'ur' ? 'واٹس ایپ' : 'WhatsApp'}</span>
                      </a>
                    )}
                    {canInquiry && (
                      <Button
                        variant="secondary"
                        onClick={() => setInquiryOpen(true)}
                        leftIcon={<Send className="h-4 w-4" />}
                      >
                        {t('action.sendInquiry', 'Send Inquiry')}
                      </Button>
                    )}
                  </div>
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackBusinessEvent(business.id, 'directions')}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/10"
                  >
                    <Navigation className="h-4 w-4" aria-hidden="true" />
                    <span>{lang === 'ur' ? 'نقشے پر راستہ دیکھیں' : 'Get Directions'}</span>
                  </a>
                </section>

                <div className="flex items-center gap-3 mt-3">
                  <StarRating rating={business.rating_avg} count={business.rating_count} />
                  {business.rating_avg && business.rating_avg >= 4.5 && (
                    <span className="text-xs font-bold text-tertiary">
                      {lang === 'ur' ? 'صادق آباد میں نمایاں درجہ بندی' : 'Top Rated in Sadiqabad'}
                    </span>
                  )}
                </div>
              </div>

              {/* All currently valid public offers */}
              {activeOffers.length > 0 && (
                <section id="profile-offers" className="scroll-mt-24 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-on-surface">
                      {lang === 'ur' ? `خصوصی آفرز (${activeOffers.length})` : `Special Offers (${activeOffers.length})`}
                    </h2>
                    {lang === 'en' && urduHints && (
                      <span className="font-urdu text-xs text-on-surface-variant" dir="rtl">خصوصی آفرز</span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeOffers.map((offer) => {
                      const discountLabel = formatOfferDiscountLabel(offer, lang);
                      return (
                        <article key={offer.id} className="overflow-hidden rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-sm">
                          {offer.image_url ? (
                            <div className="h-40 overflow-hidden bg-surface-container-low">
                              <ImageWithFallback src={offer.image_url} alt={`${business.name_en} — ${offer.title}`} className="h-full w-full object-cover" />
                            </div>
                          ) : (
                            <div className="flex h-24 items-center justify-center bg-gradient-to-r from-secondary-container to-secondary text-on-secondary-container">
                              <Tag className="h-8 w-8" aria-hidden="true" />
                            </div>
                          )}
                          <div className="space-y-2.5 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-secondary-container px-2.5 py-1 text-[11px] font-extrabold text-on-secondary-container">
                                {discountLabel || (lang === 'ur' ? 'خصوصی آفر' : 'Special offer')}
                              </span>
                              <span className="text-[11px] font-semibold text-on-surface-variant">
                                {lang === 'ur' ? 'میعاد:' : 'Valid until:'} {formatDateShort(offer.valid_to, lang)}
                              </span>
                            </div>
                            <h3 className="text-sm font-extrabold text-on-surface">{offer.title}</h3>
                            {offer.description && (
                              <p className={lang === 'ur' ? 'font-urdu text-xs leading-6 text-on-surface-variant' : 'text-xs leading-relaxed text-on-surface-variant'}>
                                {offer.description}
                              </p>
                            )}
                            {offer.slug && (
                              <Link to={`/offer/${offer.slug}`} className="inline-flex min-h-10 items-center gap-1.5 text-xs font-bold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                                {lang === 'ur' ? 'آفر کی مکمل تفصیل' : 'View offer details'}
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* About Business */}
              {(business.description_en || business.description_ur) && (
                <Card id="profile-about" className="scroll-mt-24 p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
                      <Info className="w-4 h-4 text-primary" />{' '}
                      {lang === 'ur' ? 'کاروبار کا تعارف' : 'About Business'}
                    </h2>
                    {lang === 'en' && urduHints && (
                      <span className="font-urdu text-xs font-bold text-primary" dir="rtl">
                        ہمارے بارے میں
                      </span>
                    )}
                  </div>
                  {business.description_en && (
                    <p className="text-sm text-on-surface-variant leading-relaxed">
                      {business.description_en}
                    </p>
                  )}
                  {business.description_ur && (
                    <p
                      className="font-urdu text-sm text-on-surface-variant leading-[2.1] pt-1"
                      dir="rtl"
                    >
                      {business.description_ur}
                    </p>
                  )}
                </Card>
              )}

              {/* Services & Amenities */}
              {displayedServices.length > 0 && (
                <Card id="profile-services" className="scroll-mt-24 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-on-surface">
                      {lang === 'ur' ? 'سہولیات اور خدمات' : 'Services & Amenities'}
                    </h2>
                    {lang === 'en' && urduHints && (
                      <span className="font-urdu text-xs text-on-surface-variant" dir="rtl">
                        سہولیات
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {displayedServices.map((srv) => (
                      <span
                        key={srv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low text-xs font-semibold text-on-surface"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-tertiary" />
                        <span>{srv}</span>
                      </span>
                    ))}
                  </div>
                </Card>
              )}

              {/* Public product catalogue */}
              {products.length > 0 && (
                <Card id="profile-products" className="scroll-mt-24 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-on-surface">
                      {lang === 'ur' ? `مصنوعات (${products.length})` : `Products (${products.length})`}
                    </h2>
                    {lang === 'en' && urduHints && (
                      <span className="font-urdu text-xs text-on-surface-variant" dir="rtl">مصنوعات</span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {visibleProducts.map((product) => {
                      const productName = lang === 'ur' ? product.name_ur || product.name_en : product.name_en;
                      const productImage = product.image_url || product.photo_urls?.[0] || null;
                      const extraPhotos = [...new Set(product.photo_urls ?? [])]
                        .filter((url) => Boolean(url) && url !== productImage)
                        .slice(0, 4);
                      const activeVariants = (product.variants ?? []).filter((variant) => variant.is_active !== false);
                      const priceLabel = formatBusinessProductPrice(product, lang);
                      return (
                        <article key={product.id} className="overflow-hidden rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-sm">
                          <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-surface-container-low">
                            {productImage ? (
                              <ImageWithFallback src={productImage} alt={productName} className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex flex-col items-center gap-2 text-on-surface-variant">
                                <Package className="h-9 w-9 opacity-60" aria-hidden="true" />
                                <span className="text-xs">{lang === 'ur' ? 'تصویر دستیاب نہیں' : 'No photo available'}</span>
                              </div>
                            )}
                          </div>
                          <div className="space-y-2.5 p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="min-w-0 text-sm font-extrabold text-on-surface">
                                {product.slug ? (
                                  <Link to={`/product/${product.slug}`} className="hover:text-primary hover:underline">
                                    {productName}
                                  </Link>
                                ) : productName}
                              </h3>
                              {activeVariants.length > 0 && (
                                <span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary">
                                  {lang === 'ur' ? `${activeVariants.length} اقسام` : `${activeVariants.length} options`}
                                </span>
                              )}
                            </div>
                            {(lang === 'ur' ? product.description_ur || product.description_en : product.description_en || product.description_ur) && (
                              <p className={lang === 'ur' ? 'font-urdu text-xs leading-6 text-on-surface-variant' : 'text-xs leading-relaxed text-on-surface-variant'}>
                                {lang === 'ur' ? product.description_ur || product.description_en : product.description_en || product.description_ur}
                              </p>
                            )}
                            {priceLabel && <p className="text-sm font-extrabold text-primary">{priceLabel}</p>}
                            {activeVariants.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-[10px] font-bold text-on-surface-variant">
                                  {lang === 'ur' ? 'دستیاب اقسام' : 'Available options'}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {activeVariants.map((variant) => {
                                    const label = lang === 'ur' ? variant.name_ur || variant.name_en : variant.name_en;
                                    const variantPrice = variant.price_override ?? product.price;
                                    return (
                                      <span key={variant.id || variant.name_en} className="rounded-lg bg-surface-container-low px-2 py-1 text-[10px] font-semibold text-on-surface">
                                        {label}
                                        {variantPrice !== null && variantPrice !== undefined && (
                                          <span className="ms-1 text-primary">
                                            {new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 2 }).format(variantPrice)}
                                          </span>
                                        )}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                            {extraPhotos.length > 0 && (
                              <div className="grid grid-cols-4 gap-1.5">
                                {extraPhotos.map((url, photoIndex) => (
                                  <ImageWithFallback key={url} src={url} alt={`${productName} — photo ${photoIndex + 2}`} className="aspect-square w-full rounded-lg object-cover bg-surface-container-low" />
                                ))}
                              </div>
                            )}
                            {product.slug && (
                              <Link to={`/product/${product.slug}`} className="inline-flex min-h-10 items-center gap-1.5 text-xs font-bold text-primary hover:underline">
                                {lang === 'ur' ? 'مکمل تفصیل دیکھیں' : 'View product details'}
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                  {products.length > 4 && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        aria-expanded={showAllProducts}
                        onClick={() => setShowAllProducts((current) => !current)}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-5 py-2 text-sm font-bold text-primary transition-colors hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {showAllProducts
                          ? (lang === 'ur' ? 'کم مصنوعات دکھائیں' : 'Show Less')
                          : (lang === 'ur' ? `تمام مصنوعات دیکھیں (${products.length})` : `View All (${products.length})`)}
                      </button>
                    </div>
                  )}
                </Card>
              )}

              {/* Photo Gallery & Video Showcase */}
              {gallery.length > 0 && (
                <Card id="profile-gallery" className="scroll-mt-24 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-on-surface">
                      {lang === 'ur' ? `تصاویر کی گیلری (${gallery.length})` : `Photo Gallery (${gallery.length})`}
                    </h2>
                    <button
                      type="button"
                      onClick={() => openCorrectionWith('Broken image / photo')}
                      className="text-xs font-semibold text-on-surface-variant hover:text-error inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{lang === 'ur' ? 'خراب تصویر کی اطلاع' : 'Report Broken Photo'}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {gallery.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="relative aspect-square rounded-xl overflow-hidden bg-surface-container">
                        <button
                          type="button"
                          onClick={() => setLightboxIdx(idx)}
                          aria-label={`Open photo ${idx + 1}`}
                          className="w-full h-full cursor-pointer hover:opacity-90 transition-opacity block"
                        >
                          <ImageWithFallback
                            src={url}
                            alt={`${business.name_en} photo ${idx + 1}`}
                            className="w-full h-full"
                            onReportBroken={() => openCorrectionWith('Broken image / photo')}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Safe Embedded Videos */}
              {canVideos && business.video_urls.length > 0 && (
                <Card id="profile-videos" className="scroll-mt-24 p-5 space-y-3">
                  <h2 className="text-base font-bold text-on-surface">
                    {lang === 'ur' ? 'ویڈیوز' : 'Videos'}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {business.video_urls.map((vUrl, idx) => {
                      const safe = extractSafeEmbedUrl(vUrl);
                      if (!safe) return null;
                      return (
                        <iframe
                          key={idx}
                          src={safe}
                          title={`${business.name_en} video ${idx + 1}`}
                          loading="lazy"
                          referrerPolicy="strict-origin-when-cross-origin"
                          className="w-full aspect-video rounded-xl border border-outline-variant/40"
                          allowFullScreen
                        />
                      );
                    })}
                  </div>
                </Card>
              )}

              {/* Operating Hours */}
              <Card id="profile-hours" className="scroll-mt-24 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-on-surface">
                    {lang === 'ur' ? 'اوقات کار (پاکستان وقت)' : 'Operating Hours (PKT)'}
                  </h2>
                  {lang === 'en' && urduHints && (
                    <span className="font-urdu text-xs text-primary" dir="rtl">
                      اوقات کار
                    </span>
                  )}
                </div>
                <OpeningHoursTable
                  openingHours={business.opening_hours}
                  isOpen24h={business.is_open_24h}
                />
              </Card>

              {/* Local Customer Reviews with Histogram */}
              <Card id="profile-reviews" className="scroll-mt-24 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h2 className="text-base font-bold text-on-surface">
                      {lang === 'ur'
                        ? `صارفین کے تبصرے (${reviews.length})`
                        : `Customer Reviews (${reviews.length})`}
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      {lang === 'ur'
                        ? 'صادق آباد کے صارفین کی آراء'
                        : 'Feedback from Sadiqabad visitors'}
                    </p>
                  </div>
                  {canWriteReview && (
                    <Button
                      size="sm"
                      onClick={() => setReviewOpen(true)}
                      leftIcon={<Star className="w-4 h-4" />}
                    >
                      {t('action.writeReview', 'Write a Review')}
                    </Button>
                  )}
                </div>

                {reviews.length > 0 && typeof business.rating_avg === 'number' && Number.isFinite(business.rating_avg) && business.rating_count > 0 && (
                  <div className="p-3.5 rounded-2xl bg-surface-container-low grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-4 text-center sm:border-e border-outline-variant/30 sm:pe-3">
                      <p className="text-3xl font-extrabold text-on-surface tabular-nums">
                        {business.rating_avg.toFixed(1)}
                      </p>
                      <div className="flex justify-center my-1">
                        <StarRating rating={business.rating_avg} size="sm" />
                      </div>
                      <p className="text-[11px] text-on-surface-variant">
                        {lang === 'ur'
                          ? `${reviews.length} تبصرے`
                          : `${reviews.length} review${reviews.length === 1 ? '' : 's'}`}
                      </p>
                    </div>
                    <div className="sm:col-span-8 space-y-1.5">
                      {[5, 4, 3, 2, 1].map((stars) => {
                        const count = reviews.filter((r) => Math.round(r.rating) === stars).length;
                        const pct = Math.round((count / reviews.length) * 100);
                        return (
                          <div key={stars} className="flex items-center gap-2 text-xs">
                            <span className="w-6 font-bold tabular-nums">{stars}★</span>
                            <div className="flex-1 h-2 rounded-full bg-surface-container overflow-hidden">
                              <div
                                className="h-full rounded-full bg-secondary-container"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-6 text-end text-on-surface-variant tabular-nums">
                              {count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {reviews.length === 0 ? (
                  <p className="text-sm text-on-surface-variant">
                    {lang === 'ur'
                      ? `ابھی تک کوئی تبصرہ نہیں۔ ${bilingualText(lang, business.name_en, business.name_ur)} پر پہلی رائے درج کریں!`
                      : `No reviews yet. Be the first to review ${business.name_en}!`}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {reviews.map((rev) => (
                      <article
                        key={rev.id}
                        className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-on-surface">{rev.author_name}</h3>
                            <time dateTime={rev.created_at} className="mt-0.5 block text-[11px] text-on-surface-variant">
                              {formatDateShort(rev.created_at, lang)}
                            </time>
                          </div>
                          <span
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary-container px-2.5 py-1 text-xs font-bold text-on-secondary-container"
                            aria-label={lang === 'ur' ? `درجہ بندی ${rev.rating} از 5` : `Rating ${rev.rating} out of 5`}
                          >
                            <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> {rev.rating}/5
                          </span>
                        </div>
                        <p className={lang === 'ur' ? 'font-urdu text-sm leading-7 text-on-surface-variant' : 'text-sm leading-relaxed text-on-surface-variant'}>
                          {rev.comment}
                        </p>
                        {rev.owner_reply && (
                          <div className="rounded-xl border-s-4 border-primary bg-primary-fixed/40 p-3 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <strong className="text-xs font-bold text-primary">
                                {lang === 'ur' ? 'مالک کا جواب' : 'Owner response'}
                              </strong>
                              {rev.owner_reply_at && (
                                <time dateTime={rev.owner_reply_at} className="text-[11px] text-on-surface-variant">
                                  {formatDateShort(rev.owner_reply_at, lang)}
                                </time>
                              )}
                            </div>
                            <p className={lang === 'ur' ? 'font-urdu text-sm leading-7 text-on-surface' : 'text-sm leading-relaxed text-on-surface'}>
                              {rev.owner_reply}
                            </p>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Owner profile, map and claim card */}
            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-28">
              <Card className="p-5 space-y-4">
                <section aria-label={lang === 'ur' ? 'مالک کا عوامی پروفائل' : 'Owner profile'} className="space-y-3">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-on-surface-variant">
                    {lang === 'ur' ? 'مالک کا پروفائل' : 'Owner Profile'}
                  </h2>
                  {ownerProfile ? (
                    <Link
                      to={`/owner-profile/${business.owner_id}`}
                      className="flex items-center gap-3 rounded-xl border border-outline-variant/40 bg-surface-container-low p-3 transition-colors hover:border-primary/50"
                    >
                      {ownerProfile.photo_url ? (
                        <ImageWithFallback src={ownerProfile.photo_url} alt={ownerProfile.display_name || 'Business owner'} className="h-14 w-14 shrink-0 rounded-full" />
                      ) : (
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-extrabold text-on-surface">
                          {ownerProfile.display_name || (lang === 'ur' ? 'کاروبار کے مالک' : 'Business Owner')}
                        </span>
                        {ownerProfile.phone && (
                          <span className="mt-1 block text-xs font-semibold text-on-surface-variant" dir="ltr">{formatPkPhoneDisplay(ownerProfile.phone)}</span>
                        )}
                        {ownerProfile.email && (
                          <span className="mt-1 block break-all text-xs text-on-surface-variant">{ownerProfile.email}</span>
                        )}
                        <span className="mt-1 block text-[11px] font-semibold text-primary">
                          {lang === 'ur' ? 'عوامی مالک پروفائل دیکھیں' : 'View public owner profile'}
                        </span>
                      </span>
                      <ExternalLink className="h-4 w-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-outline-variant/40 bg-surface-container-low p-3">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 text-sm font-semibold text-on-surface-variant">
                        {business.owner_id
                          ? (lang === 'ur' ? 'مالک نے اپنی پروفائل کی تفصیلات عوامی نہیں کیں۔' : 'The owner has not made profile details public.')
                          : (lang === 'ur' ? 'ابھی تک اس کاروبار کا مالک منسلک نہیں ہے۔' : 'No owner is linked to this business yet.')}
                      </span>
                    </div>
                  )}
                </section>

                <section aria-label={lang === 'ur' ? 'کاروبار کا نقشہ' : 'Business map'} className="space-y-2 border-t border-outline-variant/25 pt-4">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-on-surface">
                    <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                    {lang === 'ur' ? 'نقشے پر مقام' : 'Map location'}
                  </h3>
                  {typeof business.lat === 'number' && typeof business.lng === 'number' ? (
                    <>
                      <DeferredBusinessMap lat={business.lat} lng={business.lng} name={business.name_en} lang={lang} />
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={lang === 'ur'
                          ? `${business.name_ur || business.name_en}: نقشے میں راستہ کھولیں`
                          : `Open directions in Google Maps for ${business.name_en}`}
                        onClick={() => trackBusinessEvent(business.id, 'directions')}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3.5 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/10"
                      >
                        <Navigation aria-hidden="true" className="h-4 w-4" />
                        <span>{lang === 'ur' ? 'نقشے میں راستہ کھولیں' : 'Open directions in Google Maps'}</span>
                        <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                      </a>
                    </>
                  ) : (
                    <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-outline-variant/60 bg-surface-container-low px-4 text-center text-xs font-semibold text-on-surface-variant">
                      {lang === 'ur' ? 'اس کاروبار کے نقشے کے نقاط دستیاب نہیں۔' : 'Map coordinates are not available for this business.'}
                    </div>
                  )}
                </section>

                {!business.owner_id && (
                  <Button fullWidth onClick={() => setClaimOpen(true)} leftIcon={<ShieldCheck className="h-4 w-4" />}>
                    {lang === 'ur' ? 'کاروبار کلیم کریں' : 'Claim Business'}
                  </Button>
                )}

                {(business.address_en || business.address_ur || business.landmark_en || business.landmark_ur) && (
                  <section aria-label={lang === 'ur' ? 'پتہ اور قریبی نشانی' : 'Business address and landmark'} className="space-y-2 border-t border-outline-variant/25 pt-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-on-surface">
                      {lang === 'ur' ? 'پتہ اور قریبی نشانی' : 'Address & Landmark'}
                    </h3>
                    <div className="rounded-xl bg-surface-container-low p-3 space-y-2.5">
                      {business.address_en && (
                        <p className="text-sm leading-relaxed text-on-surface-variant">{business.address_en}</p>
                      )}
                      {business.address_ur && (
                        <p className="font-urdu text-sm leading-[2.0] text-on-surface-variant" dir="rtl">{business.address_ur}</p>
                      )}
                      {(business.landmark_en || business.landmark_ur) && (
                        <div className="border-t border-outline-variant/30 pt-2 space-y-1.5">
                          {business.landmark_en && (
                            <p className="text-xs font-semibold text-primary">{lang === 'ur' ? 'قریبی نشانی:' : 'Landmark:'} {business.landmark_en}</p>
                          )}
                          {business.landmark_ur && (
                            <p className="font-urdu text-xs font-semibold leading-[2.0] text-primary" dir="rtl">{business.landmark_ur}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {canWebsite && business.website_url && (
                  <a href={business.website_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-primary hover:underline">
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    {lang === 'ur' ? 'ویب سائٹ دیکھیں' : 'Visit Website'}
                  </a>
                )}

                {socialLinks.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {socialLinks.map((soc) => (
                      <a key={soc.label} href={soc.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-surface-container-low px-2.5 py-1 text-[11px] font-bold text-on-surface hover:bg-surface-container">
                        <span>{soc.label}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-outline-variant/25 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => openCorrectionWith('Phone number changed')}
                    className="inline-flex cursor-pointer items-center gap-1 font-semibold text-on-surface-variant hover:text-error"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('action.suggestEdit', 'Suggest Edit')}
                  </button>
                </div>
              </Card>
            </aside>
          </div>

          {/* Related Businesses */}
          {related.length > 0 && (
            <section className="pt-4 space-y-3">
              <h2 className="text-lg font-bold text-on-surface">
                {lang === 'ur' ? 'صادق آباد میں ملتے جلتے کاروبار' : 'Similar Businesses in Sadiqabad'}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {related.map((rel) => (
                  <BusinessCard
                    key={rel.id}
                    business={rel}
                    isSaved={favorites.includes(rel.id)}
                    onToggleSave={(id) => setFavorites(toggleFavoriteId(id))}
                  />
                ))}
              </div>
            </section>
          )}
        </Container>
      </div>

      {/* Overlays & Lightbox */}
      <Lightbox
        images={gallery}
        index={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onIndexChange={setLightboxIdx}
        title={business.name_en}
        phone={isValidPkPhone(business.phone_primary) ? business.phone_primary : undefined}
        whatsapp={canWhatsApp ? business.whatsapp : null}
        onShare={() => { setLightboxIdx(null); setShareOpen(true); }}
      />
      <SendInquiryModal open={inquiryOpen} onClose={() => setInquiryOpen(false)} business={business} />
      <WriteReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        business={business}
        onSubmitted={loadProfile}
      />
      <SuggestCorrectionModal
        open={correctionOpen}
        onClose={() => setCorrectionOpen(false)}
        business={business}
        initialReason={correctionReason}
      />
      <ClaimBusinessModal open={claimOpen} onClose={() => setClaimOpen(false)} business={business} />
      <QrCodeModal open={qrOpen} onClose={() => setQrOpen(false)} business={business} />
      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} business={business} />
    </AppShell>
  );
}
