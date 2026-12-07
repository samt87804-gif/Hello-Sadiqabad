import type { StoreOrderFilters, StoreOrderSummary } from './storeOrders';

const paymentLabels: Record<string, string> = {
  awaiting_proof: 'Awaiting proof', pending_verification: 'Pending verification', verified: 'Verified',
  rejected: 'Rejected', cash_due: 'Cash due', cash_received: 'Cash received',
};
const fulfillmentLabels: Record<string, string> = {
  pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', processing: 'Processing',
  ready: 'Ready', out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled',
};
const methodLabels: Record<string, string> = { bank_transfer: 'Bank transfer', cash: 'Cash' };
const sourceLabels: Record<string, string> = { guest: 'Online customer', owner_manual: 'Owner manual' };

function csvCell(value: string | number): string {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
function csvDocument(rows: Array<Array<string | number>>): string {
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}
function formatPkDate(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Invalid date';
  return new Intl.DateTimeFormat('en-PK', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
  }).format(date);
}
function formatAmount(value: number): string {
  return new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}
function filterSummary(filters: StoreOrderFilters): string[] {
  const parts: string[] = [];
  if (filters.fromDate || filters.toDate) parts.push(`Order date (PKT): ${filters.fromDate || 'Any'} to ${filters.toDate || 'Any'}`);
  if (filters.paymentStatus) parts.push(`Payment: ${paymentLabels[filters.paymentStatus] || filters.paymentStatus}`);
  if (filters.fulfillmentStatus) parts.push(`Fulfilment: ${fulfillmentLabels[filters.fulfillmentStatus] || filters.fulfillmentStatus}`);
  if (filters.orderSource) parts.push(`Source: ${sourceLabels[filters.orderSource] || filters.orderSource}`);
  if (filters.search?.trim()) parts.push(`Search: ${filters.search.trim()}`);
  if (filters.customerSearch?.trim()) parts.push(`Customer filter: ${filters.customerSearch.trim()}`);
  if (filters.productSearch?.trim()) parts.push(`Product filter: ${filters.productSearch.trim()}`);
  if (filters.areaSearch?.trim()) parts.push(`Area filter: ${filters.areaSearch.trim()}`);
  if (filters.minTotal || filters.maxTotal) parts.push(`Order total (PKR): ${filters.minTotal || '0'} to ${filters.maxTotal || 'Any'}`);
  return parts.length ? parts : ['All active orders'];
}
function reportRows(orders: StoreOrderSummary[]): Array<Array<string | number>> {
  return orders.map((order) => [
    order.order_number,
    formatPkDate(order.created_at),
    order.item_count,
    order.items_subtotal_pkr,
    order.delivery_fee_pkr,
    order.total_pkr,
    methodLabels[order.payment_method] || order.payment_method,
    paymentLabels[order.payment_status] || order.payment_status,
    fulfillmentLabels[order.fulfillment_status] || order.fulfillment_status,
    sourceLabels[order.order_source || ''] || '—',
  ]);
}
export function buildStoreOrdersCsv(
  orders: StoreOrderSummary[], businessName: string, filters: StoreOrderFilters = {}, generatedAt = new Date(),
): string {
  return csvDocument([
    ['Report', 'Store Orders'],
    ['Business', businessName],
    ['Generated (PKT)', formatPkDate(generatedAt)],
    ['Matched orders', orders.length],
    ['Filters', filterSummary(filters).join(' | ')],
    ['Note', 'Order total is order value; it is not necessarily collected revenue or profit.'],
    [],
    ['Order Number', 'Order Date / Time (PKT)', 'Items', 'Items Subtotal (PKR)', 'Delivery Fee (PKR)', 'Order Total (PKR)', 'Payment Method', 'Payment Status', 'Fulfilment Status', 'Order Source'],
    ...reportRows(orders),
  ]);
}
export function buildStoreOrdersPrintHtml(
  orders: StoreOrderSummary[], businessName: string, filters: StoreOrderFilters = {}, generatedAt = new Date(),
): string {
  const headings = ['Order Number', 'Date / Time (PKT)', 'Items', 'Subtotal (PKR)', 'Delivery (PKR)', 'Order Total (PKR)', 'Payment', 'Payment Status', 'Fulfilment', 'Source'];
  const body = orders.map((order) => {
    const cells = [
      order.order_number, formatPkDate(order.created_at), String(order.item_count),
      formatAmount(order.items_subtotal_pkr), formatAmount(order.delivery_fee_pkr), formatAmount(order.total_pkr),
      methodLabels[order.payment_method] || order.payment_method,
      paymentLabels[order.payment_status] || order.payment_status,
      fulfillmentLabels[order.fulfillment_status] || order.fulfillment_status,
      sourceLabels[order.order_source || ''] || '—',
    ];
    return `<tr>${cells.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`;
  }).join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Store Orders Report — ${escapeHtml(businessName)}</title>
<style>
*{box-sizing:border-box}body{font:12px/1.45 Arial,sans-serif;color:#17211d;margin:24px}
h1{font-size:22px;margin:0 0 4px}.meta{color:#4c5b55;margin:0 0 4px}.note{margin:14px 0;padding:9px;background:#f2f6f3;border:1px solid #d5e0da}
table{width:100%;border-collapse:collapse;font-size:10px}th,td{border:1px solid #cbd5d0;padding:6px;text-align:left;vertical-align:top}th{background:#edf2ef}
@page{size:A4 landscape;margin:12mm}@media print{body{margin:0}thead{display:table-header-group}tr{break-inside:avoid}}
</style></head><body>
<h1>Store Orders Report</h1>
<p class="meta"><strong>Business:</strong> ${escapeHtml(businessName)}</p>
<p class="meta"><strong>Generated (PKT):</strong> ${escapeHtml(formatPkDate(generatedAt))} · <strong>Matching orders:</strong> ${orders.length}</p>
<p class="meta"><strong>Filters:</strong> ${escapeHtml(filterSummary(filters).join(' · '))}</p>
<p class="note">Order totals show order value, not necessarily collected revenue or profit. Customer phone/address, payment evidence, private notes and internal decision history are excluded.</p>
<table><thead><tr>${headings.map((heading) => `<th>${escapeHtml(heading)}</th>`).join('')}</tr></thead>
<tbody>${body || '<tr><td colspan="10">No matching orders</td></tr>'}</tbody></table>
</body></html>`;
}
