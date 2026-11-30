import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/pages/SdkJobs.tsx', import.meta.url), 'utf8');

test('public SDK Jobs posters render a safe fallback when the URL is missing or the image fails', () => {
  assert.match(source, /function SdkJobPoster\(/);
  assert.match(source, /if \(!src \|\| failedSrc === src\)/);
  assert.match(source, /onError=\{\(\) => setFailedSrc\(src\)\}/);
  assert.match(source, /aria-label=\{alt \+ ' unavailable'\}/);
});

test('both SDK Jobs listing cards and detail pages use the protected poster component', () => {
  assert.match(source, /<SdkJobPoster src=\{job\.image_url\}/);
  assert.match(source, /<SdkJobPoster src=\{item\.image_url\}/);
  assert.doesNotMatch(source, /<img[^>]+src=\{(?:job|item)\.image_url\}/);
});
