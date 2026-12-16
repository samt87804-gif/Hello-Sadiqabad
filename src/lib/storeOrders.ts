import { getSupabaseClient } from './supabase';

export type StoreOrderPaymentStatus =
  | 'awaiting_proof' | 'pending_verification' | 'verified' | 'rejected'
  | 'cash_due' | 'cash_received';
export type StoreOrderFulfillmentStatus =
  | 'pending' | 'accepted' | 'rejected' | 'processing' | 'ready'
  | 'out_for_delivery' | 'completed' | 'cancelled';

export interface StoreOrderSummary {
  dispatch_tracking_required?: boolean;
  order_id: string; order_number: string; business_id: string; business_name: string;
  owner_name?: string | null; customer_name: string; phone: string; delivery_address?: string;
  area_id?: string; area_name_en?: string | null; area_name_ur?: string | null;
  items_subtotal_pkr: number; delivery_fee_pkr: number; total_pkr: number;
  payment_method: string; payment_status: StoreOrderPaymentStatus;
  fulfillment_status: StoreOrderFulfillmentStatus; item_count: number; created_at: string;
  updated_at?: string; completed_at?: string | null; cancelled_at?: string | null;
  order_source?: 'guest' | 'owner_manual'; customer_id?: string | null; paid_at?: string | null;
  can_edit?: boolean; can_archive?: boolean; cancellation_reason?: string | null; delivery_instructions?: string | null;
}
export interface StoreOrderItem {
  id?: string; product_id?: string | null; variant_id?: string | null; product_name_en: string; product_name_ur?: string | null;
  variant_name_en?: string | null; variant_name_ur?: string | null;
  quantity: number; dispatched_quantity?: number; remaining_quantity?: number; unit_price_pkr: number; line_total_pkr: number;
}
export interface StoreOrderDispatchItem { order_item_id: string; product_name_en: string; variant_name_en?: string | null; quantity: number; }
export interface StoreOrderDispatch { dispatch_id: string; dispatch_number: number; note?: string | null; actor_label: string; created_at: string; items: StoreOrderDispatchItem[]; }
export interface StoreOrderEvidence {
  evidence_id: string; transaction_reference: string; status: string; size_bytes: number;
  submitted_at?: string | null; reviewed_at?: string | null; rejection_reason?: string | null;
}
export interface StoreOrderInternalNote {
  note_id: string; note: string; actor_label: string; created_at: string;
}
export interface StoreOrderHistoryEvent {
  event_id: string; action: string; actor_label?: string | null; created_at: string;
  from_status?: string | null; to_status?: string | null; payment_status?: string | null;
  rejection_reason?: string | null; decision_reason?: string | null; cancellation_reason?: string | null;
  delivery_outcome?: 'customer_unavailable' | 'address_issue' | 'customer_rescheduled' | 'other' | null;
  delivery_reason?: string | null; attempt_number?: number | null; source_order_number?: string | null;
}
export interface StoreOrderDetail {
  order: StoreOrderSummary; items: StoreOrderItem[]; evidence: StoreOrderEvidence[];
  history?: StoreOrderHistoryEvent[]; internal_notes?: StoreOrderInternalNote[]; dispatches?: StoreOrderDispatch[];
}
export interface StoreOrderFilters {
  paymentStatus?: StoreOrderPaymentStatus | ''; fulfillmentStatus?: StoreOrderFulfillmentStatus | '';
  search?: string; sortOrder?: 'newest' | 'oldest'; businessId?: string;
  fromDate?: string; toDate?: string;
  customerSearch?: string; productSearch?: string; areaSearch?: string;
  orderSource?: 'guest' | 'owner_manual' | ''; minTotal?: string; maxTotal?: string;
}
export interface StorePaymentProofPreview {
  preview_url: string; capability: string;
  evidence: { order_id: string; evidence_id: string; size_bytes: number; transaction_reference?: string };
}

function requireOnlineClient() {
  const client = getSupabaseClient();
  if (!client) throw new Error('A signed-in connection to Hello Sadiqabad is required.');
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Internet connection is required. No order or payment information was saved offline.');
  }
  return client;
}
function assertUuid(value: string, label: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) throw new Error(`Select a valid ${label}.`);
}
function throwRpcError(error: { message?: string } | null, fallback: string): never {
  throw new Error(error?.message || fallback);
}

