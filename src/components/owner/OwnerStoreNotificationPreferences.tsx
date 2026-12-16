import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import {
  DEFAULT_OWNER_STORE_NOTIFICATION_PREFERENCES,
  fetchOwnerStoreNotificationPreferences,
  saveOwnerStoreNotificationPreferences,
  type OwnerStoreNotificationPreferenceValues,
} from '../../lib/storeOrderNotifications';

interface OwnerNotificationBusinessOption { id: string; name_en: string; name_ur?: string | null; }
const preferenceItems = [
  { key: 'new_order_enabled', en: 'New order notification', ur: 'نئے آرڈر کی اطلاع', detailEn: 'Immediately when a new customer order is placed.', detailUr: 'نیا کسٹمر آرڈر موصول ہوتے ہی۔' },
  { key: 'payment_review_reminder_enabled', en: 'Payment proof awaiting review', ur: 'ادائیگی ثبوت کی جانچ باقی', detailEn: 'Reminder after 1 hour if submitted proof is still pending.', detailUr: 'ثبوت جمع ہونے کے ایک گھنٹے بعد، اگر جانچ باقی ہو۔' },
  { key: 'missing_payment_proof_reminder_enabled', en: 'Online payment proof missing', ur: 'آن لائن ادائیگی کا ثبوت موصول نہیں ہوا', detailEn: 'Reminder after 2 hours if online proof has not been submitted.', detailUr: 'دو گھنٹے بعد، اگر آن لائن ثبوت جمع نہ ہو۔' },
  { key: 'unaccepted_order_reminder_enabled', en: 'Order awaiting acceptance', ur: 'آرڈر قبول ہونے کا منتظر', detailEn: 'Alert after 30 minutes if the order is still pending.', detailUr: 'تیس منٹ بعد، اگر آرڈر ابھی زیرِ التوا ہو۔' },
  { key: 'processing_delay_alert_enabled', en: 'Processing delay alert', ur: 'آرڈر کی تیاری میں تاخیر', detailEn: 'Alert after 24 hours in Processing.', detailUr: 'پروسیسنگ میں چوبیس گھنٹے گزرنے پر۔' },
] as const;
type PreferenceKey = typeof preferenceItems[number]['key'];

export function OwnerStoreNotificationPreferences({ businesses, selectedBusinessId }: {
  businesses: OwnerNotificationBusinessOption[]; selectedBusinessId: string;
}) {
  const { isUrdu } = useI18n();
  const [businessId, setBusinessId] = useState(selectedBusinessId || businesses[0]?.id || '');
  const [preferences, setPreferences] = useState<OwnerStoreNotificationPreferenceValues | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const requestSequence = useRef(0);

  useEffect(() => {
    if (selectedBusinessId && businesses.some((item) => item.id === selectedBusinessId)) setBusinessId(selectedBusinessId);
    else if (!businesses.some((item) => item.id === businessId)) setBusinessId(businesses[0]?.id || '');
  }, [selectedBusinessId, businesses, businessId]);

  useEffect(() => {
    const requestId = ++requestSequence.current;
    if (!businessId) { setPreferences(null); setLoading(false); return; }
    setPreferences({ business_id: businessId, ...DEFAULT_OWNER_STORE_NOTIFICATION_PREFERENCES });
    setMessage('');
    setLoading(true);
    void fetchOwnerStoreNotificationPreferences(businessId)
      .then((result) => { if (requestId === requestSequence.current) setPreferences(result); })
      .catch((error) => { if (requestId === requestSequence.current) setMessage(error instanceof Error ? error.message : 'Settings could not be loaded.'); })
      .finally(() => { if (requestId === requestSequence.current) setLoading(false); });
    return () => { requestSequence.current += 1; };
  }, [businessId]);

  const updatePreference = (key: PreferenceKey, checked: boolean) => {
    setPreferences((current) => current ? { ...current, [key]: checked } : current);
    setMessage('');
  };
  const save = async () => {
    if (!preferences || saving || loading) return;
    setSaving(true); setMessage('');
    try {
      setPreferences(await saveOwnerStoreNotificationPreferences(preferences));
      setMessage(isUrdu ? 'اطلاعات کی ترتیبات محفوظ ہو گئیں۔' : 'Notification preferences saved.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Settings could not be saved.'); }
    finally { setSaving(false); }
  };

  return <section className="rounded-2xl border border-outline-variant/40 bg-surface p-4 sm:p-5 space-y-4">
    <div>
      <h2 className="text-base font-bold text-on-surface">{isUrdu ? 'اسٹور آرڈر نوٹیفکیشن کی ترتیبات' : 'Store order notification settings'}</h2>
      <p className="mt-1 text-xs text-on-surface-variant">{isUrdu ? 'ہر کاروبار کی ترتیبات الگ ہیں۔ تمام الرٹس صرف آپ کے نجی Owner inbox میں آئیں گے۔' : 'Preferences are separate for each business. Alerts stay inside your private Owner inbox.'}</p>
    </div>
    {businesses.length === 0 ? <p className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">{isUrdu ? 'ترتیبات کے لیے پہلے کاروبار شامل کریں۔' : 'Add or claim a business to configure notifications.'}</p> : <>
      <label className="block text-xs font-semibold text-on-surface-variant">{isUrdu ? 'کاروبار منتخب کریں' : 'Business'}
        <select className="mt-1 min-h-11 w-full rounded-xl border border-outline-variant bg-surface px-3 text-sm text-on-surface" value={businessId} onChange={(event) => setBusinessId(event.target.value)}>
          {businesses.map((business) => <option key={business.id} value={business.id}>{business.name_en}</option>)}
        </select>
      </label>
      {loading ? <p className="text-sm text-on-surface-variant">{isUrdu ? 'ترتیبات لوڈ ہو رہی ہیں…' : 'Loading preferences…'}</p> : preferences && <div className="space-y-3">
        {preferenceItems.map((item) => <label key={item.key} className="flex items-start gap-3 rounded-xl border border-outline-variant/30 p-3 cursor-pointer">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={preferences[item.key]} onChange={(event) => updatePreference(item.key, event.target.checked)} />
          <span className="min-w-0"><span className="block text-sm font-semibold text-on-surface">{isUrdu ? item.ur : item.en}</span><span className="mt-0.5 block text-xs text-on-surface-variant">{isUrdu ? item.detailUr : item.detailEn}</span></span>
        </label>)}
        <button type="button" onClick={() => void save()} disabled={saving || loading} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-on-primary disabled:opacity-50">
          {saving ? (isUrdu ? 'محفوظ ہو رہا ہے…' : 'Saving…') : (isUrdu ? 'ترتیبات محفوظ کریں' : 'Save preferences')}
        </button>
      </div>}
    </>}
    {message && <p role="status" className="text-xs text-on-surface-variant">{message}</p>}
  </section>;
}
