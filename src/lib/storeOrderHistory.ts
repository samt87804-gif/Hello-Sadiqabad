import type { StoreOrderHistoryEvent } from './storeOrders';

const fulfillmentLabels: Record<string, string> = {
  pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', processing: 'Processing', ready: 'Ready',
  out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled',
};

export function getStoreOrderHistoryPresentation(event: StoreOrderHistoryEvent): { title: string; detail?: string } {
  switch (event.action) {
    case 'guest.store_order_created': return { title: 'Order placed' };
    case 'owner.store_order_duplicated': return { title: 'Order duplicated', detail: event.source_order_number ? `Copied from ${event.source_order_number}` : 'Created from an existing order' };
    case 'guest.store_payment_proof_submitted': return { title: 'Payment proof submitted' };
    case 'owner.store_payment_proof_verify': return { title: 'Payment verified' };
    case 'owner.store_payment_proof_reject':
      return { title: 'Payment proof rejected', detail: event.rejection_reason?.trim() || 'Rejection reason was not recorded.' };
    case 'owner.store_order_fulfillment_updated': {
      const from = event.from_status ? (fulfillmentLabels[event.from_status] ?? event.from_status) : '';
      const to = event.to_status ? (fulfillmentLabels[event.to_status] ?? event.to_status) : 'Updated';
      const detail = from ? `${from} → ${to}` : to;
      if (to === 'Rejected') return { title: 'Order rejected', detail: event.decision_reason?.trim() ? `${detail} · ${event.decision_reason.trim()}` : detail };
      if (to === 'Accepted') return { title: 'Order accepted', detail: event.decision_reason?.trim() ? `${detail} · ${event.decision_reason.trim()}` : detail };
      return { title: to === 'Cancelled' ? 'Order cancelled' : 'Order status updated', detail: to === 'Cancelled' && event.cancellation_reason ? `${detail} · ${event.cancellation_reason}` : detail };
    }
    case 'owner.store_order_cash_received': return { title: 'COD cash received' };
    case 'owner.store_order_delivery_attempt_failed': {
      const labels: Record<string, string> = { customer_unavailable: 'Customer unavailable', address_issue: 'Address issue', customer_rescheduled: 'Customer requested reschedule', other: 'Other delivery issue' };
      const outcome = event.delivery_outcome ? (labels[event.delivery_outcome] ?? event.delivery_outcome) : 'Delivery failed';
      const attempt = event.attempt_number ? `Attempt ${event.attempt_number} · ` : '';
      return { title: `${attempt}${outcome}`, detail: event.delivery_reason?.trim() || 'No additional delivery note was recorded.' };
    }
    default: return { title: 'Order activity' };
  }
}

export function getStoreOrderHistoryActor(event: StoreOrderHistoryEvent): string {
  return event.actor_label?.trim() || 'Unknown actor';
}
