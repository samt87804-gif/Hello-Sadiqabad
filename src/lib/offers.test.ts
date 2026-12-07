import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getOfferDiscountLabel } from './offers';

test('percentage offers display a bounded percentage discount', () => {
  assert.equal(getOfferDiscountLabel({ discount_type: 'percentage', discount_value: 15 }), '15% OFF');
  assert.equal(getOfferDiscountLabel({ discount_type: 'percentage', discount_value: 120 }), null);
});

test('fixed discounts display PKR and no-discount offers stay unlabelled', () => {
  assert.equal(getOfferDiscountLabel({ discount_type: 'fixed_amount', discount_value: 500 }), 'Rs. 500 OFF');
  assert.equal(getOfferDiscountLabel({ discount_type: 'none', discount_value: null }), null);
});

test('discount labels support Urdu presentation', () => {
  assert.equal(getOfferDiscountLabel({ discount_type: 'percentage', discount_value: 10 }, 'ur'), '10% رعایت');
});
