import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const apiSource = readFileSync(new URL('./api.ts', import.meta.url), 'utf8');

test('Admin business queries pin embedded relations to their exact foreign keys', () => {
  assert.ok(apiSource.includes('categories:categories!businesses_category_id_fkey('));
  assert.ok(apiSource.includes('areas:areas!businesses_area_id_fkey('));
  assert.ok(apiSource.includes('plans:plans!businesses_plan_code_fkey('));
  assert.ok(!apiSource.includes('categories(id,name_en,name_ur,slug),areas(id,name_en,name_ur,slug)'));
  assert.ok(!apiSource.includes('categories(*), areas(*), plans(*)'));
});
