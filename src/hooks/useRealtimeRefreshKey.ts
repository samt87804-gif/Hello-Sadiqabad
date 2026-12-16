import { useEffect, useState } from 'react';
import type { RealtimeDataChangeDetail } from '../lib/realtimeDataSyncConfig';

/**
 * Re-runs a mounted, read-oriented view after relevant server changes.
 * Multiple row events from one approval/import are coalesced into one refresh.
 */
export function useRealtimeRefreshKey(tables: readonly string[], enabled = true): number {
  const [refreshKey, setRefreshKey] = useState(0);
  const tableKey = [...new Set(tables)].sort().join('|');

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;
    const watchedTables = new Set(tableKey.split('|').filter(Boolean));
    let timer: number | undefined;

    const onDatabaseChange = (event: Event) => {
      const detail = (event as CustomEvent<RealtimeDataChangeDetail>).detail;
      if (!detail || (detail.table !== '*' && !watchedTables.has(detail.table))) return;
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = undefined;
        setRefreshKey((current) => current + 1);
      }, 180);
    };

    window.addEventListener('hs:database-change', onDatabaseChange);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('hs:database-change', onDatabaseChange);
    };
  }, [tableKey, enabled]);

  return refreshKey;
}