export function validateStoreOrderDateRange(fromDate?: string, toDate?: string): void {
  const isValidDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if ((fromDate && !isValidDate(fromDate)) || (toDate && !isValidDate(toDate))) throw new Error('Select valid order dates.');
  if (fromDate && toDate && fromDate > toDate) throw new Error('Start date cannot be after end date.');
}

export interface StoreOrderKpis {
  totalOrders: number; newOrders: number; processingOrders: number; readyToShipOrders: number;
  outForDeliveryOrders: number; deliveredOrders: number; cancelledOrders: number; rejectedOrders: number;
  paymentPendingOrders: number; paymentRejectedOrders: number; cashDueOrders: number;
}
const storeOrderKpiFields = {
  totalOrders: 'total_orders', newOrders: 'new_orders', processingOrders: 'processing_orders',
  readyToShipOrders: 'ready_to_ship_orders', outForDeliveryOrders: 'out_for_delivery_orders',
  deliveredOrders: 'delivered_orders', cancelledOrders: 'cancelled_orders', rejectedOrders: 'rejected_orders',
  paymentPendingOrders: 'payment_pending_orders', paymentRejectedOrders: 'payment_rejected_orders',
  cashDueOrders: 'cash_due_orders',
} as const;
export function normalizeStoreOrderKpis(value: unknown): StoreOrderKpis {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The order KPI response was invalid.');
  const source = value as Record<string, unknown>;
  const result = {} as StoreOrderKpis;
  for (const [field, key] of Object.entries(storeOrderKpiFields) as Array<[keyof StoreOrderKpis, string]>) {
    const count = source[key];
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) throw new Error('The order KPI response was invalid.');
    result[field] = count;
  }
  return result;
}
export async function fetchOwnerStoreOrderKpis(businessId: string, fromDate?: string, toDate?: string): Promise<StoreOrderKpis> {
  assertUuid(businessId, 'business');
  validateStoreOrderDateRange(fromDate, toDate);
  const { data, error } = await requireOnlineClient().rpc('owner_get_store_order_kpis', {
    p_business_id: businessId, p_from_date: fromDate || null, p_to_date: toDate || null,
  });
  if (error) throwRpcError(error, 'Order summary could not be loaded.');
  return normalizeStoreOrderKpis(data);
}
export type StoreOrderDatePreset = 'today' | 'yesterday' | 'last7Days' | 'last30Days';

export function getStoreOrderDateRangePreset(
  preset: StoreOrderDatePreset, now = new Date(),
): { fromDate: string; toDate: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const today = `${values.year}-${values.month}-${values.day}`;
  const shiftDate = (date: string, days: number) => {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
  };
  if (preset === 'today') return { fromDate: today, toDate: today };
  if (preset === 'yesterday') {
    const yesterday = shiftDate(today, -1);
    return { fromDate: yesterday, toDate: yesterday };
  }
  const days = preset === 'last7Days' ? 7 : 30;
  return { fromDate: shiftDate(today, -(days - 1)), toDate: today };
}

export function validateStoreOrderAmountRange(minTotal?: string, maxTotal?: string): void {
  const validAmount = (value: string) => /^\d{1,9}(?:\.\d{1,2})?$/.test(value) && Number.isFinite(Number(value));
  if ((minTotal && !validAmount(minTotal)) || (maxTotal && !validAmount(maxTotal))) throw new Error('Enter a valid order amount.');
  if (minTotal && maxTotal && Number(minTotal) > Number(maxTotal)) throw new Error('Minimum amount cannot exceed maximum amount.');
}

