import { getSupabaseClient } from './supabase';

export interface OwnerStoreNotificationPreferenceValues {
  business_id: string;
  new_order_enabled: boolean;
  payment_review_reminder_enabled: boolean;
  missing_payment_proof_reminder_enabled: boolean;
  unaccepted_order_reminder_enabled: boolean;
  processing_delay_alert_enabled: boolean;
}
export const DEFAULT_OWNER_STORE_NOTIFICATION_PREFERENCES: Omit<OwnerStoreNotificationPreferenceValues, 'business_id'> = {
  new_order_enabled: true,
  payment_review_reminder_enabled: true,
  missing_payment_proof_reminder_enabled: true,
  unaccepted_order_reminder_enabled: true,
  processing_delay_alert_enabled: true,
};
export function normalizeOwnerStoreNotificationPreferences(value: unknown): OwnerStoreNotificationPreferenceValues {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Notification preferences response was invalid.');
  const source = value as Record<string, unknown>;
  if (typeof source.business_id !== 'string' || Object.keys(DEFAULT_OWNER_STORE_NOTIFICATION_PREFERENCES).some((key) => typeof source[key] !== 'boolean')) {
    throw new Error('Notification preferences response was invalid.');
  }
  return {
    business_id: source.business_id,
    new_order_enabled: source.new_order_enabled as boolean,
    payment_review_reminder_enabled: source.payment_review_reminder_enabled as boolean,
    missing_payment_proof_reminder_enabled: source.missing_payment_proof_reminder_enabled as boolean,
    unaccepted_order_reminder_enabled: source.unaccepted_order_reminder_enabled as boolean,
    processing_delay_alert_enabled: source.processing_delay_alert_enabled as boolean,
  };
}
function onlineClient() {
  const client = getSupabaseClient();
  if (!client) throw new Error('A signed-in Owner connection is required.');
  if (typeof navigator !== 'undefined' && !navigator.onLine) throw new Error('Internet connection is required. Notification settings were not saved offline.');
  return client;
}
function assertBusinessId(value: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) throw new Error('Select a valid business.');
}
export async function fetchOwnerStoreNotificationPreferences(businessId: string): Promise<OwnerStoreNotificationPreferenceValues> {
  assertBusinessId(businessId);
  const { data, error } = await onlineClient().rpc('owner_get_store_notification_preferences', { p_business_id: businessId });
  if (error) throw new Error(error.message || 'Notification settings could not be loaded.');
  return normalizeOwnerStoreNotificationPreferences(data);
}
export async function saveOwnerStoreNotificationPreferences(preferences: OwnerStoreNotificationPreferenceValues): Promise<OwnerStoreNotificationPreferenceValues> {
  assertBusinessId(preferences.business_id);
  const { data, error } = await onlineClient().rpc('owner_save_store_notification_preferences', {
    p_business_id: preferences.business_id,
    p_new_order_enabled: preferences.new_order_enabled,
    p_payment_review_reminder_enabled: preferences.payment_review_reminder_enabled,
    p_missing_payment_proof_reminder_enabled: preferences.missing_payment_proof_reminder_enabled,
    p_unaccepted_order_reminder_enabled: preferences.unaccepted_order_reminder_enabled,
    p_processing_delay_alert_enabled: preferences.processing_delay_alert_enabled,
  });
  if (error) throw new Error(error.message || 'Notification settings could not be saved.');
  return normalizeOwnerStoreNotificationPreferences(data);
}
