import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidPkMobile } from './phone';

test('Pakistani mobile validator accepts local and international formats', () => {
  assert.equal(isValidPkMobile('0328-3212342'), true);
  assert.equal(isValidPkMobile('+92 328 3212342'), true);
  assert.equal(isValidPkMobile('0092-328-3212342'), true);
});

test('Pakistani mobile validator rejects landlines, short codes and malformed values', () => {
  assert.equal(isValidPkMobile('068-5700000'), false);
  assert.equal(isValidPkMobile('1122'), false);
  assert.equal(isValidPkMobile('0300-123456'), false);
  assert.equal(isValidPkMobile('not-a-number'), false);
  assert.equal(isValidPkMobile(''), false);
});
