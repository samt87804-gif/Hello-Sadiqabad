import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/lib/permissions.tsx', import.meta.url), 'utf8');

test('unverified portal guard offers fresh login and preserves the requested route', () => {
  assert.match(source, /Portal Access Needs Verification/);
  assert.match(source, /session or account access could not be verified/i);
  assert.match(source, /const loginPath = .*location\.pathname.*location\.search/s);
  assert.match(source, /await signOut\(\);\s*navigate\(loginPath, \{ replace: true \}\)/);
  assert.match(source, /Login Again \/ دوبارہ لاگ اِن کریں/);
});

test('role mismatch guard also provides a fresh-login recovery action', () => {
  assert.match(source, /if \(!role \|\| !roles\.includes\(role\)\)/);
  assert.ok((source.match(/handleLoginAgain\(\)/g) ?? []).length >= 2);
});
