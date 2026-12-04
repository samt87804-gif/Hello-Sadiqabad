import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, RefreshCw, ShoppingBag } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { fetchOwnerListings } from '../../lib/api';
import type { BusinessPublicView } from '../../types/directory';
import { AppHeader } from '../../components/layout/AppHeader';
import { AppFooter } from '../../components/layout/AppFooter';
import { GlobalWhatsAppButton } from '../../components/layout/GlobalWhatsAppButton';
import { OwnerNav } from '../../components/owner/OwnerNav';
import { DemoModeNotice } from '../../components/ui/DemoModeNotice';
import { Card } from '../../components/ui/Surface';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import {
  canOwnerRecordCodCashReceived, fetchOwnerStoreOrderDetail, fetchOwnerStoreOrders,
  fetchOwnerStorePaymentProofPreview, fetchPrivateStoreProofObjectUrl, getOwnerAllowedFulfillmentTransitions,
  markOwnerStoreOrderCashReceived, reviewOwnerStorePaymentProof, updateOwnerStoreOrderFulfillment,
  type StoreOrderDetail, type StoreOrderEvidence, type StoreOrderFilters, type StoreOrderFulfillmentStatus,
  type StoreOrderPaymentStatus, type StoreOrderSummary,
} from '../../lib/storeOrders';

