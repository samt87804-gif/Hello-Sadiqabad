export function getActiveProductLimit(
  plan: { code?: string | null; limits?: { products?: number } | null } | null | undefined
): number {
  if (plan?.code !== 'premium') return 0;
  const value = plan.limits?.products;
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
