import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyOwnerStoreSettings,
  normalizePakistaniStorePhone,
  validateOwnerStoreSettings,
} from './storeSettings';

test('default store settings disable all payment methods and COD', () => {
  const settings = createEmptyOwnerStoreSettings('123e4567-e89b-42d3-a456-426614174000');
  assert.equal(settings.cod_enabled, false);
  assert.equal(settings.payment_methods.some((method) => method.enabled), false);
  assert.equal(validateOwnerStoreSettings(settings), null);
});

test('Pakistani store payment mobile numbers normalize to +92 format', () => {
  assert.equal(normalizePakistaniStorePhone('0300 1234567'), '+923001234567');
  assert.equal(normalizePakistaniStorePhone('3001234567'), '+923001234567');
  assert.equal(normalizePakistaniStorePhone('+92 300 1234567'), '+923001234567');
  assert.equal(normalizePakistaniStorePhone('021 1234567'), null);
});

test('enabled bank transfer requires holder, bank and account number; IBAN is optional but validated', () => {
  const settings = createEmptyOwnerStoreSettings('123e4567-e89b-42d3-a456-426614174000');
  const bank = settings.payment_methods.find((method) => method.method === 'bank_transfer')!;
  bank.enabled = true;
  bank.account_title = 'Test Account';
  bank.bank_name = 'Test Bank';
  bank.account_number = '12345-67890';
  assert.equal(validateOwnerStoreSettings(settings), null);
  bank.iban = 'INVALID';
  assert.match(validateOwnerStoreSettings(settings) ?? '', /IBAN/);
});

test('enabled JazzCash and Easypaisa require valid Pakistani mobile numbers', () => {
  const settings = createEmptyOwnerStoreSettings('123e4567-e89b-42d3-a456-426614174000');
  for (const method of settings.payment_methods.filter((item) => item.method !== 'bank_transfer')) {
    method.enabled = true;
    method.account_title = 'Test Account';
    method.mobile_number = '03001234567';
  }
  assert.equal(validateOwnerStoreSettings(settings), null);
  settings.payment_methods[1].mobile_number = '0211234567';
  assert.match(validateOwnerStoreSettings(settings) ?? '', /Pakistani mobile/);
});

test('COD requires at least one unique delivery area and non-negative amounts', () => {
  const settings = createEmptyOwnerStoreSettings('123e4567-e89b-42d3-a456-426614174000');
  settings.cod_enabled = true;
  assert.match(validateOwnerStoreSettings(settings) ?? '', /delivery area/);
  settings.delivery_area_ids = ['123e4567-e89b-42d3-a456-426614174001'];
  assert.equal(validateOwnerStoreSettings(settings), null);
  settings.delivery_area_ids.push(settings.delivery_area_ids[0]);
  assert.match(validateOwnerStoreSettings(settings) ?? '', /Duplicate/);
  settings.delivery_area_ids = ['123e4567-e89b-42d3-a456-426614174001'];
  settings.cod_delivery_fee_pkr = -1;
  assert.match(validateOwnerStoreSettings(settings) ?? '', /non-negative/);
});

test('invalid business ID and incomplete method matrix are rejected', () => {
  const settings = createEmptyOwnerStoreSettings('not-a-uuid');
  assert.match(validateOwnerStoreSettings(settings) ?? '', /business/);
  settings.business_id = '123e4567-e89b-42d3-a456-426614174000';
  settings.payment_methods.pop();
  assert.match(validateOwnerStoreSettings(settings) ?? '', /exactly once/);
});