export async function fetchOwnerStoreOrders(
  businessId: string, filters: StoreOrderFilters = {}, limit = 50, offset = 0,
): Promise<StoreOrderSummary[]> {
  assertUuid(businessId, 'business');
  validateStoreOrderDateRange(filters.fromDate, filters.toDate);
  validateStoreOrderAmountRange(filters.minTotal, filters.maxTotal);
  const cleanSearch = (value?: string) => value?.trim().slice(0, 100) || null;
  const client = requireOnlineClient();
  const { data, error } = await client.rpc('owner_query_store_orders', {
    p_business_id: businessId, p_payment_status: filters.paymentStatus || null,
    p_fulfillment_status: filters.fulfillmentStatus || null, p_search: cleanSearch(filters.search),
    p_sort_order: filters.sortOrder || 'newest', p_limit: Math.max(1, Math.min(100, limit)),
    p_offset: Math.max(0, Math.min(10000, offset)),
    p_from_date: filters.fromDate || null, p_to_date: filters.toDate || null,
    p_customer_search: cleanSearch(filters.customerSearch), p_product_search: cleanSearch(filters.productSearch),
    p_area_search: cleanSearch(filters.areaSearch), p_order_source: filters.orderSource || null,
    p_min_total: filters.minTotal || null, p_max_total: filters.maxTotal || null,
  });
  if (error) throwRpcError(error, 'Orders could not be loaded.');
  if (!Array.isArray(data)) throw new Error('The Owner orders response was invalid.');
  return data as StoreOrderSummary[];
}
export type StoreOrderBulkFulfillmentStatus = 'accepted' | 'processing' | 'ready' | 'out_for_delivery' | 'completed';
export interface StoreOrderBulkUpdateResult { request_id: string; updated_count: number; results: Array<{ order_id: string; fulfillment_status: StoreOrderBulkFulfillmentStatus }> }
export function validateStoreOrderBulkUpdate(orderIds: string[], nextStatus: string, reason = ''): string {
  if (!Array.isArray(orderIds) || orderIds.length < 2 || orderIds.length > 30) throw new Error('Bulk update ke liye 2 se 30 orders select karein.');
  orderIds.forEach((id) => assertUuid(id, 'order'));
  if (new Set(orderIds).size !== orderIds.length) throw new Error('Duplicate orders select nahi kiye ja sakte.');
  if (!['accepted','processing','ready','out_for_delivery','completed'].includes(nextStatus)) throw new Error('Selected fulfilment status allowed nahi hai.');
  if (nextStatus === 'accepted') return validateStoreOrderDecisionReason(reason);
  if (reason.trim()) throw new Error('Decision reason is only accepted when accepting orders.');
  return '';
}
export async function bulkUpdateOwnerStoreOrderFulfillment(businessId: string, orderIds: string[], nextStatus: StoreOrderBulkFulfillmentStatus, reason = ''): Promise<StoreOrderBulkUpdateResult> {
  assertUuid(businessId, 'business'); const normalizedReason = validateStoreOrderBulkUpdate(orderIds, nextStatus, reason);
  const { data, error } = await requireOnlineClient().rpc('owner_bulk_update_store_order_fulfillment', { p_business_id: businessId, p_order_ids: orderIds, p_next_status: nextStatus, p_decision_reason: normalizedReason || null, p_request_id: crypto.randomUUID() });
  if (error) throwRpcError(error, 'Bulk order status update could not be completed.');
  const result = data as StoreOrderBulkUpdateResult;
  if (!result || result.updated_count !== orderIds.length || !Array.isArray(result.results)) throw new Error('Bulk update response could not be verified.');
  return result;
}

export const STORE_ORDER_REPORT_MAX_ROWS = 1000;
export async function fetchOwnerStoreOrdersForExport(businessId: string, filters: StoreOrderFilters = {}): Promise<StoreOrderSummary[]> {
  const rows: StoreOrderSummary[] = [];
  for (let offset = 0; offset <= STORE_ORDER_REPORT_MAX_ROWS; offset += 100) {
    const limit = offset === STORE_ORDER_REPORT_MAX_ROWS ? 1 : Math.min(100, STORE_ORDER_REPORT_MAX_ROWS - offset);
    const page = await fetchOwnerStoreOrders(businessId, filters, limit, offset);
    if (offset === STORE_ORDER_REPORT_MAX_ROWS && page.length > 0) {
      throw new Error('More than 1,000 orders match these filters. Narrow the date, status or search filters and export again.');
    }
    rows.push(...page);
    if (page.length < limit) return rows;
  }
  return rows;
}

