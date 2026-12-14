import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Building2, MapPin, Search, ShieldCheck, Store } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card, Container } from '../components/ui/Surface';
import { ClaimBusinessModal } from '../components/directory/ActionModals';
import { getSupabaseClient } from '../lib/supabase';
import { bilingualText } from '../lib/format';
import { useI18n } from '../lib/i18n';
import type { BusinessPublicView } from '../types/directory';

type ClaimableBusiness = Pick<BusinessPublicView, 'id' | 'name_en' | 'name_ur'> & {
  slug: string;
  categoryLabel: string | null;
  areaLabel: string | null;
};

export function OwnerRegistration() {
  const { lang } = useI18n();
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<ClaimableBusiness[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [selectedBusiness, setSelectedBusiness] = useState<ClaimableBusiness | null>(null);

  useEffect(() => {
    const term = search.trim().replace(/[%_,().\\]/g, ' ').replace(/\s+/g, ' ').trim();
    if (term.length < 2) {
      setResults([]);
      setSearchError('');
      setSearching(false);
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setResults([]);
      setSearchError(lang === 'ur'
        ? 'کاروبار تلاش کرنے کے لیے انٹرنیٹ سے منسلک ہوں۔'
        : 'Connect to the internet to search businesses.');
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError('');
      try {
        const searchColumn = (column: 'name_en' | 'name_ur') => client
          .from('businesses')
          .select('id,name_en,name_ur,slug,category_id,area_id')
          .eq('status', 'published')
          .is('owner_id', null)
          .ilike(column, `%${term}%`)
          .order('name_en')
          .limit(10)
          .abortSignal(controller.signal);

        const [englishResult, urduResult] = await Promise.all([
          searchColumn('name_en'),
          searchColumn('name_ur'),
        ]);
        if (englishResult.error) throw englishResult.error;
        if (urduResult.error) throw urduResult.error;

        const uniqueRows = new Map<string, {
          id: string; name_en: string; name_ur: string | null; slug: string;
          category_id: string; area_id: string | null;
        }>();
        for (const row of [...(englishResult.data ?? []), ...(urduResult.data ?? [])]) {
          uniqueRows.set(row.id, row);
        }
        const rows = [...uniqueRows.values()];
        const categoryIds = [...new Set(rows.map((row) => row.category_id).filter(Boolean))];
        const areaIds = [...new Set(rows.map((row) => row.area_id).filter((id): id is string => Boolean(id)))];
        const [categories, areas] = await Promise.all([
          categoryIds.length
            ? client.from('categories').select('id,name_en,name_ur').in('id', categoryIds).abortSignal(controller.signal)
            : Promise.resolve({ data: [], error: null }),
          areaIds.length
            ? client.from('areas').select('id,name_en,name_ur').in('id', areaIds).abortSignal(controller.signal)
            : Promise.resolve({ data: [], error: null }),
        ]);
        if (categories.error) throw categories.error;
        if (areas.error) throw areas.error;
        if (controller.signal.aborted) return;

        const categoryNames = new Map((categories.data ?? []).map((item) => [
          item.id, bilingualText(lang, item.name_en, item.name_ur),
        ]));
        const areaNames = new Map((areas.data ?? []).map((item) => [
          item.id, bilingualText(lang, item.name_en, item.name_ur),
        ]));
        setResults(rows.map((row) => ({
          id: row.id,
          name_en: row.name_en,
          name_ur: row.name_ur,
          slug: row.slug,
          categoryLabel: categoryNames.get(row.category_id) ?? null,
          areaLabel: row.area_id ? areaNames.get(row.area_id) ?? null : null,
        })));
      } catch (error) {
        if (!controller.signal.aborted) {
          setResults([]);
          setSearchError(error instanceof Error
            ? error.message
            : (lang === 'ur' ? 'کاروبار تلاش نہیں ہو سکے۔ دوبارہ کوشش کریں۔' : 'Could not search businesses. Please try again.'));
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search, lang]);

  const selectedTitle = selectedBusiness
    ? bilingualText(lang, selectedBusiness.name_en, selectedBusiness.name_ur)
    : '';

  return (
    <AppShell hideBottomNav>
      <Container size="sm" className="py-8 sm:py-12 max-w-[620px]">
        <Link to="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-on-surface-variant mb-5">
          <ArrowLeft className="w-4 h-4" /> {lang === 'ur' ? 'لاگ اِن پر واپس جائیں' : 'Back to Login'}
        </Link>
        <Card className="p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary-fixed/40 text-primary flex items-center justify-center">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-on-surface">
                {lang === 'ur' ? 'اونر پورٹل اکاؤنٹ کی درخواست' : 'Request an Owner Portal Account'}
              </h1>
              <p className="text-xs text-on-surface-variant">Hello Sadiqabad · Sadiqabad, Pakistan</p>
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-low p-3 flex gap-2 text-xs text-on-surface-variant">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
            <span>
              {lang === 'ur'
                ? 'اپنی دکان تلاش کر کے منتخب کریں۔ پھر وہی محفوظ رجسٹریشن فارم مکمل کریں جو Claim Business میں استعمال ہوتا ہے۔ منظوری سے پہلے اکاؤنٹ غیر فعال رہے گا۔'
                : 'Find and select your shop, then complete the same secure registration form used by Claim Business. Your account remains inactive until Admin approval.'}
            </span>
          </div>

          <div className="space-y-2">
            <label htmlFor="owner-business-search" className="block text-sm font-bold text-on-surface">
              {lang === 'ur' ? 'اپنا کاروبار منتخب کریں' : 'Select Business'}
              <span className="text-error ms-1">*</span>
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-outline absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="owner-business-search"
                type="search"
                autoComplete="off"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={lang === 'ur' ? 'دکان کا نام لکھیں...' : 'Search by business name...'}
                className="w-full h-12 ps-10 pe-4 rounded-xl bg-surface-container-low text-on-surface text-sm border border-outline-variant/40 focus:border-primary focus:bg-surface-container-lowest focus:outline-none transition-colors"
              />
            </div>
            <p className="text-[11px] text-on-surface-variant">
              {lang === 'ur'
                ? 'انگریزی یا اردو نام کے کم از کم 2 حروف لکھیں۔ صرف شائع شدہ اور غیر منسلک کاروبار دکھائے جائیں گے۔'
                : 'Type at least 2 characters in English or Urdu. Only published businesses without an Owner account are shown.'}
            </p>
          </div>

          {searching && (
            <p role="status" className="text-sm text-on-surface-variant">
              {lang === 'ur' ? 'کاروبار تلاش ہو رہے ہیں...' : 'Searching businesses...'}
            </p>
          )}
          {searchError && (
            <p role="alert" className="rounded-xl bg-error-container/30 p-3 text-sm text-error">{searchError}</p>
          )}
          {!searching && !searchError && search.trim().length >= 2 && results.length === 0 && (
            <div className="rounded-xl bg-surface-container-low p-4 space-y-2">
              <p className="text-sm font-semibold text-on-surface">
                {lang === 'ur' ? 'کوئی دستیاب کاروبار نہیں ملا۔' : 'No available business matched your search.'}
              </p>
              <p className="text-xs text-on-surface-variant">
                {lang === 'ur'
                  ? 'اگر آپ کی دکان فہرست میں نہیں ہے تو پہلے نئی دکان شامل کروائیں۔'
                  : 'If your shop is not listed yet, submit it through Add Business first.'}
              </p>
              <Link to="/add-business" className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline">
                {lang === 'ur' ? 'نیا کاروبار شامل کریں' : 'Add a new business'}
              </Link>
            </div>
          )}

          {results.length > 0 && (
            <div className="space-y-2" aria-label={lang === 'ur' ? 'تلاش کے نتائج' : 'Business search results'}>
              {results.map((business) => (
                <button
                  key={business.id}
                  type="button"
                  onClick={() => setSelectedBusiness(business)}
                  className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-3 text-start hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
                >
                  <span className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-on-surface">
                        {bilingualText(lang, business.name_en, business.name_ur)}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-on-surface-variant">
                        {business.categoryLabel && <span>{business.categoryLabel}</span>}
                        {business.areaLabel && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {business.areaLabel}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="text-xs font-bold text-primary shrink-0">
                      {lang === 'ur' ? 'منتخب کریں' : 'Select'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="border-t border-outline-variant/30 pt-4">
            <p className="text-xs text-on-surface-variant">
              {lang === 'ur' ? 'کاروبار پہلے سے کسی اونر کے ساتھ منسلک ہے؟' : 'Is this business already linked to an Owner?'}
              {' '}
              <Link to="/add-business" className="font-bold text-primary hover:underline">
                {lang === 'ur' ? 'نیا کاروبار شامل کریں' : 'Use Add Business'}
              </Link>
            </p>
          </div>
        </Card>
      </Container>

      {selectedBusiness && (
        <ClaimBusinessModal
          open
          business={selectedBusiness}
          onClose={() => setSelectedBusiness(null)}
        />
      )}
    </AppShell>
  );
}
