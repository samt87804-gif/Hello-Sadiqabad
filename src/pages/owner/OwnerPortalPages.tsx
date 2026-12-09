import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRealtimeRefreshKey } from '../../hooks/useRealtimeRefreshKey';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Circle,
  Edit3,
  ExternalLink,
  Inbox,
  Phone,
  PlusCircle,
  Search,
  Store,
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import {
  deleteBusinessProduct,
  deleteOffer,
  fetchAllAreas,
  fetchAllCategories,
  fetchBusinessOffers,
  fetchBusinessProducts,
  fetchNotifications,
  fetchUnreadNotificationCount,
  fetchOwnerDashboardStats,
  fetchOwnerPaymentHistory,
  fetchOwnerStoreSettings,
  saveOwnerStoreSettings,
  fetchOwnerPasswordChangeRequests,
  submitOwnerPasswordChangeRequest,
  submitOwnerPaymentCorrectionRequest,
  submitOwnerProfileChangeRequest,
  type OwnerPasswordChangeRequest,
  type OwnerPaymentHistory,
  type OwnerReviewReplyFilter,
  type OwnerInquiryStatusFilter,
  fetchOwnerInquiries,
  fetchOwnerInquiriesPage,
  fetchOwnerSubmissions,
  fetchOwnerSubmissionsPage,
  fetchOwnerSubmissionsAwaitingReviewCount,
  fetchOwnerPublicProfileBusinessIds,
  setOwnerPublicProfileBusinessIds,
  fetchOwnerListings,
  fetchOwnerReviews,
  fetchOwnerReviewsPage,
  fetchPlans,
  fetchPublicSiteSettings,
  markNotificationsRead,
  setNotificationRead,
  replyToReview,
  updateInquiryStatus,
  updateOwnerBusiness,
  upsertBusinessProduct,
  upsertOffer,
} from '../../lib/api';
import { daysUntil, formatDateShort } from '../../lib/format';
import { DEFAULT_SITE_SETTINGS, type SiteSettingsMap } from '../../lib/siteSettings';
import { evaluatePasswordStrength } from '../../lib/password';
import { normalizePkPhone } from '../../lib/phone';
import { createEmptyOwnerStoreSettings, validateOwnerStoreSettings, type OwnerStoreSettingsConfig, type StorePaymentMethodKey } from '../../lib/storeSettings';
import { effectivePlanCode } from '../../lib/searchFilter';
import { countEffectiveActiveOffers } from '../../lib/offers';
import type {
  AreaRow,
  CategoryRow,
  InquiryRow,
  InquiryStatus,
  NotificationRow,
  OfferRow,
  PlanRow,
  ProductRow,
  ReviewRow,
  SubmissionRow,
} from '../../types/database';
import type { BusinessPublicView, OwnerDashboardStats } from '../../types/directory';
import { AppHeader } from '../../components/layout/AppHeader';
import { AppFooter } from '../../components/layout/AppFooter';
import { GlobalWhatsAppButton } from '../../components/layout/GlobalWhatsAppButton';
import { OwnerNav } from '../../components/owner/OwnerNav';
import { ListingEditor } from '../../components/owner/ListingEditor';
import { OwnerPhotoGalleryManager } from '../../components/owner/OwnerPhotoGalleryManager';
import {
  InquiriesInbox,
  NotificationsList,
  OffersManager,
  ProductCatalogueManager,
  OwnerAnalytics,
  PlanCard,
  ReviewsReply,
} from '../../components/owner/OwnerModules';
import { ImageWithFallback } from '../../components/ui/ImageWithFallback';
import { Badge, Card } from '../../components/ui/Surface';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/FormFields';
import { Skeleton } from '../../components/ui/Feedback';
import { useToast } from '../../components/ui/Toast';
import { OwnerDashboardWorkspace } from '../../components/owner/OwnerDashboardWorkspace';
import { OwnerBusinessContext } from '../../components/owner/OwnerBusinessContext';
import { OwnerGlobalSearch } from '../../components/owner/OwnerGlobalSearch';
import { ownerBusinessSelectionStorageKey, resolveOwnerBusinessSelection } from '../../lib/ownerBusinessSelection';
import { fetchOwnerStoreOrders, type StoreOrderSummary } from '../../lib/storeOrders';
import { DemoModeNotice } from '../../components/ui/DemoModeNotice';
import { buildOwnerFinancialCsv } from '../../lib/ownerDashboardExport';
import { fetchOwnerBusinessSummary, type OwnerBusinessSummary, archiveOwnerBusinessCustomer, archiveOwnerBusinessExpense, fetchOwnerBusinessCustomers, fetchOwnerBusinessExpenses, saveOwnerBusinessCustomer, saveOwnerBusinessExpense, type OwnerBusinessCustomer, type OwnerBusinessExpense } from '../../lib/ownerBusinessManagement';
import { getCustomerOrderHistoryIndicator } from '../../lib/customerOrderHistory';
import { OwnerStoreNotificationPreferences } from '../../components/owner/OwnerStoreNotificationPreferences';

interface OwnerPortalDataOptions {
  categories?: boolean; areas?: boolean; plans?: boolean; stats?: boolean;
  offers?: boolean; products?: boolean; reviews?: boolean; inquiries?: boolean;
  paginatedReviews?: boolean; paginatedInquiries?: boolean; submissions?: boolean; notifications?: boolean;
  profileBusinessIds?: boolean;
}
const OWNER_DASHBOARD_DATA: OwnerPortalDataOptions = { stats: true, offers: true, reviews: true, inquiries: true };
const OWNER_LISTING_DATA: OwnerPortalDataOptions = { categories: true, areas: true, plans: true, submissions: true };
const OWNER_PRODUCTS_DATA: OwnerPortalDataOptions = { plans: true, products: true, submissions: true };
const OWNER_OFFERS_DATA: OwnerPortalDataOptions = { plans: true, offers: true, products: true, submissions: true };
const OWNER_REVIEWS_DATA: OwnerPortalDataOptions = { paginatedReviews: true };
const OWNER_INQUIRIES_DATA: OwnerPortalDataOptions = { paginatedInquiries: true };
const OWNER_ANALYTICS_DATA: OwnerPortalDataOptions = { stats: true };
const OWNER_PLAN_DATA: OwnerPortalDataOptions = { plans: true, submissions: true };
const OWNER_PUBLIC_PROFILE_DATA: OwnerPortalDataOptions = { profileBusinessIds: true };
const OWNER_NOTIFICATIONS_DATA: OwnerPortalDataOptions = { notifications: true };
const OWNER_STORE_SETTINGS_DATA: OwnerPortalDataOptions = { areas: true };

