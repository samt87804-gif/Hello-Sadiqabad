export type CustomerOrderHistoryKind = 'none' | 'first' | 'repeat' | 'unknown';

export interface CustomerOrderHistoryIndicator {
  kind: CustomerOrderHistoryKind;
  label: string;
  description: string;
}

/**
 * Classifies only the saved customer's linked, non-deleted order history.
 * This is a factual history indicator, not a payment, fulfilment, or loyalty segment.
 */
export function getCustomerOrderHistoryIndicator(orderCount: unknown): CustomerOrderHistoryIndicator {
  if (typeof orderCount !== 'number' || !Number.isSafeInteger(orderCount) || orderCount < 0) {
    return {
      kind: 'unknown',
      label: 'History unavailable',
      description: 'A reliable linked-order count is not available for this customer.',
    };
  }

  if (orderCount === 0) {
    return {
      kind: 'none',
      label: 'No linked orders',
      description: 'No non-deleted orders are currently linked to this saved customer in this business.',
    };
  }

  if (orderCount === 1) {
    return {
      kind: 'first',
      label: 'First recorded order',
      description: 'One non-deleted order is linked to this saved customer in this business. This describes recorded history, not the customer’s first-ever purchase.',
    };
  }

  return {
    kind: 'repeat',
    label: 'Repeat customer',
    description: `${orderCount} non-deleted orders are linked to this saved customer in this business, including orders that may be unpaid or cancelled.`,
  };
}
