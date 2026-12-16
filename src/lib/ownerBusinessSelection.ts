export interface OwnerBusinessIdentity { id: string; }

/** Resolve one Owner-selected business consistently across portal modules. */
export function resolveOwnerBusinessSelection<T extends OwnerBusinessIdentity>(
  businesses: readonly T[],
  routeBusinessId?: string | null,
  currentBusinessId?: string | null,
  persistedBusinessId?: string | null
): string {
  const validIds = new Set(businesses.map((business) => business.id));
  return [routeBusinessId, currentBusinessId, persistedBusinessId]
    .find((candidate): candidate is string => Boolean(candidate && validIds.has(candidate)))
    ?? businesses[0]?.id
    ?? '';
}

export function ownerBusinessSelectionStorageKey(userId: string): string {
  return `hs_owner_active_business_${userId}`;
}
