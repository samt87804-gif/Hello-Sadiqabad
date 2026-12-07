import { getSupabaseClient } from './supabase';
import { normalizePkPhone } from './phone';

export interface OwnerBusinessSummary {
  period_days: 1 | 7 | 30 | 90;
  start_date: string;
  end_date: string;
  sales_amount: number;
  orders_count: number;
  expenses_amount: number;
  today_sales_amount: number;
  today_orders_count: number;
  today_expenses_amount: number;
  cash_due_amount: number;
  active_customers_count: number;
  series: Array<{ date: string; sales_amount: number; orders_count: number; expenses_amount: number }>;
}
export interface OwnerBusinessCustomer {
  id: string;
  business_id: string;
  full_name: string;
  phone_e164: string;
  email: string | null;
  delivery_address: string | null;
  area_id: string | null;
  notes: string | null;
  last_order_at: string | null;
  order_count: number;
  created_at: string;
  updated_at: string;
}
export interface OwnerBusinessExpense {
  id: string;
  business_id: string;
  expense_date: string;
  category: 'inventory' | 'rent' | 'utilities' | 'salaries' | 'transport' | 'marketing' | 'maintenance' | 'packaging' | 'other';
  description: string;
  amount_pkr: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}
export interface OwnerExpensePage {
  items: OwnerBusinessExpense[];
  total: number;
  amount_total: number;
}
export interface OwnerManualOrderInput {
  businessId: string;
  customerId?: string | null;
  customerName: string;
  phone: string;
  items: Array<{ product_id: string; variant_id?: string | null; quantity: number }>;
  deliveryAddress: string;
  areaId: string;
  deliveryFeePkr: number;
}
export interface OwnerManualOrderResult {
  order_id: string;
  order_number: string;
  total_pkr: number;
  payment_status: 'cash_due' | 'cash_received';
  fulfillment_status: string;
}
function onlineClient() {
  const client = getSupabaseClient();
  if (!client) throw new Error('A signed-in Owner connection is required.');
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Internet connection is required. No Owner records were saved offline.');
  }
  return client;
}
function assertUuid(value: string, label: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error('Select a valid ' + label + '.');
  }
}
function throwError(error: { message?: string } | null, fallback: string): never {
  throw new Error(error?.message || fallback);
}
export async function fetchOwnerBusinessSummary(businessId: string, days: 1 | 7 | 30 | 90): Promise<OwnerBusinessSummary> {
  assertUuid(businessId, 'business');
  const { data, error } = await onlineClient().rpc('owner_dashboard_business_summary', { p_business_id: businessId, p_days: days });
  if (error) throwError(error, 'Business financial report could not be loaded.');
  if (!data || typeof data !== 'object' || !Array.isArray((data as OwnerBusinessSummary).series)) {
    throw new Error('Business financial report response was invalid.');
  }
  return data as OwnerBusinessSummary;
}
export async function fetchOwnerBusinessCustomers(businessId: string, search = '', limit = 50, offset = 0): Promise<OwnerBusinessCustomer[]> {
  assertUuid(businessId, 'business');
  const query = search.trim();
  const normalized = normalizePkPhone(query);
  const { data, error } = await onlineClient().rpc('owner_list_business_customers', {
    p_business_id: businessId, p_search: normalized || query || null,
    p_limit: Math.max(1, Math.min(100, limit)), p_offset: Math.max(0, Math.min(10000, offset)),
  });
  if (error) throwError(error, 'Customer records could not be loaded.');
  if (!Array.isArray(data)) throw new Error('Customer response was invalid.');
  return data as OwnerBusinessCustomer[];
}
export async function saveOwnerBusinessCustomer(input: {
  businessId: string; customerId?: string | null; fullName: string; phone: string;
  email?: string; deliveryAddress?: string; areaId?: string | null; notes?: string;
}): Promise<OwnerBusinessCustomer> {
  assertUuid(input.businessId, 'business');
  if (input.customerId) assertUuid(input.customerId, 'customer');
  const phone = normalizePkPhone(input.phone);
  if (!phone) throw new Error('Enter a valid Pakistani mobile number.');
  const { data, error } = await onlineClient().rpc('owner_upsert_business_customer', {
    p_business_id: input.businessId, p_customer_id: input.customerId || null,
    p_full_name: input.fullName.trim(), p_phone_e164: phone,
    p_email: input.email?.trim() || null, p_delivery_address: input.deliveryAddress?.trim() || null,
    p_area_id: input.areaId || null, p_notes: input.notes?.trim() || null,
  });
  if (error) throwError(error, 'Customer could not be saved.');
  if (!data || typeof data !== 'object' || typeof (data as OwnerBusinessCustomer).id !== 'string') {
    throw new Error('Customer save response was invalid.');
  }
  return data as OwnerBusinessCustomer;
}
export async function archiveOwnerBusinessCustomer(businessId: string, customerId: string): Promise<void> {
  assertUuid(businessId, 'business'); assertUuid(customerId, 'customer');
  const { error } = await onlineClient().rpc('owner_archive_business_customer', { p_business_id: businessId, p_customer_id: customerId });
  if (error) throwError(error, 'Customer could not be archived.');
}
export async function fetchOwnerBusinessExpenses(input: {
  businessId: string; startDate?: string | null; endDate?: string | null; search?: string; limit?: number; offset?: number;
}): Promise<OwnerExpensePage> {
  assertUuid(input.businessId, 'business');
  const { data, error } = await onlineClient().rpc('owner_list_business_expenses', {
    p_business_id: input.businessId, p_start_date: input.startDate || null, p_end_date: input.endDate || null,
    p_search: input.search?.trim() || null, p_limit: Math.max(1, Math.min(100, input.limit ?? 50)),
    p_offset: Math.max(0, Math.min(10000, input.offset ?? 0)),
  });
  if (error) throwError(error, 'Expenses could not be loaded.');
  if (!data || typeof data !== 'object' || !Array.isArray((data as OwnerExpensePage).items)) {
    throw new Error('Expense response was invalid.');
  }
  return data as OwnerExpensePage;
}
export async function saveOwnerBusinessExpense(input: {
  businessId: string; expenseId?: string | null; expenseDate: string; category: OwnerBusinessExpense['category'];
  description: string; amountPkr: number; notes?: string;
}): Promise<OwnerBusinessExpense> {
  assertUuid(input.businessId, 'business');
  if (input.expenseId) assertUuid(input.expenseId, 'expense');
  const { data, error } = await onlineClient().rpc('owner_upsert_business_expense', {
    p_business_id: input.businessId, p_expense_id: input.expenseId || null,
    p_expense_date: input.expenseDate, p_category: input.category, p_description: input.description.trim(),
    p_amount_pkr: input.amountPkr, p_notes: input.notes?.trim() || null,
  });
  if (error) throwError(error, 'Expense could not be saved.');
  if (!data || typeof data !== 'object' || typeof (data as OwnerBusinessExpense).id !== 'string') {
    throw new Error('Expense save response was invalid.');
  }
  return data as OwnerBusinessExpense;
}
export async function archiveOwnerBusinessExpense(businessId: string, expenseId: string): Promise<void> {
  assertUuid(businessId, 'business'); assertUuid(expenseId, 'expense');
  const { error } = await onlineClient().rpc('owner_archive_business_expense', { p_business_id: businessId, p_expense_id: expenseId });
  if (error) throwError(error, 'Expense could not be archived.');
}
export async function createOwnerManualStoreOrder(input: OwnerManualOrderInput): Promise<OwnerManualOrderResult> {
  assertUuid(input.businessId, 'business'); assertUuid(input.areaId, 'area');
  if (input.customerId) assertUuid(input.customerId, 'customer');
  const phone = normalizePkPhone(input.phone);
  if (!phone) throw new Error('Enter a valid Pakistani mobile number.');
  const { data, error } = await onlineClient().rpc('owner_create_manual_store_order', {
    p_business_id: input.businessId, p_customer_id: input.customerId || null,
    p_customer_name: input.customerName.trim(), p_phone_e164: phone, p_items: input.items,
    p_delivery_address: input.deliveryAddress.trim(), p_area_id: input.areaId,
    p_delivery_fee_pkr: input.deliveryFeePkr,
  });
  if (error) throwError(error, 'Manual order could not be created.');
  if (!data || typeof data !== 'object' || typeof (data as OwnerManualOrderResult).order_id !== 'string') {
    throw new Error('Manual order response was invalid.');
  }
  return data as OwnerManualOrderResult;
}
export async function updateOwnerManualStoreOrder(orderId: string, input: OwnerManualOrderInput & {
  customerId: string;
}): Promise<void> {
  assertUuid(orderId, 'order'); assertUuid(input.businessId, 'business');
  assertUuid(input.customerId, 'customer'); assertUuid(input.areaId, 'area');
  const phone = normalizePkPhone(input.phone);
  if (!phone) throw new Error('Enter a valid Pakistani mobile number.');
  const { error } = await onlineClient().rpc('owner_update_store_order', {
    p_order_id: orderId, p_customer_id: input.customerId, p_customer_name: input.customerName.trim(),
    p_phone_e164: phone, p_delivery_address: input.deliveryAddress.trim(), p_area_id: input.areaId,
    p_delivery_fee_pkr: input.deliveryFeePkr, p_items: input.items,
  });
  if (error) throwError(error, 'Manual order could not be updated.');
}
export async function archiveOwnerManualStoreOrder(orderId: string): Promise<void> {
  assertUuid(orderId, 'order');
  const { error } = await onlineClient().rpc('owner_archive_store_order', { p_order_id: orderId });
  if (error) throwError(error, 'Order could not be archived.');
}
