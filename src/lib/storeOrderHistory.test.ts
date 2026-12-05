import assert from 'node:assert/strict';
import test from 'node:test';
import { getStoreOrderHistoryActor, getStoreOrderHistoryPresentation } from './storeOrderHistory';
import type { StoreOrderHistoryEvent } from './storeOrders';

const event = (overrides: Partial<StoreOrderHistoryEvent> = {}): StoreOrderHistoryEvent => ({
  event_id: 'event-1', action: 'guest.store_order_created', created_at: '2026-12-06T10:00:00.000Z', ...overrides,
});

test('order creation and proof submission have clear timeline labels', () => {
  assert.equal(getStoreOrderHistoryPresentation(event()).title, 'Order placed');
  assert.equal(getStoreOrderHistoryPresentation(event({ action: 'guest.store_payment_proof_submitted' })).title, 'Payment proof submitted');
});

test('payment rejection displays the persisted reason and never fabricates one', () => {
  assert.equal(getStoreOrderHistoryPresentation(event({ action: 'owner.store_payment_proof_reject', rejection_reason: 'Transaction reference did not match.' })).detail, 'Transaction reference did not match.');
  assert.equal(getStoreOrderHistoryPresentation(event({ action: 'owner.store_payment_proof_reject' })).detail, 'Rejection reason was not recorded.');
});

test('fulfilment transitions display both previous and next stages', () => {
  assert.deepEqual(getStoreOrderHistoryPresentation(event({
    action: 'owner.store_order_fulfillment_updated', from_status: 'processing', to_status: 'ready',
  })), { title: 'Order status updated', detail: 'Processing → Ready' });
});

test('unknown actor attribution stays explicitly unknown', () => {
  assert.equal(getStoreOrderHistoryActor(event({ actor_label: null })), 'Unknown actor');
  assert.equal(getStoreOrderHistoryActor(event({ actor_label: 'Owner' })), 'Owner');
});
