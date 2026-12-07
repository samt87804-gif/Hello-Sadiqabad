import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, RefreshCw, Search, ShoppingBag, Pencil, Archive, Printer, Copy, FileSpreadsheet, FileText, ListChecks } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { fetchOwnerListings } from '../../lib/api';
import type { BusinessPublicView } from '../../types/directory';
import { AppHeader } from '../../components/layout/AppHeader';
import { AppFooter } from '../../components/layout/AppFooter';
import { GlobalWhatsAppButton } from '../../components/layout/GlobalWhatsAppButton';
import { OwnerNav } from '../../components/owner/OwnerNav';
import { OwnerGlobalSearch } from '../../components/owner/OwnerGlobalSearch';
import { DemoModeNotice } from '../../components/ui/DemoModeNotice';
import { Card } from '../../components/ui/Surface';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import {
  addOwnerStoreOrderInternalNote, canOwnerRecordCodCashReceived, duplicateOwnerStoreOrder, fetchOwnerStoreOrderDetail, fetchOwnerStoreOrders, fetchOwnerStoreOrdersForExport, bulkUpdateOwnerStoreOrderFulfillment,
  recordOwnerStoreOrderDispatch,
  recordOwnerStoreDeliveryAttemptFailure, type StoreOrderDeliveryFailureOutcome,
  fetchOwnerStorePaymentProofPreview, fetchPrivateStoreProofObjectUrl, getOwnerAllowedFulfillmentTransitions,
  markOwnerStoreOrderCashReceived, reviewOwnerStorePaymentProof, updateOwnerStoreOrderFulfillment,
  fetchOwnerStoreOrderKpis, getStoreOrderDateRangePreset, type StoreOrderDatePreset, type StoreOrderKpis, type StoreOrderDetail, type StoreOrderFulfillmentStatus, type StoreOrderPaymentStatus, type StoreOrderSummary,
} from '../../lib/storeOrders';
import { getStoreOrderHistoryActor, getStoreOrderHistoryPresentation } from '../../lib/storeOrderHistory';
import { buildStoreOrderInvoiceHtml } from '../../lib/storeOrderInvoice';
import { buildStoreOrdersCsv, buildStoreOrdersPrintHtml } from '../../lib/storeOrderReport';
import { OwnerManualOrderDialog } from '../../components/owner/OwnerManualOrderDialog';
import { archiveOwnerManualStoreOrder } from '../../lib/ownerBusinessManagement';
import { OwnerBusinessContext } from '../../components/owner/OwnerBusinessContext';
import { useLocation } from 'react-router-dom';
import { ownerBusinessSelectionStorageKey, resolveOwnerBusinessSelection } from '../../lib/ownerBusinessSelection';
import { effectivePlanCode } from '../../lib/searchFilter';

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
const dateTime = (value?: string | null) => value
  ? new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }).format(new Date(value))
  : '—';

