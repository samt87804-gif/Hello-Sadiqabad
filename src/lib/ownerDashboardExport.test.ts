import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildOwnerEngagementCsv, buildOwnerFinancialCsv, buildOwnerRecentOrdersCsv } from './ownerDashboardExport';
import type { OwnerBusinessSummary } from './ownerBusinessManagement';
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

  it('exports selected-period financial totals and daily series without customer contact data', () => {
    const summary: OwnerBusinessSummary = {
      period_days: 7, start_date: '2026-11-30', end_date: '2026-12-06',
      sales_amount: 15000, orders_count: 12, expenses_amount: 3200,
      today_sales_amount: 5000, today_orders_count: 3, today_expenses_amount: 700,
      cash_due_amount: 1800, active_customers_count: 8,
      series: [{ date: '2026-12-06', sales_amount: 5000, orders_count: 3, expenses_amount: 700 }],
    };
    const csv = buildOwnerFinancialCsv(summary, 'Test Business', new Date('2026-12-06T00:00:00Z'));
    assert.ok(csv.startsWith('\uFEFF'));
    assert.match(csv, /Collected Sales \(PKR\),15000,5000/);
    assert.match(csv, /Orders Created,12,3/);
    assert.match(csv, /Expenses \(PKR\),3200,700/);
    assert.match(csv, /Open Cash Due \(PKR\),1800/);
    assert.doesNotMatch(csv, /\+923|delivery address/i);
  });
});
