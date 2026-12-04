import test from 'node:test';
import assert from 'node:assert/strict';
import { canOwnerRecordCodCashReceived, getOwnerAllowedFulfillmentTransitions, type StoreOrderSummary } from './storeOrders';

const base: StoreOrderSummary = {
  order_id: '123e4567-e89b-42d3-a456-426614174000', order_number: 'HS-TEST',
  business_id: '123e4567-e89b-42d3-a456-426614174001', business_name: 'Test Store',
  customer_name: 'Test Customer', phone: '+923001234567', items_subtotal_pkr: 1000,
  delivery_fee_pkr: 0, total_pkr: 1000, payment_method: 'bank_transfer',
  payment_status: 'awaiting_proof', fulfillment_status: 'pending', item_count: 1,
  created_at: '2026-12-05T00:00:00.000Z',
};

test('manual-payment orders can be accepted but cannot progress to fulfilment before verification', () => {
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions(base), ['accepted', 'cancelled']);
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, fulfillment_status: 'accepted' }), ['cancelled']);
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, payment_status: 'verified', fulfillment_status: 'accepted' }), ['processing', 'cancelled']);
});
test('orders with submitted, verified or received payment cannot be cancelled from Owner UI', () => {
  for (const payment_status of ['pending_verification', 'verified', 'cash_received'] as const) {
    assert.equal(getOwnerAllowedFulfillmentTransitions({ ...base, payment_status }).includes('cancelled'), false);
  }
});
test('COD may move through fulfilment and cash can only be recorded after completion', () => {
  const cod = { ...base, payment_method: 'cod', payment_status: 'cash_due' as const };
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions(cod), ['accepted', 'cancelled']);
  assert.equal(canOwnerRecordCodCashReceived(cod), false);
  assert.equal(canOwnerRecordCodCashReceived({ ...cod, fulfillment_status: 'completed' }), true);
});
test('completed and cancelled orders have no further fulfilment transitions', () => {
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, fulfillment_status: 'completed' }), []);
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, fulfillment_status: 'cancelled' }), []);
});