function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }) {
  const tones = {
    neutral: 'bg-surface-container-high text-on-surface-variant',
    success: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
    warning: 'bg-amber-100 text-amber-950 dark:bg-amber-950/50 dark:text-amber-200',
    danger: 'bg-red-100 text-red-900 dark:bg-red-950/50 dark:text-red-200',
    info: 'bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200',
  };
  return <span className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-[11px] font-bold leading-4 ${tones[tone]}`}>{label}</span>;
}
function paymentTone(status: StoreOrderPaymentStatus): 'neutral' | 'success' | 'warning' | 'danger' {
  if (status === 'verified' || status === 'cash_received') return 'success';
  if (status === 'rejected') return 'danger';
  if (status === 'pending_verification' || status === 'cash_due') return 'warning';
  return 'neutral';
}
function fulfillmentTone(status: StoreOrderFulfillmentStatus): 'neutral' | 'success' | 'danger' | 'info' {
  if (status === 'completed') return 'success';
  if (status === 'cancelled' || status === 'rejected') return 'danger';
  if (status === 'pending') return 'neutral';
  return 'info';
}

export function OwnerOrders() {
  const location = useLocation();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [businesses, setBusinesses] = useState<BusinessPublicView[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [loadingBusinesses, setLoadingBusinesses] = useState(true);
  const [orders, setOrders] = useState<StoreOrderSummary[]>([]);
  const [orderKpis, setOrderKpis] = useState<StoreOrderKpis | null>(null);
  const [orderKpisLoading, setOrderKpisLoading] = useState(false);
  const [orderKpisError, setOrderKpisError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const offsetRef = useRef(0);
  const ordersRequestRef = useRef(0);
  const kpisRequestRef = useRef(0);
  const detailRequestRef = useRef(0);
  const previewRequestRef = useRef(0);
  const selectedOrderRef = useRef('');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [detail, setDetail] = useState<StoreOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<StoreOrderPaymentStatus | ''>('');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<StoreOrderFulfillmentStatus | ''>('');
  const [searchInput, setSearchInput] = useState(() => new URLSearchParams(location.search).get('search') ?? '');
  const [searchQuery, setSearchQuery] = useState(() => new URLSearchParams(location.search).get('search') ?? '');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [areaSearch, setAreaSearch] = useState('');
  const [orderSource, setOrderSource] = useState<'' | 'guest' | 'owner_manual'>('');
  const [minTotal, setMinTotal] = useState('');
  const [maxTotal, setMaxTotal] = useState('');
  useEffect(() => {
    const query = new URLSearchParams(location.search).get('search') ?? '';
    setSearchInput(query);
    setPaymentFilter('');
    setFulfillmentFilter('');
    setSortOrder('newest');
    setFromDate('');
    setToDate('');
    setCustomerSearch('');
    setProductSearch('');
    setAreaSearch('');
    setOrderSource('');
    setMinTotal('');
    setMaxTotal('');
  }, [location.search]);
  const [busyAction, setBusyAction] = useState('');
  const [reportExportType, setReportExportType] = useState<'' | 'csv' | 'pdf'>('');
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [bulkNextStatus, setBulkNextStatus] = useState<'accepted' | 'processing' | 'ready' | 'out_for_delivery' | 'completed'>('processing');
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [internalNoteDraft, setInternalNoteDraft] = useState('');
  const [cancellationReasonDraft, setCancellationReasonDraft] = useState('');
  const [decisionReasonDraft, setDecisionReasonDraft] = useState('');
  const [deliveryOutcome, setDeliveryOutcome] = useState<StoreOrderDeliveryFailureOutcome>('customer_unavailable');
  const [deliveryReasonDraft, setDeliveryReasonDraft] = useState('');
  const [dispatchQuantities, setDispatchQuantities] = useState<Record<string, string>>({});
  const [dispatchNoteDraft, setDispatchNoteDraft] = useState('');
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');
  const [manualOrderOpen, setManualOrderOpen] = useState(() => new URLSearchParams(window.location.search).get('new') === '1');
  const [manualOrderDetail, setManualOrderDetail] = useState<StoreOrderDetail | null>(null);
  const selectedBusiness = businesses.find((business) => business.id === businessId) ?? null;
  const isPremium = selectedBusiness
    ? effectivePlanCode(selectedBusiness.plan_code, selectedBusiness.plan_expires_at) === 'premium'
    : false;
  const previousBusinessId = useRef('');
  useEffect(() => {
    if (previousBusinessId.current && previousBusinessId.current !== businessId) {
      setManualOrderOpen(false); setManualOrderDetail(null);
    }
    previousBusinessId.current = businessId;
  }, [businessId]);

  useEffect(() => {
    let active = true;
    if (!user) { setBusinesses([]); setBusinessId(''); setLoadingBusinesses(false); return () => { active = false; }; }
    setLoadingBusinesses(true);
    void fetchOwnerListings(user.id).then((rows) => {
      if (!active) return;
      setBusinesses(rows);
      let persistedId = '';
      try { persistedId = window.localStorage.getItem(ownerBusinessSelectionStorageKey(user.id)) ?? ''; } catch {}
      setBusinessId((current) => resolveOwnerBusinessSelection(rows, current, persistedId));
    }).catch((error) => {
      if (active) showToast(error instanceof Error ? error.message : 'Your businesses could not be loaded.', 'error');
    }).finally(() => { if (active) setLoadingBusinesses(false); });
    return () => { active = false; };
  }, [user, showToast]);

  useEffect(() => {
    if (!user || !businessId || !businesses.some((business) => business.id === businessId)) return;
    try { window.localStorage.setItem(ownerBusinessSelectionStorageKey(user.id), businessId); } catch {}
  }, [user?.id, businessId, businesses]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadOrders = useCallback(async (reset = true, preserveSelection = false) => {
    const requestId = ++ordersRequestRef.current;
    if (!businessId || !isPremium) {
      setOrders([]); offsetRef.current = 0; setHasMore(false);
      detailRequestRef.current += 1; previewRequestRef.current += 1; selectedOrderRef.current = '';
      setSelectedOrderId(''); setDetail(null); setDetailLoading(false); setProofPreviewUrl('');
      setBusyAction(''); setLoading(false); setLoadingMore(false);
      return;
    }
    if (reset) {
      setLoading(true); setOrdersError(''); offsetRef.current = 0; setBulkSelectedIds([]); setBulkSelectedIds([]);
      detailRequestRef.current += 1; previewRequestRef.current += 1;
      setProofPreviewUrl(''); setBusyAction('');
      if (!preserveSelection) {
        selectedOrderRef.current = '';
        setSelectedOrderId(''); setDetail(null); setDetailLoading(false); setDetailError('');
      }
    } else {
      setLoadingMore(true); setOrdersError('');
    }
    try {
      const nextOffset = reset ? 0 : offsetRef.current;
      const rows = await fetchOwnerStoreOrders(businessId, {
        paymentStatus: paymentFilter, fulfillmentStatus: fulfillmentFilter,
        search: searchQuery, sortOrder, fromDate, toDate,
        customerSearch, productSearch, areaSearch, orderSource, minTotal, maxTotal,
      }, 50, nextOffset);
      if (requestId !== ordersRequestRef.current) return;
      setOrders((current) => reset ? rows : [...current, ...rows]);
      offsetRef.current = nextOffset + rows.length;
      setHasMore(rows.length === 50);
    } catch (error) {
      if (requestId === ordersRequestRef.current) setOrdersError(error instanceof Error ? error.message : 'Orders could not be loaded. Please retry.');
    } finally {
      if (requestId === ordersRequestRef.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [businessId, isPremium, paymentFilter, fulfillmentFilter, searchQuery, sortOrder, fromDate, toDate, customerSearch, productSearch, areaSearch, orderSource, minTotal, maxTotal]);

  useEffect(() => { void loadOrders(true); }, [loadOrders]);

  const exportStoreOrdersReport = async (type: 'csv' | 'pdf') => {
    if (!businessId || !selectedBusiness || !isPremium || reportExportType) return;
    const printWindow = type === 'pdf' ? window.open('', '_blank') : null;
    if (type === 'pdf' && !printWindow) {
      showToast('PDF report ke liye browser pop-up allow karein, phir dobara try karein.', 'error');
      return;
    }
    setReportExportType(type);
    try {
      const filters = {
        paymentStatus: paymentFilter, fulfillmentStatus: fulfillmentFilter, search: searchQuery, sortOrder,
        fromDate, toDate, customerSearch, productSearch, areaSearch, orderSource, minTotal, maxTotal,
      };
      const rows = await fetchOwnerStoreOrdersForExport(businessId, filters);
      if (type === 'csv') {
        const csv = buildStoreOrdersCsv(rows, selectedBusiness.name_en || 'Selected business', filters);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `store-orders-${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date())}.csv`;
        document.body.appendChild(link); link.click(); link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else if (printWindow) {
        printWindow.document.open();
        printWindow.document.write(buildStoreOrdersPrintHtml(rows, selectedBusiness.name_en || 'Selected business', filters));
        printWindow.document.close();
        window.setTimeout(() => { printWindow.focus(); printWindow.print(); }, 350);
      }
      showToast(`${rows.length} matching order(s) report mein tayyar hain.`, 'success');
    } catch (error) {
      printWindow?.close();
      showToast(error instanceof Error ? error.message : 'Store Orders report export nahi ho saki.', 'error');
    } finally {
      setReportExportType('');
    }
  };

  const toggleBulkOrder = (orderId: string, checked: boolean) => {
    setBulkSelectedIds((current) => checked ? (current.includes(orderId) || current.length >= 30 ? current : [...current, orderId]) : current.filter((id) => id !== orderId));
  };
  const toggleAllVisibleBulkOrders = (checked: boolean) => {
    setBulkSelectedIds((current) => { if (!checked) return current.filter((id) => !orders.some((order) => order.order_id === id)); const next = [...current];
      for (const order of orders) if (!next.includes(order.order_id) && next.length < 30) next.push(order.order_id); return next; });
  };
  const runBulkFulfillmentUpdate = async () => {
    if (!businessId || !isPremium || bulkUpdating || bulkSelectedIds.length < 2) return;
    const selected = orders.filter((order) => bulkSelectedIds.includes(order.order_id));
    if (selected.length !== bulkSelectedIds.length) { showToast('Selected orders list refresh ho chuki hai. Orders dobara select karein.', 'error'); setBulkSelectedIds([]); return; }
    const reason = bulkNextStatus === 'accepted' ? (window.prompt('Accept decision ki wajah (3–500 characters) likhein:') || '') : '';
    if (bulkNextStatus === 'accepted' && reason.trim().length < 3) return;
    const preview = selected.map((order) => `• ${order.order_number}: ${fulfillmentLabels[order.fulfillment_status]} → ${fulfillmentLabels[bulkNextStatus]}`).join('\n');
    if (!window.confirm(`Kya aap waqai ${selected.length} orders ka fulfilment status update karna chahte hain?\n\n${preview}\n\nAgar aik bhi order ka transition allowed na hua to poora batch cancel ho jayega. Payment status change nahi hoga.`)) return;
    setBulkUpdating(true);
    try { const result = await bulkUpdateOwnerStoreOrderFulfillment(businessId, bulkSelectedIds, bulkNextStatus, reason); setBulkSelectedIds([]); await loadOrders(true, true); if (selectedOrderId) await loadDetail(selectedOrderId); showToast(`${result.updated_count} orders successfully update ho gaye. Har order ki audit history save ho gayi.`, 'success'); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Bulk status update nahi ho saka. Koi order update nahi hua.', 'error'); }
    finally { setBulkUpdating(false); }
  };
  const loadOrderKpis = useCallback(async () => {
    const requestId = ++kpisRequestRef.current;
    if (!businessId || !isPremium) {
      setOrderKpis(null); setOrderKpisError(''); setOrderKpisLoading(false);
      return;
    }
    setOrderKpis(null);
    setOrderKpisLoading(true);
    setOrderKpisError('');
    try {
      const result = await fetchOwnerStoreOrderKpis(businessId, fromDate, toDate);
      if (requestId === kpisRequestRef.current) setOrderKpis(result);
    } catch (error) {
      if (requestId === kpisRequestRef.current) setOrderKpisError(error instanceof Error ? error.message : 'Order summary could not be loaded.');
    } finally {
      if (requestId === kpisRequestRef.current) setOrderKpisLoading(false);
    }
  }, [businessId, isPremium, fromDate, toDate]);

  useEffect(() => {
    void loadOrderKpis();
    return () => { kpisRequestRef.current += 1; };
  }, [loadOrderKpis]);

  const loadDetail = useCallback(async (orderId: string) => {
    if (!isPremium) return;
    const requestId = ++detailRequestRef.current;
    previewRequestRef.current += 1;
    selectedOrderRef.current = orderId;
    setSelectedOrderId(orderId); setDetail(null); setDetailError('');
    setDetailLoading(true); setProofPreviewUrl(''); setRejectionReason(''); setInternalNoteDraft(''); setBusyAction('');
    try {
      const result = await fetchOwnerStoreOrderDetail(orderId);
      if (requestId === detailRequestRef.current) {
        setDetail(result);
        setDispatchQuantities(Object.fromEntries(result.items.map((item) => [item.id ?? '', '0']).filter(([id]) => Boolean(id))));
        setDispatchNoteDraft('');
      }
    } catch (error) {
      if (requestId === detailRequestRef.current) setDetailError(error instanceof Error ? error.message : 'Order details could not be loaded.');
    } finally {
      if (requestId === detailRequestRef.current) setDetailLoading(false);
    }
  }, [isPremium]);

  const closeDetail = useCallback(() => {
    detailRequestRef.current += 1; previewRequestRef.current += 1; selectedOrderRef.current = '';
    setSelectedOrderId(''); setDetail(null); setDetailError(''); setDetailLoading(false);
    setProofPreviewUrl(''); setRejectionReason(''); setInternalNoteDraft(''); setBusyAction('');
  }, []);

  useEffect(() => () => { if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl); }, [proofPreviewUrl]);

  const submittedEvidence = useMemo(() => {
    if (!detail) return null;
    return [...detail.evidence].filter((item) => ['submitted', 'verified', 'rejected'].includes(item.status))
      .sort((a, b) => new Date(b.submitted_at ?? 0).getTime() - new Date(a.submitted_at ?? 0).getTime())[0] ?? null;
  }, [detail]);

  const refreshSelected = useCallback(async () => {
    const orderId = selectedOrderRef.current;
    await loadOrders(true, true);
    if (orderId && selectedOrderRef.current === orderId) await loadDetail(orderId);
  }, [loadOrders, loadDetail]);

  const openProof = async () => {
    if (!detail || !submittedEvidence || busyAction) return;
    const requestId = ++previewRequestRef.current;
    setBusyAction('preview');
    try {
      const preview = await fetchOwnerStorePaymentProofPreview(detail.order.order_id);
      const url = await fetchPrivateStoreProofObjectUrl(preview);
      if (requestId !== previewRequestRef.current) { URL.revokeObjectURL(url); return; }
      setProofPreviewUrl(url);
    } catch (error) {
      if (requestId === previewRequestRef.current) showToast(error instanceof Error ? error.message : 'Payment screenshot could not be opened.', 'error');
    } finally {
      if (requestId === previewRequestRef.current) setBusyAction('');
    }
  };

  const reviewProof = async (decision: 'verify' | 'reject') => {
    if (!detail || !submittedEvidence || busyAction) return;
    if (decision === 'reject' && rejectionReason.trim().length < 3) { showToast('Rejection reason kam az kam 3 characters ka hona chahiye.', 'error'); return; }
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
    const isDecision = status === 'accepted' || status === 'rejected';
    const reason = isDecision ? decisionReasonDraft : status === 'cancelled' ? cancellationReasonDraft : '';
    if (isDecision && reason.trim().length < 3) { showToast('Accept/reject reason kam az kam 3 characters ka hona chahiye.', 'error'); return; }
    if (status === 'cancelled' && reason.trim().length < 3) { showToast('Cancellation reason kam az kam 3 characters ka hona chahiye.', 'error'); return; }
    setBusyAction(status);
    try {
      await updateOwnerStoreOrderFulfillment(detail.order.order_id, status, reason);
      if (isDecision) setDecisionReasonDraft('');
      if (status === 'cancelled') setCancellationReasonDraft('');
      showToast(status === 'accepted' ? 'Order accepted; decision reason history mein save ho gaya.' : status === 'rejected' ? 'Order rejected; reason history mein save ho gaya.' : status === 'cancelled' ? 'Order cancelled with reason recorded.' : 'Order fulfilment status updated.', 'success');
      await refreshSelected();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Order status could not be updated.', 'error'); }
    finally { setBusyAction(''); }
  };

  const recordPartialDispatch = async () => {
    if (!detail || busyAction || !['ready','out_for_delivery'].includes(detail.order.fulfillment_status)) return;
    const items = detail.items.map((item) => ({ orderItemId: item.id ?? '', quantity: Number(dispatchQuantities[item.id ?? ''] ?? '0') })).filter((item) => item.quantity > 0);
    if (items.length === 0) { showToast('Dispatch ke liye kam az kam aik item ki quantity enter karein.', 'error'); return; }
    setBusyAction('dispatch');
    try {
      await recordOwnerStoreOrderDispatch(detail.order.order_id, items, dispatchNoteDraft);
      setDispatchNoteDraft('');
      showToast('Partial dispatch save ho gayi. Shipment history record ho gayi hai.', 'success');
      await refreshSelected();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Partial dispatch record nahi ho saki.', 'error'); }
    finally { setBusyAction(''); }
  };

  const recordDeliveryFailure = async () => {
    if (!detail || busyAction || detail.order.fulfillment_status !== 'out_for_delivery' || deliveryReasonDraft.trim().length < 3) return;
    setBusyAction('delivery-failure');
    try {
      await recordOwnerStoreDeliveryAttemptFailure(detail.order.order_id, deliveryOutcome, deliveryReasonDraft);
      setDeliveryReasonDraft('');
      showToast('Failed delivery attempt timeline mein record ho gayi. Order abhi Out for delivery hai.', 'success');
      await refreshSelected();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Delivery attempt could not be recorded.', 'error'); }
    finally { setBusyAction(''); }
  };

  const saveInternalNote = async () => {
    if (!detail || busyAction || internalNoteDraft.trim().length < 3) return;
    setBusyAction('note');
    try {
      await addOwnerStoreOrderInternalNote(detail.order.order_id, internalNoteDraft);
      setInternalNoteDraft('');
      showToast('Private internal note saved.', 'success');
      await refreshSelected();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Internal note could not be saved.', 'error');
    } finally { setBusyAction(''); }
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

  const openOrder = (orderId: string) => { void loadDetail(orderId); };
  const duplicateCurrentOrder = async () => {
    if (!detail || busyAction) return;
    const confirmed = window.confirm(
      `Create a new Owner Manual order from ${detail.order.order_number}?\n\nCustomer and delivery details plus the original item/variant prices will be copied. The new order starts as Cash Due and Pending. Previous payment proof, dispatches, notes and decisions will not be copied.`,
    );
    if (!confirmed) return;
    setBusyAction('duplicate');
    try {
      const created = await duplicateOwnerStoreOrder(detail.order.order_id);
      showToast(`New order ${created.order_number} created. Cash Due · Pending.`, 'success');
      await loadOrders(true);
      await loadDetail(created.order_id);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Order could not be duplicated.', 'error');
    } finally {
      setBusyAction('');
    }
  };
  const printInvoice = () => {
    if (!detail) return;
    const invoiceHtml = buildStoreOrderInvoiceHtml(detail, selectedBusiness?.id === detail.order.business_id ? selectedBusiness : null);
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast('Invoice print karne ke liye browser mein pop-ups allow karein.', 'error');
      return;
    }
    try {
      printWindow.document.open();
      printWindow.document.write(invoiceHtml);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    } catch {
      printWindow.close();
      showToast('Invoice open nahi ho saka. Browser pop-up permission check karein.', 'error');
    }
  };
  const openManualEdit = async () => {
    if (!detail || detail.order.order_source !== 'owner_manual' || detail.order.paid_at
      || !['awaiting_proof','cash_due','rejected'].includes(detail.order.payment_status)
      || detail.order.fulfillment_status !== 'pending' || detail.evidence.length > 0) return;
    setManualOrderDetail(detail);
    closeDetail();
    setManualOrderOpen(true);
  };
  const archiveManualOrder = async (order: StoreOrderSummary) => {
    if (order.order_source !== 'owner_manual' || order.paid_at || !['awaiting_proof','cash_due','rejected'].includes(order.payment_status) || order.fulfillment_status !== 'pending' || !window.confirm('Archive this unpaid manual order? Its audit history will be preserved.')) return;
    try {
      await archiveOwnerManualStoreOrder(order.order_id);
      showToast('Manual order archived. Audit history is preserved.', 'success');
      closeDetail();
      await loadOrders(true);
    } catch (error) { showToast(error instanceof Error ? error.message : 'Order could not be archived.', 'error'); }
  };
  const onManualOrderSaved = () => { setManualOrderDetail(null); void loadOrders(true); };
  const applyDatePreset = (preset: StoreOrderDatePreset) => {
    const range = getStoreOrderDateRangePreset(preset);
    setFromDate(range.fromDate);
    setToDate(range.toDate);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <AppHeader />
      <div className="pt-[93px] sm:pt-[102px]"><DemoModeNotice /></div>
      <div className="flex-1 flex flex-col lg:flex-row pb-20">
        <OwnerNav />
        <main className="flex-1 p-3 sm:p-6 pb-10 max-w-[1600px] w-full mx-auto space-y-5 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h1 className="text-xl sm:text-2xl font-extrabold">Store Orders</h1><p className="text-sm text-on-surface-variant mt-1">Apne business ke orders, payment proof aur delivery progress manage karein.</p></div>
            <div className="flex flex-wrap gap-2"><Button size="sm" disabled={!isPremium || !businessId || !selectedBusiness} onClick={() => { setManualOrderDetail(null); setManualOrderOpen(true); }}><ShoppingBag className="w-4 h-4 me-1.5" /> Add Order</Button><Button size="sm" variant="outline" disabled={!isPremium || loading || !businessId} onClick={() => { void loadOrders(true); void loadOrderKpis(); }}><RefreshCw className="w-4 h-4 me-1.5" /> Refresh</Button></div>
          </div>

          <OwnerBusinessContext businesses={businesses} selectedBusinessId={businessId} onSelect={setBusinessId} loading={loadingBusinesses} />
          {selectedBusiness && !isPremium ? (
            <Card className="p-5 space-y-2">
              <h2 className="font-extrabold text-lg">Store Orders are a Premium feature</h2>
              <p className="text-sm text-on-surface-variant">Store orders, manual orders, payment verification and fulfilment management require an active Premium plan. Your Free listing and contact features remain available.</p>
              <Button size="sm" onClick={() => { window.location.href = '/owner/plan'; }}>View Premium benefits</Button>
            </Card>
          ) : <>
          {!loadingBusinesses && isPremium && businessId && <OwnerGlobalSearch businessId={businessId} />}

          {businessId && <Card className="p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-extrabold">Orders Overview</h2>
                <p className="text-xs text-on-surface-variant">
                  {fromDate || toDate ? `Selected order dates: ${fromDate || 'Any'} to ${toDate || 'Any'} (PKT)` : 'All active orders · dates in Pakistan Standard Time'}
                </p>
              </div>
              <span className="text-[11px] text-on-surface-variant">Operational counts · not revenue totals</span>
            </div>
            {orderKpisError ? <div className="flex flex-wrap items-center justify-between gap-2" role="alert">
              <p className="text-sm text-red-700 dark:text-red-300">{orderKpisError}</p>
              <Button size="sm" variant="outline" onClick={() => void loadOrderKpis()}>Retry summary</Button>
            </div> : orderKpisLoading && !orderKpis
              ? <p className="text-sm text-on-surface-variant">Order summary load ho raha hai…</p>
              : orderKpis && <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
                {([
                  ['Total Orders', orderKpis.totalOrders], ['New Orders', orderKpis.newOrders],
                  ['Processing', orderKpis.processingOrders], ['Ready to Ship', orderKpis.readyToShipOrders],
                  ['Out for Delivery', orderKpis.outForDeliveryOrders], ['Delivered', orderKpis.deliveredOrders],
                  ['Cancelled', orderKpis.cancelledOrders], ['Rejected Orders', orderKpis.rejectedOrders], ['Payment Pending', orderKpis.paymentPendingOrders],
                  ['Payment Rejected', orderKpis.paymentRejectedOrders], ['Cash Due', orderKpis.cashDueOrders],
                ] as const).map(([label, value]) => <div key={label} className="rounded-xl border border-outline-variant/50 bg-surface-container-low p-3 min-w-0">
                  <p className="text-[11px] leading-4 font-semibold text-on-surface-variant">{label}</p>
                  <p className="mt-1 text-xl sm:text-2xl font-extrabold tabular-nums">{new Intl.NumberFormat('en-PK').format(value)}</p>
                </div>)}
              </div>}
            <p className="text-[11px] text-on-surface-variant">Fulfilment aur payment counts alag categories hain; payment counts fulfilment totals ke saath overlap kar sakte hain. Search/status filters list ko affect karte hain, KPI totals ko nahi.</p>
          </Card>}

          <Card className="p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant/50 bg-surface-container-low p-3">
              <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-semibold text-on-surface-variant">{bulkSelectedIds.length}/30 orders selected</span>
                <select aria-label="Bulk fulfilment status" value={bulkNextStatus} onChange={(event) => setBulkNextStatus(event.target.value as typeof bulkNextStatus)} className="min-h-9 rounded-lg border border-outline-variant bg-surface px-2 text-xs text-on-surface">
                  <option value="accepted">Accepted</option><option value="processing">Processing</option><option value="ready">Ready</option><option value="out_for_delivery">Out for delivery</option><option value="completed">Completed</option></select>
                <Button size="sm" disabled={!isPremium || bulkSelectedIds.length < 2 || bulkUpdating || loading || loadingMore} onClick={() => void runBulkFulfillmentUpdate()}><ListChecks className="w-4 h-4 me-1.5" />{bulkUpdating ? "Updating…" : "Update selected"}</Button>
                {bulkSelectedIds.length > 0 && <Button size="sm" variant="ghost" disabled={bulkUpdating} onClick={() => setBulkSelectedIds([])}>Clear selection</Button>}</div>
              <p className="text-xs text-on-surface-variant">Atomic batch · 2–30 orders · payment status stays unchanged</p></div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-on-surface-variant">Exports current filters · maximum 1,000 matching orders · private contact/evidence excluded</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={!isPremium || !!reportExportType || loading || loadingMore} onClick={() => void exportStoreOrdersReport('csv')}><FileSpreadsheet className="w-4 h-4 me-1.5" />{reportExportType === 'csv' ? 'Preparing CSV…' : 'Export CSV'}</Button>
                <Button size="sm" variant="outline" disabled={!isPremium || !!reportExportType || loading || loadingMore} onClick={() => void exportStoreOrdersReport('pdf')}><FileText className="w-4 h-4 me-1.5" />{reportExportType === 'pdf' ? 'Preparing PDF…' : 'Print / Save PDF'}</Button>
              </div>
            </div>
            <div className="grid gap-3 lg:grid-cols-[minmax(260px,1.4fr)_180px]">
              <label className="block text-xs font-bold text-on-surface">
                Search orders
                <span className="relative mt-1 block"><Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
                  <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} maxLength={100} placeholder="Order number, customer name ya phone" className="w-full min-h-11 rounded-xl border border-outline-variant bg-surface ps-9 pe-3 text-sm font-normal" />
                </span>
              </label>
              <label className="block text-xs font-bold text-on-surface">Sort by date
                <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as 'newest' | 'oldest')} className="mt-1 w-full min-h-11 rounded-xl border border-outline-variant bg-surface px-3 text-sm font-normal">
                  <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-semibold text-on-surface-variant">From date (PKT)
                <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface" />
              </label>
              <label className="text-xs font-semibold text-on-surface-variant">To date (PKT)
                <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface" />
              </label>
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
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold text-on-surface-variant">Customer name / mobile
                <input value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} maxLength={100} placeholder="Customer name ya mobile" className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface" />
              </label>
              <label className="text-xs font-semibold text-on-surface-variant">Product / variant
                <input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} maxLength={100} placeholder="Product ya variant ka naam" className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface" />
              </label>
              <label className="text-xs font-semibold text-on-surface-variant">Delivery area / address
                <input value={areaSearch} onChange={(event) => setAreaSearch(event.target.value)} maxLength={100} placeholder="Area ya address" className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface" />
              </label>
              <label className="text-xs font-semibold text-on-surface-variant">Order source
                <select value={orderSource} onChange={(event) => setOrderSource(event.target.value as '' | 'guest' | 'owner_manual')} className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface">
                  <option value="">All sources</option><option value="guest">Online customer</option><option value="owner_manual">Owner manual</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-on-surface-variant">Minimum amount (Rs.)
                <input type="number" min="0" max="999999999.99" step="0.01" value={minTotal} onChange={(event) => setMinTotal(event.target.value)} placeholder="0" className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface" />
              </label>
              <label className="text-xs font-semibold text-on-surface-variant">Maximum amount (Rs.)
                <input type="number" min="0" max="999999999.99" step="0.01" value={maxTotal} onChange={(event) => setMaxTotal(event.target.value)} placeholder="Any" className="mt-1 w-full min-h-10 rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface" />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-on-surface-variant">Quick range (PKT)</span>
                {([
                  ['Today', 'today'], ['Yesterday', 'yesterday'],
                  ['Last 7 days', 'last7Days'], ['Last 30 days', 'last30Days'],
                ] as const).map(([label, preset]) => (
                  <Button key={preset} size="sm" variant="outline" onClick={() => applyDatePreset(preset)}>{label}</Button>
                ))}
              </div>
              {(fromDate || toDate) && <Button size="sm" variant="ghost" onClick={() => { setFromDate(''); setToDate(''); }}>Clear date range</Button>}
              {(customerSearch || productSearch || areaSearch || orderSource || minTotal || maxTotal) && <Button size="sm" variant="ghost" onClick={() => { setCustomerSearch(''); setProductSearch(''); setAreaSearch(''); setOrderSource(''); setMinTotal(''); setMaxTotal(''); }}>Clear advanced filters</Button>}
            </div>
          </Card>

          {ordersError && <Card className="p-4 border border-red-300 space-y-2" role="alert">
            <p className="font-bold text-sm">Orders load nahi ho sakay</p><p className="text-sm text-on-surface-variant break-words">{ordersError}</p>
            <Button size="sm" variant="outline" disabled={loading || loadingMore} onClick={() => void loadOrders(true)}>Retry</Button>
          </Card>}

          {loadingBusinesses ? <Card className="p-6 text-sm text-on-surface-variant">Business details load ho rahi hain…</Card>
          : !businessId ? <Card className="p-7 text-center space-y-2"><ShoppingBag className="w-8 h-8 mx-auto text-on-surface-variant" /><p className="font-bold">Business linked nahi</p><p className="text-sm text-on-surface-variant">Store Orders dekhne ke liye Owner account ke saath business link hona zaroori hai.</p></Card>
          : loading && orders.length === 0 ? <Card className="p-6 text-sm text-on-surface-variant">Orders load ho rahe hain…</Card>
          : orders.length === 0 && !ordersError ? <Card className="p-7 text-center space-y-2"><ShoppingBag className="w-8 h-8 mx-auto text-on-surface-variant" /><p className="font-bold">Abhi koi order nahi</p><p className="text-sm text-on-surface-variant">Search ya filters change karein, ya baad mein dobara refresh karein.</p></Card>
          : orders.length > 0 ? <>
            <div className="hidden md:block rounded-2xl border border-outline-variant/50 bg-surface-container-lowest overflow-x-auto">
              <table className="w-full min-w-[1120px] text-sm">
                <thead className="bg-surface-container-low text-left"><tr><th className="px-3 py-3"><input type="checkbox" aria-label="Select all visible orders" checked={orders.length > 0 && orders.every((order) => bulkSelectedIds.includes(order.order_id))} onChange={(event) => toggleAllVisibleBulkOrders(event.target.checked)} disabled={bulkUpdating} /></th>
                  {['Select','Order #','Customer','Order date / time','Items','Total','Payment method','Payment status','Fulfilment status','Last updated','Actions'].map((heading) =>
                    <th key={heading} scope="col" className="px-3 py-3 text-[11px] font-extrabold uppercase tracking-wide text-on-surface-variant whitespace-nowrap">{heading}</th>)}
                </tr></thead>
                <tbody>{orders.map((order) => <tr key={order.order_id} className="border-t border-outline-variant/30 hover:bg-surface-container-low/60">
                  <td className="px-3 py-3"><input type="checkbox" aria-label={`Select order ${order.order_number}`} checked={bulkSelectedIds.includes(order.order_id)} disabled={bulkUpdating || (!bulkSelectedIds.includes(order.order_id) && bulkSelectedIds.length >= 30)} onChange={(event) => toggleBulkOrder(order.order_id, event.target.checked)} /></td>
                  <td className="px-3 py-3 font-bold whitespace-nowrap">{order.order_number}</td>
                  <td className="px-3 py-3 min-w-40"><div className="font-semibold">{order.customer_name}</div><div className="text-xs text-on-surface-variant">{order.phone}</div></td>
                  <td className="px-3 py-3 whitespace-nowrap text-xs">{dateTime(order.created_at)}</td>
                  <td className="px-3 py-3 text-center tabular-nums">{order.item_count}</td>
                  <td className="px-3 py-3 whitespace-nowrap font-bold">Rs. {money(order.total_pkr)}</td>
                  <td className="px-3 py-3 whitespace-nowrap text-xs">{methodLabels[order.payment_method] || order.payment_method}</td>
                  <td className="px-3 py-3"><StatusPill label={paymentLabels[order.payment_status]} tone={paymentTone(order.payment_status)} /></td>
                  <td className="px-3 py-3"><StatusPill label={fulfillmentLabels[order.fulfillment_status]} tone={fulfillmentTone(order.fulfillment_status)} /></td>
                  <td className="px-3 py-3 whitespace-nowrap text-xs">{dateTime(order.updated_at || order.created_at)}</td>
                  <td className="px-3 py-3"><Button size="sm" variant="outline" onClick={() => openOrder(order.order_id)}>View Order</Button></td>
                </tr>)}</tbody>
              </table>
            </div>

            <div className="grid gap-3 md:hidden">{orders.map((order) => <Card key={order.order_id} className="p-4 space-y-3"><label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={bulkSelectedIds.includes(order.order_id)} disabled={bulkUpdating || (!bulkSelectedIds.includes(order.order_id) && bulkSelectedIds.length >= 30)} onChange={(event) => toggleBulkOrder(order.order_id, event.target.checked)} /> Select for bulk update</label>
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-extrabold text-sm break-all">{order.order_number}</p><p className="text-xs text-on-surface-variant mt-1">{dateTime(order.created_at)}</p></div><p className="font-extrabold text-sm whitespace-nowrap">Rs. {money(order.total_pkr)}</p></div>
              <div><p className="font-semibold text-sm">{order.customer_name}</p><p className="text-xs text-on-surface-variant">{order.phone}</p></div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><p className="text-on-surface-variant">Items</p><p className="font-semibold">{order.item_count}</p></div>
                <div><p className="text-on-surface-variant">Payment method</p><p className="font-semibold">{methodLabels[order.payment_method] || order.payment_method}</p></div>
                <div className="min-w-0"><p className="text-on-surface-variant mb-1">Payment</p><StatusPill label={paymentLabels[order.payment_status]} tone={paymentTone(order.payment_status)} /></div>
                <div className="min-w-0"><p className="text-on-surface-variant mb-1">Fulfilment</p><StatusPill label={fulfillmentLabels[order.fulfillment_status]} tone={fulfillmentTone(order.fulfillment_status)} /></div>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-outline-variant/30 pt-3"><p className="text-[11px] text-on-surface-variant">Updated: {dateTime(order.updated_at || order.created_at)}</p><Button size="sm" variant="outline" onClick={() => openOrder(order.order_id)}>View Order</Button></div>
            </Card>)}</div>
            {hasMore && <div className="flex justify-center"><Button size="sm" variant="outline" disabled={loadingMore} onClick={() => void loadOrders(false)}>{loadingMore ? 'Loading…' : 'Load more orders'}</Button></div>}
          </> : null}
                  </>}
        </main>
      </div>

      {selectedBusiness && isPremium && <OwnerManualOrderDialog open={manualOrderOpen} business={selectedBusiness} order={manualOrderDetail} onClose={() => { setManualOrderOpen(false); setManualOrderDetail(null); if (new URLSearchParams(window.location.search).has('new')) window.history.replaceState({}, '', window.location.pathname); }} onSaved={onManualOrderSaved} />}

      <Modal open={Boolean(selectedOrderId)} onClose={closeDetail}
        title={detail?.order.order_number || 'Order details'}
        description="Order details and complete activity history · Times shown in Pakistan Standard Time"
        maxWidthClass="max-w-5xl" mobileSheet manageFocus>
        {detailLoading ? <Card className="p-6 text-sm text-on-surface-variant">Order details load ho rahi hain…</Card>
        : detailError ? <Card className="p-5 space-y-3" role="alert"><p className="font-bold">Order details load nahi ho sakin</p><p className="text-sm text-on-surface-variant break-words">{detailError}</p><Button size="sm" variant="outline" disabled={!selectedOrderId} onClick={() => void loadDetail(selectedOrderId)}>Retry</Button></Card>
        : detail ? <div className="space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2"><StatusPill label={paymentLabels[detail.order.payment_status]} tone={paymentTone(detail.order.payment_status)} /><StatusPill label={fulfillmentLabels[detail.order.fulfillment_status]} tone={fulfillmentTone(detail.order.fulfillment_status)} /><span className="text-xs text-on-surface-variant">Placed {dateTime(detail.order.created_at)}</span></div>
            <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busyAction !== ''} onClick={() => void duplicateCurrentOrder()}><Copy className="w-4 h-4 me-1.5" />{busyAction === 'duplicate' ? 'Creating…' : 'Duplicate Order'}</Button><Button size="sm" variant="outline" onClick={printInvoice}><Printer className="w-4 h-4 me-1.5" /> Print / Save PDF</Button></div>
          </div>
          {detail.order.order_source === 'owner_manual' && !detail.order.paid_at && ['awaiting_proof','cash_due','rejected'].includes(detail.order.payment_status) && detail.order.fulfillment_status === 'pending' && detail.evidence.length === 0 && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => void openManualEdit()}><Pencil className="w-4 h-4 me-1" /> Edit manual order</Button><Button size="sm" variant="outline" onClick={() => void archiveManualOrder(detail.order as StoreOrderSummary)}><Archive className="w-4 h-4 me-1" /> Archive order</Button></div>}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4 space-y-3"><h3 className="font-extrabold">Customer & delivery</h3><div className="space-y-2 text-sm">
              <p><span className="text-on-surface-variant">Name:</span> {detail.order.customer_name}</p>
              <p><span className="text-on-surface-variant">Phone:</span> <a className="underline font-semibold" href={`tel:${detail.order.phone}`}>{detail.order.phone}</a></p>
              <p className="break-words"><span className="text-on-surface-variant">Address:</span> {detail.order.delivery_address || '—'}, {detail.order.area_name_en || ''}</p>
              {detail.order.delivery_instructions && <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low p-3">
                <p className="text-xs font-bold text-on-surface-variant">Customer delivery instructions</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{detail.order.delivery_instructions}</p>
              </div>}
            </div></Card>
            <Card className="p-4 space-y-3"><h3 className="font-extrabold">Payment summary</h3><div className="space-y-2 text-sm">
              <p><span className="text-on-surface-variant">Method:</span> {methodLabels[detail.order.payment_method] || detail.order.payment_method}</p>
              <p><span className="text-on-surface-variant">Payment status:</span> {paymentLabels[detail.order.payment_status]}</p>
              <p><span className="text-on-surface-variant">Order total:</span> <strong>Rs. {money(detail.order.total_pkr)}</strong></p>
            </div></Card>
          </div>

          <Card className="p-4 space-y-3"><h3 className="font-extrabold">Order items</h3><div className="divide-y divide-outline-variant/30">
            {detail.items.map((item,index) => <div key={item.id ?? index} className="py-3 flex flex-wrap items-start justify-between gap-2 text-sm">
              <div className="min-w-0"><p className="font-semibold break-words">{item.product_name_en}{item.variant_name_en ? ` — ${item.variant_name_en}` : ''}</p><p className="text-xs text-on-surface-variant">Qty {item.quantity} × Rs. {money(item.unit_price_pkr)}</p></div>
              <p className="font-bold whitespace-nowrap">Rs. {money(item.line_total_pkr)}</p>
            </div>)}
          </div><div className="space-y-1 text-sm">
            <div className="flex justify-between gap-3"><span className="text-on-surface-variant">Subtotal</span><span>Rs. {money(detail.order.items_subtotal_pkr)}</span></div>
            <div className="flex justify-between gap-3"><span className="text-on-surface-variant">Delivery fee</span><span>Rs. {money(detail.order.delivery_fee_pkr)}</span></div>
            <div className="flex justify-between gap-3 border-t border-outline-variant/40 pt-2 font-extrabold"><span>Total</span><span>Rs. {money(detail.order.total_pkr)}</span></div>
          </div></Card>

          <Card className="p-4 space-y-3"><h3 className="font-extrabold">Payment proof & review</h3>
            {submittedEvidence ? <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2 text-sm">
                <p className="break-words"><span className="text-on-surface-variant">Transaction reference:</span> <strong>{submittedEvidence.transaction_reference}</strong></p>
                <p><span className="text-on-surface-variant">Evidence:</span> {submittedEvidence.status} · {Math.ceil(submittedEvidence.size_bytes / 1024)} KB</p>
                {submittedEvidence.reviewed_at && <p><span className="text-on-surface-variant">Reviewed:</span> {dateTime(submittedEvidence.reviewed_at)}</p>}
                {submittedEvidence.rejection_reason && <p className="sm:col-span-2 break-words"><span className="text-on-surface-variant">Rejection reason:</span> {submittedEvidence.rejection_reason}</p>}
              </div>
              <Button size="sm" variant="outline" disabled={busyAction !== ''} onClick={() => void openProof()}><Eye className="w-4 h-4 me-1.5" />{busyAction === 'preview' ? 'Opening screenshot…' : 'View private screenshot'}</Button>
              {proofPreviewUrl && <img src={proofPreviewUrl} alt="Private customer payment proof screenshot" className="w-full max-h-96 object-contain rounded-xl bg-surface-container-low" />}
              {detail.order.payment_status === 'pending_verification' && submittedEvidence.status === 'submitted' && <div className="grid gap-3 sm:grid-cols-2 border-t border-outline-variant/30 pt-3">
                <Button size="sm" disabled={busyAction !== ''} onClick={() => void reviewProof('verify')}>{busyAction === 'verify' ? 'Saving…' : 'Verify Payment'}</Button>
                <div className="space-y-2"><label className="block text-xs font-semibold">Rejection reason (required)
                  <textarea value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} maxLength={500} rows={2} placeholder="Explain why this proof is rejected" className="mt-1 w-full min-h-20 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm" />
                </label><Button size="sm" variant="outline" disabled={busyAction !== '' || rejectionReason.trim().length < 3} onClick={() => void reviewProof('reject')}>{busyAction === 'reject' ? 'Saving…' : 'Reject Proof'}</Button></div>
              </div>}
            </div> : <p className="text-sm text-on-surface-variant">Is order ke liye submitted payment proof available nahi.</p>}
          </Card>

          <Card className="p-4 space-y-3"><h3 className="font-extrabold">Fulfilment progress</h3>
            <p className="text-xs text-on-surface-variant">Payment verification aur order fulfilment alag processes hain. Manual payment verify hone se pehle processing/delivery start nahi ho sakti.</p>
            {['ready','out_for_delivery'].includes(detail.order.fulfillment_status) && (detail.order.payment_method === 'cod' || detail.order.payment_status === 'verified') && (
              <div className="space-y-3 rounded-xl border border-outline-variant/50 p-3">
                <div><h4 className="font-bold text-sm">Partial dispatch</h4><p className="text-xs text-on-surface-variant">Har shipment mein bheji jane wali quantity enter karein. Baqi quantity baad mein alag dispatch ho sakti hai. Stock abhi update nahi hota.</p></div>
                <div className="space-y-2">{detail.items.map((item) => {
                  const remaining = item.remaining_quantity ?? item.quantity;
                  return <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_96px] items-center gap-3">
                    <div className="min-w-0"><p className="text-sm font-semibold break-words">{item.product_name_en}{item.variant_name_en ? ` — ${item.variant_name_en}` : ''}</p><p className="text-xs text-on-surface-variant">Ordered: {item.quantity} · Sent: {item.dispatched_quantity ?? 0} · Remaining: {remaining}</p></div>
                    <label className="text-xs font-semibold">Dispatch qty<input type="number" min="0" max={remaining} step="1" value={dispatchQuantities[item.id ?? ''] ?? '0'} onChange={(event) => setDispatchQuantities((current) => ({ ...current, [item.id ?? '']: event.target.value }))} disabled={remaining <= 0 || busyAction !== ''} className="mt-1 w-full min-h-10 rounded-lg border border-outline-variant bg-surface px-2 text-sm" /></label>
                  </div>;
                })}</div>
                <label className="block text-xs font-semibold">Shipment note (optional)<textarea value={dispatchNoteDraft} onChange={(event) => setDispatchNoteDraft(event.target.value)} maxLength={500} rows={2} placeholder="Courier / parcel / shipment note" className="mt-1 w-full min-h-16 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm" /></label>
                <div className="flex justify-end"><Button size="sm" disabled={busyAction !== '' || !detail.items.some((item) => Number(dispatchQuantities[item.id ?? ''] ?? 0) > 0)} onClick={() => void recordPartialDispatch()}>{busyAction === 'dispatch' ? 'Saving dispatch…' : 'Record partial dispatch'}</Button></div>
              </div>
            )}
            {getOwnerAllowedFulfillmentTransitions(detail.order, detail.items).some((status) => status === 'accepted' || status === 'rejected') && <div className="space-y-2 rounded-xl border border-outline-variant/50 p-3">
              <div><h4 className="font-bold text-sm">Order decision</h4><p className="text-xs text-on-surface-variant">Accept ya reject karne ki wajah 3–500 characters mein lazmi likhein. Yeh payment proof ke decision se alag hai.</p></div>
              <label className="block text-xs font-semibold">Decision reason (required)
                <textarea value={decisionReasonDraft} onChange={(event) => setDecisionReasonDraft(event.target.value)} maxLength={500} rows={2} placeholder="Order accept ya reject karne ki wajah likhein…" className="mt-1 w-full min-h-20 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm" />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                {getOwnerAllowedFulfillmentTransitions(detail.order, detail.items).includes('accepted') && <Button size="sm" disabled={busyAction !== '' || decisionReasonDraft.trim().length < 3} onClick={() => void updateFulfillment('accepted')}>{busyAction === 'accepted' ? 'Saving…' : 'Accept Order'}</Button>}
                {getOwnerAllowedFulfillmentTransitions(detail.order, detail.items).includes('rejected') && <Button size="sm" variant="outline" disabled={busyAction !== '' || decisionReasonDraft.trim().length < 3} onClick={() => void updateFulfillment('rejected')}>{busyAction === 'rejected' ? 'Saving…' : 'Reject Order'}</Button>}
              </div>
              {!getOwnerAllowedFulfillmentTransitions(detail.order, detail.items).includes('rejected') && ['pending_verification','verified','cash_received'].includes(detail.order.payment_status) && <p className="text-xs text-on-surface-variant">Payment verification/receipt state mein order rejection blocked hai. Payment ko alag se resolve karein.</p>}
            </div>}
            <div className="flex flex-wrap gap-2">{getOwnerAllowedFulfillmentTransitions(detail.order, detail.items).filter((status) => !['accepted','rejected','cancelled'].includes(status)).map((status) =>
              <Button key={status} size="sm" disabled={busyAction !== ''} onClick={() => void updateFulfillment(status)}>{busyAction === status ? 'Saving…' : fulfillmentLabels[status]}</Button>)}</div>
            {getOwnerAllowedFulfillmentTransitions(detail.order, detail.items).includes('cancelled') && <div className="space-y-2 rounded-xl border border-outline-variant/50 p-3">
              <label className="block text-xs font-semibold">Cancellation reason (required)
                <textarea value={cancellationReasonDraft} onChange={(event) => setCancellationReasonDraft(event.target.value)} maxLength={500} rows={2} placeholder="Order cancel karne ki wajah likhein…" className="mt-1 w-full min-h-20 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm" />
              </label>
              <div className="flex justify-end"><Button size="sm" variant="outline" disabled={busyAction !== '' || cancellationReasonDraft.trim().length < 3} onClick={() => void updateFulfillment('cancelled')}>{busyAction === 'cancelled' ? 'Saving…' : 'Cancel Order'}</Button></div>
            </div>}
            {detail.order.fulfillment_status === 'out_for_delivery' && <div className="space-y-2 rounded-xl border border-outline-variant/50 p-3">
              <div><h4 className="font-bold text-sm">Record failed delivery attempt</h4><p className="text-xs text-on-surface-variant">Is se order cancel ya complete nahi hoga; delivery status Out for delivery hi rahega.</p></div>
              <label className="block text-xs font-semibold">Attempt outcome
                <select value={deliveryOutcome} onChange={(event) => setDeliveryOutcome(event.target.value as StoreOrderDeliveryFailureOutcome)} className="mt-1 w-full rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm">
                  <option value="customer_unavailable">Customer unavailable</option><option value="address_issue">Address issue</option><option value="customer_rescheduled">Customer requested reschedule</option><option value="other">Other</option>
                </select>
              </label>
              <label className="block text-xs font-semibold">Attempt note (required)
                <textarea value={deliveryReasonDraft} onChange={(event) => setDeliveryReasonDraft(event.target.value)} maxLength={500} rows={2} placeholder="Delivery attempt ka short detail likhein…" className="mt-1 w-full min-h-20 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm" />
              </label>
              <div className="flex justify-end"><Button size="sm" variant="outline" disabled={busyAction !== '' || deliveryReasonDraft.trim().length < 3} onClick={() => void recordDeliveryFailure()}>{busyAction === 'delivery-failure' ? 'Saving…' : 'Record failed attempt'}</Button></div>
            </div>}
            {canOwnerRecordCodCashReceived(detail.order) && <Button size="sm" disabled={busyAction !== ''} onClick={() => void recordCash()}>{busyAction === 'cash' ? 'Saving…' : 'Record COD Cash Received'}</Button>}
          </Card>

          <Card className="p-4 space-y-3">
            <div><h3 className="font-extrabold">Internal notes · Private</h3><p className="text-xs text-on-surface-variant mt-1">Yeh notes sirf authorized business Owner ko nazar aate hain. Customer ko share ya notify nahi kiya jata.</p></div>
            <label className="block text-xs font-semibold text-on-surface-variant">Add internal note
              <textarea value={internalNoteDraft} onChange={(event) => setInternalNoteDraft(event.target.value)} maxLength={1000} rows={3} placeholder="Order ke hawalay se private operational note likhein…" className="mt-1 w-full min-h-24 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface" />
              <span className="mt-1 block text-right font-normal">{internalNoteDraft.length}/1000</span>
            </label>
            <div className="flex justify-end"><Button size="sm" disabled={busyAction !== '' || internalNoteDraft.trim().length < 3} onClick={() => void saveInternalNote()}>{busyAction === 'note' ? 'Saving…' : 'Save private note'}</Button></div>
            {(detail.internal_notes ?? []).length === 0 ? <p className="text-sm text-on-surface-variant">Abhi koi internal note nahi.</p> : <div className="space-y-2">{detail.internal_notes!.map((note) => <div key={note.note_id} className="rounded-xl border border-outline-variant/50 bg-surface-container-low p-3">
              <p className="text-sm whitespace-pre-wrap break-words">{note.note}</p>
              <p className="mt-2 text-[11px] text-on-surface-variant">{dateTime(note.created_at)} · {note.actor_label}</p>
            </div>)}</div>}
          </Card>

          {(detail.dispatches ?? []).length > 0 && <Card className="p-4 space-y-3">
            <div><h3 className="font-extrabold">Dispatch history</h3><p className="text-xs text-on-surface-variant">Har shipment ki quantity, Owner aur waqt alag record hain.</p></div>
            {(detail.dispatches ?? []).map((dispatch) => <div key={dispatch.dispatch_id} className="rounded-xl border border-outline-variant/50 p-3 space-y-2">
              <div className="flex flex-wrap justify-between gap-2"><p className="font-bold text-sm">Dispatch #{dispatch.dispatch_number}</p><p className="text-xs text-on-surface-variant">{dateTime(dispatch.created_at)} · {dispatch.actor_label}</p></div>
              {dispatch.note && <p className="text-sm text-on-surface-variant">{dispatch.note}</p>}
              <ul className="space-y-1 text-sm">{dispatch.items.map((item) => <li key={item.order_item_id} className="flex justify-between gap-3"><span>{item.product_name_en}{item.variant_name_en ? ` — ${item.variant_name_en}` : ''}</span><strong>Qty {item.quantity}</strong></li>)}</ul>
            </div>)}
          </Card>}
          <Card className="p-4 space-y-4">
            <div><h3 className="font-extrabold">Order activity history</h3><p className="text-xs text-on-surface-variant mt-1">Server-recorded events in chronological order. Viewing an order is not shown as a lifecycle event.</p></div>
            {(detail.history ?? []).length === 0 ? <p className="text-sm text-on-surface-variant">Abhi is order ki activity history available nahi.</p> : (
              <ol className="relative ms-2 border-s border-outline-variant/60 space-y-0">
                {detail.history!.map((event) => {
                  const presentation = getStoreOrderHistoryPresentation(event);
                  return <li key={event.event_id} className="relative ms-5 pb-5 last:pb-0">
                    <span className="absolute -start-[25px] top-1.5 h-3 w-3 rounded-full border-2 border-primary bg-surface" />
                    <div className="space-y-1"><p className="font-bold text-sm">{presentation.title}</p>
                      {presentation.detail && <p className="text-sm text-on-surface-variant break-words">{presentation.detail}</p>}
                      <p className="text-xs text-on-surface-variant">{dateTime(event.created_at)} · {getStoreOrderHistoryActor(event)}</p>
                    </div>
                  </li>;
                })}
              </ol>
            )}
          </Card>
        </div> : null}
      </Modal>

      <AppFooter variant="portal" withBottomNavOffset={false} />
      <GlobalWhatsAppButton />
    </div>
  );
}
