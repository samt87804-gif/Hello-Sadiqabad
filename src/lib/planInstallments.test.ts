import test from 'node:test';
import assert from 'node:assert/strict';
import { splitMonthlyInstallmentAmounts } from './planInstallments';

test('splits the remaining balance equally and assigns rounding remainder to the final installment', () => {
  assert.deepEqual(splitMonthlyInstallmentAmounts(1000, 3), [333.33, 333.33, 333.34]);
  assert.deepEqual(splitMonthlyInstallmentAmounts(100.01, 3), [33.33, 33.33, 33.35]);
});

test('keeps all installment values in whole paisa and preserves the exact balance', () => {
  for (const [balance, count] of [[4500, 12], [999.99, 7], [1, 2]] as const) {
    const amounts = splitMonthlyInstallmentAmounts(balance, count);
    assert.equal(amounts.length, count);
    assert.equal(amounts.reduce((sum, amount) => sum + Math.round(amount * 100), 0), Math.round(balance * 100));
    assert.ok(amounts.every((amount) => Number.isFinite(amount) && amount > 0));
  }
});

test('rejects invalid balances, counts and splits that would create zero-value installments', () => {
  assert.throws(() => splitMonthlyInstallmentAmounts(0, 2));
  assert.throws(() => splitMonthlyInstallmentAmounts(-1, 2));
  assert.throws(() => splitMonthlyInstallmentAmounts(100, 1));
  assert.throws(() => splitMonthlyInstallmentAmounts(100, 13));
  assert.throws(() => splitMonthlyInstallmentAmounts(0.01, 2));
});