function useOwnerPortalData(
  days = 30,
  routeListingId?: string,
  options: OwnerPortalDataOptions = {},
  reviewReplyFilter: OwnerReviewReplyFilter = 'all',
  inquiryStatusFilter: OwnerInquiryStatusFilter = 'all'
) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const includeCategories = options.categories === true;
  const includeAreas = options.areas === true;
  const includePlans = options.plans === true;
  const includeStats = options.stats === true;
  const includeOffers = options.offers === true;
  const includeProducts = options.products === true;
  const includeReviews = options.reviews === true;
  const includeInquiries = options.inquiries === true;
  const includePaginatedReviews = options.paginatedReviews === true;
  const includePaginatedInquiries = options.paginatedInquiries === true;
  const includeSubmissions = options.submissions === true;
  const includeProfileBusinessIds = options.profileBusinessIds === true;
  const includeNotifications = options.notifications === true;
  const [listings, setListings] = useState<BusinessPublicView[]>([]);
  const [selectedId, setSelectedId] = useState<string>(routeListingId ?? '');
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [stats, setStats] = useState<OwnerDashboardStats | null>(null);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [reviewHasMore, setReviewHasMore] = useState(false);
  const [inquiryHasMore, setInquiryHasMore] = useState(false);
  const [reviewLoadingMore, setReviewLoadingMore] = useState(false);
  const [inquiryLoadingMore, setInquiryLoadingMore] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [profileBusinessIds, setProfileBusinessIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const reviewOffsetRef = useRef(0);
  const inquiryOffsetRef = useRef(0);

  useEffect(() => {
    if (routeListingId && routeListingId !== selectedId) {
      setStats(null); setOffers([]); setProducts([]); setReviews([]); setInquiries([]);
      setSelectedId(routeListingId);
    }
  }, [routeListingId, selectedId]);

  const reloadSequenceRef = useRef(0);
  const reload = useCallback(async () => {
    const requestId = ++reloadSequenceRef.current;
    reviewOffsetRef.current = 0;
    inquiryOffsetRef.current = 0;
    setReviewLoadingMore(false); setInquiryLoadingMore(false);
    setReviewHasMore(false); setInquiryHasMore(false);
    setReviews([]); setInquiries([]);

    if (!user) {
      setListings([]); setSelectedId(''); setCategories([]); setAreas([]); setPlans([]);
      setStats(null); setOffers([]); setProducts([]); setNotifications([]);
      setSubmissions([]); setProfileBusinessIds([]); setUnreadCount(0); setLoading(false);
      return;
    }

    setLoading(true); setStats(null); setOffers([]); setProducts([]);
    try {
      const [owned, notificationData, cats, ar, pls, ownerRequests, profileSelection] = await Promise.all([
        fetchOwnerListings(user.id), includeNotifications ? fetchNotifications(user.id) : fetchUnreadNotificationCount(user.id),
        includeCategories ? fetchAllCategories() : Promise.resolve([]),
        includeAreas ? fetchAllAreas() : Promise.resolve([]),
        includePlans ? fetchPlans() : Promise.resolve([]),
        includeSubmissions ? fetchOwnerSubmissions(user.id) : Promise.resolve([]),
        includeProfileBusinessIds ? fetchOwnerPublicProfileBusinessIds(user.id) : Promise.resolve([]),
      ]);
      if (requestId !== reloadSequenceRef.current) return;
      const notificationRows = includeNotifications ? notificationData as NotificationRow[] : [];
      const nextUnreadCount = includeNotifications
        ? notificationRows.filter((notification) => !notification.is_read).length
        : notificationData as number;
      setListings(owned); setNotifications(notificationRows); setUnreadCount(nextUnreadCount); setCategories(cats); setAreas(ar);
      setPlans(pls); setSubmissions(ownerRequests); setProfileBusinessIds(profileSelection);

      let persistedId = '';
      try { persistedId = window.localStorage.getItem(ownerBusinessSelectionStorageKey(user.id)) ?? ''; } catch {}
      const preferredId = resolveOwnerBusinessSelection(owned, routeListingId, selectedId, persistedId);
      if (preferredId !== selectedId) setSelectedId(preferredId);
      if (!preferredId) { setReviews([]); setInquiries([]); setLoading(false); return; }

      const [st, offs, prods, revs, inqs, reviewPage, inquiryPage] = await Promise.all([
        includeStats ? fetchOwnerDashboardStats(preferredId, days) : Promise.resolve(null),
        includeOffers ? fetchBusinessOffers(preferredId) : Promise.resolve([]),
        includeProducts ? fetchBusinessProducts(preferredId, true) : Promise.resolve([]),
        includeReviews ? fetchOwnerReviews([preferredId]) : Promise.resolve([]),
        includeInquiries ? fetchOwnerInquiries([preferredId]) : Promise.resolve([]),
        includePaginatedReviews ? fetchOwnerReviewsPage(preferredId, 0, 20, reviewReplyFilter) : Promise.resolve({ items: [], hasMore: false }),
        includePaginatedInquiries ? fetchOwnerInquiriesPage(preferredId, 0, 20, inquiryStatusFilter) : Promise.resolve({ items: [], hasMore: false }),
      ]);
      if (requestId !== reloadSequenceRef.current) return;
      setStats(st); setOffers(offs); setProducts(prods);
      setReviews(includePaginatedReviews ? reviewPage.items : revs);
      setInquiries(includePaginatedInquiries ? inquiryPage.items : inqs);
      setReviewHasMore(includePaginatedReviews && reviewPage.hasMore);
      setInquiryHasMore(includePaginatedInquiries && inquiryPage.hasMore);
      reviewOffsetRef.current = reviewPage.items.length;
      inquiryOffsetRef.current = inquiryPage.items.length;
    } catch (error) {
      if (requestId === reloadSequenceRef.current) {
        showToast(error instanceof Error ? error.message : 'Owner portal data could not be loaded.', 'error');
      }
    } finally {
      if (requestId === reloadSequenceRef.current) setLoading(false);
    }
  }, [
    user, selectedId, routeListingId, days, showToast, includeCategories, includeAreas,
    includePlans, includeStats, includeOffers, includeProducts, includeReviews, includeInquiries,
    includePaginatedReviews, includePaginatedInquiries, includeSubmissions, includeProfileBusinessIds, includeNotifications,
    reviewReplyFilter, inquiryStatusFilter,
  ]);

  useEffect(() => {
    void reload();
    return () => { reloadSequenceRef.current += 1; };
  }, [reload]);

  useEffect(() => {
    if (!user || !selectedId || !listings.some((business) => business.id === selectedId)) return;
    try { window.localStorage.setItem(`hs_owner_active_business_${user.id}`, selectedId); } catch {}
  }, [user, selectedId, listings]);

  const selectBusiness = useCallback((nextId: string) => {
    if (nextId !== selectedId) {
      setStats(null); setOffers([]); setProducts([]); setReviews([]); setInquiries([]);
      setReviewHasMore(false); setInquiryHasMore(false);
      reviewOffsetRef.current = 0; inquiryOffsetRef.current = 0;
    }
    setSelectedId(nextId);
  }, [selectedId]);

  const loadMoreReviews = useCallback(async () => {
    if (!includePaginatedReviews || !selectedId || !reviewHasMore || reviewLoadingMore) return;
    const requestId = reloadSequenceRef.current;
    setReviewLoadingMore(true);
    try {
      const page = await fetchOwnerReviewsPage(selectedId, reviewOffsetRef.current, 20, reviewReplyFilter);
      if (requestId !== reloadSequenceRef.current) return;
      setReviews((current) => [...current, ...page.items]);
      reviewOffsetRef.current += page.items.length; setReviewHasMore(page.hasMore);
    } catch (error) {
      if (requestId === reloadSequenceRef.current) showToast(error instanceof Error ? error.message : 'More reviews could not be loaded.', 'error');
    } finally {
      if (requestId === reloadSequenceRef.current) setReviewLoadingMore(false);
    }
  }, [includePaginatedReviews, selectedId, reviewHasMore, reviewLoadingMore, reviewReplyFilter, showToast]);

  const loadMoreInquiries = useCallback(async () => {
    if (!includePaginatedInquiries || !selectedId || !inquiryHasMore || inquiryLoadingMore) return;
    const requestId = reloadSequenceRef.current;
    setInquiryLoadingMore(true);
    try {
      const page = await fetchOwnerInquiriesPage(selectedId, inquiryOffsetRef.current, 20, inquiryStatusFilter);
      if (requestId !== reloadSequenceRef.current) return;
      setInquiries((current) => [...current, ...page.items]);
      inquiryOffsetRef.current += page.items.length; setInquiryHasMore(page.hasMore);
    } catch (error) {
      if (requestId === reloadSequenceRef.current) showToast(error instanceof Error ? error.message : 'More inquiries could not be loaded.', 'error');
    } finally {
      if (requestId === reloadSequenceRef.current) setInquiryLoadingMore(false);
    }
  }, [includePaginatedInquiries, selectedId, inquiryHasMore, inquiryLoadingMore, inquiryStatusFilter, showToast]);

  const activeBusiness = listings.find((b) => b.id === selectedId) ?? listings[0] ?? null;
  return {
    listings, activeBusiness, selectedId, setSelectedId: selectBusiness, categories, areas, plans,
    stats, offers, products, reviews, inquiries, reviewHasMore, inquiryHasMore,
    reviewLoadingMore, inquiryLoadingMore, loadMoreReviews, loadMoreInquiries,
    notifications, submissions, profileBusinessIds, unreadCount, loading, reload,
  };
}
function OwnerShell({
  unreadCount,
  listings,
  selectedId,
  onSelect,
  loading,
  showSwitcher = true,
  keepChildrenMountedWhileRefreshing = false,
  children,
}: {
  unreadCount: number;
  listings: BusinessPublicView[];
  selectedId: string;
  onSelect: (id: string) => void;
  loading: boolean;
  showSwitcher?: boolean;
  keepChildrenMountedWhileRefreshing?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      <AppHeader />
      <div className="pt-[93px] sm:pt-[102px]">
        <DemoModeNotice />
      </div>
      <div className="flex-1 flex flex-col lg:flex-row pb-20">
        <OwnerNav unreadCount={unreadCount} />
        <main aria-busy={loading} className="flex-1 p-4 sm:p-6 pb-10 max-w-5xl w-full mx-auto space-y-5">
          {showSwitcher && listings.length > 0 && (
            <OwnerBusinessContext businesses={listings} selectedBusinessId={selectedId} onSelect={onSelect} />
          )}
          {!loading && selectedId && <OwnerGlobalSearch businessId={selectedId} />}
          {loading && !keepChildrenMountedWhileRefreshing ? <Skeleton className="h-64 rounded-2xl" /> : children}
        </main>
      </div>
      <AppFooter variant="portal" withBottomNavOffset={false} />
      <GlobalWhatsAppButton />
    </div>
  );
}