export function validateStoreOrderInternalNote(note: string): string {
  const normalized = note.trim();
  if (normalized.length < 3 || normalized.length > 1000) throw new Error('Internal note 3 se 1000 characters ka hona chahiye.');
  return normalized;
}
export interface StoreOrderDuplicateResult {
  order_id: string; order_number: string; source_order_id: string; total_pkr: number;
  payment_method: 'cash'; payment_status: 'cash_due'; fulfillment_status: 'pending'; item_count: number;
}
export function normalizeStoreOrderDuplicateResult(value: unknown): StoreOrderDuplicateResult {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The duplicate order response was invalid.');
  const row = value as Record<string, unknown>;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (typeof row.order_id !== 'string' || !uuid.test(row.order_id)
    || typeof row.source_order_id !== 'string' || !uuid.test(row.source_order_id)
    || typeof row.order_number !== 'string' || !/^HS-[0-9]{6}-[A-F0-9]{8}$/.test(row.order_number)
    || typeof row.total_pkr !== 'number' || !Number.isFinite(row.total_pkr) || row.total_pkr < 0
    || row.payment_method !== 'cash' || row.payment_status !== 'cash_due'
    || row.fulfillment_status !== 'pending' || typeof row.item_count !== 'number'
    || !Number.isSafeInteger(row.item_count) || row.item_count < 1 || row.item_count > 30) {
    throw new Error('The duplicate order response was invalid.');
  }
  return row as unknown as StoreOrderDuplicateResult;
}
export async function duplicateOwnerStoreOrder(orderId: string): Promise<StoreOrderDuplicateResult> {
  assertUuid(orderId, 'order');
  const { data, error } = await requireOnlineClient().rpc('owner_duplicate_store_order', { p_order_id: orderId });
  if (error) throwRpcError(error, 'Order could not be duplicated.');
  return normalizeStoreOrderDuplicateResult(data);
}
export async function addOwnerStoreOrderInternalNote(orderId: string, note: string): Promise<void> {
  assertUuid(orderId, 'order');
  const normalized = validateStoreOrderInternalNote(note);
  const { error } = await requireOnlineClient().rpc('owner_add_store_order_internal_note', {
    p_order_id: orderId, p_note: normalized,
  });
  if (error) throwRpcError(error, 'Internal note could not be saved.');
}
export async function fetchOwnerStoreOrderDetail(orderId: string): Promise<StoreOrderDetail> {
  assertUuid(orderId, 'order');
  const { data, error } = await requireOnlineClient().rpc('owner_get_store_order_detail', { p_order_id: orderId });
  if (error) throwRpcError(error, 'Order details could not be loaded.');
  if (!data || typeof data !== 'object' || !('order' in data) || !Array.isArray((data as Record<string, unknown>).internal_notes)) throw new Error('The order detail response was invalid.');
  return data as StoreOrderDetail;
}
export async function reviewOwnerStorePaymentProof(orderId: string, evidenceId: string, decision: 'verify' | 'reject', rejectionReason = ''): Promise<void> {
  assertUuid(orderId, 'order'); assertUuid(evidenceId, 'payment evidence');
  const { error } = await requireOnlineClient().rpc('owner_review_store_payment_proof', {
    p_order_id: orderId, p_evidence_id: evidenceId, p_decision: decision,
    p_rejection_reason: decision === 'reject' ? rejectionReason.trim() : null,
  });
  if (error) throwRpcError(error, 'Payment decision could not be saved.');
}
export function validateStoreOrderCancellationReason(reason: string): string {
  const normalized = reason.trim();
  if (normalized.length < 3 || normalized.length > 500) throw new Error('Cancellation reason 3 se 500 characters ka hona chahiye.');
  return normalized;
}
export function validateStoreOrderDecisionReason(reason: string): string {
  const normalized = reason.trim();
  if (normalized.length < 3 || normalized.length > 500) throw new Error('Accept/reject reason 3 se 500 characters ka hona chahiye.');
  return normalized;
}
export async function updateOwnerStoreOrderFulfillment(orderId: string, nextStatus: StoreOrderFulfillmentStatus, reason = ''): Promise<void> {
  assertUuid(orderId, 'order');
  const isDecision = nextStatus === 'accepted' || nextStatus === 'rejected';
  const normalizedReason = isDecision
    ? validateStoreOrderDecisionReason(reason)
    : nextStatus === 'cancelled' ? validateStoreOrderCancellationReason(reason) : null;
  const { error } = await requireOnlineClient().rpc('owner_update_store_order_fulfillment', {
    p_order_id: orderId, p_next_status: nextStatus,
    p_decision_reason: isDecision ? normalizedReason : null,
    p_cancellation_reason: nextStatus === 'cancelled' ? normalizedReason : null,
  });
  if (error) throwRpcError(error, 'Order status could not be updated.');
}
export type StoreOrderDeliveryFailureOutcome = 'customer_unavailable' | 'address_issue' | 'customer_rescheduled' | 'other';
export function validateStoreOrderDeliveryFailure(outcome: StoreOrderDeliveryFailureOutcome, reason: string): string {
  if (!['customer_unavailable','address_issue','customer_rescheduled','other'].includes(outcome)) throw new Error('Select a valid delivery attempt outcome.');
  const normalized = reason.trim();
  if (normalized.length < 3 || normalized.length > 500) throw new Error('Delivery attempt note 3 se 500 characters ka hona chahiye.');
  return normalized;
}
export async function recordOwnerStoreDeliveryAttemptFailure(orderId: string, outcome: StoreOrderDeliveryFailureOutcome, reason: string): Promise<void> {
  assertUuid(orderId, 'order');
  const normalizedReason = validateStoreOrderDeliveryFailure(outcome, reason);
  const { error } = await requireOnlineClient().rpc('owner_record_store_delivery_attempt_failure', {
    p_order_id: orderId, p_outcome: outcome, p_reason: normalizedReason,
  });
  if (error) throwRpcError(error, 'Failed delivery attempt could not be recorded.');
}
export function validateStoreOrderDispatchItems(items: Array<{ orderItemId: string; quantity: number }>): Array<{ order_item_id: string; quantity: number }> {
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) throw new Error('Kam az kam aik dispatch item select karein.');
  const seen = new Set<string>();
  return items.map((item) => {
    if (!item || typeof item.orderItemId !== 'string' || !/^[0-9a-f-]{36}$/i.test(item.orderItemId)
      || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 || seen.has(item.orderItemId)) throw new Error('Har dispatch item ki quantity 1 se 99 ke darmiyan honi chahiye.');
    seen.add(item.orderItemId);
    return { order_item_id: item.orderItemId, quantity: item.quantity };
  });
}
export async function recordOwnerStoreOrderDispatch(orderId: string, items: Array<{ orderItemId: string; quantity: number }>, note = ''): Promise<void> {
  assertUuid(orderId, 'order');
  const normalizedItems = validateStoreOrderDispatchItems(items);
  const normalizedNote = note.trim();
  if (normalizedNote && (normalizedNote.length < 3 || normalizedNote.length > 500)) throw new Error('Dispatch note 3 se 500 characters ka hona chahiye.');
  const { error } = await requireOnlineClient().rpc('owner_record_store_order_dispatch', { p_order_id: orderId, p_items: normalizedItems, p_note: normalizedNote || null });
  if (error) throwRpcError(error, 'Partial dispatch could not be recorded.');
}
export async function markOwnerStoreOrderCashReceived(orderId: string): Promise<void> {
  assertUuid(orderId, 'order');
  const { error } = await requireOnlineClient().rpc('owner_mark_store_order_cash_received', { p_order_id: orderId });
  if (error) throwRpcError(error, 'COD cash receipt could not be recorded.');
}
export async function fetchOwnerStorePaymentProofPreview(orderId: string): Promise<StorePaymentProofPreview> {
  assertUuid(orderId, 'order');
  const { data, error } = await requireOnlineClient().functions.invoke('store-payment-proof', { body: { action: 'owner_preview', order_id: orderId } });
  if (error || data?.ok !== true || typeof data.preview_url !== 'string' || typeof data.capability !== 'string') {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Private payment evidence is unavailable.');
  }
  return data as StorePaymentProofPreview;
}

