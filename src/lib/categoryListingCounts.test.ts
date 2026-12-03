import assert from 'node:assert/strict';
import test from 'node:test';
import type { CategoryRow } from '../types/database';
import { buildCategoryListingCounts, buildCategoryTreeWithCounts } from './categoryListingCounts';

const categories = [
  { id: 'shops-id', slug: 'shops' },
  { id: 'food-id', slug: 'food' },
  { id: 'services-id', slug: 'services' },
] as const;

test('counts each published listing once in its primary category and valid tag categories', () => {
  const counts = buildCategoryListingCounts(categories, [
    { category_id: 'shops-id', tags: ['shops', 'food', 'home-services'] },
    { category_id: 'food-id', tags: ['food', 'shops'] },
    { category_id: 'services-id', tags: ['invalid tag', 'UPPERCASE', 'home-services'] },
  ]);

  assert.equal(counts.get('shops'), 2);
  assert.equal(counts.get('food'), 2);
  assert.equal(counts.get('services'), 1);
  assert.equal(counts.get('home-services'), 2);
});

test('ignores unknown primary category IDs and malformed tag values', () => {
  const counts = buildCategoryListingCounts(categories, [
    { category_id: 'unknown-id', tags: ['not a slug', '', 'valid-tag'] },
    { category_id: null, tags: null },
  ]);

  assert.equal(counts.get('valid-tag'), 1);
  assert.equal(counts.has('not a slug'), false);
  assert.equal(counts.has(''), false);
});

test('builds parent and child category cards with counts from cached public rows', () => {
  const tree = buildCategoryTreeWithCounts([
    { id: 'shops-id', slug: 'shops', parent_id: null, sort_order: 1, name_en: 'Shops' },
    { id: 'food-id', slug: 'food', parent_id: 'shops-id', sort_order: 2, name_en: 'Food' },
    { id: 'services-id', slug: 'services', parent_id: null, sort_order: 3, name_en: 'Services' },
  ] as CategoryRow[], [
    { category_id: 'food-id', tags: ['food'] },
    { category_id: 'shops-id', tags: ['services'] },
    { category_id: 'services-id', tags: [] },
  ]);

  assert.equal(tree.length, 2);
  assert.equal(tree[0].slug, 'shops');
  assert.equal(tree[0].listing_count, 2);
  assert.equal(tree[0].children.length, 1);
  assert.equal(tree[0].children[0].slug, 'food');
  assert.equal(tree[1].slug, 'services');
  assert.equal(tree[1].listing_count, 2);
});
