import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, RefreshCw, ShieldCheck } from 'lucide-react';
import { Card } from '../ui/Surface';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import {
  fetchAdminStoreOrderDetail, fetchAdminStoreOrders, fetchAdminStorePaymentProofPreview,
  fetchPrivateStoreProofObjectUrl, type StoreOrderDetail, type StoreOrderFulfillmentStatus,
  type StoreOrderPaymentStatus, type StoreOrderSummary,
} from '../../lib/storeOrders';

const paymentLabels: Record<StoreOrderPaymentStatus, string> = {
  awaiting_proof: 'Awaiting proof', pending_verification: 'Pending verification', verified: 'Verified',
  rejected: 'Rejected', cash_due: 'Cash due', cash_received: 'Cash received',
};
const fulfillmentLabels: Record<StoreOrderFulfillmentStatus, string> = {
  pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', processing: 'Processing', ready: 'Ready',
  out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled',
};
const methodLabels: Record<string, string> = {
  bank_transfer: 'Bank Transfer', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', cod: 'Cash on Delivery',
};
const money = (value: number) => new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(Number(value || 0));
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export function AdminStoreOrders() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<StoreOrderSummary[]>([]);
  const [detail, setDetail] = useState<StoreOrderDetail | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<StoreOrderPaymentStatus | ''>('');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<StoreOrderFulfillmentStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const offsetRef = useRef(0);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadOrders = useCallback(async (reset = true) => {
    setLoading(reset);
    if (reset) { setOrders([]); offsetRef.current = 0; setDetail(null); setSelectedOrderId(''); setPreviewUrl(''); }
    try {
      const start = reset ? 0 : offsetRef.current;
      const rows = await fetchAdminStoreOrders({ paymentStatus: paymentFilter, fulfillmentStatus: fulfillmentFilter }, 50, start);
      setOrders((current) => reset ? rows : [...current, ...rows]);
      offsetRef.current = start + rows.length;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Read-only order inspection could not be loaded.', 'error');
    } finally { setLoading(false); setLoadingMore(false); }
  }, [paymentFilter, fulfillmentFilter, showToast]);
  useEffect(() => { void loadOrders(true); }, [loadOrders]);

  const loadDetail = useCallback(async (orderId: string) => {
    setSelectedOrderId(orderId); setDetail(null); setDetailLoading(true); setPreviewUrl('');
    try { setDetail(await fetchAdminStoreOrderDetail(orderId)); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Order details are unavailable.', 'error'); }
    finally { setDetailLoading(false); }
  }, [showToast]);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const openProof = async () => {
    if (!detail || previewLoading) return;
    setPreviewLoading(true);
    try {
      const preview = await fetchAdminStorePaymentProofPreview(detail.order.order_id);
      setPreviewUrl(await fetchPrivateStoreProofObjectUrl(preview));
    } catch (error) { showToast(error instanceof Error ? error.message : 'Private payment screenshot could not be opened.', 'error'); }
    finally { setPreviewLoading(false); }
  };

  const hasEvidence = detail?.evidence.some((item) => ['submitted', 'verified', 'rejected'].includes(item.status)) ?? false;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-xl sm:text-2xl font-extrabold">Store Orders & Payments</h1><p className="mt-1 text-sm text-on-surface-variant">Super Admin ka audited, read-only inspection. Yahan se Owner ke orders ya payment status change nahi kiye ja sakte.</p></div>
        <Button size="sm" variant="outline" disabled={loading} onClick={() => void loadOrders(true)}><RefreshCw className="w-4 h-4 me-1.5" /> Refresh</Button>
      </div>
      <Card className="p-4 border border-secondary/40 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="w-5 h-5 text-secondary" /> Read-only mode enabled</div>
        <p className="text-xs text-on-surface-variant">Customer details aur payment evidence sirf inspection ke liye dikhaye jate hain. Payment verification, rejection, cancellation aur fulfilment actions sirf authorized Owner portal mein available hain. Har inspection server-side audit hoti hai.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-on-surface-variant">Payment status
            <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value as StoreOrderPaymentStatus | '')} className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface">
              <option value="">All payment states</option>{Object.entries(paymentLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-on-surface-variant">Fulfilment status
            <select value={fulfillmentFilter} onChange={(event) => setFulfillmentFilter(event.target.value as StoreOrderFulfillmentStatus | '')} className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface">
              <option value="">All fulfilment states</option>{Object.entries(fulfillmentLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </Card>
      {loading ? <Card className="p-6 text-sm text-on-surface-variant">Orders load ho rahe hain…</Card> : orders.length === 0 ? (
        <Card className="p-7 text-center text-sm text-on-surface-variant">Selected filters ke mutabiq abhi koi store order nahi.</Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <section className="space-y-2">
            {orders.map((order) => <button key={order.order_id} type="button" onClick={() => void loadDetail(order.order_id)} className={`w-full text-start rounded-2xl border p-4 space-y-2 transition-colors ${selectedOrderId === order.order_id ? 'border-primary bg-primary/5' : 'border-outline-variant/50 bg-surface-container-lowest hover:bg-surface-container-low'}`}>
              <div className="flex items-center justify-between gap-2"><span className="font-bold text-sm">{order.order_number}</span><span className="text-xs text-on-surface-variant">{dateTime(order.created_at)}</span></div>
              <p className="text-xs text-on-surface-variant">{order.business_name} · Owner: {order.owner_name || '—'}</p>
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm">{order.customer_name}</span><span className="font-bold text-sm">Rs. {money(order.total_pkr)}</span></div>
              <div className="flex flex-wrap gap-2 text-[11px]"><span className="rounded-full bg-secondary-container px-2 py-1">{paymentLabels[order.payment_status]}</span><span className="rounded-full bg-surface-container-high px-2 py-1">{fulfillmentLabels[order.fulfillment_status]}</span></div>
            </button>)}
            {orders.length >= 50 && <Button size="sm" variant="outline" disabled={loadingMore} onClick={() => { setLoadingMore(true); void loadOrders(false); }}>{loadingMore ? 'Loading…' : 'Load more orders'}</Button>}
          </section>
          <section>
            {!selectedOrderId ? <Card className="p-6 text-sm text-on-surface-variant">Inspection ke liye koi order select karein.</Card> : detailLoading ? <Card className="p-6 text-sm text-on-surface-variant">Order details load ho rahi hain…</Card> : detail ? (
              <Card className="p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3"><div><h2 className="font-extrabold text-lg">{detail.order.order_number}</h2><p className="text-xs text-on-surface-variant">{dateTime(detail.order.created_at)}</p></div><span className="text-xs font-bold rounded-full bg-secondary-container px-2.5 py-1">Read-only</span></div>
                <div className="grid gap-2 sm:grid-cols-2 text-sm">
                  <p><span className="text-on-surface-variant">Business:</span> {detail.order.business_name}</p>
                  <p><span className="text-on-surface-variant">Owner:</span> {detail.order.owner_name || '—'}</p>
                  <p><span className="text-on-surface-variant">Customer:</span> {detail.order.customer_name}</p>
                  <p><span className="text-on-surface-variant">Phone:</span> <a className="underline" href={`tel:${detail.order.phone}`}>{detail.order.phone}</a></p>
                  <p className="sm:col-span-2"><span className="text-on-surface-variant">Address:</span> {detail.order.delivery_address || '—'}, {detail.order.area_name_en || ''}</p>
                  <p><span className="text-on-surface-variant">Payment:</span> {methodLabels[detail.order.payment_method] || detail.order.payment_method}</p>
                  <p><span className="text-on-surface-variant">Total:</span> Rs. {money(detail.order.total_pkr)}</p>
                  <p><span className="text-on-surface-variant">Payment state:</span> {paymentLabels[detail.order.payment_status]}</p>
                  <p><span className="text-on-surface-variant">Fulfilment:</span> {fulfillmentLabels[detail.order.fulfillment_status]}</p>
                </div>
                <div className="space-y-2"><h3 className="font-bold text-sm">Items</h3>{detail.items.map((item,index) => <div key={item.id ?? index} className="flex justify-between gap-3 border-b border-outline-variant/30 pb-2 text-sm"><span>{item.product_name_en}{item.variant_name_en ? ` — ${item.variant_name_en}` : ''} × {item.quantity}</span><span className="font-semibold whitespace-nowrap">Rs. {money(item.line_total_pkr)}</span></div>)}<div className="font-extrabold flex justify-between"><span>Total</span><span>Rs. {money(detail.order.total_pkr)}</span></div></div>
                <div className="space-y-2"><h3 className="font-bold text-sm">Payment evidence</h3>{detail.evidence.length ? detail.evidence.map((item) => <div key={item.evidence_id} className="rounded-xl border border-outline-variant/40 p-3 space-y-1"><p className="text-xs">Transaction reference: <strong>{item.transaction_reference}</strong></p><p className="text-xs text-on-surface-variant">{item.status} · {Math.ceil(item.size_bytes / 1024)} KB · {dateTime(item.submitted_at)}</p>{item.rejection_reason && <p className="text-xs text-error">Reason: {item.rejection_reason}</p>}</div>) : <p className="text-xs text-on-surface-variant">No submitted payment evidence.</p>}{hasEvidence && <Button size="sm" variant="outline" disabled={previewLoading} onClick={() => void openProof()}><Eye className="w-4 h-4 me-1.5" />{previewLoading ? 'Opening…' : 'View private screenshot'}</Button>}{previewUrl && <img src={previewUrl} alt="Private customer payment evidence (read-only inspection)" className="w-full max-h-80 object-contain rounded-xl bg-surface-container-low" />}</div>
                <p className="text-xs text-on-surface-variant border-t border-outline-variant/30 pt-3">Is view se payment verify/reject, cash receive, fulfilment update ya order cancellation ka koi control available nahi.</p>
              </Card>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
