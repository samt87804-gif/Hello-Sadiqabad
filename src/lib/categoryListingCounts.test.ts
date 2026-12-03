import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCategoryListingCounts } from './categoryListingCounts';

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
