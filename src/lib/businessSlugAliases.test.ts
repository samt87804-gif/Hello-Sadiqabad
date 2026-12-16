import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBusinessSlugAliasMap, findLegacyBusinessDatabaseId, resolveBusinessBySlug, VERIFIED_LEGACY_BUSINESS_SLUGS } from './businessSlugAliases';

const published = [
  { id: 'business-1', slug: 'old-cafe-abc' },
  { id: 'business-2', slug: 'old-clinic-def' },
];

test('maps a historical snapshot slug to its current published business slug', () => {
  const aliases = buildBusinessSlugAliasMap([{ slug: 'old-cafe', databaseId: 'business-1' }], published);
  assert.equal(aliases.get('old-cafe'), 'old-cafe-abc');
  assert.equal(resolveBusinessBySlug(published, 'old-cafe', aliases)?.id, 'business-1');
});

test('does not resolve aliases without a currently published database row', () => {
  const aliases = buildBusinessSlugAliasMap([{ slug: 'hidden-business', databaseId: 'not-published' }], published);
  assert.equal(aliases.has('hidden-business'), false);
  assert.equal(resolveBusinessBySlug(published, 'hidden-business', aliases), null);
});

test('ignores ambiguous legacy slugs that point to multiple published businesses', () => {
  const aliases = buildBusinessSlugAliasMap([
    { slug: 'shared-old-slug', databaseId: 'business-1' },
    { slug: 'shared-old-slug', databaseId: 'business-2' },
  ], published);
  assert.equal(aliases.has('shared-old-slug'), false);
});

test('current canonical slug takes precedence over a conflicting historical alias', () => {
  const businesses = [{ id: 'canonical-owner', slug: 'shared-slug' }, { id: 'legacy-target', slug: 'new-slug' }];
  assert.equal(resolveBusinessBySlug(businesses, 'shared-slug', new Map([['shared-slug', 'new-slug']]))?.id, 'canonical-owner');
});

test('does not return an alias target absent from the published collection', () => {
  assert.equal(resolveBusinessBySlug(published, 'old-slug', new Map([['old-slug', 'removed-slug']])), null);
});


test('resolves the verified Inspire legacy URL only to its currently published business ID', () => {
  const liveBusiness = [{ id: '0d14d4af-6434-4b3c-aec3-3de0bb669a51', slug: 'the-inspire-business-academy-sadiqabad-1h0' }];
  const aliases = buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, liveBusiness);
  assert.equal(aliases.get('the-inspire-business-academy-sadiqabad-4x0'), 'the-inspire-business-academy-sadiqabad-1h0');
  assert.equal(resolveBusinessBySlug(liveBusiness, 'the-inspire-business-academy-sadiqabad-4x0', aliases)?.id, liveBusiness[0].id);
  assert.equal(buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, []).has('the-inspire-business-academy-sadiqabad-4x0'), false);
});


test('resolves the verified Bakhtawar legacy URL only to its currently published business ID', () => {
  const liveBusiness = [{ id: 'b880b4ec-8196-4c96-81a0-ddd9f61efd9d', slug: 'bakhtawar-memorial-hospital-gn7' }];
  const aliases = buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, liveBusiness);
  assert.equal(aliases.get('bakhtawar-memorial-hospital-hkl'), 'bakhtawar-memorial-hospital-gn7');
  assert.equal(resolveBusinessBySlug(liveBusiness, 'bakhtawar-memorial-hospital-hkl', aliases)?.id, liveBusiness[0].id);
  assert.equal(buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, []).has('bakhtawar-memorial-hospital-hkl'), false);
});

test('returns a stable database ID for a unique legacy slug without loading the directory', () => {
  assert.equal(
    findLegacyBusinessDatabaseId(VERIFIED_LEGACY_BUSINESS_SLUGS, 'the-inspire-business-academy-sadiqabad-4x0'),
    '0d14d4af-6434-4b3c-aec3-3de0bb669a51',
  );
});

test('does not resolve an ambiguous or unknown legacy slug to a database ID', () => {
  const records = [
    { slug: 'shared-old-slug', databaseId: 'business-1' },
    { slug: 'shared-old-slug', databaseId: 'business-2' },
    { slug: 'missing-id', databaseId: null },
  ];
  assert.equal(findLegacyBusinessDatabaseId(records, 'shared-old-slug'), null);
  assert.equal(findLegacyBusinessDatabaseId(records, 'missing-id'), null);
  assert.equal(findLegacyBusinessDatabaseId(records, 'not-found'), null);
});

test('maps the two malformed published business slugs only to their verified stable IDs', () => {
  const liveBusinesses = [
    { id: '481327d9-8077-41a7-ba78-53b83eccf0d0', slug: 'parvez-mobile-shop-sadiqabad-main-fja' },
    { id: '7b05dec9-21ad-462c-a000-11d37791f8a4', slug: 'faisal-mobile-shop-khalid-bazar-rvi' },
    { id: '229e8440-2ec0-480f-a9a8-c5809ca147a7', slug: 'faisal-mobile-ywt' },
  ];
  const aliases = buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, liveBusinesses);
  assert.equal(findLegacyBusinessDatabaseId(VERIFIED_LEGACY_BUSINESS_SLUGS, '-fja'), '481327d9-8077-41a7-ba78-53b83eccf0d0');
  assert.equal(findLegacyBusinessDatabaseId(VERIFIED_LEGACY_BUSINESS_SLUGS, '-rvi'), '7b05dec9-21ad-462c-a000-11d37791f8a4');
  assert.equal(aliases.get('-fja'), 'parvez-mobile-shop-sadiqabad-main-fja');
  assert.equal(aliases.get('-rvi'), 'faisal-mobile-shop-khalid-bazar-rvi');
  assert.equal(resolveBusinessBySlug(liveBusinesses, '-fja', aliases)?.id, '481327d9-8077-41a7-ba78-53b83eccf0d0');
  assert.equal(resolveBusinessBySlug(liveBusinesses, '-rvi', aliases)?.id, '7b05dec9-21ad-462c-a000-11d37791f8a4');
  assert.equal(aliases.get('faisal-mobile-ywt'), undefined);
});
