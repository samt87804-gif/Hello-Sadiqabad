import assert from 'node:assert/strict';
import test from 'node:test';
import type { CategoryRow } from '../types/database';
import { buildCategoryListingCounts, buildCategoryTreeWithCounts } from './categoryListingCounts';

function makeCategory(id: string, slug: string, parent_id: string | null, sort_order: number, name_en: string): CategoryRow {
  return {
    id, slug, parent_id, sort_order, name_en, name_ur: name_en,
    icon: 'grid', color: '#000000', synonyms: [], is_active: true,
    created_at: '', updated_at: '',
  };
}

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
    makeCategory('shops-id', 'shops', null, 1, 'Shops'),
    makeCategory('food-id', 'food', 'shops-id', 2, 'Food'),
    makeCategory('services-id', 'services', null, 3, 'Services'),
  ], [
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
