import test from 'node:test';
import assert from 'node:assert/strict';
import { canOwnerRecordCodCashReceived, fetchPrivateStoreProofObjectUrl, getOwnerAllowedFulfillmentTransitions, validateStoreOrderDispatchItems, validateStoreOrderDateRange, validateStoreOrderAmountRange, validateStoreOrderInternalNote, validateStoreOrderCancellationReason, validateStoreOrderDecisionReason, validateStoreOrderDeliveryFailure, getStoreOrderDateRangePreset, normalizeStoreOrderKpis, normalizeStoreOrderDuplicateResult, validateStoreOrderBulkUpdate, type StoreOrderSummary, type StorePaymentProofPreview } from './storeOrders';

const base: StoreOrderSummary = {
  order_id: '123e4567-e89b-42d3-a456-426614174000', order_number: 'HS-TEST',
  business_id: '123e4567-e89b-42d3-a456-426614174001', business_name: 'Test Store',
  customer_name: 'Test Customer', phone: '+923001234567', items_subtotal_pkr: 1000,
  delivery_fee_pkr: 0, total_pkr: 1000, payment_method: 'bank_transfer',
  payment_status: 'awaiting_proof', fulfillment_status: 'pending', item_count: 1,
  created_at: '2026-12-05T00:00:00.000Z',
};

test('manual-payment orders can be accepted but cannot progress to fulfilment before verification', () => {
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions(base), ['accepted', 'rejected', 'cancelled']);
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, fulfillment_status: 'accepted' }), ['cancelled']);
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, payment_status: 'verified', fulfillment_status: 'accepted' }), ['processing']);
});
test('orders with submitted, verified or received payment cannot be cancelled from Owner UI', () => {
  for (const payment_status of ['pending_verification', 'verified', 'cash_received'] as const) {
    const allowed = getOwnerAllowedFulfillmentTransitions({ ...base, payment_status });
    assert.equal(allowed.includes('cancelled'), false);
    assert.equal(allowed.includes('rejected'), false);
  }
});
test('COD may move through fulfilment and cash can only be recorded after completion', () => {
  const cod = { ...base, payment_method: 'cod', payment_status: 'cash_due' as const };
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions(cod), ['accepted', 'rejected', 'cancelled']);
  assert.equal(canOwnerRecordCodCashReceived(cod), false);
  assert.equal(canOwnerRecordCodCashReceived({ ...cod, fulfillment_status: 'completed' }), true);
});
test('completed and cancelled orders have no further fulfilment transitions', () => {
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, fulfillment_status: 'completed' }), []);
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, fulfillment_status: 'cancelled' }), []);
  assert.deepEqual(getOwnerAllowedFulfillmentTransitions({ ...base, fulfillment_status: 'rejected' }), []);
});


