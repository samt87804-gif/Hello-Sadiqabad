import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Search, ShoppingBag, Users, WalletCards, X, type LucideIcon } from 'lucide-react';
import {
  buildOwnerGlobalSearchDestination,
  fetchOwnerGlobalSearch,
  type OwnerGlobalSearchResult,
  type OwnerGlobalSearchType,
} from '../../lib/ownerGlobalSearch';

const resultIcons: Record<OwnerGlobalSearchType, LucideIcon> = {
  order: ShoppingBag,
  customer: Users,
  product: Package,
  expense: WalletCards,
};

export function OwnerGlobalSearch({ businessId }: { businessId: string }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OwnerGlobalSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const requestSequence = useRef(0);

  useEffect(() => {
    const requestId = ++requestSequence.current;
    setResults([]);
    setError('');
    const safeQuery = query.trim();
    if (!businessId || safeQuery.length < 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(() => {
      void fetchOwnerGlobalSearch(businessId, safeQuery)
        .then((rows) => {
          if (requestId === requestSequence.current) setResults(rows);
        })
        .catch((reason) => {
          if (requestId === requestSequence.current) {
            setResults([]);
            setError(reason instanceof Error ? reason.message : 'Global search could not be completed.');
          }
        })
        .finally(() => {
          if (requestId === requestSequence.current) setLoading(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      if (requestId === requestSequence.current) requestSequence.current += 1;
    };
  }, [businessId, query]);

  const chooseResult = (result: OwnerGlobalSearchResult) => {
    navigate(buildOwnerGlobalSearchDestination(result.type, query));
    setOpen(false);
  };

  const showResults = open && query.trim().length >= 2;

  return (
    <section className="relative z-20" aria-label="Owner global search">
      <label className="relative block">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          maxLength={80}
          autoComplete="off"
          aria-label="Search this business"
          aria-expanded={showResults}
          aria-controls="owner-global-search-results"
          placeholder="Search orders, customers, products, expenses…"
          className="w-full min-h-11 rounded-xl border border-outline-variant bg-surface-container-lowest ps-9 pe-10 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
        />
        {query && (
          <button type="button" onClick={() => { setQuery(''); setResults([]); setOpen(false); }}
            aria-label="Clear global search"
            className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container-low">
            <X className="h-4 w-4" />
          </button>
        )}
      </label>
      {showResults && (
        <div id="owner-global-search-results" role="region" aria-label="Global search results"
          className="absolute start-0 end-0 top-full mt-2 max-h-80 overflow-y-auto rounded-2xl border border-outline-variant bg-surface-container-lowest p-2 shadow-xl">
          {loading ? <p className="px-3 py-4 text-sm text-on-surface-variant">Searching this business…</p>
            : error ? <p role="alert" className="px-3 py-4 text-sm text-error">{error}</p>
            : results.length === 0 ? <p className="px-3 py-4 text-sm text-on-surface-variant">No matching records found for this business.</p>
            : <div className="space-y-1">{results.map((result) => {
              const Icon = resultIcons[result.type];
              return (
                <button key={`${result.type}-${result.id}`} type="button"
                  onClick={() => chooseResult(result)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start hover:bg-surface-container-low focus:bg-surface-container-low focus:outline-none">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-on-surface">{result.title}</span>
                    <span className="block text-xs text-on-surface-variant">{result.subtitle}</span>
                  </span>
                </button>
              );
            })}</div>}
          <p className="px-3 pb-2 pt-1 text-[10px] text-on-surface-variant">Results are limited to your selected business and current plan access.</p>
        </div>
      )}
    </section>
  );
}
