import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStoreOrderInvoiceHtml } from './storeOrderInvoice';
import type { StoreOrderDetail } from './storeOrders';

const detail = {
  order: {
    order_id: '123e4567-e89b-42d3-a456-426614174000',
    order_number: 'HS-2026-0001',
    business_id: '123e4567-e89b-42d3-a456-426614174001',
    business_name: 'Test Store',
    customer_name: 'Customer <script>alert(1)</script>',
    phone: '+923001234567',
    delivery_address: 'Street & Block',
    area_name_en: 'Sadiqabad',
    items_subtotal_pkr: 1000,
    delivery_fee_pkr: 100,
    total_pkr: 1100,
    payment_method: 'bank_transfer',
    payment_status: 'pending_verification',
    fulfillment_status: 'ready',
    item_count: 1,
    created_at: '2026-12-07T08:00:00.000Z',
  },
  items: [{
    id: '123e4567-e89b-42d3-a456-426614174002',
    product_name_en: 'Product <img src=x>',
    variant_name_en: 'Large',
    quantity: 2,
    unit_price_pkr: 500,
    line_total_pkr: 1000,
  }],
  evidence: [],
} as unknown as StoreOrderDetail;

test('invoice renders order totals and keeps payment and fulfilment states distinct', () => {
  const html = buildStoreOrderInvoiceHtml(detail);
  assert.match(html, /Order Invoice/);
  assert.match(html, /HS-2026-0001/);
  assert.match(html, /Payment pending verification/);
  assert.match(html, /Ready/);
  assert.match(html, /Rs\. 1,100/);
  assert.match(html, /Rs\. 1,000/);
});

test('invoice escapes customer, item and seller content to prevent HTML injection', () => {
  const html = buildStoreOrderInvoiceHtml(detail, {
    id: detail.order.business_id,
    name_en: 'Seller <script>alert(2)</script>',
    address_en: 'Address & Street',
    phone_primary: '+923001234567',
  });
  assert.doesNotMatch(html, /<script>|<img src=x>/);
  assert.match(html, /Customer &lt;script&gt;/);
  assert.match(html, /Product &lt;img src=x&gt;/);
  assert.match(html, /Seller &lt;script&gt;/);
  assert.match(html, /Address &amp; Street/);
});

test('invoice does not use details from a different selected business', () => {
  const html = buildStoreOrderInvoiceHtml(detail, {
    id: '123e4567-e89b-42d3-a456-426614174099',
    name_en: 'Unrelated Seller',
    phone_primary: '+923001234567',
  });
  assert.doesNotMatch(html, /Unrelated Seller/);
  assert.match(html, /Test Store/);
});
