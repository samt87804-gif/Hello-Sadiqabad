import test from 'node:test';
import assert from 'node:assert/strict';
import { getSdkJobDescriptionEnValidationError } from './sdkJobDescriptionValidation';

test('rejects a 19-character English job description', () => {
  assert.notEqual(getSdkJobDescriptionEnValidationError('a'.repeat(19)), null);
});

test('accepts a 20-character English job description', () => {
  assert.equal(getSdkJobDescriptionEnValidationError('a'.repeat(20)), null);
});

test('counts trimmed characters, matching the submitted payload', () => {
  assert.notEqual(getSdkJobDescriptionEnValidationError('  ' + 'a'.repeat(19) + '  '), null);
  assert.equal(getSdkJobDescriptionEnValidationError('  ' + 'a'.repeat(20) + '  '), null);
});
