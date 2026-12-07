import type { OwnerDashboardStats } from '../types/directory';
import type { StoreOrderSummary } from './storeOrders';
function csvCell(value: string | number): string {
  let text = String(value ?? '');
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
function csvDocument(rows: Array<Array<string | number>>): string {
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
export function buildOwnerEngagementCsv(stats: OwnerDashboardStats, businessName: string, days: 1 | 7 | 30 | 90, generatedAt = new Date()): string {
  const generated = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }).format(generatedAt);
  return csvDocument([
    ['Report', 'Business Engagement'], ['Business', businessName], ['Period', days === 1 ? 'Today' : days + ' days'], ['Generated (PKT)', generated], [],
    ['Date', 'Profile Views', 'Phone Calls', 'WhatsApp Clicks', 'Directions', 'Shares'],
    ...stats.series.map((row) => [row.stat_date, row.views, row.calls, row.whatsapp, row.directions, row.shares]),
    [], ['Metric', 'Total'], ['Profile Views', stats.totals.views], ['Phone Calls', stats.totals.calls],
    ['WhatsApp Clicks', stats.totals.whatsapp], ['Directions', stats.totals.directions], ['Shares', stats.totals.shares],
  ]);
}
export function buildOwnerRecentOrdersCsv(orders: StoreOrderSummary[], businessName: string): string {
  return csvDocument([
    ['Report', 'Recent Store Orders (latest 5)'], ['Business', businessName], [],
    ['Order Number', 'Date (UTC)', 'Customer', 'Items', 'Total (PKR)', 'Payment Method', 'Payment Status', 'Fulfilment Status'],
    ...orders.map((order) => [order.order_number, order.created_at, order.customer_name, order.item_count, order.total_pkr, order.payment_method, order.payment_status, order.fulfillment_status]),
  ]);
}


import type { OwnerBusinessSummary } from './ownerBusinessManagement';
export function buildOwnerFinancialCsv(summary: OwnerBusinessSummary, businessName: string, generatedAt = new Date()): string {
  const generated = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }).format(generatedAt);
  return csvDocument([
    ['Report', 'Business Financial Summary'], ['Business', businessName],
    ['Period', summary.period_days === 1 ? 'Today' : summary.period_days + ' days'],
    ['Start Date (PKT)', summary.start_date], ['End Date (PKT)', summary.end_date], ['Generated (PKT)', generated], [],
    ['Date (PKT)', 'Collected Sales (PKR)', 'Orders Created', 'Expenses (PKR)'],
    ...summary.series.map((row) => [row.date, row.sales_amount, row.orders_count, row.expenses_amount]),
    [], ['Metric', 'Selected Period', 'Today'],
    ['Collected Sales (PKR)', summary.sales_amount, summary.today_sales_amount],
    ['Orders Created', summary.orders_count, summary.today_orders_count],
    ['Expenses (PKR)', summary.expenses_amount, summary.today_expenses_amount],
    ['Open Cash Due (PKR)', summary.cash_due_amount],
    ['Active Customers', summary.active_customers_count],
    ['Accounting note', 'Sales count only verified digital payments and cash received; orders use creation date; expenses use expense date.'],
  ]);
}
