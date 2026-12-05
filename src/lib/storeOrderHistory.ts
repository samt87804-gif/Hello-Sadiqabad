import type { StoreOrderHistoryEvent } from './storeOrders';

const fulfillmentLabels: Record<string, string> = {
  pending: 'Pending', accepted: 'Accepted', processing: 'Processing', ready: 'Ready',
  out_for_delivery: 'Out for delivery', completed: 'Completed', cancelled: 'Cancelled',
};

export function getStoreOrderHistoryPresentation(event: StoreOrderHistoryEvent): { title: string; detail?: string } {
  switch (event.action) {
    case 'guest.store_order_created': return { title: 'Order placed' };
    case 'guest.store_payment_proof_submitted': return { title: 'Payment proof submitted' };
    case 'owner.store_payment_proof_verify': return { title: 'Payment verified' };
    case 'owner.store_payment_proof_reject':
      return { title: 'Payment proof rejected', detail: event.rejection_reason?.trim() || 'Rejection reason was not recorded.' };
    case 'owner.store_order_fulfillment_updated': {
      const from = event.from_status ? (fulfillmentLabels[event.from_status] ?? event.from_status) : '';
      const to = event.to_status ? (fulfillmentLabels[event.to_status] ?? event.to_status) : 'Updated';
      return { title: 'Order status updated', detail: from ? `${from} → ${to}` : to };
    }
    case 'owner.store_order_cash_received': return { title: 'COD cash received' };
    default: return { title: 'Order activity' };
  }
}

export function getStoreOrderHistoryActor(event: StoreOrderHistoryEvent): string {
  return event.actor_label?.trim() || 'Unknown actor';
}
