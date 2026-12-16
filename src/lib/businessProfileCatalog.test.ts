import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBusinessProductPrice, formatOfferDiscountLabel } from './businessProfileCatalog';

test('public product price uses active variant prices and shows an accurate range', () => {
  const label = formatBusinessProductPrice({
    price: 1000,
    variants: [
      { id: 'small', name_en: 'Small', price_override: 800, is_active: true },
      { id: 'large', name_en: 'Large', price_override: 1200, is_active: true },
      { id: 'old', name_en: 'Old', price_override: 500, is_active: false },
    ],
  }, 'en');
  assert.ok(label?.includes('800'));
  assert.ok(label?.includes('1,200'));
  assert.ok(label?.startsWith('Price range:'));
});

test('public product price falls back to base price and omits unknown or invalid prices', () => {
  assert.ok(formatBusinessProductPrice({ price: 750, variants: [] }, 'en')?.includes('750'));
  assert.equal(formatBusinessProductPrice({ price: null, variants: [] }, 'en'), null);
  assert.equal(formatBusinessProductPrice({ price: -1, variants: [] }, 'en'), null);
  assert.equal(formatBusinessProductPrice({ price: 500, variants: [{ name_en: 'Unavailable', price_override: 10, is_active: false }] }, 'en')?.includes('500'), true);
});

test('offer discount labels accept only supported positive discount values', () => {
  assert.equal(formatOfferDiscountLabel({ discount_type: 'percentage', discount_value: 15 }, 'en'), '15% off');
  assert.equal(formatOfferDiscountLabel({ discount_type: 'percentage', discount_value: 101 }, 'en'), null);
  assert.equal(formatOfferDiscountLabel({ discount_type: 'percentage', discount_value: 0 }, 'en'), null);
  assert.equal(formatOfferDiscountLabel({ discount_type: 'none', discount_value: null }, 'en'), null);
  assert.ok(formatOfferDiscountLabel({ discount_type: 'fixed_amount', discount_value: 250 }, 'en')?.includes('250'));
});
