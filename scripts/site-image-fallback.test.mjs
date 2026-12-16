import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('News listing covers use the shared image fallback', () => {
  const source = read('src/pages/News.tsx');
  assert.match(source, /<ImageWithFallback src=\{item\.cover_image_url\}/);
  assert.doesNotMatch(source, /<img[^>]*src=\{item\.cover_image_url\}/);
});

test('Admin Government Jobs poster preview uses the shared fallback and preserves contain fit', () => {
  const source = read('src/components/admin/GovernmentJobsManager.tsx');
  assert.match(source, /<ImageWithFallback src=\{form\.image_url\}[^>]*fit="contain"/);
  assert.doesNotMatch(source, /<img[^>]*src=\{form\.image_url\}/);
});

test('Admin SDK Jobs private poster preview uses the shared fallback and preserves contain fit', () => {
  const source = read('src/components/admin/SdkJobsManager.tsx');
  assert.match(source, /<ImageWithFallback src=\{posterPreviewUrl\}[^>]*fit="contain"/);
  assert.doesNotMatch(source, /<img[^>]*src=\{posterPreviewUrl\}/);
});

test('shared image fallback supports both cover and contain display modes', () => {
  const source = read('src/components/ui/ImageWithFallback.tsx');
  assert.match(source, /fit\?: 'cover' \| 'contain'/);
  assert.match(source, /fit = 'cover'/);
  assert.match(source, /'object-' \+ fit/);
});
