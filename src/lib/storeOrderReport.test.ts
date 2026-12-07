import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStoreOrdersCsv, buildStoreOrdersPrintHtml } from './storeOrderReport';
import type { StoreOrderSummary } from './storeOrders';

const order: StoreOrderSummary = {
  order_id: '123e4567-e89b-42d3-a456-426614174000',
  order_number: 'HS-261207-ABCDEF12',
  business_id: '123e4567-e89b-42d3-a456-426614174001',
  business_name: 'Test Store',
  customer_name: 'Private Customer',
  phone: '+923001234567',
  delivery_address: 'Private street address',
  items_subtotal_pkr: 1000,
  delivery_fee_pkr: 150,
  total_pkr: 1150,
  payment_method: 'cash',
  payment_status: 'cash_due',
  fulfillment_status: 'pending',
  item_count: 2,
  created_at: '2026-12-07T08:00:00.000Z',
  order_source: 'owner_manual',
};

test('Store Orders CSV contains business, PKT date, applied filters and safe order values only', () => {
  const csv = buildStoreOrdersCsv([order], '=Unsafe Business', { fromDate: '2026-12-01', toDate: '2026-12-07' }, new Date('2026-12-07T08:00:00.000Z'));
  assert.match(csv, /'=Unsafe Business/);
  assert.match(csv, /Order Date \/ Time \(PKT\)/);
  assert.match(csv, /2026-12-01 to 2026-12-07/);
  assert.match(csv, /Cash due/);
  assert.match(csv, /Pending/);
  assert.match(csv, /1150/);
  assert.match(csv, /not necessarily collected revenue or profit/);
  assert.doesNotMatch(csv, /\+923001234567|Private street address|Private Customer/);
  assert.ok(csv.startsWith('\uFEFF'));
});

test('Store Orders print report escapes untrusted text and excludes private customer details', () => {
  const html = buildStoreOrdersPrintHtml([{ ...order, order_number: '<script>alert(1)</script>' }], '<img src=x onerror=alert(1)>', {});
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<script>|<img src=x|\+923001234567|Private street address|Private Customer/);
  assert.match(html, /payment evidence/);
  assert.match(html, /not necessarily collected revenue or profit/);
});
