import type { StoreOrderDetail } from './storeOrders';

export interface StoreOrderInvoiceBusiness {
  id: string;
  name_en?: string | null;
  address_en?: string | null;
  phone_primary?: string | null;
  email?: string | null;
  area?: { name_en?: string | null } | null;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] as string);
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(Number(value || 0));
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PK', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi',
  }).format(date);
}

const paymentLabels: Record<string, string> = {
  awaiting_proof: 'Awaiting payment proof',
  pending_verification: 'Payment pending verification',
  verified: 'Verified',
  rejected: 'Payment proof rejected',
  cash_due: 'Cash due',
  cash_received: 'Cash received',
};
const fulfillmentLabels: Record<string, string> = {
  pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', processing: 'Processing',
  ready: 'Ready', out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled',
};
const paymentMethodLabels: Record<string, string> = {
  bank_transfer: 'Bank Transfer', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', cod: 'Cash on Delivery',
};

export function buildStoreOrderInvoiceHtml(detail: StoreOrderDetail, business?: StoreOrderInvoiceBusiness | null): string {
  const order = detail.order;
  const seller = business?.id === order.business_id ? business : null;
  const sellerName = seller?.name_en || order.business_name || 'Business';
  const sellerDetails = [
    seller?.address_en,
    seller?.area?.name_en,
    seller?.phone_primary,
    seller?.email,
  ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
  const itemRows = detail.items.map((item) => `
    <tr>
      <td><strong>${escapeHtml(item.product_name_en)}${item.variant_name_en ? ` — ${escapeHtml(item.variant_name_en)}` : ''}</strong></td>
      <td class="number">${escapeHtml(item.quantity)}</td>
      <td class="number">Rs. ${formatMoney(item.unit_price_pkr)}</td>
      <td class="number">Rs. ${formatMoney(item.line_total_pkr)}</td>
    </tr>`).join('');
  const paymentStatus = paymentLabels[order.payment_status] || 'Not specified';
  const fulfillmentStatus = fulfillmentLabels[order.fulfillment_status] || 'Not specified';
  const paymentMethod = paymentMethodLabels[order.payment_method] || order.payment_method;
  const sellerDetailsHtml = sellerDetails.map((line) => `<div>${escapeHtml(line)}</div>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Order Invoice — ${escapeHtml(order.order_number)}</title>
<style>
  :root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#fff;color:#171717;font:14px/1.5 Arial,Helvetica,sans-serif}
  main{max-width:820px;margin:32px auto;padding:28px}h1{font-size:26px;margin:0 0 4px}h2{font-size:15px;margin:0 0 8px}
  .muted{color:#525252}.top,.grid,.totals{display:flex;justify-content:space-between;gap:24px}.top{border-bottom:2px solid #222;padding-bottom:20px}
  .right{text-align:right}.meta{margin:20px 0}.grid>section{flex:1;min-width:0}.panel{border:1px solid #ddd;border-radius:8px;padding:14px}
  table{width:100%;border-collapse:collapse;margin-top:22px}th,td{padding:11px 8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}
  th{background:#f4f4f4;font-size:12px;text-transform:uppercase}.number{text-align:right;white-space:nowrap}
  .totals-wrap{margin:18px 0 0 auto;max-width:320px}.totals{padding:5px 0}.grand{border-top:2px solid #222;margin-top:8px;padding-top:12px;font-size:18px;font-weight:700}
  footer{border-top:1px solid #ddd;margin-top:32px;padding-top:14px;color:#525252;font-size:11px}
  @media(max-width:600px){main{padding:16px;margin:0}.top,.grid{flex-direction:column}.right{text-align:left}.number{white-space:normal}}
  @media print{body{font-size:12px}main{max-width:none;margin:0;padding:0}.panel{break-inside:avoid}thead{display:table-header-group}tr{break-inside:avoid}@page{size:A4;margin:14mm}}
</style>
</head>
<body>
<main>
  <header class="top">
    <div><h1>Order Invoice</h1><div class="muted">Order #${escapeHtml(order.order_number)}</div></div>
    <div class="right"><h2>${escapeHtml(sellerName)}</h2>${sellerDetailsHtml}</div>
  </header>
  <div class="grid meta">
    <section class="panel"><h2>Bill to</h2><strong>${escapeHtml(order.customer_name)}</strong><div>${escapeHtml(order.phone)}</div><div>${escapeHtml(order.delivery_address || '—')}</div><div>${escapeHtml(order.area_name_en || '')}</div></section>
    <section class="panel"><h2>Order details</h2><div>Order date: ${escapeHtml(formatDate(order.created_at))}</div><div>Payment method: ${escapeHtml(paymentMethod)}</div><div>Payment status: <strong>${escapeHtml(paymentStatus)}</strong></div><div>Fulfilment: ${escapeHtml(fulfillmentStatus)}</div></section>
  </div>
  <table>
    <thead><tr><th>Item</th><th class="number">Qty</th><th class="number">Unit price</th><th class="number">Line total</th></tr></thead>
    <tbody>${itemRows || '<tr><td colspan="4">No order items</td></tr>'}</tbody>
  </table>
  <div class="totals-wrap">
    <div class="totals"><span>Items subtotal</span><strong>Rs. ${formatMoney(order.items_subtotal_pkr)}</strong></div>
    <div class="totals"><span>Delivery fee</span><strong>Rs. ${formatMoney(order.delivery_fee_pkr)}</strong></div>
    <div class="totals grand"><span>Order total</span><span>Rs. ${formatMoney(order.total_pkr)}</span></div>
  </div>
  <footer>Generated from the Hello Sadiqabad Owner Store Orders record. Payment status is displayed separately from order fulfilment. This document does not change payment verification or order status.</footer>
</main>
</body>
</html>`;
}
