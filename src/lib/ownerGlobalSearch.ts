import { getSupabaseClient } from './supabase';

export type OwnerGlobalSearchType = 'order' | 'customer' | 'product' | 'expense';

export interface OwnerGlobalSearchResult {
  id: string;
  type: OwnerGlobalSearchType;
  title: string;
  subtitle: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function normalizeOwnerGlobalSearchResults(value: unknown): OwnerGlobalSearchResult[] {
  if (!Array.isArray(value)) throw new Error('Global search response was invalid.');
  const allowedTypes = new Set<OwnerGlobalSearchType>(['order', 'customer', 'product', 'expense']);
  return value.slice(0, 20).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    if (
      typeof row.id !== 'string' || !UUID_PATTERN.test(row.id) ||
      typeof row.type !== 'string' || !allowedTypes.has(row.type as OwnerGlobalSearchType) ||
      typeof row.title !== 'string' || !row.title.trim() || row.title.length > 180 ||
      typeof row.subtitle !== 'string' || row.subtitle.length > 100
    ) return [];
    return [{
      id: row.id,
      type: row.type as OwnerGlobalSearchType,
      title: row.title,
      subtitle: row.subtitle,
    }];
  });
}

export function buildOwnerGlobalSearchDestination(type: OwnerGlobalSearchType, query: string): string {
  const routes: Record<OwnerGlobalSearchType, string> = {
    order: '/owner/orders',
    customer: '/owner/customers',
    product: '/owner/products',
    expense: '/owner/expenses',
  };
  const safeQuery = query.trim().slice(0, 80);
  return safeQuery.length >= 2 ? `${routes[type]}?search=${encodeURIComponent(safeQuery)}` : routes[type];
}

export async function fetchOwnerGlobalSearch(businessId: string, query: string): Promise<OwnerGlobalSearchResult[]> {
  if (!UUID_PATTERN.test(businessId)) throw new Error('Select a valid business.');
  const safeQuery = query.trim();
  if (safeQuery.length < 2) return [];
  if (safeQuery.length > 80) throw new Error('Search query is too long.');
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Global search requires an internet connection. Private Owner data is not stored offline.');
  }
  const client = getSupabaseClient();
  if (!client) throw new Error('A signed-in Owner connection is required.');
  const { data, error } = await client.rpc('owner_global_search', {
    p_business_id: businessId,
    p_query: safeQuery,
  });
  if (error) throw new Error(error.message || 'Global search could not be completed.');
  return normalizeOwnerGlobalSearchResults(data);
}
