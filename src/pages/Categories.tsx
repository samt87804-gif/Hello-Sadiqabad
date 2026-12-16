import React, { useEffect, useState } from 'react';
import { useRealtimeRefreshKey } from '../hooks/useRealtimeRefreshKey';
import { Link } from 'react-router-dom';
import { ChevronRight, Search, X } from 'lucide-react';
import { fetchAllAreas, fetchCachedCategoriesWithCounts, fetchCategoriesWithCounts, fetchPublicSiteSettings, persistFreshPublicTaxonomy } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { bilingualText } from '../lib/format';
import { updatePageSeo } from '../lib/seo';
import type { CategoryWithChildren } from '../types/directory';
import { AppShell } from '../components/layout/AppShell';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback';
import { Card, Container, SectionHeading } from '../components/ui/Surface';
import { ImageWithFallback } from '../components/ui/ImageWithFallback';
import { EMPTY_DIRECTORY_IMAGE_URLS, type DirectoryImageUrls } from '../lib/siteSettings';
import { getOfflineImageDisplayUrl } from '../lib/offlineImages';

export function Categories() {
  const realtimeRefreshKey = useRealtimeRefreshKey(["categories","businesses","site_settings"]);
  const { lang, urduHints } = useI18n();
  const [categories, setCategories] = useState<CategoryWithChildren[]>([]);
  const [directoryImageUrls, setDirectoryImageUrls] = useState<DirectoryImageUrls>(EMPTY_DIRECTORY_IMAGE_URLS);
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [usingCachedSnapshot, setUsingCachedSnapshot] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    updatePageSeo({
      title: 'Shops, Doctors & Services in Sadiqabad — Hello Sadiqabad',
      description: 'Browse Sadiqabad business categories including shops, doctors, clinics, restaurants, pharmacies and local services.',
      canonicalPath: '/categories',
    });
    let active = true;
    setLoading(true);
    setLoadError(false);
    setUsingCachedSnapshot(false);

    void (async () => {
      let hasCachedCategories = false;
      try {
        const cached = await fetchCachedCategoriesWithCounts();
        if (!active) return;
        if (cached) {
          hasCachedCategories = true;
          setCategories(cached.items);
          setDirectoryImageUrls(cached.directoryImageUrls || EMPTY_DIRECTORY_IMAGE_URLS);
          setUsingCachedSnapshot(true);
          setLoading(false);
        }
      } catch {
        // A damaged/unavailable local cache must not prevent the live request.
      }

      try {
        const [items, settings, areas] = await Promise.all([
          fetchCategoriesWithCounts(),
          fetchPublicSiteSettings(),
          fetchAllAreas(),
        ]);
        if (!active) return;
        setCategories(items);
        setDirectoryImageUrls(settings.directory_image_urls || EMPTY_DIRECTORY_IMAGE_URLS);
        const offline = typeof navigator !== 'undefined' && !navigator.onLine;
        setUsingCachedSnapshot(offline);
        if (!offline) {
          const allCategories = items.flatMap((parent) => [parent, ...parent.children]);
          void persistFreshPublicTaxonomy(allCategories, areas).catch(() => undefined);
        }
      } catch {
        if (!active) return;
        if (!hasCachedCategories) setLoadError(true);
        else setUsingCachedSnapshot(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [realtimeRefreshKey, retryKey]);

  const q = filterText.trim().toLowerCase();
  const filtered = q
    ? categories.filter(
        (cat) =>
          cat.name_en.toLowerCase().includes(q) ||
          cat.name_ur.toLowerCase().includes(q) ||
          cat.children.some(
            (ch) => ch.name_en.toLowerCase().includes(q) || ch.name_ur.toLowerCase().includes(q)
          )
      )
    : categories;

  return (
    <AppShell>
      <Container className="py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <SectionHeading
            headingLevel="h1"
            title={lang === 'ur' ? 'تمام کاروباری شعبہ جات' : 'All Directory Categories'}
            titleUr="تمام کاروباری شعبہ جات"
            subtitle={
              lang === 'ur'
                ? 'صادق آباد کی تصدیق شدہ دکانیں اور سروسز دیکھنے کے لیے شعبہ منتخب کریں'
                : 'Select a sector to view verified shops, clinics, and providers in Sadiqabad'
            }
          />
          <div className="flex items-center bg-surface-container-lowest rounded-xl border border-outline-variant/60 px-3 h-10 w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-outline shrink-0" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={lang === 'ur' ? 'شعبہ تلاش کریں...' : 'Filter categories...'}
              aria-label="Filter categories"
              className="flex-1 bg-transparent border-0 outline-none px-2 text-xs text-on-surface"
            />
            {filterText && (
              <button
                type="button"
                aria-label="Clear category filter"
                onClick={() => setFilterText('')}
                className="text-outline hover:text-on-surface cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {usingCachedSnapshot && (
          <div role="status" className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
            {lang === 'ur'
              ? 'محفوظ شدہ عوامی شعبہ جات دکھائے جا رہے ہیں؛ سرور سے تازہ معلومات ملنے تک ڈیٹا پرانا ہو سکتا ہے۔'
              : 'Showing saved public categories. They may be out of date until the latest server copy is available.'}
          </div>
        )}

        <p className="max-w-3xl text-sm leading-7 text-on-surface-variant">Browse business categories to find local shops, clinics, schools, restaurants and service providers in Sadiqabad. Open a category to view available listings, review public business details and contact a provider using the options shown on each profile. Listing information can change, so confirm important details directly with the business.</p>

        {loading && categories.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-label="Loading categories">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="rounded-2xl border border-outline-variant/30 p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-20 h-20 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-7 w-full" />
              </div>
            ))}
          </div>
        ) : loadError && categories.length === 0 ? (
          <ErrorState
            title={lang === 'ur' ? 'شعبہ جات لوڈ نہیں ہو سکے' : 'Could not load categories'}
            description={
              lang === 'ur'
                ? 'انٹرنیٹ کنکشن چیک کریں اور دوبارہ کوشش کریں۔'
                : 'Please check your connection and try again.'
            }
            onRetry={() => setRetryKey((current) => current + 1)}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={lang === 'ur' ? 'کوئی متعلقہ شعبہ نہیں ملا' : 'No matching categories'}
            description={
              lang === 'ur'
                ? 'کوئی دوسرا لفظ آزمائیں یا فلٹر صاف کریں۔'
                : 'Try a different keyword or clear the category filter.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((cat) => (
              <Card key={cat.id} className="hs-card-motion p-0 gap-0 overflow-hidden">
                <Link
                  to={`/category/${cat.slug}`}
                  className="min-h-[116px] flex items-stretch group"
                >
                  <div
                    className="w-[30%] min-w-[92px] sm:min-w-[112px] bg-primary-fixed/70 flex items-center justify-center shrink-0"
                    style={{ color: cat.color }}
                  >
                    {directoryImageUrls.categories[cat.slug] ? (
                      <ImageWithFallback src={getOfflineImageDisplayUrl(directoryImageUrls.categories[cat.slug], window.location.origin)} alt={`${cat.name_en} category`} className="w-full h-full" fallbackIcon={<CategoryIcon name={cat.icon} categoryKey={cat.slug} categoryLabel={cat.name_en} className="w-16 h-16 sm:w-[4.5rem] sm:h-[4.5rem]" />} />
                    ) : (
                      <CategoryIcon name={cat.icon} categoryKey={cat.slug} categoryLabel={cat.name_en} className="w-16 h-16 sm:w-[4.5rem] sm:h-[4.5rem]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 p-3 sm:p-4 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm sm:text-base font-bold text-on-surface group-hover:text-primary transition-colors line-clamp-2">
                        {bilingualText(lang, cat.name_en, cat.name_ur)}
                      </h2>
                      {lang === 'en' && urduHints && (
                        <p className="font-urdu text-xs text-outline mt-1" dir="rtl">
                          {cat.name_ur}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-outline group-hover:text-primary shrink-0 rtl:rotate-180" />
                    <div className="shrink-0 min-w-[3.5rem] text-right">
                      <p className="text-xl sm:text-2xl font-extrabold leading-none text-primary tabular-nums">
                        {cat.listing_count ?? 0}
                      </p>
                      <p className="text-[10px] sm:text-xs font-bold text-on-surface-variant mt-1 whitespace-nowrap">
                        {lang === 'ur' ? 'کاروبار' : 'listings'}
                      </p>
                    </div>
                  </div>
                </Link>
                {cat.children.length > 0 && (
                  <div className="px-3 pb-3 pt-2 border-t border-outline-variant/25 flex flex-wrap gap-2">
                    {cat.children.map((ch) => (
                      <Link
                        key={ch.id}
                        to={`/category/${ch.slug}`}
                        className="px-2.5 py-1 rounded-lg bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface-variant inline-flex items-center gap-1"
                      >
                        <span>{bilingualText(lang, ch.name_en, ch.name_ur)}</span>
                        <ChevronRight className="w-3 h-3 rtl:rotate-180" />
                      </Link>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </Container>
    </AppShell>
  );
}
