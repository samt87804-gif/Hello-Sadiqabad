import type { CategoryRow } from '../types/database';

export interface CategoryListingSource {
  category_id: string | null;
  tags?: string[] | null;
}

/**
 * Counts each published listing once per primary/tag category slug.
 * Tags are restricted to slug-shaped values, matching the legacy directory
 * count behavior. A primary category duplicated in tags is counted once.
 */
export function buildCategoryListingCounts(
  categories: readonly Pick<CategoryRow, 'id' | 'slug'>[],
  businesses: readonly CategoryListingSource[],
): Map<string, number> {
  const slugById = new Map(categories.map((category) => [category.id, category.slug]));
  const counts = new Map<string, number>();

  for (const business of businesses) {
    const primarySlug = business.category_id ? slugById.get(business.category_id) : undefined;
    const categorySlugs = new Set([
      primarySlug,
      ...(business.tags ?? []).filter((tag) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tag)),
    ].filter((slug): slug is string => Boolean(slug)));

    for (const slug of categorySlugs) {
      counts.set(slug, (counts.get(slug) ?? 0) + 1);
    }
  }

  return counts;
}