test('private store payment proof preview uses POST with its single-use capability', async () => {
  const originalFetch = globalThis.fetch;
  const imageBytes = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 1, 2, 3]);
  let requestUrl = '';
  let requestMethod = '';
  let requestCapability = '';
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requestUrl = String(input);
    requestMethod = init?.method ?? 'GET';
    requestCapability = new Headers(init?.headers).get('X-Media-Capability') ?? '';
    return new Response(imageBytes, { status: 200, headers: { 'Content-Type': 'image/webp' } });
  }) as typeof fetch;
  const preview: StorePaymentProofPreview = {
    preview_url: 'https://hellosadiqabad.com/api/media/private',
    capability: 'single-use-private-read-capability',
    evidence: { order_id: base.order_id, evidence_id: '123e4567-e89b-42d3-a456-426614174002', size_bytes: imageBytes.length },
  };
  try {
    const url = await fetchPrivateStoreProofObjectUrl(preview);
    assert.equal(requestUrl, preview.preview_url);
    assert.equal(requestMethod, 'POST');
    assert.equal(requestCapability, preview.capability);
    assert.match(url, /^blob:/);
    URL.revokeObjectURL(url);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('private store payment proof preview rejects non-success responses', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('Not allowed', { status: 405 })) as typeof fetch;
  const preview: StorePaymentProofPreview = {
    preview_url: 'https://hellosadiqabad.com/api/media/private',
    capability: 'single-use-private-read-capability',
    evidence: { order_id: base.order_id, evidence_id: '123e4567-e89b-42d3-a456-426614174002', size_bytes: 58 },
  };
  try {
    await assert.rejects(
      fetchPrivateStoreProofObjectUrl(preview),
      /Private payment screenshot could not be opened/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('Owner order date filters accept valid inclusive calendar dates', () => {
  assert.doesNotThrow(() => validateStoreOrderDateRange('2026-12-01', '2026-12-07'));
  assert.doesNotThrow(() => validateStoreOrderDateRange(undefined, '2026-12-07'));
  assert.doesNotThrow(() => validateStoreOrderDateRange('2026-12-01', undefined));
});

test('Owner order date filters reject invalid dates and reversed ranges', () => {
  assert.throws(() => validateStoreOrderDateRange('2026-02-30', undefined), /valid order dates/);
  assert.throws(() => validateStoreOrderDateRange(undefined, '07-12-2026'), /valid order dates/);
  assert.throws(() => validateStoreOrderDateRange('2026-12-08', '2026-12-07'), /Start date cannot be after end date/);
});


test('Owner quick date presets use Pakistan calendar dates, including UTC day rollover', () => {
  const now = new Date('2026-12-07T20:00:00.000Z'); // 8 December, 01:00 PKT
  assert.deepEqual(getStoreOrderDateRangePreset('today', now), {
    fromDate: '2026-12-08', toDate: '2026-12-08',
  });
  assert.deepEqual(getStoreOrderDateRangePreset('yesterday', now), {
    fromDate: '2026-12-07', toDate: '2026-12-07',
  });
  assert.deepEqual(getStoreOrderDateRangePreset('last7Days', now), {
    fromDate: '2026-12-02', toDate: '2026-12-08',
  });
  assert.deepEqual(getStoreOrderDateRangePreset('last30Days', now), {
    fromDate: '2026-11-09', toDate: '2026-12-08',
  });
});


test('Store Orders KPI response accepts only complete non-negative integer aggregates', () => {
  assert.deepEqual(normalizeStoreOrderKpis({
    total_orders: 12, new_orders: 2, processing_orders: 3, ready_to_ship_orders: 1,
    out_for_delivery_orders: 1, delivered_orders: 3, cancelled_orders: 2, rejected_orders: 1,
    payment_pending_orders: 4, payment_rejected_orders: 1, cash_due_orders: 2,
  }), {
    totalOrders: 12, newOrders: 2, processingOrders: 3, readyToShipOrders: 1,
    outForDeliveryOrders: 1, deliveredOrders: 3, cancelledOrders: 2, rejectedOrders: 1,
    paymentPendingOrders: 4, paymentRejectedOrders: 1, cashDueOrders: 2,
  });
  assert.throws(() => normalizeStoreOrderKpis({ total_orders: -1 }), /response was invalid/);
  assert.throws(() => normalizeStoreOrderKpis({ total_orders: 1.5 }), /response was invalid/);
  assert.throws(() => normalizeStoreOrderKpis(null), /response was invalid/);
});


test('Owner Store Orders amount filters validate decimal bounds and ordering', () => {
  assert.doesNotThrow(() => validateStoreOrderAmountRange('0', '12500.50'));
  assert.doesNotThrow(() => validateStoreOrderAmountRange(undefined, '500'));
  assert.throws(() => validateStoreOrderAmountRange('-1', undefined), /valid order amount/);
  assert.throws(() => validateStoreOrderAmountRange('1.999', undefined), /valid order amount/);
  assert.throws(() => validateStoreOrderAmountRange('1000', '999'), /Minimum amount cannot exceed maximum amount/);
});


test('Owner internal order notes are trimmed and constrained to 3–1000 characters', () => {
  assert.equal(validateStoreOrderInternalNote('  Call customer before dispatch  '), 'Call customer before dispatch');
  assert.throws(() => validateStoreOrderInternalNote('  '), /3 se 1000 characters/);
  assert.throws(() => validateStoreOrderInternalNote('ab'), /3 se 1000 characters/);
  assert.throws(() => validateStoreOrderInternalNote('x'.repeat(1001)), /3 se 1000 characters/);
});

test('cancellation requires a trimmed 3–500 character reason', () => {
  assert.equal(validateStoreOrderCancellationReason('  Customer requested cancellation  '), 'Customer requested cancellation');
  assert.throws(() => validateStoreOrderCancellationReason('  '), /3 se 500 characters/);
  assert.throws(() => validateStoreOrderCancellationReason('ab'), /3 se 500 characters/);
  assert.throws(() => validateStoreOrderCancellationReason('x'.repeat(501)), /3 se 500 characters/);
});

test('failed delivery attempt validates the outcome and a 3–500 character note', () => {
  assert.equal(validateStoreOrderDeliveryFailure('customer_unavailable', 'Customer did not answer the call'), 'Customer did not answer the call');
  assert.throws(() => validateStoreOrderDeliveryFailure('unknown' as never, 'Some reason'), /valid delivery attempt outcome/);
  assert.throws(() => validateStoreOrderDeliveryFailure('address_issue', '  '), /3 se 500 characters/);
  assert.throws(() => validateStoreOrderDeliveryFailure('other', 'x'.repeat(501)), /3 se 500 characters/);
});


test('accept and reject decisions require a trimmed 3–500 character reason', () => {
  assert.equal(validateStoreOrderDecisionReason('  Stock not available  '), 'Stock not available');
  assert.throws(() => validateStoreOrderDecisionReason('  '), /3 se 500 characters/);
  assert.throws(() => validateStoreOrderDecisionReason('ab'), /3 se 500 characters/);
  assert.throws(() => validateStoreOrderDecisionReason('x'.repeat(501)), /3 se 500 characters/);
});


test('partial dispatch validates unique order lines and positive integer quantities', () => {
 const id='123e4567-e89b-42d3-a456-426614174099';
 assert.deepEqual(validateStoreOrderDispatchItems([{orderItemId:id,quantity:2}]),[{order_item_id:id,quantity:2}]);
 assert.throws(()=>validateStoreOrderDispatchItems([]),/kam az kam aik/i);
 assert.throws(()=>validateStoreOrderDispatchItems([{orderItemId:id,quantity:0}]),/quantity 1 se 99/);
 assert.throws(()=>validateStoreOrderDispatchItems([{orderItemId:id,quantity:1.5}]),/quantity 1 se 99/);
 assert.throws(()=>validateStoreOrderDispatchItems([{orderItemId:id,quantity:1},{orderItemId:id,quantity:1}]),/quantity 1 se 99/);
});
test('tracked orders cannot complete until every item quantity is dispatched', () => {
 const tracked={...base,dispatch_tracking_required:true,payment_status:'verified' as const};
 assert.equal(getOwnerAllowedFulfillmentTransitions({...tracked,fulfillment_status:'ready'},[{quantity:3,remaining_quantity:2} as never]).includes('completed'),false);
 assert.equal(getOwnerAllowedFulfillmentTransitions({...tracked,fulfillment_status:'out_for_delivery'},[{quantity:3,remaining_quantity:0} as never]).includes('completed'),true);
 assert.equal(getOwnerAllowedFulfillmentTransitions({...base,payment_status:'verified',fulfillment_status:'ready'},[{quantity:3,remaining_quantity:2} as never]).includes('completed'),true);
});
test('tracked orders with an existing dispatch cannot be cancelled from Owner UI', () => {
 const tracked={...base,dispatch_tracking_required:true,fulfillment_status:'out_for_delivery' as const};
 const transitions=getOwnerAllowedFulfillmentTransitions(tracked,[{quantity:4,dispatched_quantity:1,remaining_quantity:3} as never]);
 assert.equal(transitions.includes('cancelled'),false);
 assert.equal(transitions.includes('completed'),false);
});

test('duplicate order response accepts only a fresh pending cash-due manual order', () => {
  const result = normalizeStoreOrderDuplicateResult({
    order_id: '123e4567-e89b-42d3-a456-426614174010',
    source_order_id: base.order_id,
    order_number: 'HS-261207-ABCDEF12',
    total_pkr: 1250,
    payment_method: 'cash',
    payment_status: 'cash_due',
    fulfillment_status: 'pending',
    item_count: 2,
  });
  assert.equal(result.payment_status, 'cash_due');
  assert.equal(result.fulfillment_status, 'pending');
  assert.equal(result.item_count, 2);
  assert.throws(() => normalizeStoreOrderDuplicateResult(null), /response was invalid/);
  assert.throws(() => normalizeStoreOrderDuplicateResult({
    order_id: base.order_id, source_order_id: base.order_id, order_number: 'bad',
    total_pkr: 1, payment_method: 'bank_transfer', payment_status: 'verified',
    fulfillment_status: 'completed', item_count: 1,
  }), /response was invalid/);
  assert.throws(() => normalizeStoreOrderDuplicateResult({
    order_id: base.order_id, source_order_id: base.order_id, order_number: 'HS-261207-ABCDEF12',
    total_pkr: 1, payment_method: 'cash', payment_status: 'cash_due',
    fulfillment_status: 'pending', item_count: 31,
  }), /response was invalid/);
});

test('bulk fulfilment validation requires 2–30 unique UUIDs and supported transitions', () => {
  const ids = ['123e4567-e89b-42d3-a456-426614174010', '123e4567-e89b-42d3-a456-426614174011'];
  assert.equal(validateStoreOrderBulkUpdate(ids, 'processing'), '');
  assert.equal(validateStoreOrderBulkUpdate(ids, 'accepted', 'Customer order confirmed'), 'Customer order confirmed');
  assert.throws(() => validateStoreOrderBulkUpdate([ids[0]], 'processing'), /2 se 30/);
  assert.throws(() => validateStoreOrderBulkUpdate([...ids, ids[0]], 'processing'), /Duplicate/);
  assert.throws(() => validateStoreOrderBulkUpdate(ids, 'cancelled'), /allowed nahi/);
  assert.throws(() => validateStoreOrderBulkUpdate(ids, 'accepted', 'x'), /3 se 500/);
  assert.throws(() => validateStoreOrderBulkUpdate(ids, 'processing', 'unexpected reason'), /only accepted/);
});