export async function fetchAdminStoreOrders(filters: StoreOrderFilters = {}, limit = 50, offset = 0): Promise<StoreOrderSummary[]> {
  const { data, error } = await requireOnlineClient().functions.invoke('admin-store-order-inspection', {
    body: { action: 'list', business_id: filters.businessId || null,
      payment_status: filters.paymentStatus || null, fulfillment_status: filters.fulfillmentStatus || null,
      limit: Math.max(1, Math.min(100, limit)), offset: Math.max(0, Math.min(10000, offset)) },
  });
  if (error || data?.ok !== true || !Array.isArray(data.orders)) throw new Error(typeof data?.error === 'string' ? data.error : 'Read-only order inspection could not be loaded.');
  return data.orders as StoreOrderSummary[];
}
export async function fetchAdminStoreOrderDetail(orderId: string): Promise<StoreOrderDetail> {
  assertUuid(orderId, 'order');
  const { data, error } = await requireOnlineClient().functions.invoke('admin-store-order-inspection', { body: { action: 'detail', order_id: orderId } });
  if (error || data?.ok !== true || !data.detail || typeof data.detail !== 'object') throw new Error(typeof data?.error === 'string' ? data.error : 'Order details are unavailable.');
  return data.detail as StoreOrderDetail;
}
export async function fetchAdminStorePaymentProofPreview(orderId: string): Promise<StorePaymentProofPreview> {
  assertUuid(orderId, 'order');
  const { data, error } = await requireOnlineClient().functions.invoke('store-payment-proof', { body: { action: 'admin_preview', order_id: orderId } });
  if (error || data?.ok !== true || typeof data.preview_url !== 'string' || typeof data.capability !== 'string') throw new Error(typeof data?.error === 'string' ? data.error : 'Private payment evidence is unavailable.');
  return data as StorePaymentProofPreview;
}

