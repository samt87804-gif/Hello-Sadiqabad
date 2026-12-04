export function getActiveProductLimit(
  plan: { limits?: { products?: number } | null } | null | undefined
): number {
  const value = plan?.limits?.products;
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
