import React from 'react';
import type { BusinessPublicView } from '../../types/directory';

export function OwnerBusinessContext({
  businesses, selectedBusinessId, onSelect, loading = false,
}: {
  businesses: BusinessPublicView[];
  selectedBusinessId: string;
  onSelect: (businessId: string) => void;
  loading?: boolean;
}) {
  if (loading) return (
    <section aria-label="Selected business context" className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-3 sm:p-4">
      <p className="text-xs text-on-surface-variant">Aap ke business details load ho rahi hain…</p>
    </section>
  );
  const business = businesses.find((item) => item.id === selectedBusinessId);
  if (!business) return null;
  const status = business.status.replaceAll('_', ' ');
  const plan = (business.plan_code || 'free').toUpperCase();
  return (
    <section aria-label="Selected business context" className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-3 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-primary">Active business</p>
          <p className="mt-1 truncate text-sm font-extrabold text-on-surface">{business.name_en}</p>
          <p className="mt-1 text-xs text-on-surface-variant">{business.category?.name_en || 'Business'} · {business.area?.name_en || 'Sadiqabad'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <span className="rounded-full bg-surface-container-low px-2.5 py-1 text-[10px] font-bold capitalize text-on-surface-variant">{status}</span>
          <span className="rounded-full bg-surface-container-low px-2.5 py-1 text-[10px] font-bold text-on-surface-variant">{plan} plan</span>
          {businesses.length > 1 ? (
            <label className="min-w-0 flex-1 sm:flex-none">
              <span className="sr-only">Switch active business</span>
              <select value={selectedBusinessId} onChange={(event) => onSelect(event.target.value)} aria-label="Switch active business" className="min-h-10 w-full max-w-full rounded-xl border border-outline-variant bg-surface px-3 text-xs font-bold text-on-surface sm:min-w-48">
                {businesses.map((item) => <option key={item.id} value={item.id}>{item.name_en}</option>)}
              </select>
            </label>
          ) : <span className="text-[10px] font-semibold text-on-surface-variant">Single business</span>}
        </div>
      </div>
    </section>
  );
}