export async function fetchPrivateStoreProofObjectUrl(preview: StorePaymentProofPreview): Promise<string> {
  const response = await fetch(preview.preview_url, {
    method: 'POST', headers: { 'X-Media-Capability': preview.capability }, cache: 'no-store',
    credentials: 'omit', referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error('Private payment screenshot could not be opened. Please refresh and retry.');
  const blob = await response.blob();
  const contentType = (response.headers.get('content-type') || blob.type).split(';')[0].trim().toLowerCase();
  if (contentType !== 'image/webp' || blob.size <= 0 || blob.size > 8 * 1024 * 1024) throw new Error('The private payment screenshot failed its image validation.');
  return URL.createObjectURL(blob);
}

const fulfillmentTransitions: Record<StoreOrderFulfillmentStatus, StoreOrderFulfillmentStatus[]> = {
  pending: ['accepted', 'rejected', 'cancelled'], accepted: ['processing', 'cancelled'],
  rejected: [], processing: ['ready', 'cancelled'], ready: ['out_for_delivery', 'completed', 'cancelled'],
  out_for_delivery: ['completed', 'cancelled'], completed: [], cancelled: [],
};
export function getOwnerAllowedFulfillmentTransitions(order: StoreOrderSummary, items?: StoreOrderItem[]): StoreOrderFulfillmentStatus[] {
  let next = [...fulfillmentTransitions[order.fulfillment_status]];
  if (order.dispatch_tracking_required && items?.some((item) => (item.remaining_quantity ?? item.quantity) > 0)) next = next.filter((status) => status !== 'completed');
  if (items?.some((item) => (item.dispatched_quantity ?? 0) > 0)) next = next.filter((status) => status !== 'cancelled');
  if (order.payment_method !== 'cod' && order.payment_status !== 'verified') next = next.filter((status) => !['processing', 'ready', 'out_for_delivery', 'completed'].includes(status));
  if (['pending_verification', 'verified', 'cash_received'].includes(order.payment_status)) next = next.filter((status) => !['cancelled', 'rejected'].includes(status));
  return next;
}
export function canOwnerRecordCodCashReceived(order: StoreOrderSummary): boolean {
  return order.payment_method === 'cod' && order.fulfillment_status === 'completed' && order.payment_status === 'cash_due';
}
