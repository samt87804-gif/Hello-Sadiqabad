import React, { useEffect, useState } from 'react';
import { useRealtimeRefreshKey } from '../hooks/useRealtimeRefreshKey';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, PhoneCall, Search, X } from 'lucide-react';
import {
  fetchActiveAds,
  fetchAllAreas,
  fetchAllCategories,
  fetchCachedPublicTaxonomy,
  persistFreshPublicTaxonomy,
  searchBusinesses,
  searchCachedPublicBusinesses,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import { bilingualText } from '../lib/format';
import { updatePageSeo } from '../lib/seo';
import { useDebounce } from '../lib/hooks';
import { getFavorites, toggleFavoriteId } from '../lib/offlineStorage';
import type { AdRow, AreaRow, CategoryRow } from '../types/database';
import type { BusinessPublicView } from '../types/directory';
import { AppShell } from '../components/layout/AppShell';
import { AdBanner } from '../components/directory/AdBanner';
import { BusinessCard } from '../components/directory/BusinessCard';
import { Button } from '../components/ui/Button';
import { BusinessCardSkeleton, EmptyState } from '../components/ui/Feedback';
import { Container } from '../components/ui/Surface';

export function CategoryDetail() {
  const realtimeRefreshKey = useRealtimeRefreshKey(["businesses","categories","areas","ads"]);
  const { slug = '' } = useParams();
  const { lang, urduHints } = useI18n();
  const [category, setCategory] = useState<CategoryRow | null>(null);
  const [subcategories, setSubcategories] = useState<CategoryRow[]>([]);
  const [metaLoaded, setMetaLoaded] = useState(false);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [selectedArea, setSelectedArea] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [businesses, setBusinesses] = useState<BusinessPublicView[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [ads, setAds] = useState<AdRow[]>([]);
  const [favorites, setFavorites] = useState<string[]>(() => getFavorites());
  const [loading, setLoading] = useState(true);
  const [metaError, setMetaError] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [cachedMetadata, setCachedMetadata] = useState(false);
  const [cachedListings, setCachedListings] = useState(false);
  const [metaRetryKey, setMetaRetryKey] = useState(0);
  const [searchRetryKey, setSearchRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setPage(1);
    setSelectedArea('');
    setQuery('');
    setMetaLoaded(false);
    setMetaError(false);
    setCachedMetadata(false);

    const applyCategory = (cats: CategoryRow[], ar: AreaRow[]) => {
      const found = cats.find((c) => c.slug === slug) ?? null;
      setCategory(found);
      setSubcategories(found ? cats.filter((c) => c.parent_id === found.id) : []);
      setAreas(ar);
      if (found) {
        const categoryTitle = found.slug === 'computer-it-training-institute'
          ? 'Computer & IT Training'
          : found.name_en;
        updatePageSeo({
          title: `${categoryTitle} in Sadiqabad`,
          description: `Find ${found.name_en} in Sadiqabad. Browse local business profiles, locations and contact details on Hello Sadiqabad.`,
          canonicalPath: `/category/${found.slug}`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://hellosadiqabad.com/' },
              { '@type': 'ListItem', position: 2, name: 'Categories', item: 'https://hellosadiqabad.com/categories' },
              { '@type': 'ListItem', position: 3, name: found.name_en, item: 'https://hellosadiqabad.com/category/' + found.slug },
            ],
          },
        });
      }
      return found;
    };

    void (async () => {
      let hasCachedCategory = false;
      const cached = await fetchCachedPublicTaxonomy().catch(() => null);
      if (!active) return;
      if (cached) {
        const cachedCategory = applyCategory(cached.categories, cached.areas);
        if (cachedCategory) {
          hasCachedCategory = true;
          setMetaLoaded(true);
          setCachedMetadata(true);
        }
      }

      try {
        const [cats, ar, catAds] = await Promise.all([
          fetchAllCategories(),
          fetchAllAreas(),
          fetchActiveAds('category_banner'),
        ]);
        if (!active) return;
        const found = applyCategory(cats, ar);
        setAds(catAds);
        setMetaLoaded(true);
        setCachedMetadata(typeof navigator !== 'undefined' && !navigator.onLine);
        if (typeof navigator === 'undefined' || navigator.onLine) {
          void persistFreshPublicTaxonomy(cats, ar).catch(() => undefined);
        }
        if (!found && !hasCachedCategory) setCategory(null);
      } catch {
        if (!active) return;
        if (!hasCachedCategory) {
          setMetaError(true);
          setMetaLoaded(true);
        } else {
          setCachedMetadata(true);
        }
      }
    })();

    return () => { active = false; };
  }, [slug, metaRetryKey, realtimeRefreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    setCachedListings(false);
    const filters = {
      category: slug,
      area: selectedArea,
      open: openOnly,
      q: debouncedQuery,
    };

    void (async () => {
      let hasCachedResults = false;
      const cached = await searchCachedPublicBusinesses(filters, { page, limit: 20 }).catch(() => null);
      if (controller.signal.aborted) return;
      if (cached) {
        hasCachedResults = true;
        setBusinesses((previous) => page === 1
          ? cached.items
          : [...previous, ...cached.items.filter((item) => !previous.some((existing) => existing.id === item.id))]);
        setTotal(cached.total);
        setCachedListings(true);
        setLoading(false);
      }

      try {
        const fresh = await searchBusinesses(filters, { page, limit: 20, signal: controller.signal });
        if (controller.signal.aborted) return;
        setBusinesses((previous) => page === 1
          ? fresh.items
          : [...previous, ...fresh.items.filter((item) => !previous.some((existing) => existing.id === item.id))]);
        setTotal(fresh.total);
        setCachedListings(typeof navigator !== 'undefined' && !navigator.onLine);
      } catch (error) {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return;
        if (!hasCachedResults) {
          setLoadError(true);
          if (page === 1) setBusinesses([]);
        } else {
          setCachedListings(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [slug, selectedArea, openOnly, debouncedQuery, page, searchRetryKey, realtimeRefreshKey]);

  const isMedical = /health|hospital|clinic|pharmac|doctor|medical/i.test(slug);

  if (metaError) {
    return (
      <AppShell>
        <Container className="py-10">
          <EmptyState
            title="Couldn't load category details"
            description="Please check your connection and try again."
            action={<Button onClick={() => setMetaRetryKey((value) => value + 1)}>Retry</Button>}
          />
        </Container>
      </AppShell>
    );
  }

  if (metaLoaded && !category) {
    return (
      <AppShell>
        <Container className="py-10">
          <EmptyState
            title="Category not found"
            description="This business category does not exist in Sadiqabad directory."
            action={
              <Link
                to="/categories"
                className="px-4 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold"
              >
                Browse All Categories
              </Link>
            }
          />
        </Container>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Container className="py-6 space-y-5">
        {(cachedMetadata || cachedListings) && (
          <div role="status" className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
            {lang === 'ur'
              ? 'محفوظ شدہ عوامی ڈائریکٹری دکھائی جا رہی ہے؛ تازہ سرور معلومات دستیاب نہ ہوں تو ڈیٹا پرانا ہو سکتا ہے۔'
              : 'Showing saved public directory data. It may be out of date until the latest server copy is available.'}
          </div>
        )}
        <div className="space-y-2.5">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-on-surface-variant">
            <Link to="/" className="hover:text-primary font-semibold">
              {lang === 'ur' ? 'ہوم' : 'Home'}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
            <Link to="/categories" className="hover:text-primary font-semibold inline-flex items-center gap-1">
              <ArrowLeft className="w-3 h-3 rtl:rotate-180" /> {lang === 'ur' ? 'شعبہ جات' : 'Categories'}
            </Link>
            <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
            <span className="font-bold text-on-surface truncate">
              {category ? bilingualText(lang, category.name_en, category.name_ur) : slug}
            </span>
          </nav>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-on-surface">
                {category ? bilingualText(lang, category.name_en, category.name_ur) : slug}
              </h1>
              {category && lang === 'en' && urduHints && (
                <p className="font-urdu text-base text-primary" dir="rtl">
                  {category.name_ur}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={selectedArea}
                onChange={(e) => {
                  setPage(1);
                  setSelectedArea(e.target.value);
                }}
                aria-label="Filter by area"
                className="h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-xs font-semibold"
              >
                <option value="">{lang === 'ur' ? 'صادق آباد کے تمام علاقے' : 'All Sadiqabad Areas'}</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.slug}>
                    {bilingualText(lang, a.name_en, a.name_ur)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setOpenOnly((o) => !o);
                }}
                className={`h-10 px-3.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  openOnly
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-container-lowest text-on-surface border-outline-variant/60'
                }`}
              >
                {lang === 'ur' ? 'ابھی کھلا ہے' : 'Open Now'}
              </button>
            </div>
          </div>

          <div className="flex items-center bg-surface-container-lowest rounded-2xl border border-outline-variant/60 px-3 min-h-[48px] shadow-xs">
            <Search className="w-5 h-5 text-outline shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setPage(1);
                setQuery(e.target.value);
              }}
              placeholder={
                lang === 'ur'
                  ? 'دکان، کاروبار، فون نمبر، علاقہ یا کوئی لفظ تلاش کریں...'
                  : 'Search shop, business, phone, area or keyword...'
              }
              aria-label={
                lang === 'ur'
                  ? `${category?.name_ur ?? 'اس شعبے'} میں کاروبار تلاش کریں`
                  : `Search businesses in ${category?.name_en ?? slug}`
              }
              autoComplete="off"
              className="flex-1 bg-transparent border-0 outline-none px-2.5 text-sm text-on-surface min-w-0"
            />
            {query && (
              <button
                type="button"
                aria-label={lang === 'ur' ? 'تلاش صاف کریں' : 'Clear category search'}
                onClick={() => {
                  setPage(1);
                  setQuery('');
                }}
                className="p-1 text-outline hover:text-on-surface cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {subcategories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
              {subcategories.map((sub) => (
                <Link
                  key={sub.id}
                  to={`/category/${sub.slug}`}
                  className="px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/40 text-xs font-semibold text-on-surface hover:border-primary/50 shrink-0"
                >
                  {bilingualText(lang, sub.name_en, sub.name_ur)}
                </Link>
              ))}
            </div>
          )}
        </div>

        {isMedical && (
          <div className="rounded-2xl bg-[#ba1a1a]/10 border border-[#ba1a1a]/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-semibold text-on-surface">
              {lang === 'ur' ? (
                <>صادق آباد میں میڈیکل ایمرجنسی؟ ریسکیو 1122 اور ایدھی 115 24/7 دستیاب ہیں۔</>
              ) : (
                <>
                  Medical Emergency in Sadiqabad? Rescue <strong className="text-error">1122</strong> &amp; Edhi <strong className="text-error">115</strong> are available 24/7.
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <a
                href="tel:1122"
                className="px-3 py-1.5 rounded-xl bg-[#ba1a1a] text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <PhoneCall className="w-3.5 h-3.5" /> {lang === 'ur' ? '1122 پر کال کریں' : 'Call 1122'}
              </a>
              <Link to="/emergency" className="text-xs font-bold text-primary hover:underline">
                {lang === 'ur' ? 'تمام ہیلپ لائنز ←' : 'All Helplines →'}
              </Link>
            </div>
          </div>
        )}

        {ads[0] && <AdBanner ad={ads[0]} />}

        {loadError && (
          <EmptyState
            title="Couldn't load listings"
            description="Your previous results are kept when possible. Please try again."
            action={<Button onClick={() => setSearchRetryKey((value) => value + 1)}>Retry</Button>}
          />
        )}

        {loading && page === 1 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <BusinessCardSkeleton key={i} />
            ))}
          </div>
        ) : businesses.length === 0 ? (
          <EmptyState
            title={
              query.trim()
                ? (lang === 'ur' ? 'آپ کی تلاش سے کوئی کاروبار نہیں ملا' : 'No businesses matched your search')
                : (lang === 'ur' ? 'اس شعبے میں ابھی کوئی کاروبار موجود نہیں' : 'No listings in this category yet')
            }
            description={
              query.trim()
                ? (lang === 'ur'
                    ? 'کاروبار کا نام، فون نمبر، علاقہ یا دوسرا لفظ آزما کر دوبارہ تلاش کریں۔'
                    : 'Try another business name, phone number, area or keyword.')
                : (lang === 'ur'
                    ? 'اس شعبے کی کوئی دکان یا کلینک شامل کرنے کے لیے مفت رجسٹریشن استعمال کریں۔'
                    : 'Know a trusted shop or clinic in this sector? Add it to the Sadiqabad directory.')
            }
          />
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {businesses.map((biz) => (
                <BusinessCard
                  key={biz.id}
                  business={biz}
                  isSaved={favorites.includes(biz.id)}
                  onToggleSave={(id) => setFavorites(toggleFavoriteId(id))}
                />
              ))}
            </div>
            {businesses.length < total && (
              <div className="flex justify-center">
                <Button variant="outline" onClick={() => setPage((p) => p + 1)}>
                  {lang === 'ur'
                    ? `مزید دیکھیں (${total - businesses.length} باقی)`
                    : `Load More (${total - businesses.length} remaining)`}
                </Button>
              </div>
            )}
          </div>
        )}
      </Container>
    </AppShell>
  );
}
