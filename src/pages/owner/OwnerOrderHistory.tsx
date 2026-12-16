import React, { useEffect, useState } from 'react';
import { AppHeader } from '../../components/layout/AppHeader';
import { AppFooter } from '../../components/layout/AppFooter';
import { GlobalWhatsAppButton } from '../../components/layout/GlobalWhatsAppButton';
import { OwnerNav } from '../../components/owner/OwnerNav';
import { OwnerBusinessContext } from '../../components/owner/OwnerBusinessContext';
import { DemoModeNotice } from '../../components/ui/DemoModeNotice';
import { Card } from '../../components/ui/Surface';
import { useAuth } from '../../lib/auth';
import { fetchOwnerListings } from '../../lib/api';
import { fetchOwnerStoreOrders, type StoreOrderSummary } from '../../lib/storeOrders';
import type { BusinessPublicView } from '../../types/directory';

const money = (value: number) => new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 2 }).format(Number(value || 0));
const dateTime = (value: string) => new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }).format(new Date(value));

export function OwnerOrderHistory() {
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState<BusinessPublicView[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [loadingBusinesses, setLoadingBusinesses] = useState(true);
  const [orders, setOrders] = useState<StoreOrderSummary[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!user?.id) { setBusinesses([]); setBusinessId(''); setLoadingBusinesses(false); return () => { active = false; }; }
    setLoadingBusinesses(true);
    void fetchOwnerListings(user.id).then((rows) => {
      if (!active) return;
      setBusinesses(rows);
      setBusinessId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id ?? '');
    }).catch(() => { if (active) setError('Business history could not be loaded.'); })
      .finally(() => { if (active) setLoadingBusinesses(false); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    if (!businessId) { setOrders([]); setLoadingOrders(false); return () => { active = false; }; }
    setLoadingOrders(true); setError('');
    void fetchOwnerStoreOrders(businessId, {}, 100, 0).then((rows) => { if (active) setOrders(rows); })
      .catch((reason) => { if (active) { setOrders([]); setError(reason instanceof Error ? reason.message : 'Historical orders could not be loaded.'); } })
      .finally(() => { if (active) setLoadingOrders(false); });
    return () => { active = false; };
  }, [businessId]);

  return <>
    <AppHeader />
    <div className="min-h-[70vh] bg-surface-container-low/30">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:py-7 space-y-4">
        <OwnerNav />
        <DemoModeNotice />
        <OwnerBusinessContext businesses={businesses} selectedBusinessId={businessId} onSelect={setBusinessId} loading={loadingBusinesses} />
        <Card className="p-5 sm:p-6 space-y-3">
          <div><p className="text-xs font-bold uppercase tracking-widest text-primary">Read-only archive</p><h1 className="text-2xl font-extrabold text-on-surface">Past order history</h1><p className="mt-1 text-sm text-on-surface-variant">Naye orders, checkout, payment actions aur fulfilment management band hain. Purane records sirf dekhne ke liye preserve kiye gaye hain.</p></div>
          {error && <p role="alert" className="rounded-xl bg-error-container/30 p-3 text-sm text-error">{error}</p>}
          {loadingOrders ? <p className="py-6 text-center text-sm text-on-surface-variant">Loading history…</p>
            : orders.length === 0 ? <p className="rounded-xl bg-surface-container-low p-5 text-center text-sm text-on-surface-variant">Is business ke liye koi historical order record nahi mila.</p>
            : <div className="space-y-2">{orders.map((order) => <article key={order.order_id} className="rounded-xl border border-outline-variant/40 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold text-on-surface">{order.order_number}</p><p className="mt-1 text-xs text-on-surface-variant">{order.customer_name} · {dateTime(order.created_at)}</p><p className="mt-1 text-xs text-on-surface-variant">{order.item_count} product item(s) · {order.payment_method.replaceAll('_', ' ')}</p></div><p className="font-bold tabular-nums text-on-surface">{money(order.total_pkr)}</p></div>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px]"><span className="rounded-full bg-surface-container-low px-2.5 py-1 text-on-surface-variant">Payment: {order.payment_status.replaceAll('_', ' ')}</span><span className="rounded-full bg-surface-container-low px-2.5 py-1 text-on-surface-variant">Status: {order.fulfillment_status.replaceAll('_', ' ')}</span><span className="rounded-full bg-surface-container-low px-2.5 py-1 text-on-surface-variant">Historical record</span></div>
            </article>)}</div>}
        </Card>
      </div>
    </div>
    <AppFooter />
    <GlobalWhatsAppButton />
  </>;
}
