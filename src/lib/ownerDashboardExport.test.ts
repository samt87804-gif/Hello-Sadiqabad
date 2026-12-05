import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildOwnerEngagementCsv, buildOwnerRecentOrdersCsv } from './ownerDashboardExport';
import type { OwnerDashboardStats } from '../types/directory';
import type { StoreOrderSummary } from './storeOrders';
const stats: OwnerDashboardStats = {
  totals: { views: 12, calls: 3, whatsapp: 4, directions: 2, shares: 1 },
  series: [{ stat_date: '2026-12-05', views: 12, calls: 3, whatsapp: 4, directions: 2, shares: 1 }],
  top_search_terms: [],
};
describe('Owner dashboard report exports', () => {
  it('exports actual engagement totals and dated series with a UTF-8 BOM', () => {
    const csv = buildOwnerEngagementCsv(stats, 'Awais, Mart', 30, new Date('2026-12-06T00:00:00Z'));
    assert.ok(csv.startsWith('\uFEFF'));
    assert.match(csv, /"Awais, Mart"/);
    assert.match(csv, /2026-12-05,12,3,4,2,1/);
    assert.match(csv, /Profile Views,12/);
    assert.match(csv, /WhatsApp Clicks,4/);
  });
  it('quotes embedded double quotes, neutralizes formula text and excludes phone/address from order exports', () => {
    const order = {
      order_id: '00000000-0000-4000-8000-000000000001', order_number: 'QA-1',
      business_id: '00000000-0000-4000-8000-000000000002', business_name: 'Test Business',
      customer_name: '=HYPERLINK("bad")', phone: '+923001234567', delivery_address: 'Private street',
      items_subtotal_pkr: 100, delivery_fee_pkr: 0, total_pkr: 100, payment_method: 'bank_transfer',
      payment_status: 'verified', fulfillment_status: 'completed', item_count: 1,
      created_at: '2026-12-05T10:00:00Z',
    } as StoreOrderSummary;
    const csv = buildOwnerRecentOrdersCsv([order], 'Test Business');
    assert.match(csv, /"'=HYPERLINK/);
    assert.match(csv, /QA-1/);
    assert.match(csv, /verified/);
    assert.doesNotMatch(csv, /\+923001234567|Private street/);
  });
});