export function OwnerBusinesses() {
  const realtimeRefreshKey = useRealtimeRefreshKey(['businesses', 'notifications']);
  const { user } = useAuth();
  const { showToast } = useToast();
  const [listings, setListings] = useState<BusinessPublicView[]>([]);
  const [requests, setRequests] = useState<SubmissionRow[]>([]);
  const [requestsAwaitingReviewCount, setRequestsAwaitingReviewCount] = useState(0);
  const [requestsHasMore, setRequestsHasMore] = useState(false);
  const [requestsLoadingMore, setRequestsLoadingMore] = useState(false);
  const requestOffsetRef = useRef(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    if (!user) {
      setRequestsAwaitingReviewCount(0);
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    setRequestsAwaitingReviewCount(0);
    requestOffsetRef.current = 0;
    setRequestsHasMore(false);
    Promise.all([
      fetchOwnerListings(user.id),
      fetchOwnerSubmissionsPage(user.id, 0, 20),
      fetchNotifications(user.id),
      fetchOwnerSubmissionsAwaitingReviewCount(user.id),
    ]).then(([owned, requestPage, notifications, awaitingReviewCount]) => {
      if (!active) return;
      setListings(owned);
      setRequests(requestPage.items);
      setRequestsAwaitingReviewCount(awaitingReviewCount);
      setRequestsHasMore(requestPage.hasMore);
      requestOffsetRef.current = requestPage.items.length;
      setUnreadCount(notifications.filter((item) => !item.is_read).length);
    }).catch((error) => {
      if (active) {
        showToast(error instanceof Error ? error.message : 'Your business list could not be loaded.', 'error');
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [user?.id, retry, showToast, realtimeRefreshKey]);

  const loadMoreRequests = useCallback(async () => {
    if (!user || !requestsHasMore || requestsLoadingMore) return;
    setRequestsLoadingMore(true);
    try {
      const page = await fetchOwnerSubmissionsPage(user.id, requestOffsetRef.current, 20);
      setRequests((current) => {
        const existing = new Set(current.map((item) => item.id));
        return [...current, ...page.items.filter((item) => !existing.has(item.id))];
      });
      requestOffsetRef.current += page.items.length;
      setRequestsHasMore(page.hasMore);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Older request history could not be loaded.', 'error');
    } finally {
      setRequestsLoadingMore(false);
    }
  }, [user, requestsHasMore, requestsLoadingMore, showToast]);

  const businessStatusVariant = (status: string): 'success' | 'warning' | 'danger' | 'neutral' => {
    if (status === 'published') return 'success';
    if (status === 'rejected' || status === 'suspended' || status === 'archived') return 'danger';
    if (status === 'pending_approval') return 'warning';
    return 'neutral';
  };

  const requestStatusVariant = (status: string): 'success' | 'warning' | 'danger' | 'neutral' => {
    if (status === 'done') return 'success';
    if (status === 'rejected') return 'danger';
    if (status === 'new') return 'warning';
    return 'neutral';
  };

  const requestTitle = (request: SubmissionRow) => {
    if (request.type === 'new_business') {
      const name = request.payload?.name_en;
      return typeof name === 'string' && name.trim() ? `New business: ${name}` : 'New business request';
    }
    if (request.type === 'claim') return 'Business ownership claim';
    if (request.type === 'plan_upgrade') {
      const planCode = request.payload?.requested_plan;
      return typeof planCode === 'string' ? `Plan upgrade request: ${planCode.toUpperCase()}` : 'Plan upgrade request';
    }
    return 'Owner request';
  };

  return (
    <OwnerShell
      unreadCount={unreadCount}
      listings={listings}
      selectedId=""
      onSelect={() => {}}
      loading={loading}
      showSwitcher={false}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-on-surface">My Businesses</h1>
            <p className="text-sm text-on-surface-variant">Manage every business connected to your owner account</p>
            <p className="font-urdu text-xs text-primary mt-1" dir="rtl">میرے کاروبار اور درخواستیں</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/search" className="min-h-[40px] px-3.5 rounded-xl border border-outline-variant text-xs font-bold inline-flex items-center gap-1.5 hover:bg-surface-container-low">
              <Search className="w-4 h-4" /> Find & Claim
            </Link>
            <Link to="/add-business" className="min-h-[40px] px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4" /> Add Business
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <p className="text-xs text-on-surface-variant">Businesses linked to you</p>
            <p className="text-2xl font-extrabold text-on-surface tabular-nums">{listings.length}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-on-surface-variant">Requests awaiting review</p>
            <p className="text-2xl font-extrabold text-on-surface tabular-nums">{requestsAwaitingReviewCount}</p>
          </Card>
        </div>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-on-surface">Your Business Listings</h2>
          {listings.length === 0 ? (
            <Card className="p-6 text-center space-y-3">
              <Store className="w-9 h-9 mx-auto text-primary" />
              <p className="text-sm font-semibold text-on-surface">No approved or linked businesses yet</p>
              <p className="text-xs text-on-surface-variant">Add a new business or claim an existing Sadiqabad listing. It will appear here after Admin approval.</p>
              <div className="flex justify-center flex-wrap gap-2">
                <Link to="/add-business"><Button size="sm">Add Business</Button></Link>
                <Link to="/search"><Button size="sm" variant="outline">Find a Listing</Button></Link>
              </div>
            </Card>
          ) : (
            <div className="space-y-3">
              {listings.map((business) => (
                <Card key={business.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-surface-container-low shrink-0">
                    <ImageWithFallback src={business.logo_url ?? ''} alt={business.name_en} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm text-on-surface">{business.name_en}</h3>
                      <Badge variant={businessStatusVariant(business.status)}>{business.status.replaceAll('_', ' ')}</Badge>
                      <Badge variant="neutral">{effectivePlanCode(business.plan_code, business.plan_expires_at).toUpperCase()}</Badge>
                    </div>
                    {business.name_ur && <p className="font-urdu text-xs text-primary" dir="rtl">{business.name_ur}</p>}
                    <p className="text-xs text-on-surface-variant">{business.category?.name_en ?? 'Uncategorized'} · {business.area?.name_en ?? 'Sadiqabad'}</p>
                    <p className="text-[11px] text-outline">Updated {formatDateShort(business.updated_at)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <Link to={`/owner/listings/${business.id}`}><Button size="sm" variant="outline"><Edit3 className="w-3.5 h-3.5" /> Edit</Button></Link>
                    {business.status === 'published' && <Link to={`/business/${business.slug}`}><Button size="sm" variant="ghost"><ExternalLink className="w-3.5 h-3.5" /> View</Button></Link>}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-on-surface">My Requests & Approval History</h2>
            <span className="text-xs text-on-surface-variant">Showing {requests.length} requests</span>
          </div>
          {requests.length === 0 ? (
            <Card className="p-5 text-sm text-on-surface-variant">You have not submitted any business, claim, or plan requests yet.</Card>
          ) : (
            <div className="space-y-2">
              {requests.map((request) => (
                <Card key={request.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-bold text-on-surface">{requestTitle(request)}</p>
                    <p className="text-[11px] text-on-surface-variant">Submitted {formatDateShort(request.created_at)}</p>
                    {request.status === 'done' && request.type === 'new_business' && <p className="text-xs text-tertiary">Approved — your business should now appear in the listings above.</p>}
                    {request.status === 'done' && request.type === 'claim' && <p className="text-xs text-tertiary">Approved — the claimed business is now linked to your account.</p>}
                    {request.status === 'rejected' && <p className="text-xs text-danger">This request was not approved. Please contact the Hello Sadiqabad team for guidance.</p>}
                  </div>
                  <Badge variant={requestStatusVariant(request.status)}>{request.status === 'new' ? 'Pending review' : request.status === 'done' ? 'Approved' : request.status.replaceAll('_', ' ')}</Badge>
                </Card>
              ))}
            </div>
          )}
          {requestsHasMore && (
            <div className="flex justify-center pt-2">
              <Button size="sm" variant="outline" loading={requestsLoadingMore} disabled={requestsLoadingMore} onClick={() => void loadMoreRequests()}>
                Load older requests
              </Button>
            </div>
          )}
        </section>
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => setRetry((value) => value + 1)}>Refresh status</Button>
        </div>
      </div>
    </OwnerShell>
  );
}

export function OwnerDashboard() {
  const { profile } = useAuth();
  const [days, setDays] = useState<1 | 7 | 30 | 90>(30);
  const data = useOwnerPortalData(days, undefined, OWNER_DASHBOARD_DATA);
  const realtimeRefreshKey = useRealtimeRefreshKey(['businesses', 'offers', 'reviews', 'inquiries', 'daily_business_stats', 'notifications', 'site_settings']);
  const biz = data.activeBusiness;
  const effCode = biz ? effectivePlanCode(biz.plan_code, biz.plan_expires_at) : 'free';
  const [recentOrders, setRecentOrders] = useState<StoreOrderSummary[]>([]);
  const [recentOrdersLoading, setRecentOrdersLoading] = useState(false);
  const [recentOrdersError, setRecentOrdersError] = useState<string | null>(null);
  const orderRequestSequence = useRef(0);
  const loadRecentOrders = useCallback(async (businessId: string | null) => {
    const requestId = ++orderRequestSequence.current;
    setRecentOrders([]);
    if (!businessId) { setRecentOrdersError(null); setRecentOrdersLoading(false); return; }
    setRecentOrdersLoading(true); setRecentOrdersError(null);
    try {
      const rows = await fetchOwnerStoreOrders(businessId, {}, 5, 0);
      if (requestId === orderRequestSequence.current) setRecentOrders(rows);
    } catch (error) {
      if (requestId === orderRequestSequence.current) setRecentOrdersError(error instanceof Error ? error.message : 'Recent store orders could not be loaded.');
    } finally {
      if (requestId === orderRequestSequence.current) setRecentOrdersLoading(false);
    }
  }, []);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsMap>(DEFAULT_SITE_SETTINGS);
  const [financialSummary, setFinancialSummary] = useState<OwnerBusinessSummary | null>(null);
  const [financialSummaryLoading, setFinancialSummaryLoading] = useState(false);
  const financialRequestSequence = useRef(0);

  useEffect(() => {
    fetchPublicSiteSettings().then(setSiteSettings).catch(() => {});
  }, [realtimeRefreshKey]);

  useEffect(() => {
    if (realtimeRefreshKey > 0) void data.reload();
  }, [realtimeRefreshKey, data.reload]);

  useEffect(() => {
    void loadRecentOrders(effCode === 'premium' ? biz?.id ?? null : null);
    return () => { orderRequestSequence.current += 1; };
  }, [biz?.id, effCode, realtimeRefreshKey, loadRecentOrders]);

  const loadFinancialSummary = useCallback(async (businessId: string | null, range: 1 | 7 | 30 | 90) => {
    const requestId = ++financialRequestSequence.current;
    setFinancialSummary(null);
    if (!businessId) { setFinancialSummaryLoading(false); return; }
    setFinancialSummaryLoading(true);
    try {
      const result = await fetchOwnerBusinessSummary(businessId, range);
      if (requestId === financialRequestSequence.current) setFinancialSummary(result);
    } catch {
      if (requestId === financialRequestSequence.current) setFinancialSummary(null);
    } finally {
      if (requestId === financialRequestSequence.current) setFinancialSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFinancialSummary(effCode === 'premium' ? biz?.id ?? null : null, days);
    return () => { financialRequestSequence.current += 1; };
  }, [biz?.id, effCode, days, realtimeRefreshKey, loadFinancialSummary]);

  const exportFinancial = () => {
    if (!financialSummary || !biz) return;
    const content = buildOwnerFinancialCsv(financialSummary, biz.name_en);
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = biz.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) + '-financial-' + days + 'd.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const refreshDashboard = () => {
    void data.reload();
    void loadRecentOrders(effCode === 'premium' ? biz?.id ?? null : null);
    void loadFinancialSummary(effCode === 'premium' ? biz?.id ?? null : null, days);
  };

  const newInquiriesCount = biz
    ? data.inquiries.filter((i) => i.business_id === biz.id && i.status === 'new').length
    : 0;
  const unansweredReviewsCount = biz
    ? data.reviews.filter((r) => r.business_id === biz.id && !r.owner_reply).length
    : 0;
  const activeOffersCount = countEffectiveActiveOffers(data.offers);
  const checklist = biz
    ? [
        {
          label: 'Upload Shop Logo Photo',
          ur: 'دکان کا لوگو شامل کریں',
          done: Boolean(biz.logo_url),
          step: 'preview',
        },
        {
          label: 'Write Business Description',
          ur: 'کاروبار کی تفصیل لکھیں',
          done: Boolean(biz.description_en?.trim()),
          step: 'basic',
        },
        {
          label: 'Set Opening Hours or 24/7',
          ur: 'اوقات کار مقرر کریں',
          done: Boolean(
            biz.is_open_24h || (biz.opening_hours && Object.keys(biz.opening_hours).length > 0)
          ),
          step: 'hours',
        },
        {
          label: 'Add Street Address',
          ur: 'گلی اور بازار کا پتہ لکھیں',
          done: Boolean(biz.address_en?.trim()),
          step: 'location',
        },
        {
          label: 'Pin Shop on Sadiqabad Map',
          ur: 'نقشے پر دکان کی جگہ منتخب کریں',
          done: Boolean(biz.lat && biz.lng),
          step: 'location',
        },
      ]
    : [];
  const doneCount = checklist.filter((c) => c.done).length;
  const completenessPct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  const waDigits = normalizePkPhone(
    siteSettings.contact_whatsapp || siteSettings.contact_phone
  ).replace(/^\+/, '');

  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      {!biz ? (
        /* Stitch 21 Unassigned Onboarding State */
        <Card className="p-6 sm:p-8 text-center space-y-5">
          <div className="w-16 h-16 rounded-full bg-secondary-fixed/50 text-secondary flex items-center justify-center mx-auto">
            <Store className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <p className="font-urdu text-base text-secondary font-bold" dir="rtl">
              اپنی دکان یا کاروبار کا اندراج کروائیں
            </p>
            <h2 className="text-xl font-extrabold text-on-surface">
              Claim or Register Your Sadiqabad Shop
            </h2>
            <p className="text-sm text-on-surface-variant max-w-md mx-auto">
              Get discovered by residents across Sadiqabad. Receive direct WhatsApp inquiries,
              phone calls, and Google Maps navigation.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto text-start">
            <div className="p-3.5 rounded-xl bg-surface-container-low space-y-1">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold inline-flex items-center justify-center">
                1
              </span>
              <p className="text-xs font-bold text-on-surface">Search Directory</p>
              <p className="text-[11px] text-on-surface-variant">
                Check if your shop is already listed to submit an ownership claim.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-container-low space-y-1">
              <span className="w-6 h-6 rounded-full bg-secondary text-on-secondary text-xs font-bold inline-flex items-center justify-center">
                2
              </span>
              <p className="text-xs font-bold text-on-surface">Submit Ownership Details</p>
              <p className="text-[11px] text-on-surface-variant">
                Provide your shop phone number and business details.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-container-low space-y-1">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold inline-flex items-center justify-center">
                3
              </span>
              <p className="text-xs font-bold text-on-surface">Moderation Review</p>
              <p className="text-[11px] text-on-surface-variant">
                Our Sadiqabad moderation team reviews your request and links the listing to your dashboard.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
            <Link
              to="/add-business"
              className="min-h-[44px] px-5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" /> Add New Business
            </Link>
            <Link
              to="/search"
              className="min-h-[44px] px-5 rounded-xl border border-outline-variant text-xs font-bold inline-flex items-center gap-1.5 hover:bg-surface-container-low"
            >
              <Search className="w-4 h-4" /> Find &amp; Claim Shop
            </Link>
          </div>
        </Card>
      ) : (
        <OwnerDashboardWorkspace business={biz} ownerName={profile?.full_name} stats={data.stats}
          planCode={effCode} days={days} onDaysChange={setDays} onRefresh={refreshDashboard}
          newInquiriesCount={newInquiriesCount} unansweredReviewsCount={unansweredReviewsCount}
          activeOffersCount={activeOffersCount} recentOrders={recentOrders}
          recentOrdersLoading={recentOrdersLoading} recentOrdersError={recentOrdersError}
          financialSummary={financialSummary} financialSummaryLoading={financialSummaryLoading} onExportFinancial={exportFinancial}
          checklist={checklist} completenessPct={completenessPct} waDigits={waDigits} />
      )}
    </OwnerShell>
  );
}

export function OwnerListing() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const data = useOwnerPortalData(30, id, OWNER_LISTING_DATA);
  const realtimeRefreshKey = useRealtimeRefreshKey(['businesses']);
  useEffect(() => { if (realtimeRefreshKey > 0) void data.reload(); }, [realtimeRefreshKey, data.reload]);
  const biz = data.activeBusiness;

  const handleSelect = (nextId: string) => {
    data.setSelectedId(nextId);
    if (id) {
      navigate(`/owner/listings/${nextId}`);
    }
  };

  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={handleSelect}
      loading={data.loading}
      keepChildrenMountedWhileRefreshing
    >
      {data.loading && !biz ? <Skeleton className="h-64 rounded-2xl" /> : biz && user ? (
        <>
          {data.submissions.filter((request) => request.type === 'owner_service' && request.business_id === biz.id && (request.status === 'new' || request.status === 'in_review')).map((request) => <Card key={request.id} className="p-3 border border-secondary/40 bg-secondary-container/20 text-sm"><p className="font-bold text-on-surface">Service changes awaiting Admin approval</p><p className="text-xs text-on-surface-variant mt-1">Your submitted services will appear publicly after approval.</p></Card>)}
          <ListingEditor
          business={biz}
          categories={data.categories}
          areas={data.areas}
          plans={data.plans}
          actorId={user.id}
          onOptionalContentRemoved={async () => { await data.reload(); }}
          onSave={async (patch) => {
            await updateOwnerBusiness(biz.id, patch, user.id);
            await data.reload();
          }}
        />
        </>
      ) : (
        <Card className="p-6 text-center text-sm text-on-surface-variant">
          No business listing selected or assigned yet.
        </Card>
      )}
    </OwnerShell>
  );
}


export function OwnerPhotoGallery() {
  const data = useOwnerPortalData(30, undefined, { plans: true });
  const realtimeRefreshKey = useRealtimeRefreshKey(['businesses']);
  useEffect(() => { if (realtimeRefreshKey > 0) void data.reload(); }, [realtimeRefreshKey, data.reload]);
  const business = data.activeBusiness;
  return (
    <OwnerShell unreadCount={data.unreadCount} listings={data.listings} selectedId={data.selectedId}
      onSelect={data.setSelectedId} loading={data.loading}>
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-extrabold text-on-surface">Photo Gallery</h1>
          <p className="text-sm text-on-surface-variant mt-1">Manage public photos and send new gallery images to Admin for approval</p>
        </div>
        {business ? <OwnerPhotoGalleryManager business={business} plans={data.plans} /> : (
          <Card className="p-6 text-center text-sm text-on-surface-variant">No published business is linked to this Owner account yet.</Card>
        )}
      </div>
    </OwnerShell>
  );
}

export function OwnerProducts() {
  const location = useLocation();
  const data = useOwnerPortalData(30, undefined, OWNER_PRODUCTS_DATA);
  const initialSearch = new URLSearchParams(location.search).get('search') ?? '';
  const business = data.activeBusiness;
  const productPlanCode = business ? effectivePlanCode(business.plan_code, business.plan_expires_at) : 'free';
  const productPlan = data.plans.find((plan) => plan.code === productPlanCode) ?? null;

  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      {business ? (
        <ProductCatalogueManager
          business={business}
          products={data.products}
          initialSearch={initialSearch}
          requests={data.submissions}
          plan={productPlan}
          onSave={async (product, requestKey, primaryImageFile) => {
            await upsertBusinessProduct(product, requestKey, primaryImageFile);
            await data.reload();
          }}
          onDelete={async (id) => {
            const cleanupComplete = await deleteBusinessProduct(id, business.id);
            await data.reload();
            return cleanupComplete;
          }}
        />
      ) : (
        <Card className="p-6 text-center text-sm text-on-surface-variant">
          Add or claim a business listing before managing products.
        </Card>
      )}
    </OwnerShell>
  );
}

export function OwnerOffers() {
  const data = useOwnerPortalData(30, undefined, OWNER_OFFERS_DATA);
  const biz = data.activeBusiness;
  const effCode = biz ? effectivePlanCode(biz.plan_code, biz.plan_expires_at) : 'free';
  const plan = data.plans.find((p) => p.code === effCode) ?? null;

  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      {biz && (
        <OffersManager
          business={biz}
          offers={data.offers}
          requests={data.submissions}
          products={data.products}
          plan={plan}
          onSaveOffer={async (offer) => {
            const saved = await upsertOffer(offer);
            await data.reload();
            return saved;
          }}
          onDeleteOffer={async (id) => {
            const cleanupComplete = await deleteOffer(id, biz.id);
            await data.reload();
            return cleanupComplete;
          }}
        />
      )}
    </OwnerShell>
  );
}

export function OwnerReviews() {
  const [replyFilter, setReplyFilter] = useState<OwnerReviewReplyFilter>('all');
  const data = useOwnerPortalData(30, undefined, OWNER_REVIEWS_DATA, replyFilter);
  const displayedReviews = data.activeBusiness
    ? data.reviews.filter((r) => r.business_id === data.activeBusiness?.id)
    : data.reviews;

  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      <ReviewsReply
        reviews={displayedReviews}
        replyFilter={replyFilter}
        onReplyFilterChange={setReplyFilter}
        hasMore={data.reviewHasMore}
        loadingMore={data.reviewLoadingMore}
        onLoadMore={data.loadMoreReviews}
        onReply={async (id, text) => {
          await replyToReview(id, text);
          await data.reload();
        }}
      />
    </OwnerShell>
  );
}

export function OwnerInquiries() {
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState<OwnerInquiryStatusFilter>('all');
  const data = useOwnerPortalData(30, undefined, OWNER_INQUIRIES_DATA, 'all', statusFilter);
  const displayedInquiries = data.activeBusiness
    ? data.inquiries.filter((i) => i.business_id === data.activeBusiness?.id)
    : data.inquiries;

  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      <InquiriesInbox
        inquiries={displayedInquiries}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        hasMore={data.inquiryHasMore}
        loadingMore={data.inquiryLoadingMore}
        onLoadMore={data.loadMoreInquiries}
        onStatusChange={async (id, status: InquiryStatus) => {
          await updateInquiryStatus(id, status, user?.id);
          await data.reload();
        }}
      />
    </OwnerShell>
  );
}

export function OwnerAnalyticsPage() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const data = useOwnerPortalData(days, undefined, OWNER_ANALYTICS_DATA);
  const realtimeRefreshKey = useRealtimeRefreshKey(['businesses', 'daily_business_stats']);
  useEffect(() => {
    if (realtimeRefreshKey > 0) void data.reload();
  }, [realtimeRefreshKey, data.reload]);
  const biz = data.activeBusiness;
  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      {data.loading ? (
        <Card className="p-5 text-sm text-on-surface-variant">Loading business analytics…</Card>
      ) : biz && data.stats ? (
        <OwnerAnalytics stats={data.stats} businessName={biz.name_en}
          isFullAnalytics={effectivePlanCode(biz.plan_code, biz.plan_expires_at) === 'premium'}
          days={days} onDaysChange={setDays} onRefresh={() => void data.reload()} />
      ) : (
        <Card className="p-5 text-sm text-on-surface-variant">{biz ? 'Analytics could not be loaded. Refresh and try again.' : 'Select a business to view its analytics.'}</Card>
      )}
    </OwnerShell>
  );
}

export function OwnerPlan() {
  const { profile } = useAuth();
  const data = useOwnerPortalData(30, undefined, OWNER_PLAN_DATA);
  const biz = data.activeBusiness;
  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      {biz && (
        <PlanCard business={biz} plans={data.plans} requests={data.submissions} onReload={data.reload} />
      )}
    </OwnerShell>
  );
}


export function OwnerPayments() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    let active = true;
    if (!user) {
      setUnreadCount(0);
      return () => { active = false; };
    }
    void fetchUnreadNotificationCount(user.id)
      .then((count) => { if (active) setUnreadCount(count); })
      .catch(() => { if (active) setUnreadCount(0); });
    return () => { active = false; };
  }, [user]);
  const [history, setHistory] = useState<OwnerPaymentHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<string | null>(null);
  const [requestedAmount, setRequestedAmount] = useState('');
  const [reason, setReason] = useState('');
  const [evidenceReference, setEvidenceReference] = useState('');
  const [saving, setSaving] = useState(false);
  const historyRequestSequence = useRef(0);
  const correctionInFlight = useRef(false);
  const reload = useCallback(async () => {
    const requestId = ++historyRequestSequence.current;
    setLoading(true);
    setLoadError(null);
    try {
      const nextHistory = await fetchOwnerPaymentHistory();
      if (requestId === historyRequestSequence.current) setHistory(nextHistory);
    } catch (error) {
      if (requestId === historyRequestSequence.current) {
        setLoadError(error instanceof Error ? error.message : 'Payment history could not be loaded.');
      }
    } finally {
      if (requestId === historyRequestSequence.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void reload();
    return () => { historyRequestSequence.current += 1; };
  }, [reload]);
  const money = (value: number) => 'Rs. ' + Number(value || 0).toLocaleString('en-PK');
  const submitCorrection = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeReceipt || correctionInFlight.current) return;
    const amount = Number(requestedAmount);
    if (!Number.isFinite(amount) || amount < 0 || reason.trim().length < 10) {
      showToast('Corrected amount aur kam az kam 10 characters ki reason darj karein.', 'error');
      return;
    }
    correctionInFlight.current = true;
    setSaving(true);
    try {
      await submitOwnerPaymentCorrectionRequest({ receiptId: activeReceipt, requestedAmountPkr: amount, reason, evidenceReference });
      showToast('Correction request Admin ko bhej di gayi. Receipt abhi change nahi hui.', 'success');
      setActiveReceipt(null);
      await reload();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Correction request submit nahi ho saki.', 'error'); }
    finally { correctionInFlight.current = false; setSaving(false); }
  };
  return (
    <OwnerShell unreadCount={unreadCount} listings={[]} selectedId="" onSelect={() => {}} loading={loading && !history} showSwitcher={false}>
      <div className="space-y-5">
        <div><h1 className="text-xl sm:text-2xl font-extrabold text-on-surface">My Payments</h1><p className="text-sm text-on-surface-variant">Your read-only payment history across all linked businesses. Only Admin can change financial records.</p></div>
        {loadError && <Card className="p-4 border border-error/40 space-y-2"><p className="text-sm text-error">{loadError}</p><Button size="sm" variant="outline" disabled={loading} onClick={() => void reload()}>{loading ? 'Retrying…' : 'Retry loading payment history'}</Button></Card>}
        {history && <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            ['Businesses', String(history.business_count)],
            ['Paid', money(history.paid_pkr)],
            ['Outstanding', money(history.outstanding_pkr)],
            ['Active paid plans', String(history.active_paid_plans)],
          ].map(([label, value]) => <Card key={label} className="p-4"><p className="text-xs text-on-surface-variant">{label}</p><p className="text-lg font-extrabold text-on-surface tabular-nums">{value}</p></Card>)}
        </div>}
        <section className="space-y-3">
          <h2 className="font-bold text-on-surface">Installment schedules</h2>
          {!history ? null : !history.plan_schedules.length ? (
            <Card className="p-4 text-sm text-on-surface-variant">No installment schedules have been configured for your businesses.</Card>
          ) : history.plan_schedules.map((schedule) => (
            <Card key={schedule.assignment_id} className="p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-on-surface">{schedule.business_name}</p>
                  <p className="text-xs text-on-surface-variant">{schedule.plan_code.toUpperCase()} · {schedule.billing_cycle === 'yearly' ? 'Yearly billing' : 'Admin-configured monthly installments'}</p>
                  <p className="text-xs text-on-surface-variant">Plan period: {schedule.period_start ? formatDateShort(schedule.period_start) : '—'} to {schedule.period_end ? formatDateShort(schedule.period_end) : '—'}</p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold text-on-surface">Total: {money(schedule.total_price_pkr)}</p>
                  <p className="text-on-surface-variant">Received: {money(schedule.received_pkr)}</p>
                  <p className="font-semibold text-on-surface-variant">Outstanding: {money(schedule.outstanding_pkr)}</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-xs text-left">
                  <thead><tr className="border-b border-outline-variant text-on-surface-variant">
                    {['Installment', 'Amount', 'Due date', 'Status'].map((label) => <th key={label} className="p-2 font-semibold">{label}</th>)}
                  </tr></thead>
                  <tbody>
                    {schedule.installments.map((installment) => (
                      <tr key={installment.installment_no} className="border-b border-outline-variant/40">
                        <td className="p-2">{installment.installment_no === 1 ? 'Initial payment' : 'Installment ' + (installment.installment_no - (schedule.billing_cycle === 'monthly' ? 1 : 1))}</td>
                        <td className="p-2 font-semibold tabular-nums">{money(installment.amount_pkr)}</td>
                        <td className="p-2">{formatDateShort(installment.due_date)}</td>
                        <td className="p-2">
                          <Badge variant={installment.status === 'paid' ? 'success' : installment.status === 'overdue' || installment.status === 'defaulted' ? 'danger' : 'warning'}>{installment.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-on-surface-variant">Payments Admin verify karta hai. Yeh schedule read-only hai; original receipts aur plan expiry is se change nahi hoti.</p>
            </Card>
          ))}
        </section>
        <section className="space-y-3">
          <h2 className="font-bold text-on-surface">Receipts</h2>
          {!history ? (loadError ? null : <Card className="p-5 text-sm text-on-surface-variant">Loading payment history…</Card>) : !history.receipts.length ? <Card className="p-5 text-sm text-on-surface-variant">No payment receipts are recorded for your account yet.</Card> : history.receipts.map((receipt) => {
            const pending = history.payment_correction_requests.some((item) => item.receipt_id === receipt.receipt_id && item.status === 'pending');
            return <Card key={receipt.receipt_id} className="p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-bold text-sm text-on-surface">{receipt.business_name}</p><p className="text-xs text-on-surface-variant">{receipt.plan_code.toUpperCase()} · {formatDateShort(receipt.received_at)} · {receipt.payment_method.replaceAll('_', ' ')}</p>{receipt.transaction_reference && <p className="text-xs text-on-surface-variant">Reference: {receipt.transaction_reference}</p>}</div>
                <div className="text-right"><p className="font-extrabold text-on-surface tabular-nums">{money(receipt.amount_pkr)}</p>{receipt.adjustment_total_pkr !== 0 && <p className="text-[11px] text-on-surface-variant">Original {money(receipt.original_amount_pkr)} · adjustment {money(receipt.adjustment_total_pkr)}</p>}</div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] text-on-surface-variant">Period: {receipt.period_start ? formatDateShort(receipt.period_start) : '—'} to {receipt.period_end ? formatDateShort(receipt.period_end) : '—'}</span><Button size="sm" variant="outline" disabled={pending || saving} onClick={() => { setActiveReceipt(receipt.receipt_id); setRequestedAmount(String(receipt.amount_pkr)); setReason(''); setEvidenceReference(''); }}>{pending ? 'Correction pending' : 'Request correction'}</Button></div>
              {activeReceipt === receipt.receipt_id && <form onSubmit={submitCorrection} className="border-t border-outline-variant/40 pt-3 space-y-3">
                <p className="text-xs text-on-surface-variant">Receipt will remain unchanged unless Admin approves. Enter 0 only if you believe the receipt should be reversed.</p>
                <Input label="Correct amount (PKR)" type="number" min="0" step="0.01" value={requestedAmount} onChange={(event) => setRequestedAmount(event.target.value)} required />
                <Textarea label="Reason for correction" value={reason} onChange={(event) => setReason(event.target.value)} rows={3} required />
                <Input label="Evidence / transaction reference (optional)" value={evidenceReference} onChange={(event) => setEvidenceReference(event.target.value)} />
                <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={saving} onClick={() => setActiveReceipt(null)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Submitting…' : 'Submit request'}</Button></div>
              </form>}
            </Card>;
          })}
        </section>
        <section className="space-y-3"><h2 className="font-bold text-on-surface">Correction request history</h2>
          {!history ? null : !history.payment_correction_requests.length ? <Card className="p-4 text-sm text-on-surface-variant">No correction requests submitted.</Card> : history.payment_correction_requests.map((request) => <Card key={request.id} className="p-4 space-y-1"><div className="flex items-center justify-between gap-2"><p className="text-sm font-bold text-on-surface">Requested amount: {money(request.requested_amount_pkr)}</p><Badge variant={request.status === 'approved' ? 'success' : request.status === 'rejected' ? 'danger' : 'warning'}>{request.status}</Badge></div><p className="text-xs text-on-surface-variant">{request.reason}</p>{request.admin_response && <p className="text-xs text-on-surface-variant">Admin: {request.admin_response}</p>}</Card>)}
        </section>
        <div className="flex justify-end"><Button size="sm" variant="ghost" disabled={loading || saving} onClick={() => void reload()}>{loading ? 'Refreshing…' : 'Refresh history'}</Button></div>
      </div>
    </OwnerShell>
  );
}

export function OwnerProfile() {
  const { user, profile, isDemoMode, updatePassword } = useAuth();
  const { showToast } = useToast();
  const data = useOwnerPortalData();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileReason, setProfileReason] = useState('');
  const [profileHistory, setProfileHistory] = useState<OwnerPaymentHistory | null>(null);
  const [profileHistoryLoading, setProfileHistoryLoading] = useState(true);
  const [profileHistoryError, setProfileHistoryError] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordRequests, setPasswordRequests] = useState<OwnerPasswordChangeRequest[]>([]);
  const [passwordRequestLoading, setPasswordRequestLoading] = useState(true);
  const [passwordRequestSaving, setPasswordRequestSaving] = useState(false);
  const profileHistorySequence = useRef(0);
  const profileSaveInFlight = useRef(false);
  const passwordChangeInFlight = useRef(false);
  const pendingProfileRequest = profileHistory?.profile_change_requests.find((request) => request.status === 'pending');
  const pendingPasswordRequest = passwordRequests.find((request) => request.status === 'pending');
  const activePasswordApproval = passwordRequests.find((request) =>
    request.status === 'approved' && Boolean(request.expires_at) && new Date(request.expires_at as string).getTime() > Date.now()
  );

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile?.full_name, profile?.phone]);

  const reloadProfileHistory = useCallback(async () => {
    const requestId = ++profileHistorySequence.current;
    setProfileHistoryLoading(true);
    setProfileHistoryError(null);
    try {
      const nextHistory = await fetchOwnerPaymentHistory();
      if (requestId === profileHistorySequence.current) setProfileHistory(nextHistory);
    } catch (error) {
      if (requestId === profileHistorySequence.current) {
        setProfileHistoryError(error instanceof Error ? error.message : 'Profile request history could not be loaded.');
      }
    } finally {
      if (requestId === profileHistorySequence.current) setProfileHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadProfileHistory();
    return () => { profileHistorySequence.current += 1; };
  }, [reloadProfileHistory]);

  useEffect(() => {
    let active = true;
    setPasswordRequestLoading(true);
    const load = async () => {
      try {
        const rows = await fetchOwnerPasswordChangeRequests();
        if (active) setPasswordRequests(rows);
      } catch (error) {
        if (active) showToast(error instanceof Error ? error.message : 'Password request status could not be loaded.', 'error');
      } finally {
        if (active) setPasswordRequestLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [showToast]);

  const requestPasswordApproval = async () => {
    if (passwordRequestSaving || pendingPasswordRequest || activePasswordApproval) return;
    setPasswordRequestSaving(true);
    try {
      await submitOwnerPasswordChangeRequest();
      setPasswordRequests(await fetchOwnerPasswordChangeRequests());
      showToast('Password change request Admin ko bhej di gayi hai.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Password change request submit nahi ho saki.', 'error');
    } finally {
      setPasswordRequestSaving(false);
    }
  };

  const strength = evaluatePasswordStrength(newPassword);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileSaveInFlight.current || profileHistoryLoading || profileHistoryError || !profileHistory) return;
    if (pendingProfileRequest) { showToast('A profile change request is already awaiting Admin review.', 'error'); return; }
    if (profileReason.trim().length < 10) { showToast('Please explain the reason in at least 10 characters.', 'error'); return; }
    profileSaveInFlight.current = true;
    setProfileSaving(true);
    try {
      await submitOwnerProfileChangeRequest({ fullName, phone, reason: profileReason });
      setProfileReason('');
      await reloadProfileHistory();
      showToast('Profile change request Admin ko bhej di gayi hai. Approval ke baad details update hongi.', 'success');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Profile change request submit nahi ho saki.', 'error'); }
    finally { profileSaveInFlight.current = false; setProfileSaving(false); }
  };

  const changePass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('Password must be at least 8 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    if (passwordChangeInFlight.current) return;
    passwordChangeInFlight.current = true;
    setPasswordSaving(true);
    try {
      if (!isDemoMode && !activePasswordApproval) {
        showToast('Admin approval is required before changing your password.', 'error');
        return;
      }
      const res = await updatePassword(newPassword);
      if (!res.ok) {
        showToast(res.error ?? 'Failed to update password.', 'error');
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      showToast(
        res.simulated || isDemoMode
          ? 'Preview Mode: local demo password check updated (no remote auth server).'
          : 'Password changed successfully!',
        'success'
      );
    } finally {
      passwordChangeInFlight.current = false;
      setPasswordSaving(false);
    }
  };

  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="p-5">
          <h2 className="text-base font-bold text-on-surface mb-4">Account Profile</h2>
          <form onSubmit={saveProfile} className="space-y-3">
            <Input label="Email" value={user?.email ?? ''} disabled dir="ltr" />
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" />
            <Textarea label="Reason for change" value={profileReason} onChange={(e) => setProfileReason(e.target.value)} rows={2} required />
            {profileHistoryLoading && <p className="text-xs text-on-surface-variant">Loading profile request history…</p>}
            {profileHistoryError && <div className="rounded-xl border border-error/40 p-3 space-y-2"><p className="text-xs text-error">{profileHistoryError}</p><Button type="button" size="sm" variant="outline" disabled={profileHistoryLoading} onClick={() => void reloadProfileHistory()}>Retry request history</Button></div>}
            <Button type="submit" disabled={Boolean(pendingProfileRequest) || profileSaving || profileHistoryLoading || Boolean(profileHistoryError) || !profileHistory}>{profileSaving ? 'Submitting…' : 'Request Admin Approval'}</Button>
            {pendingProfileRequest && <p className="text-xs text-amber-700">A profile change request is pending Admin review.</p>}
            {profileHistory?.profile_change_requests.slice(0, 3).map((request) => <p key={request.id} className="text-xs text-on-surface-variant">{request.status.toUpperCase()}: {request.admin_response || request.reason}</p>)}
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-bold text-on-surface mb-4">Change Password</h2>
          <div className="mb-4 space-y-2 rounded-xl border border-outline-variant/40 bg-surface-container-low p-3">
            <p className="text-xs text-on-surface-variant">Request Admin approval before changing your Owner account password. Your new password is entered only by you and is never shown to Admin.</p>
            {passwordRequestLoading ? (
              <p className="text-xs text-on-surface-variant">Loading password request status…</p>
            ) : pendingPasswordRequest ? (
              <p className="text-xs font-semibold text-warning">Your password change request is waiting for Admin review.</p>
            ) : activePasswordApproval ? (
              <p className="text-xs font-semibold text-success">Approved until {new Date(activePasswordApproval.expires_at as string).toLocaleString()}. Set your new password below.</p>
            ) : (
              <Button type="button" size="sm" variant="outline" loading={passwordRequestSaving} disabled={passwordRequestSaving} onClick={() => void requestPasswordApproval()}>Request Admin Approval</Button>
            )}
            {passwordRequests.slice(0, 3).map((request) => (
              <p key={request.id} className="text-[11px] text-on-surface-variant">{request.status.toUpperCase()} · {formatDateShort(request.requested_at)}{request.admin_note ? ` · ${request.admin_note}` : ''}</p>
            ))}
          </div>
          <form onSubmit={changePass} className="space-y-3">
            <Input
              label="New Password (min 8 chars)"
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            {newPassword && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span className="text-on-surface-variant">Strength</span>
                  <span
                    className={
                      strength.score === 3
                        ? 'text-primary'
                        : strength.score === 2
                          ? 'text-secondary'
                          : 'text-error'
                    }
                  >
                    {strength.label}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 h-1.5">
                  {[1, 2, 3].map((b) => (
                    <div
                      key={b}
                      className={`rounded-full ${
                        strength.score >= b
                          ? strength.score === 3
                            ? 'bg-primary'
                            : strength.score === 2
                              ? 'bg-secondary-container'
                              : 'bg-error'
                          : 'bg-outline-variant/40'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
            <Input
              label="Confirm New Password"
              type="password"
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <Button type="submit" variant="outline" disabled={passwordSaving || (!isDemoMode && !activePasswordApproval) || passwordRequestLoading}>
              {passwordSaving ? 'Updating…' : 'Update Password'}
            </Button>
          </form>
        </Card>
      </div>
    </OwnerShell>
  );
}

export function OwnerPublicProfileSettings() {
  const data = useOwnerPortalData(30, undefined, OWNER_PUBLIC_PROFILE_DATA); const { user } = useAuth(); const { showToast } = useToast();
  const [selectedIds, setSelectedIds] = useState<string[]>([]); const [saving, setSaving] = useState(false);
  useEffect(() => { setSelectedIds(data.profileBusinessIds); }, [data.profileBusinessIds]);
  const publishedListings = data.listings.filter((business) => business.status === 'published');
  const toggleBusiness = (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current,id]);
  const saveSelection = async () => { if (!user) return; setSaving(true); try { await setOwnerPublicProfileBusinessIds(selectedIds); await data.reload(); showToast('Public profile business selection saved.','success'); } catch (error) { showToast(error instanceof Error ? error.message : 'Business selection could not be saved.','error'); } finally { setSaving(false); } };
  return <OwnerShell unreadCount={data.unreadCount} listings={data.listings} selectedId={data.selectedId} onSelect={data.setSelectedId} loading={data.loading} showSwitcher={false}>
    <Card className="p-5 sm:p-6 space-y-4">
      <div><h1 className="text-lg font-bold text-on-surface">Public Owner Profile — My Businesses</h1><p className="text-sm text-on-surface-variant mt-1">Choose which of your published businesses should appear on your public owner profile. Unselected businesses remain in the public directory but will not be listed on your owner profile.</p><p className="font-urdu text-xs text-primary mt-2" dir="rtl">اپنی پبلک اونر پروفائل پر دکھانے کے لیے اپنے شائع شدہ کاروبار منتخب کریں۔</p></div>
      {publishedListings.length===0 ? <p className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">You do not have any published businesses to select yet.</p> : <div className="space-y-2">{publishedListings.map((business)=><label key={business.id} className="flex items-start gap-3 rounded-xl border border-outline-variant/40 p-3 cursor-pointer hover:border-primary/50"><input type="checkbox" checked={selectedIds.includes(business.id)} onChange={()=>toggleBusiness(business.id)} className="mt-1 w-4 h-4 accent-primary"/><span className="min-w-0"><span className="block text-sm font-bold text-on-surface">{business.name_en}</span>{business.name_ur&&<span className="block text-xs font-urdu text-primary" dir="rtl">{business.name_ur}</span>}<span className="block text-xs text-on-surface-variant mt-1">{business.category?.name_en??'Business'} · {business.area?.name_en??'Sadiqabad'}</span></span></label>)}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/30 pt-3"><span className="text-xs text-on-surface-variant">{selectedIds.length} business(es) selected · maximum 50</span><Button onClick={saveSelection} loading={saving} disabled={selectedIds.length>50}>Save Selection</Button></div>
      <p className="text-xs text-on-surface-variant">Your Admin must also enable your public owner profile before visitors can see it. This selection does not change your business listing visibility.</p>
    </Card>
  </OwnerShell>;
}

export function OwnerNotifications() {
  const { user } = useAuth();
  const data = useOwnerPortalData(30, undefined, OWNER_NOTIFICATIONS_DATA);
  const realtimeRefreshKey = useRealtimeRefreshKey(['notifications']);
  useEffect(() => {
    if (realtimeRefreshKey > 0) void data.reload();
  }, [realtimeRefreshKey, data.reload]);
  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      <NotificationsList
        items={data.notifications}
        onMarkAllRead={async () => {
          if (!user) throw new Error('Please sign in again.');
          await markNotificationsRead(user.id);
          await data.reload();
        }}
        onSetRead={async (notificationId, isRead) => {
          if (!user) throw new Error('Please sign in again.');
          await setNotificationRead(user.id, notificationId, isRead);
          await data.reload();
        }}
      />
      <OwnerStoreNotificationPreferences
        businesses={data.listings.map((business) => ({ id: business.id, name_en: business.name_en, name_ur: business.name_ur }))}
        selectedBusinessId={data.selectedId}
      />
    </OwnerShell>
  );
}


export function OwnerStoreSettings() {
  const data = useOwnerPortalData(30, undefined, OWNER_STORE_SETTINGS_DATA);
  const business = data.activeBusiness;
  const { showToast } = useToast();
  const [settings, setSettings] = useState<OwnerStoreSettingsConfig>(() => createEmptyOwnerStoreSettings(''));
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const loadSequence = useRef(0);

  useEffect(() => {
    const businessId = business?.id;
    if (!businessId) {
      setSettings(createEmptyOwnerStoreSettings(''));
      setSettingsLoading(false);
      return;
    }
    const sequence = ++loadSequence.current;
    setSettings(createEmptyOwnerStoreSettings(businessId));
    setSettingsLoading(true);
    void fetchOwnerStoreSettings(businessId)
      .then((next) => { if (sequence === loadSequence.current) setSettings(next); })
      .catch((error) => {
        if (sequence === loadSequence.current) {
          showToast(error instanceof Error ? error.message : 'Store settings could not be loaded.', 'error');
        }
      })
      .finally(() => { if (sequence === loadSequence.current) setSettingsLoading(false); });
    return () => { loadSequence.current += 1; };
  }, [business?.id, showToast]);

  const updateMethod = (methodKey: StorePaymentMethodKey, patch: Partial<OwnerStoreSettingsConfig['payment_methods'][number]>) => {
    setSettings((current) => ({
      ...current,
      payment_methods: current.payment_methods.map((method) =>
        method.method === methodKey ? { ...method, ...patch } : method
      ),
    }));
  };

  const toggleArea = (areaId: string) => {
    setSettings((current) => ({
      ...current,
      delivery_area_ids: current.delivery_area_ids.includes(areaId)
        ? current.delivery_area_ids.filter((id) => id !== areaId)
        : [...current.delivery_area_ids, areaId],
    }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!business || saving) return;
    const validationError = validateOwnerStoreSettings(settings);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }
    setSaving(true);
    try {
      await saveOwnerStoreSettings(settings);
      const fresh = await fetchOwnerStoreSettings(business.id);
      setSettings(fresh);
      showToast('Store payment and COD settings saved securely.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Store settings could not be saved.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const methodLabels: Record<StorePaymentMethodKey, string> = {
    bank_transfer: 'Bank Transfer',
    jazzcash: 'JazzCash',
    easypaisa: 'Easypaisa',
  };

  return (
    <OwnerShell
      unreadCount={data.unreadCount}
      listings={data.listings}
      selectedId={data.selectedId}
      onSelect={data.setSelectedId}
      loading={data.loading}
    >
      {!business ? (
        <Card className="p-6 text-center text-sm text-on-surface-variant">
          Add or claim a business listing before configuring its store payment methods.
        </Card>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-on-surface">Store Payment & Delivery Settings</h1>
            <p className="mt-1 text-sm text-on-surface-variant">
              Configure the payment methods customers may use for this business. Account details are only publicly readable for methods you enable on a published business.
            </p>
          </div>

          {business.status !== 'published' && (
            <Card className="p-3 border border-secondary/40">
              <p className="text-xs text-on-surface-variant">This business is not published. These settings remain private until the listing is published and the relevant payment method is enabled.</p>
            </Card>
          )}

          {settingsLoading ? (
            <Skeleton className="h-56 rounded-2xl" />
          ) : (
            <>
              <section className="space-y-3">
                <h2 className="font-bold text-on-surface">Manual payment methods</h2>
                {settings.payment_methods.map((method) => (
                  <Card key={method.method} className="p-4 space-y-3">
                    <label className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={method.enabled}
                        onChange={(event) => updateMethod(method.method, { enabled: event.target.checked })}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="text-sm font-bold text-on-surface">Enable {methodLabels[method.method]}</span>
                    </label>
                    {method.method === 'bank_transfer' ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input label="Account Holder / Title" maxLength={120} value={method.account_title} onChange={(event) => updateMethod(method.method, { account_title: event.target.value })} />
                        <Input label="Bank Name" maxLength={120} value={method.bank_name} onChange={(event) => updateMethod(method.method, { bank_name: event.target.value })} />
                        <Input label="Account Number" maxLength={64} value={method.account_number} onChange={(event) => updateMethod(method.method, { account_number: event.target.value })} />
                        <Input label="IBAN (optional)" maxLength={34} value={method.iban} onChange={(event) => updateMethod(method.method, { iban: event.target.value })} />
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input label="Account Holder / Title" maxLength={120} value={method.account_title} onChange={(event) => updateMethod(method.method, { account_title: event.target.value })} />
                        <Input label="Mobile Account Number" type="tel" maxLength={30} placeholder="03XXXXXXXXX" value={method.mobile_number} onChange={(event) => updateMethod(method.method, { mobile_number: event.target.value })} />
                      </div>
                    )}
                  </Card>
                ))}
              </section>

              <section className="space-y-3">
                <div>
                  <h2 className="font-bold text-on-surface">Cash on Delivery (COD)</h2>
                  <p className="text-xs text-on-surface-variant mt-1">COD is available only in the areas you select below. Delivery fee and minimum order are enforced by the server during checkout.</p>
                </div>
                <Card className="p-4 space-y-3">
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={settings.cod_enabled}
                      onChange={(event) => setSettings((current) => ({ ...current, cod_enabled: event.target.checked }))}
                      className="h-4 w-4 accent-primary"
                    />
                    <span className="text-sm font-bold text-on-surface">Enable Cash on Delivery</span>
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="COD Delivery Fee (PKR)" type="number" min="0" max="9999999.99" step="0.01" value={String(settings.cod_delivery_fee_pkr)} onChange={(event) => setSettings((current) => ({ ...current, cod_delivery_fee_pkr: Number(event.target.value) }))} />
                    <Input label="Minimum COD Order (PKR)" type="number" min="0" max="9999999.99" step="0.01" value={String(settings.cod_minimum_order_pkr)} onChange={(event) => setSettings((current) => ({ ...current, cod_minimum_order_pkr: Number(event.target.value) }))} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-on-surface">COD delivery areas</p>
                    {data.areas.length === 0 ? (
                      <p className="text-xs text-on-surface-variant">No active delivery areas are configured for this city yet.</p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {data.areas.filter((area) => area.is_active).map((area) => (
                          <label key={area.id} className="flex items-center gap-2 rounded-lg border border-outline-variant/40 p-2.5">
                            <input type="checkbox" checked={settings.delivery_area_ids.includes(area.id)} onChange={() => toggleArea(area.id)} className="h-4 w-4 accent-primary" />
                            <span className="text-xs font-medium text-on-surface">{area.name_en}</span>
                            {area.name_ur && <span className="font-urdu text-xs text-on-surface-variant ms-auto" dir="rtl">{area.name_ur}</span>}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              </section>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-on-surface-variant">Saving settings does not verify customer payments or change subscription Finance records.</p>
                <Button type="submit" disabled={saving || settingsLoading}>
                  {saving ? 'Saving…' : 'Save Store Settings'}
                </Button>
              </div>
            </>
          )}
        </form>
      )}
    </OwnerShell>
  );
}



const OWNER_EXPENSE_CATEGORIES: Array<{ value: OwnerBusinessExpense['category']; label: string }> = [
  { value: 'inventory', label: 'Inventory / Stock' }, { value: 'rent', label: 'Rent' },
  { value: 'utilities', label: 'Utilities' }, { value: 'salaries', label: 'Salaries' },
  { value: 'transport', label: 'Transport' }, { value: 'marketing', label: 'Marketing' },
  { value: 'maintenance', label: 'Maintenance' }, { value: 'packaging', label: 'Packaging' },
  { value: 'other', label: 'Other' },
];
function ownerTodayDate() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function ownerDateDaysAgo(days: number) {
  const date = new Date(ownerTodayDate() + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}
const ownerFieldClass = 'w-full min-h-11 rounded-xl border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/15';

export function OwnerCustomers() {
  const location = useLocation();
  const data = useOwnerPortalData(30, undefined, { areas: true });
  const business = data.activeBusiness;
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<OwnerBusinessCustomer[]>([]);
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('search') ?? '');
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  useEffect(() => {
    setSearch(new URLSearchParams(location.search).get('search') ?? '');
  }, [location.search]);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<OwnerBusinessCustomer | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [areaId, setAreaId] = useState('');
  const [notes, setNotes] = useState('');
  const requestSequence = useRef(0);
  const areas = data.areas.filter((area) => area.is_active && (!business || area.city_id === business.city_id));

  const resetForm = () => {
    setEditing(null); setName(''); setPhone(''); setEmail(''); setAddress(''); setAreaId(''); setNotes('');
  };
  const reloadCustomers = useCallback(async () => {
    const requestId = ++requestSequence.current;
    if (!business?.id || effectivePlanCode(business.plan_code, business.plan_expires_at) !== 'premium') { setCustomers([]); setLoadingCustomers(false); return; }
    setCustomers([]);
    setLoadingCustomers(true);
    try {
      const rows = await fetchOwnerBusinessCustomers(business.id, search, 100, 0);
      if (requestId === requestSequence.current) setCustomers(rows);
    } catch (error) {
      if (requestId === requestSequence.current) {
        setCustomers([]);
        showToast(error instanceof Error ? error.message : 'Customers could not be loaded.', 'error');
      }
    } finally {
      if (requestId === requestSequence.current) setLoadingCustomers(false);
    }
  }, [business?.id, business?.plan_code, business?.plan_expires_at, search, showToast]);
  useEffect(() => { void reloadCustomers(); return () => { requestSequence.current += 1; }; }, [reloadCustomers]);

  const beginEdit = (customer: OwnerBusinessCustomer) => {
    setEditing(customer); setName(customer.full_name); setPhone(customer.phone_e164);
    setEmail(customer.email || ''); setAddress(customer.delivery_address || '');
    setAreaId(customer.area_id || ''); setNotes(customer.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!business || saving) return;
    setSaving(true);
    try {
      await saveOwnerBusinessCustomer({ businessId: business.id, customerId: editing?.id, fullName: name, phone, email, deliveryAddress: address, areaId: areaId || null, notes });
      showToast(editing ? 'Customer updated.' : 'Customer added.', 'success');
      resetForm(); await reloadCustomers();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Customer could not be saved.', 'error');
    } finally { setSaving(false); }
  };
  const archive = async (customer: OwnerBusinessCustomer) => {
    if (!business || !window.confirm('Archive this customer? Existing order history will be preserved.')) return;
    try {
      await archiveOwnerBusinessCustomer(business.id, customer.id);
      showToast('Customer archived. Historical orders are preserved.', 'success');
      if (editing?.id === customer.id) resetForm();
      await reloadCustomers();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Customer could not be archived.', 'error'); }
  };

  if (business && effectivePlanCode(business.plan_code, business.plan_expires_at) !== 'premium') return <OwnerShell unreadCount={data.unreadCount} listings={data.listings} selectedId={data.selectedId} onSelect={data.setSelectedId} loading={data.loading}><Card className="p-6 space-y-2"><h1 className="text-xl font-extrabold">Customer Book — Premium</h1><p className="text-sm text-on-surface-variant">Full saved customer records, search and management are available on an active Premium plan. Basic owners can still enter a customer's name and mobile number directly when creating an order.</p></Card></OwnerShell>;

  return <OwnerShell unreadCount={data.unreadCount} listings={data.listings} selectedId={data.selectedId} onSelect={data.setSelectedId} loading={data.loading}>
    {business ? <div className="space-y-5">
      <section className="rounded-3xl border border-outline-variant/40 bg-gradient-to-br from-primary/10 via-surface-container-lowest to-secondary/10 p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-widest text-primary">Owner workspace</p><h1 className="mt-1 text-2xl font-extrabold text-on-surface">Customer book</h1><p className="mt-1 text-sm text-on-surface-variant">Manage contacts privately for {business.name_en}. Archived customers stay linked to their old orders.</p></div>
          <Badge variant="primary">{customers.length.toLocaleString('en-PK')} shown</Badge>
        </div>
      </section>
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2"><div><h2 className="text-base font-bold text-on-surface">{editing ? 'Edit customer' : 'Add customer'}</h2><p className="text-xs text-on-surface-variant">Pakistani mobile number is required and kept private</p></div>{editing && <Button size="sm" variant="outline" onClick={resetForm}>Cancel edit</Button>}</div>
        <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-on-surface-variant">Full name<input className={ownerFieldClass+' mt-1'} required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant">Mobile number<input className={ownerFieldClass+' mt-1'} required inputMode="tel" placeholder="03XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant">Email (optional)<input className={ownerFieldClass+' mt-1'} type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant">Area<select className={ownerFieldClass+' mt-1'} value={areaId} onChange={(e) => setAreaId(e.target.value)}><option value="">Select area (optional)</option>{areas.map((area) => <option key={area.id} value={area.id}>{area.name_en}</option>)}</select></label>
          <label className="text-xs font-semibold text-on-surface-variant sm:col-span-2">Delivery address<input className={ownerFieldClass+' mt-1'} maxLength={500} value={address} onChange={(e) => setAddress(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant sm:col-span-2">Private notes<textarea className={ownerFieldClass+' mt-1'} rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save customer changes' : 'Add customer'}</Button></div>
        </form>
      </Card>
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2"><div><h2 className="text-base font-bold text-on-surface">Saved customers</h2><p className="text-xs text-on-surface-variant">Search by customer name or mobile number</p><p className="mt-1 text-[11px] text-on-surface-variant">History counts all non-deleted linked orders, including unpaid or cancelled orders. Labels describe recorded history only.</p></div><input className={ownerFieldClass+' sm:max-w-xs'} placeholder="Search name / 03... / +923..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        {loadingCustomers ? <p className="py-8 text-center text-sm text-on-surface-variant">Loading customers…</p>
          : customers.length === 0 ? <p className="rounded-xl bg-surface-container-low p-5 text-center text-sm text-on-surface-variant">No customer records found.</p>
          : <div className="space-y-2">{customers.map((customer) => <div key={customer.id} className="rounded-2xl border border-outline-variant/40 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-bold text-sm text-on-surface break-words">{customer.full_name}</p>{(() => { const history = getCustomerOrderHistoryIndicator(customer.order_count); return <span title={history.description} className={'inline-flex items-center rounded-full px-2 py-1 text-[10px] font-bold '+(history.kind === 'repeat' ? 'bg-primary/10 text-primary' : history.kind === 'first' ? 'bg-surface-container-high text-on-surface-variant' : 'bg-surface-container-low text-on-surface-variant')}>{history.label}</span>; })()}</div><p className="text-xs text-on-surface-variant">{customer.phone_e164}{customer.email ? ' · '+customer.email : ''}</p><p className="text-xs text-on-surface-variant mt-1">{customer.order_count} linked orders{customer.last_order_at ? ' · Last order '+new Intl.DateTimeFormat('en-PK',{dateStyle:'medium',timeZone:'Asia/Karachi'}).format(new Date(customer.last_order_at)) : ''}</p></div>
            <div className="flex gap-2 shrink-0"><Button size="sm" variant="outline" onClick={() => beginEdit(customer)}>Edit</Button><Button size="sm" variant="outline" onClick={() => void archive(customer)}>Archive</Button></div>
          </div>)}</div>}
      </Card>
    </div> : <Card className="p-6 text-center text-sm text-on-surface-variant">Add or claim a business before managing customers.</Card>}
  </OwnerShell>;
}

export function OwnerExpenses() {
  const location = useLocation();
  const data = useOwnerPortalData(30);
  const business = data.activeBusiness;
  const { showToast } = useToast();
  const [expenses, setExpenses] = useState<OwnerBusinessExpense[]>([]);
  const [search, setSearch] = useState(() => new URLSearchParams(location.search).get('search') ?? '');
  const [startDate, setStartDate] = useState(() => {
    return ownerDateDaysAgo(29);
  });
  const [endDate, setEndDate] = useState(ownerTodayDate);
  const [total, setTotal] = useState(0);
  const [amountTotal, setAmountTotal] = useState(0);
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<OwnerBusinessExpense | null>(null);
  const [expenseDate, setExpenseDate] = useState(ownerTodayDate);
  const [category, setCategory] = useState<OwnerBusinessExpense['category']>('other');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const requestSequence = useRef(0);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSearch(params.get('search') ?? '');
    if (params.has('search')) { setStartDate(''); setEndDate(''); }
  }, [location.search]);
  const resetForm = () => { setEditing(null); setExpenseDate(ownerTodayDate()); setCategory('other'); setDescription(''); setAmount(''); setNotes(''); };
  const reloadExpenses = useCallback(async () => {
    const requestId = ++requestSequence.current;
    if (!business?.id || effectivePlanCode(business.plan_code, business.plan_expires_at) !== 'premium') { setExpenses([]); setTotal(0); setAmountTotal(0); setLoadingExpenses(false); return; }
    setExpenses([]); setTotal(0); setAmountTotal(0);
    setLoadingExpenses(true);
    try {
      const page = await fetchOwnerBusinessExpenses({ businessId: business.id, startDate, endDate, search, limit: 100, offset: 0 });
      if (requestId === requestSequence.current) { setExpenses(page.items); setTotal(page.total); setAmountTotal(page.amount_total); }
    } catch (error) {
      if (requestId === requestSequence.current) { setExpenses([]); setTotal(0); setAmountTotal(0); showToast(error instanceof Error ? error.message : 'Expenses could not be loaded.', 'error'); }
    } finally { if (requestId === requestSequence.current) setLoadingExpenses(false); }
  }, [business?.id, business?.plan_code, business?.plan_expires_at, startDate, endDate, search, showToast]);
  useEffect(() => { void reloadExpenses(); return () => { requestSequence.current += 1; }; }, [reloadExpenses]);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!business || saving) return;
    const amountValue = Number(amount);
    if (!Number.isFinite(amountValue) || amountValue <= 0 || amountValue > 999999999.99) { showToast('Enter a valid expense amount.', 'error'); return; }
    setSaving(true);
    try {
      await saveOwnerBusinessExpense({ businessId: business.id, expenseId: editing?.id, expenseDate, category, description, amountPkr: amountValue, notes });
      showToast(editing ? 'Expense updated.' : 'Expense recorded.', 'success');
      resetForm(); await reloadExpenses();
    } catch (error) { showToast(error instanceof Error ? error.message : 'Expense could not be saved.', 'error'); }
    finally { setSaving(false); }
  };
  const beginEdit = (expense: OwnerBusinessExpense) => {
    setEditing(expense); setExpenseDate(expense.expense_date); setCategory(expense.category);
    setDescription(expense.description); setAmount(String(expense.amount_pkr)); setNotes(expense.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const archive = async (expense: OwnerBusinessExpense) => {
    if (!business || !window.confirm('Archive this expense? It will be excluded from future totals.')) return;
    try { await archiveOwnerBusinessExpense(business.id, expense.id); showToast('Expense archived.', 'success'); if (editing?.id === expense.id) resetForm(); await reloadExpenses(); }
    catch (error) { showToast(error instanceof Error ? error.message : 'Expense could not be archived.', 'error'); }
  };
  if (business && effectivePlanCode(business.plan_code, business.plan_expires_at) !== 'premium') return <OwnerShell unreadCount={data.unreadCount} listings={data.listings} selectedId={data.selectedId} onSelect={data.setSelectedId} loading={data.loading}><Card className="p-6 space-y-2"><h1 className="text-xl font-extrabold">Business Expenses — Premium</h1><p className="text-sm text-on-surface-variant">Expense recording, expense history and financial totals are available on an active Premium plan. Existing records remain safely stored.</p></Card></OwnerShell>;

  return <OwnerShell unreadCount={data.unreadCount} listings={data.listings} selectedId={data.selectedId} onSelect={data.setSelectedId} loading={data.loading}>
    {business ? <div className="space-y-5">
      <section className="rounded-3xl border border-outline-variant/40 bg-gradient-to-br from-primary/10 via-surface-container-lowest to-secondary/10 p-5 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Owner workspace</p><h1 className="mt-1 text-2xl font-extrabold text-on-surface">Business expenses</h1><p className="mt-1 text-sm text-on-surface-variant">Record day-to-day business costs for {business.name_en}. This is a simple expense register, not a tax or profit-accounting system.</p>
      </section>
      <div className="grid grid-cols-2 gap-3"><Card className="p-4"><p className="text-xs text-on-surface-variant">Expenses in selected dates</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{total.toLocaleString('en-PK')}</p></Card><Card className="p-4"><p className="text-xs text-on-surface-variant">Total amount</p><p className="mt-1 text-2xl font-extrabold tabular-nums">Rs. {Number(amountTotal).toLocaleString('en-PK',{maximumFractionDigits:0})}</p></Card></div>
      <Card className="p-4 sm:p-5 space-y-4"><div className="flex items-center justify-between gap-2"><div><h2 className="text-base font-bold text-on-surface">{editing ? 'Edit expense' : 'Add expense'}</h2><p className="text-xs text-on-surface-variant">Use the date the expense occurred</p></div>{editing && <Button size="sm" variant="outline" onClick={resetForm}>Cancel edit</Button>}</div>
        <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-on-surface-variant">Expense date<input className={ownerFieldClass+' mt-1'} type="date" required max={ownerTodayDate()} value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant">Category<select className={ownerFieldClass+' mt-1'} value={category} onChange={(e) => setCategory(e.target.value as OwnerBusinessExpense['category'])}>{OWNER_EXPENSE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label className="text-xs font-semibold text-on-surface-variant sm:col-span-2">Description<input className={ownerFieldClass+' mt-1'} required minLength={2} maxLength={160} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant">Amount (PKR)<input className={ownerFieldClass+' mt-1'} type="number" min="0.01" max="999999999.99" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label className="text-xs font-semibold text-on-surface-variant">Notes (optional)<input className={ownerFieldClass+' mt-1'} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save expense changes' : 'Record expense'}</Button></div>
        </form>
      </Card>
      <Card className="p-4 sm:p-5 space-y-3"><div className="flex flex-col gap-3"><div><h2 className="text-base font-bold text-on-surface">Expense history</h2><p className="text-xs text-on-surface-variant">Filter by date range or description/category</p></div><div className="grid grid-cols-1 sm:grid-cols-3 gap-2"><label className="text-xs font-semibold text-on-surface-variant">From<input className={ownerFieldClass+' mt-1'} type="date" value={startDate} max={endDate} onChange={(e) => setStartDate(e.target.value)} /></label><label className="text-xs font-semibold text-on-surface-variant">To<input className={ownerFieldClass+' mt-1'} type="date" value={endDate} min={startDate} max={ownerTodayDate()} onChange={(e) => setEndDate(e.target.value)} /></label><label className="text-xs font-semibold text-on-surface-variant">Search<input className={ownerFieldClass+' mt-1'} placeholder="Description / category" value={search} onChange={(e) => setSearch(e.target.value)} /></label></div></div>
        {loadingExpenses ? <p className="py-8 text-center text-sm text-on-surface-variant">Loading expenses…</p> : expenses.length === 0 ? <p className="rounded-xl bg-surface-container-low p-5 text-center text-sm text-on-surface-variant">No expenses found in this date range.</p> :
          <div className="space-y-2">{expenses.map((expense) => <div key={expense.id} className="rounded-2xl border border-outline-variant/40 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div className="min-w-0"><p className="font-bold text-sm text-on-surface">{expense.description}</p><p className="text-xs text-on-surface-variant">{expense.expense_date} · {OWNER_EXPENSE_CATEGORIES.find((item) => item.value === expense.category)?.label ?? expense.category}</p><p className="mt-1 text-sm font-extrabold tabular-nums">Rs. {Number(expense.amount_pkr).toLocaleString('en-PK',{maximumFractionDigits:2})}</p></div><div className="flex gap-2 shrink-0"><Button size="sm" variant="outline" onClick={() => beginEdit(expense)}>Edit</Button><Button size="sm" variant="outline" onClick={() => void archive(expense)}>Archive</Button></div></div>)}</div>}
      </Card>
    </div> : <Card className="p-6 text-center text-sm text-on-surface-variant">Add or claim a business before recording expenses.</Card>}
  </OwnerShell>;
}