const paymentLabels: Record<StoreOrderPaymentStatus, string> = {
  awaiting_proof: 'Awaiting proof', pending_verification: 'Pending verification', verified: 'Verified',
  rejected: 'Rejected', cash_due: 'Cash due', cash_received: 'Cash received',
};
const fulfillmentLabels: Record<StoreOrderFulfillmentStatus, string> = {
  pending: 'Pending', accepted: 'Accepted', processing: 'Processing', ready: 'Ready',
  out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled',
};
const methodLabels: Record<string, string> = {
  bank_transfer: 'Bank Transfer', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', cod: 'Cash on Delivery',
};
const money = (value: number) => new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 }).format(Number(value || 0));
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export function OwnerOrders() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [businesses, setBusinesses] = useState<BusinessPublicView[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [loadingBusinesses, setLoadingBusinesses] = useState(true);
  const [orders, setOrders] = useState<StoreOrderSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const offsetRef = useRef(0);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [detail, setDetail] = useState<StoreOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [paymentFilter, setPaymentFilter] = useState<StoreOrderPaymentStatus | ''>('');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<StoreOrderFulfillmentStatus | ''>('');
  const [busyAction, setBusyAction] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!user) { setBusinesses([]); setBusinessId(''); setLoadingBusinesses(false); return () => { active = false; }; }
    setLoadingBusinesses(true);
    void fetchOwnerListings(user.id).then((rows) => {
      if (!active) return;
      setBusinesses(rows);
      setBusinessId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id ?? '');
    }).catch((error) => {
      if (active) showToast(error instanceof Error ? error.message : 'Your businesses could not be loaded.', 'error');
    }).finally(() => { if (active) setLoadingBusinesses(false); });
    return () => { active = false; };
  }, [user, showToast]);

  const loadOrders = useCallback(async (reset = true) => {
    if (!businessId) { setOrders([]); offsetRef.current = 0; setDetail(null); setSelectedOrderId(''); return; }
    setLoading(reset);
    if (reset) { offsetRef.current = 0; setOrders([]); setDetail(null); setSelectedOrderId(''); }
    try {
      const nextOffset = reset ? 0 : offsetRef.current;
      const rows = await fetchOwnerStoreOrders(businessId, { paymentStatus: paymentFilter, fulfillmentStatus: fulfillmentFilter }, 50, nextOffset);
      setOrders((current) => reset ? rows : [...current, ...rows]);
      offsetRef.current = nextOffset + rows.length;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Orders could not be loaded.', 'error');
    } finally { setLoading(false); setLoadingMore(false); }
  }, [businessId, paymentFilter, fulfillmentFilter, showToast]);

  useEffect(() => { void loadOrders(true); }, [loadOrders]);

  const loadDetail = useCallback(async (orderId: string) => {
    setSelectedOrderId(orderId); setDetail(null); setDetailLoading(true); setProofPreviewUrl('');
    try { setDetail(await fetchOwnerStoreOrderDetail(orderId)); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Order details could not be loaded.', 'error'); }
    finally { setDetailLoading(false); }
  }, [showToast]);

  useEffect(() => () => { if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl); }, [proofPreviewUrl]);

  const selectedSummary = useMemo(() => orders.find((order) => order.order_id === selectedOrderId) ?? null, [orders, selectedOrderId]);
  const submittedEvidence = useMemo(() => {
    if (!detail) return null;
    return [...detail.evidence].filter((item) => ['submitted', 'verified', 'rejected'].includes(item.status))
      .sort((a, b) => new Date(b.submitted_at ?? 0).getTime() - new Date(a.submitted_at ?? 0).getTime())[0] ?? null;
  }, [detail]);
  const refreshSelected = useCallback(async () => {
    await loadOrders(true);
    if (selectedOrderId) await loadDetail(selectedOrderId);
  }, [loadOrders, selectedOrderId, loadDetail]);

  const openProof = async () => {
    if (!detail || !submittedEvidence || busyAction) return;
    setBusyAction('preview');
    try {
      const preview = await fetchOwnerStorePaymentProofPreview(detail.order.order_id);
      const url = await fetchPrivateStoreProofObjectUrl(preview);
      setProofPreviewUrl(url);
    } catch (error) { showToast(error instanceof Error ? error.message : 'Payment screenshot could not be opened.', 'error'); }
    finally { setBusyAction(''); }
  };
  const reviewProof = async (decision: 'verify' | 'reject') => {
    if (!detail || !submittedEvidence || busyAction) return;
    if (decision === 'reject' && rejectionReason.trim().length < 3) {
      showToast('Rejection reason kam az kam 3 characters ka hona chahiye.', 'error'); return;
    }
    setBusyAction(decision);
    try {
      await reviewOwnerStorePaymentProof(detail.order.order_id, submittedEvidence.evidence_id, decision, rejectionReason);
      showToast(decision === 'verify' ? 'Payment verified. Order fulfilment remains a separate step.' : 'Payment proof rejected.', 'success');
      setRejectionReason('');
      await refreshSelected();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Payment decision could not be saved.', 'error'); }
    finally { setBusyAction(''); }
  };
  const updateFulfillment = async (status: StoreOrderFulfillmentStatus) => {
    if (!detail || busyAction) return;
    setBusyAction(status);
    try {
      await updateOwnerStoreOrderFulfillment(detail.order.order_id, status);
      showToast('Order fulfilment status updated.', 'success');
      await refreshSelected();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Order status could not be updated.', 'error'); }
    finally { setBusyAction(''); }
  };
  const recordCash = async () => {
    if (!detail || busyAction || !canOwnerRecordCodCashReceived(detail.order)) return;
    setBusyAction('cash');
    try {
      await markOwnerStoreOrderCashReceived(detail.order.order_id);
      showToast('COD cash receipt recorded.', 'success');
      await refreshSelected();
    } catch (error) { showToast(error instanceof Error ? error.message : 'COD cash receipt could not be recorded.', 'error'); }
    finally { setBusyAction(''); }
  };

  const currentBusiness = businesses.find((business) => business.id === businessId);
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <AppHeader />
      <div className="pt-[93px] sm:pt-[102px]"><DemoModeNotice /></div>
      <div className="flex-1 flex flex-col lg:flex-row pb-20">
        <OwnerNav />
        <main className="flex-1 p-4 sm:p-6 pb-10 max-w-6xl w-full mx-auto space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold">Store Orders</h1>
              <p className="text-sm text-on-surface-variant mt-1">Apne business ke orders, payment proof aur delivery progress manage karein.</p>
            </div>
            <Button size="sm" variant="outline" disabled={loading || !businessId} onClick={() => void loadOrders(true)}>
              <RefreshCw className="w-4 h-4 me-1.5" /> Refresh
            </Button>
          </div>
          <Card className="p-4 space-y-3">
            <label className="block text-xs font-bold text-on-surface">Business</label>
            {loadingBusinesses ? <p className="text-sm text-on-surface-variant">Businesses load ho rahe hain…</p> : businesses.length === 0 ? (
              <p className="text-sm text-on-surface-variant">Aap ke account ke saath koi business linked nahi.</p>
            ) : (
              <select value={businessId} onChange={(event) => setBusinessId(event.target.value)} className="w-full min-h-11 rounded-xl border border-outline-variant bg-surface px-3 text-sm">
                {businesses.map((business) => <option key={business.id} value={business.id}>{business.name_en}</option>)}
              </select>
            )}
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
            <Card className="p-7 text-center space-y-2"><ShoppingBag className="w-8 h-8 mx-auto text-on-surface-variant" /><p className="font-bold">Abhi koi order nahi</p><p className="text-sm text-on-surface-variant">Filters change karein ya baad mein dobara refresh karein.</p></Card>
          ) : (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
              <section className="space-y-2">
                {orders.map((order) => (
                  <button key={order.order_id} type="button" onClick={() => void loadDetail(order.order_id)} className={`w-full text-start rounded-2xl border p-4 space-y-2 transition-colors ${selectedOrderId === order.order_id ? 'border-primary bg-primary/5' : 'border-outline-variant/50 bg-surface-container-lowest hover:bg-surface-container-low'}`}>
                    <div className="flex items-center justify-between gap-2"><span className="font-bold text-sm">{order.order_number}</span><span className="text-xs text-on-surface-variant">{dateTime(order.created_at)}</span></div>
                    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm">{order.customer_name}</span><span className="font-bold text-sm">Rs. {money(order.total_pkr)}</span></div>
                    <div className="flex flex-wrap gap-2 text-[11px]"><span className="rounded-full bg-secondary-container px-2 py-1">{paymentLabels[order.payment_status]}</span><span className="rounded-full bg-surface-container-high px-2 py-1">{fulfillmentLabels[order.fulfillment_status]}</span></div>
                  </button>
                ))}
                {orders.length >= 50 && <Button size="sm" variant="outline" disabled={loadingMore} onClick={() => { setLoadingMore(true); void loadOrders(false); }}>{loadingMore ? 'Loading…' : 'Load more orders'}</Button>}
              </section>
              <section>
                {!selectedOrderId ? <Card className="p-6 text-sm text-on-surface-variant">Order details dekhne ke liye left side se order select karein.</Card> : detailLoading ? <Card className="p-6 text-sm text-on-surface-variant">Order detail load ho rahi hai…</Card> : detail ? (
                  <Card className="p-4 sm:p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3"><div><h2 className="font-extrabold text-lg">{detail.order.order_number}</h2><p className="text-xs text-on-surface-variant">{dateTime(detail.order.created_at)}</p></div><span className="text-xs font-bold rounded-full bg-secondary-container px-2.5 py-1">Owner controls</span></div>
                    <div className="grid gap-2 sm:grid-cols-2 text-sm">
                      <p><span className="text-on-surface-variant">Customer:</span> {detail.order.customer_name}</p>
                      <p><span className="text-on-surface-variant">Phone:</span> <a className="underline" href={`tel:${detail.order.phone}`}>{detail.order.phone}</a></p>
                      <p className="sm:col-span-2"><span className="text-on-surface-variant">Address:</span> {detail.order.delivery_address || '—'}, {detail.order.area_name_en || ''}</p>
                      <p><span className="text-on-surface-variant">Payment:</span> {methodLabels[detail.order.payment_method] || detail.order.payment_method}</p>
                      <p><span className="text-on-surface-variant">Total:</span> Rs. {money(detail.order.total_pkr)}</p>
                    </div>
                    <div className="space-y-2"><h3 className="font-bold text-sm">Items</h3>{detail.items.map((item,index) => <div key={item.id ?? index} className="flex justify-between gap-3 border-b border-outline-variant/30 pb-2 text-sm"><span>{item.product_name_en}{item.variant_name_en ? ` — ${item.variant_name_en}` : ''} × {item.quantity}</span><span className="font-semibold whitespace-nowrap">Rs. {money(item.line_total_pkr)}</span></div>)}<div className="text-xs text-on-surface-variant flex justify-between"><span>Subtotal</span><span>Rs. {money(detail.order.items_subtotal_pkr)}</span></div><div className="text-xs text-on-surface-variant flex justify-between"><span>Delivery</span><span>Rs. {money(detail.order.delivery_fee_pkr)}</span></div><div className="font-extrabold flex justify-between"><span>Total</span><span>Rs. {money(detail.order.total_pkr)}</span></div></div>
                    <div className="space-y-2"><h3 className="font-bold text-sm">Payment proof</h3>
                      {submittedEvidence ? <div className="rounded-xl border border-outline-variant/40 p-3 space-y-2"><p className="text-xs">Transaction reference: <strong>{submittedEvidence.transaction_reference}</strong></p><p className="text-xs text-on-surface-variant">Evidence: {submittedEvidence.status} · {Math.ceil(submittedEvidence.size_bytes / 1024)} KB</p><Button size="sm" variant="outline" disabled={busyAction !== ''} onClick={() => void openProof()}><Eye className="w-4 h-4 me-1.5" /> {busyAction === 'preview' ? 'Opening…' : 'View private screenshot'}</Button>{proofPreviewUrl && <img src={proofPreviewUrl} alt="Private customer payment proof screenshot" className="w-full max-h-80 object-contain rounded-xl bg-surface-container-low" />}{detail.order.payment_status === 'pending_verification' && submittedEvidence.status === 'submitted' && <div className="grid gap-2 sm:grid-cols-2"><Button size="sm" disabled={busyAction !== ''} onClick={() => void reviewProof('verify')}>{busyAction === 'verify' ? 'Saving…' : 'Verify Payment'}</Button><div className="space-y-2"><input value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} maxLength={300} placeholder="Rejection reason (required)" className="w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-xs" /><Button size="sm" variant="outline" disabled={busyAction !== '' || rejectionReason.trim().length < 3} onClick={() => void reviewProof('reject')}>{busyAction === 'reject' ? 'Saving…' : 'Reject Proof'}</Button></div></div>}</div> : <p className="text-xs text-on-surface-variant">Is order ke liye submitted payment proof abhi available nahi.</p>}
                    </div>
                    <div className="space-y-2"><h3 className="font-bold text-sm">Fulfilment</h3><p className="text-xs text-on-surface-variant">Payment verification aur order fulfilment alag processes hain. Manual payment verify hone se pehle processing/delivery start nahi ho sakti.</p><div className="flex flex-wrap gap-2">{getOwnerAllowedFulfillmentTransitions(detail.order).map((status) => <Button key={status} size="sm" variant={status === 'cancelled' ? 'outline' : 'primary'} disabled={busyAction !== ''} onClick={() => void updateFulfillment(status)}>{busyAction === status ? 'Saving…' : fulfillmentLabels[status]}</Button>)}</div>{canOwnerRecordCodCashReceived(detail.order) && <Button size="sm" disabled={busyAction !== ''} onClick={() => void recordCash()}>{busyAction === 'cash' ? 'Saving…' : 'Record COD Cash Received'}</Button>}</div>
                  </Card>
                ) : null}
              </section>
            </div>
          )}
        </main>
      </div>
      <AppFooter variant="portal" withBottomNavOffset={false} />
      <GlobalWhatsAppButton />
    </div>
  );
}
