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

test('cancellation timeline displays the recorded cancellation reason', () => {
  assert.deepEqual(getStoreOrderHistoryPresentation(event({ action: 'owner.store_order_fulfillment_updated', from_status: 'pending', to_status: 'cancelled', cancellation_reason: 'Customer changed their mind' })), {
    title: 'Order cancelled', detail: 'Pending → Cancelled · Customer changed their mind',
  });
});

test('failed delivery attempt timeline identifies customer unavailable and attempt number', () => {
  assert.deepEqual(getStoreOrderHistoryPresentation(event({ action: 'owner.store_order_delivery_attempt_failed', delivery_outcome: 'customer_unavailable', delivery_reason: 'No response at delivery address', attempt_number: 2 })), {
    title: 'Attempt 2 · Customer unavailable', detail: 'No response at delivery address',
  });
});

\ntest('order acceptance and rejection display their separate decision reasons', () => {
  assert.deepEqual(getStoreOrderHistoryPresentation(event({
    action: 'owner.store_order_fulfillment_updated', from_status: 'pending', to_status: 'accepted',
    decision_reason: 'Items are available',
  })), { title: 'Order accepted', detail: 'Pending → Accepted · Items are available' });
  assert.deepEqual(getStoreOrderHistoryPresentation(event({
    action: 'owner.store_order_fulfillment_updated', from_status: 'pending', to_status: 'rejected',
    decision_reason: 'Item is out of stock',
  })), { title: 'Order rejected', detail: 'Pending → Rejected · Item is out of stock' });
});
