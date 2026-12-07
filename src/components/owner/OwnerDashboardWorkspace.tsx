import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowUpRight, BarChart3, CalendarDays, CheckCircle2, Circle,
  Clock3, Crown, Download, Eye, FileBarChart2, Headphones, Inbox,
  MessageCircle, MessageSquare, Navigation, Package, Phone, RefreshCw,
  ShoppingBag, Star, Tag, WalletCards, Users, Edit3,
} from 'lucide-react';
import type { BusinessPublicView, OwnerDashboardStats } from '../../types/directory';
import type { StoreOrderSummary } from '../../lib/storeOrders';
import type { OwnerBusinessSummary } from '../../lib/ownerBusinessManagement';
import { OwnerFinancialChart } from './OwnerFinancialChart';
import { daysUntil } from '../../lib/format';
import { normalizePkPhone } from '../../lib/phone';
import { buildOwnerEngagementCsv, buildOwnerRecentOrdersCsv } from '../../lib/ownerDashboardExport';
import { OwnerEngagementChart } from './OwnerEngagementChart';
import { Badge, Card } from '../ui/Surface';
import { Button } from '../ui/Button';

type RangeDays = 1 | 7 | 30 | 90;
type ChecklistItem = { label: string; ur: string; done: boolean; step: string };
function money(value: number): string { return 'Rs. ' + Number(value || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 }); }
function dateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Karachi' }).format(date);
}
function downloadCsv(fileName: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = fileName; anchor.click();
  URL.revokeObjectURL(url);
}
function safeFileName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'business';
}
function KpiCard({ label, value, hint, icon: Icon, tone }: { label: string; value: number; hint: string; icon: React.ElementType; tone: string }) {
  return <Card className="relative overflow-hidden p-4 sm:p-5 flex flex-col justify-between min-h-32">
    <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs font-semibold text-on-surface-variant">{label}</p><p className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface tabular-nums">{value.toLocaleString('en-PK')}</p></div><span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${tone}`}><Icon className="w-5 h-5" /></span></div>
    <p className="mt-3 text-[11px] text-on-surface-variant">{hint}</p>
  </Card>;
}
function statusLabel(value: string): string { return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function paymentVariant(value: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (value === 'verified' || value === 'cash_received') return 'success';
  if (value === 'rejected') return 'danger';
  if (value === 'pending_verification' || value === 'awaiting_proof' || value === 'cash_due') return 'warning';
  return 'neutral';
}
function fulfilmentVariant(value: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (value === 'completed') return 'success';
  if (value === 'cancelled') return 'danger';
  if (value === 'pending') return 'warning';
  return 'neutral';
}

export function OwnerDashboardWorkspace({
  business, ownerName, stats, planCode, days, onDaysChange, onRefresh,
  newInquiriesCount, unansweredReviewsCount, activeOffersCount, recentOrders,
  recentOrdersLoading, recentOrdersError, checklist, completenessPct, waDigits,
  financialSummary, financialSummaryLoading, onExportFinancial,
}: {
  business: BusinessPublicView; ownerName?: string | null; stats: OwnerDashboardStats | null;
  planCode: 'free' | 'premium'; days: RangeDays; onDaysChange: (days: RangeDays) => void;
  onRefresh: () => void; newInquiriesCount: number; unansweredReviewsCount: number; activeOffersCount: number;
  recentOrders: StoreOrderSummary[]; recentOrdersLoading: boolean; recentOrdersError: string | null;
  checklist: ChecklistItem[]; completenessPct: number; waDigits: string;
  financialSummary: OwnerBusinessSummary | null; financialSummaryLoading: boolean; onExportFinancial: () => void;
}) {
  const planDaysLeft = business.plan_expires_at ? daysUntil(business.plan_expires_at) : null;
  const isPremium = planCode === 'premium';
  const paymentCounts = recentOrders.reduce<Record<string, number>>((counts, order) => {
    counts[order.payment_status] = (counts[order.payment_status] ?? 0) + 1; return counts;
  }, {});
  const customers = new Map<string, number>();
  if (isPremium) recentOrders.forEach((order) => {
    const phoneKey = normalizePkPhone(order.phone) || order.phone;
    customers.set(phoneKey, (customers.get(phoneKey) ?? 0) + 1);
  });
  const uniqueCustomers = customers.size;
  const repeatCustomers = [...customers.values()].filter((count) => count > 1).length;
  const openOrders = recentOrders.filter((order) => !['completed', 'cancelled'].includes(order.fulfillment_status)).length;
  const needsPaymentReview = recentOrders.filter((order) => ['pending_verification', 'awaiting_proof'].includes(order.payment_status)).length;
  const confirmedPayments = recentOrders.filter((order) => ['verified', 'cash_received'].includes(order.payment_status)).length;
  const cashDue = paymentCounts.cash_due ?? 0;
  const engagementTotal = stats ? stats.totals.calls + stats.totals.whatsapp + stats.totals.directions + stats.totals.shares : 0;
  const todayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const todayEngagement = stats?.series.find((row) => row.stat_date === todayKey) ?? { views: 0, calls: 0, whatsapp: 0, directions: 0, shares: 0 };
  const exportEngagement = () => {
    if (!stats) return;
    downloadCsv(`${safeFileName(business.name_en)}-engagement-${days}d.csv`, buildOwnerEngagementCsv(stats, business.name_en, days));
  };
  const exportOrders = () => downloadCsv(`${safeFileName(business.name_en)}-recent-orders.csv`, buildOwnerRecentOrdersCsv(recentOrders, business.name_en));
  const quickActions = [
    { to: `/owner/listings/${business.id}`, icon: Edit3, label: 'Edit Listing', detail: 'Profile details' },
    { to: '/owner/products', icon: Package, label: 'Products', detail: 'Catalogue' },
    { to: '/owner/store-settings', icon: WalletCards, label: 'Payment Setup', detail: 'Store methods' },
    { to: '/owner/orders?new=1', icon: ShoppingBag, label: 'Add Order', detail: 'Create manual cash order' },
    { to: '/owner/orders', icon: ShoppingBag, label: 'Store Orders', detail: 'Payments & fulfilment' },
    { to: '/owner/customers', icon: Users, label: 'Customers', detail: 'Customer book' },
    { to: '/owner/expenses', icon: WalletCards, label: 'Expenses', detail: 'Record business costs' },
    { to: '/owner/analytics', icon: BarChart3, label: 'Analytics', detail: 'Engagement reports' },
    { to: '/owner/reviews', icon: Star, label: 'Reviews', detail: 'Customer feedback' },
    { to: '/owner/plan', icon: Crown, label: 'Plan & Benefits', detail: 'Your entitlements' },
  ].filter((action) => isPremium || ['Edit Listing', 'Analytics', 'Reviews', 'Plan & Benefits'].includes(action.label));

  return <div className="space-y-5 sm:space-y-6">
    <section className="relative overflow-hidden rounded-3xl border border-outline-variant/35 bg-gradient-to-br from-primary/10 via-surface-container-lowest to-secondary/10 p-5 sm:p-7">
      <div className="absolute -right-12 -top-16 w-48 h-48 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
      <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        <div className="min-w-0 space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary inline-flex items-center gap-2"><Activity className="w-4 h-4" /> Owner Business Overview</p>
          <p className="text-sm text-on-surface-variant">{ownerName ? `Welcome back, ${ownerName}` : 'Welcome back'} · خوش آمدید</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-on-surface">{business.name_en}</h1>
            <Badge variant={business.status === 'published' ? 'success' : 'warning'}>{statusLabel(business.status)}</Badge>
            <Badge variant={isPremium ? 'gold' : 'neutral'}>{planCode.toUpperCase()} PLAN</Badge>
            {planDaysLeft !== null && planCode !== 'free' && <Badge variant={planDaysLeft <= 14 ? 'danger' : 'primary'}><Clock3 className="w-3 h-3 me-1" />{planDaysLeft} days left</Badge>}
          </div>
          {business.name_ur && <p className="font-urdu text-sm text-primary" dir="rtl">{business.name_ur}</p>}
          <p className="text-xs text-on-surface-variant">{business.category?.name_en ?? 'Business'} · {business.area?.name_en ?? 'Sadiqabad'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/business/${business.slug}`} className="min-h-11 px-4 rounded-xl border border-outline-variant bg-surface/80 text-xs font-bold inline-flex items-center gap-2 hover:border-primary/50">View Public Profile <ArrowUpRight className="w-4 h-4" /></Link>
          {isPremium && <>
            <Link to="/owner/orders?new=1" className="min-h-11 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-2 shadow-sm hover:brightness-110"><ShoppingBag className="w-4 h-4" /> Add Order</Link>
            <Link to="/owner/customers" className="min-h-11 px-4 rounded-xl border border-outline-variant bg-surface/80 text-xs font-bold inline-flex items-center gap-2 hover:border-primary/50"><Users className="w-4 h-4" /> Customers</Link>
            <Link to="/owner/expenses" className="min-h-11 px-4 rounded-xl border border-outline-variant bg-surface/80 text-xs font-bold inline-flex items-center gap-2 hover:border-primary/50"><WalletCards className="w-4 h-4" /> Expenses</Link>
            <Link to="/owner/orders" className="min-h-11 px-4 rounded-xl border border-outline-variant bg-surface/80 text-xs font-bold inline-flex items-center gap-2 hover:border-primary/50"><ShoppingBag className="w-4 h-4" /> Open Orders</Link>
          </>}
          <Button size="sm" variant="outline" onClick={onRefresh} leftIcon={<RefreshCw className="w-4 h-4" />}>Refresh</Button>
        </div>
      </div>
    </section>

    <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div><h2 className="text-base font-bold text-on-surface">Business performance</h2><p className="text-xs text-on-surface-variant">Measured public-profile engagement for the selected reporting window</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-xl border border-outline-variant/50 bg-surface-container-low p-1" role="group" aria-label="Performance reporting period">
          {([1, 7, 30, 90] as const).map((range) => <button key={range} type="button" onClick={() => onDaysChange(range)} aria-pressed={days === range} className={`min-h-9 px-3 rounded-lg text-xs font-bold transition-colors ${days === range ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}>{range === 1 ? 'Today' : range + 'D'}</button>)}
        </div>
        <Button size="sm" variant="outline" disabled={!stats} onClick={exportEngagement} leftIcon={<Download className="w-4 h-4" />}>Export report</Button>
      </div>
    </section>

    {stats && <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard label="Profile views" value={stats.totals.views} hint={`Today: ${todayEngagement.views.toLocaleString('en-PK')}`} icon={Eye} tone="bg-primary/10 text-primary" />
        <KpiCard label="Phone calls" value={stats.totals.calls} hint={`Today: ${todayEngagement.calls.toLocaleString('en-PK')} · Call button taps`} icon={Phone} tone="bg-amber-500/10 text-amber-700" />
        <KpiCard label="WhatsApp clicks" value={stats.totals.whatsapp} hint={`Today: ${todayEngagement.whatsapp.toLocaleString('en-PK')} · Button taps`} icon={MessageSquare} tone="bg-emerald-500/10 text-emerald-700" />
        <KpiCard label="Directions" value={stats.totals.directions} hint={`Today: ${todayEngagement.directions.toLocaleString('en-PK')} · Map direction taps`} icon={Navigation} tone="bg-sky-500/10 text-sky-700" />
        <KpiCard label="Shares" value={stats.totals.shares} hint={`Today: ${todayEngagement.shares.toLocaleString('en-PK')} · Share button taps`} icon={ArrowUpRight} tone="bg-violet-500/10 text-violet-700" />
        <KpiCard label="Total interactions" value={engagementTotal} hint={`Today: ${(todayEngagement.calls + todayEngagement.whatsapp + todayEngagement.directions + todayEngagement.shares).toLocaleString('en-PK')} · Calls + WhatsApp + Directions + Shares`} icon={Activity} tone="bg-indigo-500/10 text-indigo-700" />
      </section>}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div><h3 className="text-base font-bold text-on-surface">Business finances</h3><p className="text-xs text-on-surface-variant">Collected sales, orders and recorded expenses · Pakistan time</p></div>
          {isPremium && <Button size="sm" variant="outline" disabled={!financialSummary} onClick={onExportFinancial} leftIcon={<Download className="w-4 h-4" />}>Export financial report</Button>}
        </div>
        {isPremium ? (
          <>
            {financialSummaryLoading ? <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">{[1,2,3,4].map((item) => <div key={item} className="h-28 rounded-2xl bg-surface-container-low animate-pulse" />)}</div>
              : financialSummary ? <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  <Card className="p-4"><p className="text-xs font-semibold text-on-surface-variant">Collected sales</p><p className="mt-2 text-2xl font-extrabold tabular-nums text-on-surface">Rs. {Number(financialSummary.sales_amount || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}</p><p className="mt-2 text-[11px] text-on-surface-variant">Today: Rs. {Number(financialSummary.today_sales_amount || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}</p></Card>
                  <Card className="p-4"><p className="text-xs font-semibold text-on-surface-variant">Total orders</p><p className="mt-2 text-2xl font-extrabold tabular-nums text-on-surface">{Number(financialSummary.orders_count || 0).toLocaleString('en-PK')}</p><p className="mt-2 text-[11px] text-on-surface-variant">Today: {Number(financialSummary.today_orders_count || 0).toLocaleString('en-PK')}</p></Card>
                  <Card className="p-4"><p className="text-xs font-semibold text-on-surface-variant">Total expenses</p><p className="mt-2 text-2xl font-extrabold tabular-nums text-on-surface">Rs. {Number(financialSummary.expenses_amount || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}</p><p className="mt-2 text-[11px] text-on-surface-variant">Today: Rs. {Number(financialSummary.today_expenses_amount || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}</p></Card>
                  <Card className="p-4"><p className="text-xs font-semibold text-on-surface-variant">Active customers</p><p className="mt-2 text-2xl font-extrabold tabular-nums text-on-surface">{Number(financialSummary.active_customers_count || 0).toLocaleString('en-PK')}</p><p className="mt-2 text-[11px] text-on-surface-variant">Current customer book</p></Card>
                </div>
                <Card className="p-4 sm:p-6 space-y-3">
                  <div><h4 className="text-sm font-bold text-on-surface">Sales vs expenses</h4><p className="text-xs text-on-surface-variant">Sales count only verified payments and cash received. Cash due is shown separately.</p></div>
                  <OwnerFinancialChart summary={financialSummary} />
                </Card>
              </> : <Card className="p-4 text-sm text-on-surface-variant">Financial report is unavailable. Refresh to retry.</Card>}
          </>
        ) : (
          <Card className="p-4 space-y-2">
            <Badge variant="warning"><Crown className="w-3 h-3 me-1" /> Premium feature</Badge>
            <p className="text-sm font-semibold text-on-surface">Business finances are part of Premium</p>
            <p className="text-xs text-on-surface-variant">Store sales, order totals, expenses, customer-book totals and financial reports require Premium. Your Free listing and contact features remain available.</p>
            <Link to="/owner/plan" className="text-xs font-bold text-primary inline-flex items-center gap-1">View Premium benefits <ArrowUpRight className="w-3.5 h-3.5" /></Link>
          </Card>
        )}
      </section>
{stats ? <Card className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><div className="flex items-center gap-2"><FileBarChart2 className="w-5 h-5 text-primary" /><h3 className="text-base font-bold text-on-surface">Engagement trend report</h3></div><p className="text-xs text-on-surface-variant mt-1">Daily profile views, calls and WhatsApp activity. No estimated or sample figures are added.</p></div><span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant"><CalendarDays className="w-4 h-4" /> {days === 1 ? 'Today' : days + '-day view'}</span></div>
        <OwnerEngagementChart stats={stats} />
      </Card> : <Card className="p-4 text-sm text-on-surface-variant">Engagement analytics are unavailable right now. Financial reporting is loaded separately.</Card>}

    {isPremium ? (
    <section className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <Card className="p-5 xl:col-span-2 space-y-4">
        <div className="flex items-center justify-between gap-2"><div><h3 className="text-base font-bold text-on-surface">Store activity</h3><p className="text-xs text-on-surface-variant">A clearly labelled snapshot of the latest five orders</p></div><Link to="/owner/orders" className="text-xs font-bold text-primary inline-flex items-center gap-1">All orders <ArrowUpRight className="w-3.5 h-3.5" /></Link></div>
        {recentOrdersError && <p className="rounded-xl bg-error-container/30 text-error p-3 text-xs">{recentOrdersError}</p>}
        {recentOrdersLoading ? <div className="space-y-3"><div className="h-12 rounded-xl bg-surface-container-low animate-pulse" /><div className="h-12 rounded-xl bg-surface-container-low animate-pulse" /></div>
          : recentOrders.length === 0 ? <div className="rounded-2xl bg-surface-container-low/70 p-5 text-center space-y-2"><ShoppingBag className="w-7 h-7 mx-auto text-primary" /><p className="text-sm font-semibold text-on-surface">No store orders yet</p><p className="text-xs text-on-surface-variant">When customers place orders, their latest activity will appear here. Payment and fulfilment records stay private to your Owner account.</p></div>
          : <div className="space-y-2">
            {recentOrders.map((order) => <Link key={order.order_id} to="/owner/orders" className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 rounded-xl border border-outline-variant/35 p-3 hover:border-primary/45 hover:bg-surface-container-low/60 transition-colors">
              <div className="min-w-0 flex-1"><p className="text-xs font-bold text-on-surface truncate">{order.order_number}</p><p className="text-[11px] text-on-surface-variant truncate">{order.customer_name} · {dateTime(order.created_at)}</p></div>
              <div className="flex items-center flex-wrap gap-2 sm:justify-end"><span className="text-xs font-bold tabular-nums text-on-surface">{money(order.total_pkr)}</span><Badge variant={paymentVariant(order.payment_status)}>{statusLabel(order.payment_status)}</Badge><Badge variant={fulfilmentVariant(order.fulfillment_status)}>{statusLabel(order.fulfillment_status)}</Badge></div>
            </Link>)}
            <div className="flex justify-end"><Button size="sm" variant="outline" onClick={exportOrders} leftIcon={<Download className="w-4 h-4" />}>Export latest 5 orders</Button></div>
          </div>}
      </Card>

      <div className="space-y-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2"><WalletCards className="w-5 h-5 text-primary" /><h3 className="text-base font-bold text-on-surface">Payment snapshot</h3></div>
          <p className="text-[11px] text-on-surface-variant">Payment statuses in the latest five orders only. Order value is not the same as cash received.</p>
          {recentOrdersError ? <p className="text-xs text-error">Payment snapshot is unavailable until orders can be refreshed.</p>
            : recentOrdersLoading ? <p className="text-xs text-on-surface-variant">Loading payment activity…</p>
            : recentOrders.length === 0 ? <p className="text-xs text-on-surface-variant">No payment activity to report yet.</p>
            : <div className="space-y-2">
              <div className="flex items-center justify-between text-xs"><span className="text-on-surface-variant">Verified / cash received</span><strong className="tabular-nums text-on-surface">{confirmedPayments}</strong></div>
              <div className="flex items-center justify-between text-xs"><span className="text-on-surface-variant">Awaiting verification</span><strong className="tabular-nums text-on-surface">{needsPaymentReview}</strong></div>
              <div className="flex items-center justify-between text-xs"><span className="text-on-surface-variant">Cash on delivery due</span><strong className="tabular-nums text-on-surface">{cashDue}</strong></div>
              <div className="flex items-center justify-between text-xs"><span className="text-on-surface-variant">Rejected</span><strong className="tabular-nums text-on-surface">{paymentCounts.rejected ?? 0}</strong></div>
              <div className="flex items-center justify-between text-xs"><span className="text-on-surface-variant">Open fulfilment</span><strong className="tabular-nums text-on-surface">{openOrders}</strong></div>
            </div>}
          <Link to="/owner/orders" className="text-xs font-bold text-primary inline-flex items-center gap-1">Review store payments <ArrowUpRight className="w-3.5 h-3.5" /></Link>
          <Link to="/owner/payments" className="text-xs font-semibold text-on-surface-variant inline-flex items-center gap-1">Plan payment history <ArrowUpRight className="w-3.5 h-3.5" /></Link>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2"><Users className="w-5 h-5 text-primary" /><h3 className="text-base font-bold text-on-surface">Customer insights</h3></div>
          {recentOrdersError ? <p className="text-xs text-error">Customer insights are unavailable until orders can be refreshed.</p>
            : recentOrdersLoading ? <p className="text-xs text-on-surface-variant">Loading customer activity…</p>
            : isPremium ? <>
              <p className="text-[11px] text-on-surface-variant">Unique buyers in the latest five orders; repeat means the same phone placed more than one of those orders.</p>
              <div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-surface-container-low p-3"><p className="text-[10px] text-on-surface-variant">Unique buyers</p><p className="text-2xl font-extrabold tabular-nums">{uniqueCustomers}</p></div><div className="rounded-xl bg-surface-container-low p-3"><p className="text-[10px] text-on-surface-variant">Repeat buyers</p><p className="text-2xl font-extrabold tabular-nums">{repeatCustomers}</p></div></div>
            </> : <>
              <Badge variant="warning"><Crown className="w-3 h-3 me-1" /> Premium feature</Badge>
              <p className="text-xs text-on-surface-variant">Customer insights and saved customer details are available on Premium.</p>
              <Link to="/owner/plan" className="text-xs font-bold text-primary inline-flex items-center gap-1">View Premium benefits <ArrowUpRight className="w-3.5 h-3.5" /></Link>
            </>}
        </Card>
      </div>
    </section>
    ) : (
      <Card className="p-4 space-y-2">
        <Badge variant="warning"><Crown className="w-3 h-3 me-1" /> Premium feature</Badge>
        <p className="text-sm font-semibold text-on-surface">Store orders and customer insights are part of Premium</p>
        <p className="text-xs text-on-surface-variant">Create manual orders, review store payments, and manage customer activity after upgrading to Premium.</p>
        <Link to="/owner/plan" className="text-xs font-bold text-primary inline-flex items-center gap-1">View Premium benefits <ArrowUpRight className="w-3.5 h-3.5" /></Link>
      </Card>
    )}

    <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card className="p-5 lg:col-span-2 space-y-3">
        <div className="flex items-center justify-between gap-2"><div><h3 className="text-sm font-bold text-on-surface">Profile health</h3><p className="text-xs text-on-surface-variant">Complete these items to improve your public listing</p></div><span className="text-lg font-extrabold text-primary tabular-nums">{completenessPct}%</span></div>
        <div className="h-2 rounded-full bg-surface-container overflow-hidden"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${completenessPct}%` }} /></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{checklist.map((item) => <Link key={item.label} to={`/owner/listings/${business.id}?step=${item.step}`} className="flex items-center gap-2 rounded-xl bg-surface-container-low/70 p-3 text-xs hover:bg-surface-container transition-colors">{item.done ? <CheckCircle2 className="w-4 h-4 text-primary shrink-0" /> : <Circle className="w-4 h-4 text-outline shrink-0" />}<span className={item.done ? 'line-through opacity-70' : 'font-semibold'}>{item.label}</span></Link>)}</div>
      </Card>
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-bold text-on-surface">Action centre</h3>
        {[
          { to: '/owner/inquiries', label: 'New inquiries', value: newInquiriesCount, icon: Inbox },
          { to: '/owner/reviews', label: 'Unanswered reviews', value: unansweredReviewsCount, icon: Star },
          { to: '/owner/offers', label: 'Active offers', value: activeOffersCount, icon: Tag },
        ].map((item) => { const Icon = item.icon; return <Link key={item.to} to={item.to} className="flex items-center justify-between gap-2 rounded-xl bg-surface-container-low p-3 text-xs hover:bg-surface-container"><span className="inline-flex items-center gap-2 font-semibold"><Icon className="w-4 h-4 text-primary" />{item.label}</span><Badge variant={item.value > 0 ? 'warning' : 'neutral'}>{item.value}</Badge></Link>; })}
        <div className="pt-1 flex items-center gap-2 text-[11px] text-on-surface-variant"><Activity className="w-4 h-4" /> {recentOrders.length} of latest 5 orders loaded</div>
      </Card>
    </section>

    <section className="space-y-3">
      <div><h2 className="text-base font-bold text-on-surface">Quick access</h2><p className="text-xs text-on-surface-variant">Your most-used Owner tools in one place</p></div>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">{quickActions.map((action) => { const Icon = action.icon; return <Link key={action.to} to={action.to} className="group rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 hover:border-primary/50 hover:shadow-sm transition-all"><span className="w-10 h-10 rounded-xl bg-primary/10 text-primary inline-flex items-center justify-center"><Icon className="w-5 h-5" /></span><p className="mt-3 text-xs font-bold text-on-surface">{action.label}</p><p className="mt-1 text-[11px] text-on-surface-variant">{action.detail}</p></Link>; })}</div>
    </section>

    <Card className="p-4 sm:p-5 bg-tertiary-container text-on-tertiary-container flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center"><Headphones className="w-5 h-5" /></span><div><p className="text-sm font-bold">Hello Sadiqabad Merchant Support</p><p className="font-urdu text-xs opacity-90" dir="rtl">کسی مدد کے لیے سپورٹ ٹیم سے رابطہ کریں</p></div></div>
      <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noopener noreferrer" className="min-h-10 px-4 rounded-full bg-surface-container-lowest text-primary text-xs font-bold inline-flex items-center justify-center gap-2"><MessageCircle className="w-4 h-4" /> Chat on WhatsApp</a>
    </Card>
  </div>;
}
