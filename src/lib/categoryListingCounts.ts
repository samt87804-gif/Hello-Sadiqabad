import type { CategoryRow } from '../types/database';
import type { CategoryWithChildren } from '../types/directory';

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

/**
 * Builds the public category tree and listing counts from a verified list of
 * published business rows. Shared by live reads and the saved offline snapshot
 * so cached and online category cards use identical counting rules.
 */
export function buildCategoryTreeWithCounts(
  categories: readonly CategoryRow[],
  businesses: readonly CategoryListingSource[],
): CategoryWithChildren[] {
  const counts = buildCategoryListingCounts(categories, businesses);
  return categories
    .filter((category) => !category.parent_id)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((parent) => {
      const children = categories
        .filter((category) => category.parent_id === parent.id)
        .sort((a, b) => a.sort_order - b.sort_order);
      return {
        ...parent,
        children,
        listing_count: (counts.get(parent.slug) ?? 0) +
          children.reduce((sum, child) => sum + (counts.get(child.slug) ?? 0), 0),
      };
    });
}
