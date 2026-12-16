import { getPublicSupabaseClient, getSupabaseClient, supabaseConfig } from './supabase';
import { createEmptyOwnerStoreSettings, validateOwnerStoreSettings, type OwnerStoreSettingsConfig, type StorePaymentMethodKey } from './storeSettings';
import { compressImageFile } from './imageCompression';
import { isSafeGovernmentJobUrl } from './governmentJobs';
import { getGovernmentPublicationErrors } from './governmentPublication';
import {
  getActiveOfflineDirectorySnapshot,
  refreshOfflineBusinessRows,
  refreshOfflinePublicTaxonomy,
  removeOfflinePublicBusiness,
  toOfflineArea,
  toOfflineBusiness,
  toOfflineCategory,
  type OfflineDirectorySnapshot,
} from './offlineDirectory';
import {
  offlineAreaToRow,
  offlineBusinessToPublicView,
  offlineCategoryToRow,
  offlineEmergencyContactToRow,
} from './offlineDirectoryAdapters';
import {
  SEED_ADS,
  SEED_ANNOUNCEMENTS,
  SEED_AREAS,
  SEED_AUDIT_LOGS,
  SEED_BUSINESS_NOTES,
  SEED_BUSINESSES,
  SEED_CATEGORIES,
  SEED_CITY,
  SEED_DAILY_STATS,
  SEED_EMERGENCY_CONTACTS,
  SEED_IMPORT_BATCHES,
  SEED_INQUIRIES,
  SEED_LEADS,
  SEED_NOTIFICATIONS,
  SEED_OFFERS,
  SEED_PAGES,
  SEED_PLANS,
  SEED_PROFILES,
  SEED_REVIEWS,
  SEED_SEARCH_LOGS,
  SEED_SITE_SETTINGS,
  SEED_STAFF_MEMBERS,
  SEED_SUBMISSIONS,
} from './seedData';
import {
  cacheEmergencyContacts,
  getCachedEmergencyContacts,
  getOrCreateSessionId,
} from './offlineStorage';
import { effectivePlanCode, filterAndRankBusinesses, matchesDirectoryBusinessQuery, normalizeDirectorySearchText } from './searchFilter';
import { buildBusinessSlugAliasMap, findLegacyBusinessDatabaseId, resolveBusinessBySlug, VERIFIED_LEGACY_BUSINESS_SLUGS } from './businessSlugAliases';
import { normalizePkPhone } from './phone';
import type { BusinessAuditMetadataRow } from '../types/database';
import { trackSiteAnalyticsEvent } from './siteAnalytics';
import { buildCategoryTreeWithCounts } from './categoryListingCounts';
import { daysUntil, slugify } from './format';
import { attachPublicOffers, getPakistanDateString, isOfferCurrentlyValid } from './offers';
import { parseSiteSettings, type SiteSettingsMap } from './siteSettings';
import type {
  AdPlacement,
  AdRow,
  AnnouncementRow,
  AreaRow,
  AuditLogRow,
  BusinessEventType,
  BusinessNoteRow,
  BusinessRow,
  CategoryRow,
  CityRow,
  DailyBusinessStatRow,
  EdgeFunctionResult,
  EmergencyContactRow,
  ImportBatchRow,
  InquiryRow,
  InquiryStatus,
  LeadRow,
  LeadStatus,
  LocalAuthorityRow,
  AuthorityProfileRow,
  MyPermissionsRpcResult,
  NewsArticleRow,
  GovernmentJobRow,
  NotificationRow,
  OfferRow,
  ProductRow,
  ProductVariantRow,
  PageRow,
  PlanRow,
  ProfileRow,
  ReviewRow,
  SearchLogRow,
  SiteSettingRow,
  StaffMemberRow,
  StaffType,
  SubmissionRow,
  SubmissionStatus,
  SubmissionType,
  UserRole,
} from '../types/database';
import type {
  AdminAnalyticsData,
  AdminDashboardCounts,
  BusinessPublicView,
  CategoryWithChildren,
  OwnerDashboardStats,
  SearchFiltersState,
  SearchSuggestionItem,
} from '../types/directory';

const DEMO_DB_KEY = 'hs_demo_db_v2';

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

async function requireOfflineSnapshot(): Promise<OfflineDirectorySnapshot> {
  const snapshot = await getActiveOfflineDirectorySnapshot();
  if (!snapshot) throw new Error('No saved offline directory is available on this device. Connect to the internet and download it first.');
  return snapshot;
}

export interface DemoDbState {
  city: CityRow;
  categories: CategoryRow[];
  areas: AreaRow[];
  plans: PlanRow[];
  businesses: BusinessRow[];
  offers: OfferRow[];
  reviews: ReviewRow[];
  emergency_contacts: EmergencyContactRow[];
  local_authorities: LocalAuthorityRow[];
  announcements: AnnouncementRow[];
  ads: AdRow[];
  pages: PageRow[];
  site_settings: SiteSettingRow[];
  inquiries: InquiryRow[];
  submissions: SubmissionRow[];
  leads: LeadRow[];
  notifications: NotificationRow[];
  profiles: ProfileRow[];
  staff_members: StaffMemberRow[];
  daily_stats: DailyBusinessStatRow[];
  search_logs: SearchLogRow[];
  import_batches: ImportBatchRow[];
  audit_logs: AuditLogRow[];
  business_notes: BusinessNoteRow[];
  user_emails: Record<string, string>;
  user_active: Record<string, boolean>;
}

function createInitialDemoDb(): DemoDbState {
  return {
    city: structuredClone(SEED_CITY),
    categories: structuredClone(SEED_CATEGORIES),
    areas: structuredClone(SEED_AREAS),
    plans: structuredClone(SEED_PLANS),
    businesses: structuredClone(SEED_BUSINESSES),
    offers: structuredClone(SEED_OFFERS),
    reviews: structuredClone(SEED_REVIEWS),
    emergency_contacts: structuredClone(SEED_EMERGENCY_CONTACTS),
    local_authorities: [],
    announcements: structuredClone(SEED_ANNOUNCEMENTS),
    ads: structuredClone(SEED_ADS),
    pages: structuredClone(SEED_PAGES),
    site_settings: structuredClone(SEED_SITE_SETTINGS),
    inquiries: structuredClone(SEED_INQUIRIES),
    submissions: structuredClone(SEED_SUBMISSIONS),
    leads: structuredClone(SEED_LEADS),
    notifications: structuredClone(SEED_NOTIFICATIONS),
    profiles: structuredClone(SEED_PROFILES),
    staff_members: structuredClone(SEED_STAFF_MEMBERS),
    daily_stats: structuredClone(SEED_DAILY_STATS),
    search_logs: structuredClone(SEED_SEARCH_LOGS),
    import_batches: structuredClone(SEED_IMPORT_BATCHES),
    audit_logs: structuredClone(SEED_AUDIT_LOGS),
    business_notes: structuredClone(SEED_BUSINESS_NOTES),
    user_emails: {
      'user-owner-1': 'owner@hellosadiqabad.com',
      'user-admin-1': 'admin@hellosadiqabad.com',
      'user-staff-1': 'staff@hellosadiqabad.com',
    },
    user_active: {
      'user-owner-1': true,
      'user-admin-1': true,
      'user-staff-1': true,
    },
  };
}

let memoryDbCache: DemoDbState | null = null;

export function loadDemoDb(): DemoDbState {
  if (supabaseConfig.isConfigured || supabaseConfig.isProductionBuild) {
    if (memoryDbCache) return memoryDbCache;
    const empty = createInitialDemoDb();
    empty.categories = [];
    empty.areas = [];
    empty.plans = [];
    empty.businesses = [];
    empty.offers = [];
    empty.reviews = [];
    empty.announcements = [];
    empty.ads = [];
    empty.pages = [];
    empty.site_settings = [];
    empty.inquiries = [];
    empty.submissions = [];
    empty.leads = [];
    empty.notifications = [];
    empty.profiles = [];
    empty.staff_members = [];
    empty.daily_stats = [];
    empty.search_logs = [];
    empty.import_batches = [];
    empty.audit_logs = [];
    empty.business_notes = [];
    empty.user_emails = {};
    empty.user_active = {};
    memoryDbCache = empty;
    return memoryDbCache;
  }
  if (memoryDbCache) return memoryDbCache;
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDbState;
      if (parsed && Array.isArray(parsed.businesses) && Array.isArray(parsed.categories)) {
        memoryDbCache = parsed;
        return memoryDbCache;
      }
    }
  } catch {
    // ignore corrupted localStorage
  }
  memoryDbCache = createInitialDemoDb();
  saveDemoDb(memoryDbCache);
  return memoryDbCache;
}

export function saveDemoDb(next: DemoDbState): void {
  memoryDbCache = next;
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function resetDemoDb(): void {
  const fresh = createInitialDemoDb();
  saveDemoDb(fresh);
}

function nowIso(): string {
  return new Date().toISOString();
}

async function getDefaultCityId(): Promise<string> {
  const client = getSupabaseClient();
  if (!client) return SEED_CITY.id;
  const { data, error } = await client
    .from('cities')
    .select('id')
    .eq('slug', supabaseConfig.defaultCitySlug)
    .single();
  if (error || !data?.id) {
    throw new Error('The configured default city is missing from Supabase.');
  }
  return data.id;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function todayDateStr(): string {
  return getPakistanDateString();
}

function enrichBusiness(b: BusinessRow, db: DemoDbState): BusinessPublicView {
  const joined = b as BusinessRow & {
    categories?: CategoryRow | null;
    areas?: AreaRow | null;
    plans?: PlanRow | null;
    category?: CategoryRow | null;
    area?: AreaRow | null;
    plan?: PlanRow | null;
    active_offers?: OfferRow[];
    approved_reviews?: ReviewRow[];
  };
  const category = joined.category ?? joined.categories ?? db.categories.find((c) => c.id === b.category_id) ?? null;
  const area = joined.area ?? joined.areas ?? (b.area_id ? db.areas.find((a) => a.id === b.area_id) ?? null : null);
  const effCode = effectivePlanCode(b.plan_code, b.plan_expires_at);
  const plan = joined.plan ?? joined.plans ?? db.plans.find((p) => p.code === effCode) ?? db.plans[0] ?? null;
  const today = todayDateStr();
  const active_offers = joined.active_offers ?? db.offers.filter(
    (o) => o.business_id === b.id && isOfferCurrentlyValid(o, today)
  );
  const approved_reviews = joined.approved_reviews ?? db.reviews.filter(
    (r) => r.business_id === b.id && r.status === 'approved'
  );
  return {
    ...b,
    category,
    area,
    plan,
    effective_features: plan?.features,
    effective_limits: plan?.limits,
    active_offers,
    approved_reviews,
  };
}

function appendAuditDemo(
  db: DemoDbState,
  actorId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  details: Record<string, unknown> = {}
) {
  db.audit_logs.unshift({
    id: uid('aud'),
    actor_id: actorId,
    action,
    entity,
    entity_id: entityId,
    details,
    created_at: nowIso(),
  });
}

// ---------------------------------------------------------------------------
// PUBLIC READS
// ---------------------------------------------------------------------------

export async function fetchSiteSettings(): Promise<SiteSettingsMap> {
  if (isBrowserOffline()) {
    const settings = parseSiteSettings(SEED_SITE_SETTINGS);
    const snapshot = await getActiveOfflineDirectorySnapshot();
    return {
      ...settings,
      ...(snapshot?.public_settings ? {
        site_name: snapshot.public_settings.site_name,
        contact_phone: snapshot.public_settings.contact_phone,
        contact_whatsapp: snapshot.public_settings.contact_whatsapp,
        contact_email: snapshot.public_settings.public_contact_email,
        social_links: snapshot.public_settings.social_links,
        default_language: snapshot.public_settings.default_language,
        ads_enabled: snapshot.public_settings.ads_enabled,
        maintenance_mode: snapshot.public_settings.maintenance_mode,
      } : {}),
      ...(snapshot?.hero_banner_url ? { hero_banner_url: snapshot.hero_banner_url } : {}),
      ...(snapshot?.directory_image_urls ? { directory_image_urls: snapshot.directory_image_urls } : {}),
    };
  }
  const client = getPublicSupabaseClient();
  if (client) {
    const { data, error } = await client.from('site_settings').select('*').eq('is_public', true);
    if (error) throw error;
    const settingsByKey = new Map(SEED_SITE_SETTINGS.map((setting) => [setting.key, setting]));
    for (const setting of (data ?? []) as SiteSettingRow[]) settingsByKey.set(setting.key, setting);
    return parseSiteSettings([...settingsByKey.values()]);
  }
  return parseSiteSettings(SEED_SITE_SETTINGS);
}

export const fetchPublicSiteSettings = fetchSiteSettings;

export async function fetchCity(): Promise<CityRow> {
  return SEED_CITY;
}

export async function fetchCategoriesWithCounts(): Promise<CategoryWithChildren[]> {
  const client = isBrowserOffline() ? null : getPublicSupabaseClient();
  const [categories, listingRows] = await Promise.all([
    fetchAllCategories(),
    (async (): Promise<Array<{ category_id: string | null; tags: string[] | null }>> => {
      if (client) {
        // Category cards need only category IDs and tags. Avoid loading every
        // business field, offer, review, plan and media URL just to calculate counts.
        const { data, error } = await client
          .from('businesses')
          .select('category_id,tags')
          .eq('status', 'published');
        if (error) throw error;
        return (data ?? []) as Array<{ category_id: string | null; tags: string[] | null }>;
      }

      // Offline and demo modes use the existing public directory source.
      const businesses = await fetchGitHubBusinesses();
      return businesses.map((business) => ({
        category_id: business.category_id,
        tags: business.tags ?? [],
      }));
    })(),
  ]);

  return buildCategoryTreeWithCounts(categories, listingRows);
}

export async function fetchCachedCategoriesWithCounts(): Promise<{
  items: CategoryWithChildren[];
  directoryImageUrls?: OfflineDirectorySnapshot['directory_image_urls'];
  downloadedAt: string;
} | null> {
  const snapshot = await getActiveOfflineDirectorySnapshot();
  if (!snapshot) return null;
  const categories = snapshot.categories
    .map(offlineCategoryToRow)
    .sort((a, b) => a.sort_order - b.sort_order || a.name_en.localeCompare(b.name_en));
  const listingRows = snapshot.businesses.map((business) => ({
    category_id: business.category_id,
    tags: business.tags,
  }));
  return {
    items: buildCategoryTreeWithCounts(categories, listingRows),
    directoryImageUrls: snapshot.directory_image_urls,
    downloadedAt: snapshot.downloaded_at,
  };
}

export async function persistFreshPublicTaxonomy(categories: CategoryRow[], areas: AreaRow[]): Promise<void> {
  const snapshot = await getActiveOfflineDirectorySnapshot().catch(() => null);
  if (!snapshot) return;
  await refreshOfflinePublicTaxonomy(categories.map(toOfflineCategory), areas.map(toOfflineArea));
}

export async function fetchCachedPublicTaxonomy(): Promise<{
  categories: CategoryRow[];
  areas: AreaRow[];
  directoryImageUrls: OfflineDirectorySnapshot['directory_image_urls'];
} | null> {
  const snapshot = await getActiveOfflineDirectorySnapshot();
  if (!snapshot) return null;
  return {
    categories: snapshot.categories.map(offlineCategoryToRow).sort((a, b) => a.sort_order - b.sort_order || a.name_en.localeCompare(b.name_en)),
    areas: snapshot.areas.map(offlineAreaToRow).sort((a, b) => a.name_en.localeCompare(b.name_en)),
    directoryImageUrls: snapshot.directory_image_urls,
  };
}

export async function fetchAllCategories(includeInactive = false): Promise<CategoryRow[]> {
  if (isBrowserOffline()) {
    if (includeInactive) throw new Error('Inactive categories are not part of the public offline directory.');
    const snapshot = await requireOfflineSnapshot();
    return snapshot.categories.map(offlineCategoryToRow).sort((a, b) => a.sort_order - b.sort_order || a.name_en.localeCompare(b.name_en));
  }
  const client = getPublicSupabaseClient();
  if (client) {
    const { data, error } = await client.from('categories').select('*').order('sort_order');
    if (error) throw error;
    return ((data ?? []) as CategoryRow[])
      .filter((category) => includeInactive || category.is_active)
      .sort((a, b) => a.sort_order - b.sort_order || a.name_en.localeCompare(b.name_en));
  }
  const businesses = await fetchGitHubBusinesses();
  const bySlug = new Map<string, CategoryRow>();
  for (const category of SEED_CATEGORIES) bySlug.set(category.slug, category);
  for (const business of businesses) if (business.category && !bySlug.has(business.category.slug)) bySlug.set(business.category.slug, business.category);
  return [...bySlug.values()].filter((category) => includeInactive || category.is_active)
    .sort((a, b) => a.sort_order - b.sort_order || a.name_en.localeCompare(b.name_en));
}

export async function fetchAllAreas(includeInactive = false): Promise<AreaRow[]> {
  if (isBrowserOffline()) {
    if (includeInactive) throw new Error('Inactive areas are not part of the public offline directory.');
    const snapshot = await requireOfflineSnapshot();
    return snapshot.areas.map(offlineAreaToRow).sort((a, b) => a.name_en.localeCompare(b.name_en));
  }
  const client = getPublicSupabaseClient();
  if (client) {
    const { data, error } = await client.from('areas').select('*').order('name_en');
    if (error) throw error;
    return ((data ?? []) as AreaRow[])
      .filter((area) => includeInactive || area.is_active)
      .sort((a, b) => a.name_en.localeCompare(b.name_en));
  }
  const businesses = await fetchGitHubBusinesses();
  const bySlug = new Map<string, AreaRow>();
  for (const area of SEED_AREAS) bySlug.set(area.slug, area);
  for (const business of businesses) if (business.area && !bySlug.has(business.area.slug)) bySlug.set(business.area.slug, business.area);
  return [...bySlug.values()].filter((area) => includeInactive || area.is_active)
    .sort((a, b) => a.name_en.localeCompare(b.name_en));
}

export interface PremiumPlanPriceHistoryEntry {
  id: string;
  monthly_price_pkr: number;
  yearly_price_pkr: number;
  effective_at: string;
  created_at: string;
  change_reason: string | null;
}
export interface PremiumPlanPriceHistory {
  current: { monthly_price_pkr: number; yearly_price_pkr: number } | null;
  history: PremiumPlanPriceHistoryEntry[];
}
export async function updatePremiumPlanPrices(input: {
  monthlyPricePkr: number; yearlyPricePkr: number; changeReason?: string;
}): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Premium pricing update requires the live Super Admin account.');
  const { error } = await client.rpc('admin_update_premium_plan_prices', {
    p_monthly_price_pkr: input.monthlyPricePkr,
    p_yearly_price_pkr: input.yearlyPricePkr,
    p_change_reason: input.changeReason?.trim() || null,
  });
  if (error) throw error;
}
export async function fetchPremiumPlanPriceHistory(): Promise<PremiumPlanPriceHistory> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Premium price history requires the live Super Admin account.');
  const { data, error } = await client.rpc('admin_get_premium_plan_price_history');
  if (error) throw error;
  if (!data) throw new Error('Premium price history could not be loaded.');
  return data as PremiumPlanPriceHistory;
}

export async function fetchPlans(includeInactive = false): Promise<PlanRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('plans').select('*').order('sort_order');
    if (error) throw error;
    return ((data ?? []) as PlanRow[]).filter((plan) => includeInactive || plan.is_active).sort((a, b) => a.sort_order - b.sort_order);
  }
  return [...SEED_PLANS].filter((plan) => includeInactive || plan.is_active).sort((a, b) => a.sort_order - b.sort_order);
}

let githubBusinessCache:BusinessPublicView[]|null=null;
let githubBusinessRequest:Promise<BusinessPublicView[]>|null=null;
let githubBusinessCacheGeneration = 0;
let githubBusinessSlugAliases = new Map<string, string>();

/**
 * Clears the in-memory published directory cache after a committed database change.
 * A generation guard prevents an older in-flight request from restoring stale data.
 */
export function invalidateBusinessDirectoryCache(): void {
  githubBusinessCacheGeneration += 1;
  githubBusinessCache = null;
  githubBusinessRequest = null;
  githubBusinessSlugAliases = new Map<string, string>();
}

function cacheBusinessDirectoryResult(
  generation: number,
  businesses: BusinessPublicView[]
): BusinessPublicView[] {
  if (generation === githubBusinessCacheGeneration) githubBusinessCache = businesses;
  return businesses;
}

function isDirectoryBusinessOpenNow(business:BusinessPublicView):boolean {
  if(business.is_open_24h||business.opening_hours?.is_24_7)return true;
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Karachi',weekday:'long',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
  const get=(key:string)=>parts.find((part)=>part.type===key)?.value||'';
  const days=['mon','tue','wed','thu','fri','sat','sun'];
  const dayMap:Record<string,string>={Monday:'mon',Tuesday:'tue',Wednesday:'wed',Thursday:'thu',Friday:'fri',Saturday:'sat',Sunday:'sun'};
  const today=dayMap[get('weekday')],index=days.indexOf(today),minuteNow=Number(get('hour'))*60+Number(get('minute'));
  const schedule=business.opening_hours;if(!schedule)return false;
  const toMinutes=(time:string)=>{const [hour,minute]=time.split(':').map(Number);return hour*60+minute;};
  const todayRanges=(schedule[today as keyof typeof schedule] as Array<{open:string;close:string}>|undefined)||[];
  for(const range of todayRanges){const open=toMinutes(range.open),close=toMinutes(range.close);if(close>=open?minuteNow>=open&&minuteNow<close:minuteNow>=open||minuteNow<close)return true;}
  const previous=days[(index+6)%7] as keyof typeof schedule;
  const previousRanges=(schedule[previous] as Array<{open:string;close:string}>|undefined)||[];
  return previousRanges.some((range)=>toMinutes(range.close)<toMinutes(range.open)&&minuteNow<toMinutes(range.close));
}
async function fetchGitHubBusinesses():Promise<BusinessPublicView[]> {
  if (isBrowserOffline()) {
    const snapshot = await requireOfflineSnapshot();
    return snapshot.businesses.map(offlineBusinessToPublicView);
  }
  if (githubBusinessCache) return githubBusinessCache;
  const generation = githubBusinessCacheGeneration;
  if (!githubBusinessRequest) githubBusinessRequest = loadGitHubBusinesses(generation);
  const request = githubBusinessRequest;
  try { return await request; }
  finally { if (githubBusinessRequest === request) githubBusinessRequest = null; }
}

async function loadGitHubBusinesses(generation = githubBusinessCacheGeneration):Promise<BusinessPublicView[]> {
  const client = getPublicSupabaseClient();
  if (!client) {
    if (generation === githubBusinessCacheGeneration) githubBusinessSlugAliases = new Map();
    throw new Error('Live Supabase connection is required to load the public business directory.');
  }

  // The public business directory is Supabase-only. Never fall back to retired
  // GitHub business snapshots or seed fixtures when live publication cannot be verified.
  const { data: databaseRows, error: databaseError } = await client
    .from('businesses')
    .select(PUBLIC_BUSINESS_SELECT)
    .eq('status', 'published');
  if (databaseError) {
    if (generation === githubBusinessCacheGeneration) githubBusinessSlugAliases = new Map();
    throw databaseError;
  }
  if (!databaseRows) throw new Error('Published business records could not be verified.');

  const [categoryResult, areaResult, planResult, offerResult, reviewResult] = await Promise.all([
    client.from('categories').select('*'),
    client.from('areas').select('*'),
    client.from('plans').select('*'),
    client.from('offers').select('*').eq('status', 'active').lte('valid_from', todayDateStr()).gte('valid_to', todayDateStr()),
    client.from('reviews').select('*').eq('status', 'approved'),
  ]);
  const categoryById = new Map(((categoryResult.data ?? []) as CategoryRow[]).map((item) => [item.id, item]));
  const areaById = new Map(((areaResult.data ?? []) as AreaRow[]).map((item) => [item.id, item]));
  const planByCode = new Map(((planResult.data ?? []) as PlanRow[]).map((item) => [item.code, item]));
  const offersByBusiness = new Map<string, OfferRow[]>();
  for (const offer of (offerResult.data ?? []) as OfferRow[]) {
    const current = offersByBusiness.get(offer.business_id) ?? [];
    current.push(offer);
    offersByBusiness.set(offer.business_id, current);
  }
  const reviewsByBusiness = new Map<string, ReviewRow[]>();
  for (const review of (reviewResult.data ?? []) as ReviewRow[]) {
    const current = reviewsByBusiness.get(review.business_id) ?? [];
    current.push(review);
    reviewsByBusiness.set(review.business_id, current);
  }

  const rows = databaseRows as BusinessRow[];
  const businesses = rows.map((row) => ({
    ...row,
    rejection_reason: null,
    created_by: null,
    assigned_to: null,
    claimed_at: null,
    category: categoryById.get(row.category_id) ?? null,
    area: row.area_id ? areaById.get(row.area_id) ?? null : null,
    plan: planByCode.get(effectivePlanCode(row.plan_code, row.plan_expires_at)) ?? null,
    effective_features: planByCode.get(effectivePlanCode(row.plan_code, row.plan_expires_at))?.features,
    effective_limits: planByCode.get(effectivePlanCode(row.plan_code, row.plan_expires_at))?.limits,
    active_offers: offersByBusiness.get(row.id) ?? [],
    approved_reviews: reviewsByBusiness.get(row.id) ?? [],
  } as BusinessPublicView));

  if (generation === githubBusinessCacheGeneration) {
    githubBusinessSlugAliases = buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, businesses);
  }
  return cacheBusinessDirectoryResult(generation, businesses);
}
export async function fetchBusinessesForOfflineDownload(): Promise<BusinessPublicView[]> {
  const client = getPublicSupabaseClient();
  if (!client) throw new Error('A live public database connection is required for a complete offline download.');
  const { count, error } = await client
    .from('businesses')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'published');
  if (error || count === null) {
    throw new Error('Published business records could not be verified. No new offline package was saved.');
  }
  const businesses = await loadGitHubBusinesses();
  if (businesses.length !== count) {
    throw new Error('The complete published business set could not be verified. No new offline package was saved.');
  }
  return businesses;
}

function matchesGitHubBusiness(business:BusinessPublicView,filters:Partial<SearchFiltersState>):boolean {
  if(!matchesDirectoryBusinessQuery(business,filters.q))return false;
  if(filters.category&&business.category?.slug!==filters.category&&!(business.tags??[]).includes(filters.category))return false;
  if(filters.area&&business.area?.slug!==filters.area)return false;
  if(filters.verified&&!business.is_verified)return false;
  if(filters.open&&!isDirectoryBusinessOpenNow(business))return false;
  if(filters.offer&&!(business.active_offers?.length))return false;
  if(filters.delivery&&!business.home_delivery)return false;
  if(filters.rating&&(business.rating_avg??0)<filters.rating)return false;
  return true;
}

export async function searchCachedPublicBusinesses(
  filters: Partial<SearchFiltersState>,
  options: { page?: number; limit?: number; userCoords?: { lat: number; lng: number } | null } = {},
): Promise<{ items: BusinessPublicView[]; total: number } | null> {
  const snapshot = await getActiveOfflineDirectorySnapshot();
  if (!snapshot) return null;
  const page = options.page ?? 1;
  const limit = options.limit ?? 20;
  const combined = snapshot.businesses
    .map(offlineBusinessToPublicView)
    .filter((business) => matchesGitHubBusiness(business, filters));

  if (filters.sort === 'rating') {
    combined.sort((a, b) => (b.rating_avg ?? 0) - (a.rating_avg ?? 0));
  } else if (filters.sort === 'newest') {
    combined.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  } else if (filters.sort === 'nearest' && options.userCoords) {
    const distance = (business: BusinessPublicView) => {
      if (business.lat == null || business.lng == null) return Number.POSITIVE_INFINITY;
      const rad = (value: number) => (value * Math.PI) / 180;
      const dLat = rad(business.lat - options.userCoords!.lat);
      const dLng = rad(business.lng - options.userCoords!.lng);
      const h = Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(options.userCoords!.lat)) * Math.cos(rad(business.lat)) * Math.sin(dLng / 2) ** 2;
      return 6371 * 2 * Math.asin(Math.sqrt(h));
    };
    combined.sort((a, b) => distance(a) - distance(b));
  } else {
    combined.sort((a, b) =>
      Number(b.is_featured) - Number(a.is_featured) ||
      (b.rating_avg ?? 0) - (a.rating_avg ?? 0) ||
      a.name_en.localeCompare(b.name_en)
    );
  }

  const offset = Math.max(0, (page - 1) * limit);
  return { items: combined.slice(offset, offset + limit), total: combined.length };
}

export async function searchBusinesses(
  filters:Partial<SearchFiltersState>,
  options:{page?:number;limit?:number;userCoords?:{lat:number;lng:number}|null;logSearch?:boolean;signal?:AbortSignal}={}
):Promise<{items:BusinessPublicView[];total:number}> {
  if(options.signal?.aborted)throw new DOMException('The user aborted a request.','AbortError');
  const page=options.page??1,limit=options.limit??20;
  const allBusinesses=await fetchGitHubBusinesses();
  if(options.signal?.aborted)throw new DOMException('The user aborted a request.','AbortError');
  const combined=allBusinesses.filter((business)=>matchesGitHubBusiness(business,filters));
  const client=getSupabaseClient();
  if(client&&!isBrowserOffline()&&options.logSearch!==false){
    const term=filters.q?.trim()||(filters.category?'category:'+filters.category:filters.area?'area:'+filters.area:'browse');
    void client.functions.invoke('track-event',{body:{event_type:'search',query:term.slice(0,120),
      filters:{category:filters.category??null,area:filters.area??null,open:Boolean(filters.open),verified:Boolean(filters.verified),
        offer:Boolean(filters.offer),rating:filters.rating??null,delivery:Boolean(filters.delivery),sort:filters.sort??'relevance'},
      results_count:combined.length,session_id:getOrCreateSessionId()}}).catch(() => {});
  }
  if(options.logSearch!==false){
    trackSiteAnalyticsEvent('search_summary',{
      pagePath:typeof window!=='undefined'?window.location.pathname:'/search',
      resultsCount:combined.length,
      filters:{
        category:filters.category??undefined,
        area:filters.area??undefined,
        open:Boolean(filters.open),
        verified:Boolean(filters.verified),
        offer:Boolean(filters.offer),
        rating:filters.rating??undefined,
        delivery:Boolean(filters.delivery),
        sort:filters.sort??'relevance',
      },
    });
  }
  if(filters.sort==='rating')combined.sort((a,b)=>(b.rating_avg??0)-(a.rating_avg??0));
  else if(filters.sort==='nearest'&&options.userCoords){
    const distance=(business:BusinessPublicView)=>{
      if(business.lat==null||business.lng==null)return Number.POSITIVE_INFINITY;
      const rad=(v:number)=>(v*Math.PI)/180,dLat=rad(business.lat-options.userCoords!.lat),dLng=rad(business.lng-options.userCoords!.lng);
      const h=Math.sin(dLat/2)**2+Math.cos(rad(options.userCoords!.lat))*Math.cos(rad(business.lat))*Math.sin(dLng/2)**2;
      return 6371*2*Math.asin(Math.sqrt(h));
    };combined.sort((a,b)=>distance(a)-distance(b));
  }else if(filters.sort==='newest')combined.sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''));
  else combined.sort((a,b)=>Number(b.is_featured)-Number(a.is_featured)||(b.rating_avg??0)-(a.rating_avg??0)||a.name_en.localeCompare(b.name_en));
  if(options.signal?.aborted)throw new DOMException('The user aborted a request.','AbortError');
  const offset=Math.max(0,(page-1)*limit);
  return {items:combined.slice(offset,offset+limit),total:combined.length};
}

export async function fetchSearchSuggestions(query:string,options:{signal?:AbortSignal}={}):Promise<SearchSuggestionItem[]> {
  if(options.signal?.aborted)throw new DOMException('The user aborted a request.','AbortError');
  const term=normalizeDirectorySearchText(query);if(term.length<2)return [];
  const rawTerm=query.trim().toLocaleLowerCase();
  const [categories,areas,businesses,news,emergency,authorityProfiles]=await Promise.all([
    fetchAllCategories(),fetchAllAreas(),fetchGitHubBusinesses(),
    isBrowserOffline() ? Promise.resolve([] as NewsArticleRow[]) : fetchPublishedNewsArticles(24),
    fetchEmergencyContacts(),
    isBrowserOffline() ? Promise.resolve([] as AuthorityProfileRow[]) : fetchAuthorityProfiles(),
  ]);
  if(options.signal?.aborted)throw new DOMException('The user aborted a request.','AbortError');
  const results:SearchSuggestionItem[]=[];
  for(const item of emergency.items)if(
    normalizeDirectorySearchText(item.name_en).includes(term)||(item.name_ur||'').toLocaleLowerCase().includes(rawTerm)||
    normalizeDirectorySearchText(item.phone).includes(term)||normalizeDirectorySearchText(item.description_en||'').includes(term)||
    normalizeDirectorySearchText(item.description_ur||'').includes(term)
  ) results.push({kind:'emergency',label_en:item.name_en,label_ur:item.name_ur,slug:item.category==='government'?'government':'all',subtitle:item.phone});
  for(const profile of authorityProfiles) {
    const searchable = [
      profile.name_en, profile.designation_en, profile.designation_ur,
      profile.show_organization ? profile.organization_en : null,
      profile.show_organization ? profile.organization_ur : null,
      profile.show_status ? profile.status_label_en : null,
      profile.show_status ? profile.status_label_ur : null,
      profile.show_authority ? profile.authority_en : null,
      profile.show_authority ? profile.authority_ur : null,
      profile.show_bio ? profile.bio_en : null,
      profile.show_bio ? profile.bio_ur : null,
      profile.show_contact ? profile.phone : null,
      profile.show_contact ? profile.email : null,
    ].filter((value): value is string => Boolean(value));
    const matched = searchable.some((value) => normalizeDirectorySearchText(value).includes(term) || value.toLocaleLowerCase().includes(rawTerm)) || profile.name_ur.toLocaleLowerCase().includes(rawTerm);
    if (matched) {
      const subtitle = [profile.designation_en, profile.show_organization ? profile.organization_en : null].filter(Boolean).join(' · ') || 'Authority Profile';
      results.push({kind:'authority',label_en:profile.name_en,label_ur:profile.name_ur || profile.name_en,slug:profile.slug,subtitle});
    }
  }
  for(const item of news)if(
    normalizeDirectorySearchText(item.title_en).includes(term)||(item.title_ur||'').toLocaleLowerCase().includes(rawTerm)||
    normalizeDirectorySearchText(item.excerpt_en).includes(term)||(item.excerpt_ur||'').toLocaleLowerCase().includes(rawTerm)
  ) results.push({kind:'news',label_en:item.title_en,label_ur:item.title_ur,slug:item.slug,subtitle:'News'});
  for(const c of categories)if(c.is_active&&(normalizeDirectorySearchText(c.name_en).includes(term)||c.name_ur.includes(rawTerm)||c.synonyms.some((v)=>normalizeDirectorySearchText(v).includes(term))))
    results.push({kind:'category',label_en:c.name_en,label_ur:c.name_ur,slug:c.slug,subtitle:'Category'});
  for(const a of areas)if(a.is_active&&(normalizeDirectorySearchText(a.name_en).includes(term)||a.name_ur.includes(rawTerm)))
    results.push({kind:'area',label_en:a.name_en,label_ur:a.name_ur,slug:a.slug,subtitle:'Neighborhood'});
  for(const b of businesses)if(normalizeDirectorySearchText(b.name_en).includes(term)||(b.name_ur||'').toLocaleLowerCase().includes(rawTerm)||(b.tags||[]).some((tag)=>normalizeDirectorySearchText(tag).includes(term)))
    results.push({kind:'business',label_en:b.name_en,label_ur:b.name_ur||b.name_en,slug:b.slug,subtitle:b.area?.name_en||'Sadiqabad'});
  const unique=new Map<string,SearchSuggestionItem>();for(const item of results)unique.set(item.kind+':'+item.slug,item);
  return [...unique.values()].slice(0,10);
}

const PUBLIC_BUSINESS_SELECT = 'id,city_id,owner_id,name_en,name_ur,slug,category_id,area_id,address_en,address_ur,map_url,landmark_en,landmark_ur,lat,lng,phone_primary,phone_secondary,phone_normalized,whatsapp,email,website_url,facebook_url,instagram_url,youtube_url,tiktok_url,description_en,description_ur,services_en,services_ur,logo_url,cover_url,owner_name,owner_photo_url,gallery_urls,video_urls,opening_hours,is_open_24h,home_delivery,established_year,status,plan_code,plan_expires_at,is_verified,is_featured,tags,meta_title_en,meta_description_en,rating_avg,rating_count,view_count,call_count,whatsapp_count,source,published_at,created_at,updated_at';

async function hydratePublicBusinessRows(rows: BusinessRow[]): Promise<BusinessPublicView[]> {
  if (rows.length === 0) return [];
  const client = getSupabaseClient();
  if (!client) throw new Error('Live Supabase connection is required to load published business details.');

  const businessIds = rows.map((row) => row.id);
  const categoryIds = [...new Set(rows.map((row) => row.category_id).filter(Boolean))];
  const areaIds = [...new Set(rows.map((row) => row.area_id).filter(Boolean))];
  // Product-detail WhatsApp visibility depends on effective plan features. Resolve
  // expired paid plans to Free before loading the plan rows, matching directory ranking.
  const effectivePlanCodes = [...new Set(rows.map((row) => effectivePlanCode(row.plan_code, row.plan_expires_at)))];

  const [categoryResult, areaResult, planResult, offerResult, reviewResult] = await Promise.all([
    client.from('categories').select('*').in('id', categoryIds),
    client.from('areas').select('*').in('id', areaIds),
    client.from('plans').select('*').in('code', effectivePlanCodes),
    client.from('offers').select('*')
      .in('business_id', businessIds)
      .eq('status', 'active')
      .lte('valid_from', todayDateStr())
      .gte('valid_to', todayDateStr()),
    client.from('reviews').select('*')
      .in('business_id', businessIds)
      .eq('status', 'approved'),
  ]);

  for (const result of [categoryResult, areaResult, planResult, offerResult, reviewResult]) {
    if (result.error) throw result.error;
  }

  const categoryById = new Map(((categoryResult.data ?? []) as CategoryRow[]).map((item) => [item.id, item]));
  const areaById = new Map(((areaResult.data ?? []) as AreaRow[]).map((item) => [item.id, item]));
  const planByCode = new Map(((planResult.data ?? []) as PlanRow[]).map((item) => [item.code, item]));
  const offersByBusiness = new Map<string, OfferRow[]>();
  for (const offer of (offerResult.data ?? []) as OfferRow[]) {
    const current = offersByBusiness.get(offer.business_id) ?? [];
    current.push(offer);
    offersByBusiness.set(offer.business_id, current);
  }
  const reviewsByBusiness = new Map<string, ReviewRow[]>();
  for (const review of (reviewResult.data ?? []) as ReviewRow[]) {
    const current = reviewsByBusiness.get(review.business_id) ?? [];
    current.push(review);
    reviewsByBusiness.set(review.business_id, current);
  }

  return rows.map((row) => {
    const effectivePlan = planByCode.get(effectivePlanCode(row.plan_code, row.plan_expires_at)) ?? null;
    return {
      ...row,
      rejection_reason: null,
      created_by: null,
      assigned_to: null,
      claimed_at: null,
      category: categoryById.get(row.category_id) ?? null,
      area: row.area_id ? areaById.get(row.area_id) ?? null : null,
      plan: effectivePlan,
      effective_features: effectivePlan?.features,
      effective_limits: effectivePlan?.limits,
      active_offers: offersByBusiness.get(row.id) ?? [],
      approved_reviews: reviewsByBusiness.get(row.id) ?? [],
    } as BusinessPublicView;
  });
}

export async function fetchCachedBusinessProfileBySlug(
  slug: string,
  relatedLimit = 3,
): Promise<{ business: BusinessPublicView | null; related: BusinessPublicView[] } | null> {
  const snapshot = await getActiveOfflineDirectorySnapshot();
  if (!snapshot) return null;
  const businesses = snapshot.businesses.map(offlineBusinessToPublicView);
  const aliases = buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, businesses);
  const business = resolveBusinessBySlug(businesses, slug, aliases);
  if (!business) return null;
  return {
    business,
    related: businesses
      .filter((item) => item.id !== business.id && item.category_id === business.category_id)
      .slice(0, Math.max(0, Math.min(Math.floor(relatedLimit), 12))),
  };
}

export async function fetchBusinessProfileBySlug(
  slug: string,
  relatedLimit = 3,
): Promise<{ business: BusinessPublicView | null; related: BusinessPublicView[] }> {
  if (isBrowserOffline()) {
    const businesses = await fetchGitHubBusinesses();
    const aliases = buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, businesses);
    const business = resolveBusinessBySlug(businesses, slug, aliases);
    return {
      business,
      related: business
        ? businesses.filter((item) => item.id !== business.id && item.category_id === business.category_id).slice(0, relatedLimit)
        : [],
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    const businesses = await fetchGitHubBusinesses();
    const business = resolveBusinessBySlug(businesses, slug, githubBusinessSlugAliases);
    return {
      business,
      related: business
        ? businesses.filter((item) => item.id !== business.id && item.category_id === business.category_id).slice(0, relatedLimit)
        : [],
    };
  }

  const { data, error } = await client
    .from('businesses')
    .select(PUBLIC_BUSINESS_SELECT)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw error;

  let row = (data ?? null) as BusinessRow | null;
  if (!row) {
    const legacyId = findLegacyBusinessDatabaseId(VERIFIED_LEGACY_BUSINESS_SLUGS, slug);
    if (!legacyId) {
      void removeOfflinePublicBusiness(slug).catch(() => false);
      return { business: null, related: [] };
    }
    const legacyResult = await client
      .from('businesses')
      .select(PUBLIC_BUSINESS_SELECT)
      .eq('id', legacyId)
      .eq('status', 'published')
      .maybeSingle();
    if (legacyResult.error) throw legacyResult.error;
    row = (legacyResult.data ?? null) as BusinessRow | null;
  }
  if (!row) {
    void removeOfflinePublicBusiness(findLegacyBusinessDatabaseId(VERIFIED_LEGACY_BUSINESS_SLUGS, slug) ?? slug).catch(() => false);
    return { business: null, related: [] };
  }

  const safeLimit = Math.max(0, Math.min(Math.floor(relatedLimit), 12));
  let relatedRows: BusinessRow[] = [];
  if (safeLimit > 0 && row.category_id) {
    const relatedResult = await client
      .from('businesses')
      .select(PUBLIC_BUSINESS_SELECT)
      .eq('status', 'published')
      .eq('category_id', row.category_id)
      .neq('id', row.id)
      .limit(safeLimit);
    if (relatedResult.error) throw relatedResult.error;
    relatedRows = (relatedResult.data ?? []) as BusinessRow[];
  }

  const hydrated = await hydratePublicBusinessRows([row, ...relatedRows]);
  // Keep already-downloaded public profile rows fresh when their media URLs are
  // unchanged. New/changed media waits for the visitor's full offline download.
  void refreshOfflineBusinessRows(hydrated.map(toOfflineBusiness)).catch(() => false);
  return {
    business: hydrated[0] ?? null,
    related: hydrated.slice(1),
  };
}

export async function fetchBusinessBySlug(slug: string): Promise<BusinessPublicView | null> {
  if (isBrowserOffline()) {
    const businesses = await fetchGitHubBusinesses();
    const aliases = buildBusinessSlugAliasMap(VERIFIED_LEGACY_BUSINESS_SLUGS, businesses);
    return resolveBusinessBySlug(businesses, slug, aliases);
  }

  const client = getSupabaseClient();
  if (!client) {
    const businesses = await fetchGitHubBusinesses();
    return resolveBusinessBySlug(businesses, slug, githubBusinessSlugAliases);
  }

  const { data, error } = await client
    .from('businesses')
    .select(PUBLIC_BUSINESS_SELECT)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw error;

  let row = (data ?? null) as BusinessRow | null;
  if (!row) {
    // Preserve old printed/shared URLs by resolving only their verified stable ID.
    // The follow-up query still requires the business to be currently published.
    const legacyId = findLegacyBusinessDatabaseId(VERIFIED_LEGACY_BUSINESS_SLUGS, slug);
    if (!legacyId) {
      void removeOfflinePublicBusiness(slug).catch(() => false);
      return null;
    }
    const legacyResult = await client
      .from('businesses')
      .select(PUBLIC_BUSINESS_SELECT)
      .eq('id', legacyId)
      .eq('status', 'published')
      .maybeSingle();
    if (legacyResult.error) throw legacyResult.error;
    row = (legacyResult.data ?? null) as BusinessRow | null;
    if (!row) void removeOfflinePublicBusiness(legacyId).catch(() => false);
  }

  if (!row) {
    void removeOfflinePublicBusiness(slug).catch(() => false);
    return null;
  }
  return (await hydratePublicBusinessRows([row]))[0] ?? null;
}

export async function fetchRelatedBusinesses(
  businessId: string,
  categoryId: string,
  limit = 6,
): Promise<BusinessPublicView[]> {
  const safeLimit = Math.max(0, Math.min(Math.floor(limit), 12));
  if (safeLimit === 0) return [];

  if (isBrowserOffline()) {
    return (await fetchGitHubBusinesses())
      .filter((business) => business.id !== businessId && business.category_id === categoryId)
      .slice(0, safeLimit);
  }

  const client = getSupabaseClient();
  if (!client) {
    return (await fetchGitHubBusinesses())
      .filter((business) => business.id !== businessId && business.category_id === categoryId)
      .slice(0, safeLimit);
  }

  const { data, error } = await client
    .from('businesses')
    .select(PUBLIC_BUSINESS_SELECT)
    .eq('status', 'published')
    .eq('category_id', categoryId)
    .neq('id', businessId)
    .limit(safeLimit);
  if (error) throw error;
  return hydratePublicBusinessRows((data ?? []) as BusinessRow[]);
}

export async function fetchPublicOwnerProfilesForOffline(): Promise<Array<Record<string, unknown>>> {
  const client = getSupabaseClient();
  if (!client) return [];
  const [profilesResult, linksResult] = await Promise.all([
    client.from('owner_public_profile_directory').select('owner_id,display_name,photo_url,phone,email').order('owner_id'),
    client.from('owner_public_profile_businesses').select('owner_id,business_id').order('owner_id'),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (linksResult.error) throw linksResult.error;
  const links = new Map<string, string[]>();
  for (const link of (linksResult.data ?? []) as Array<{ owner_id: string; business_id: string }>) {
    const current = links.get(link.owner_id) ?? [];
    current.push(link.business_id);
    links.set(link.owner_id, current);
  }
  return ((profilesResult.data ?? []) as Array<{ owner_id: string; display_name: string | null; photo_url: string | null; phone: string | null; email: string | null }>)
    .map((profile) => ({
      profile_id: profile.owner_id,
      display_name: profile.display_name,
      photo_url: profile.photo_url,
      public_phone: profile.phone,
      public_email: profile.email,
      business_ids: links.get(profile.owner_id) ?? [],
    }));
}

export async function fetchPublicOwnerProfile(ownerId: string): Promise<import('../types/directory').OwnerPublicProfileView | null> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    const row = (snapshot?.public_content?.owner_public_profiles ?? []) as Array<Record<string, unknown>>;
    const profile = row.find((item) => item.profile_id === ownerId);
    return profile ? {
      owner_id: ownerId,
      display_name: typeof profile.display_name === 'string' ? profile.display_name : null,
      photo_url: typeof profile.photo_url === 'string' ? profile.photo_url : null,
      phone: typeof profile.public_phone === 'string' ? profile.public_phone : null,
      email: typeof profile.public_email === 'string' ? profile.public_email : null,
    } : null;
  }
  const client = getSupabaseClient();
  if (!client || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId)) {
    return null;
  }
  const { data, error } = await client
    .from('owner_public_profile_directory')
    .select('owner_id,display_name,photo_url,phone,email')
    .eq('owner_id', ownerId)
    .maybeSingle();
  if (error) throw error;
  return (data ?? null) as import('../types/directory').OwnerPublicProfileView | null;
}

export async function fetchEmergencyContacts(): Promise<{ items: EmergencyContactRow[]; fromCache: boolean; cachedAt: string | null }> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    if (snapshot) return { items: snapshot.emergency_contacts.map(offlineEmergencyContactToRow), fromCache: true, cachedAt: snapshot.downloaded_at };
  }
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('emergency_contacts').select('*').order('sort_order');
    if (!error && data) {
      const items = (data as EmergencyContactRow[]).filter((item) => item.is_active);
      cacheEmergencyContacts(items);
      return { items, fromCache: false, cachedAt: nowIso() };
    }
  }
  const cached = getCachedEmergencyContacts();
  if (cached.items.length) return { items: cached.items, fromCache: true, cachedAt: cached.updated_at };
  const items = [...SEED_EMERGENCY_CONTACTS].filter((item) => item.is_active).sort((a, b) => a.sort_order - b.sort_order);
  cacheEmergencyContacts(items);
  return { items, fromCache: false, cachedAt: nowIso() };
}

export async function fetchActiveOffers(): Promise<Array<OfferRow & { business: BusinessPublicView | null }>> {
  const today = todayDateStr();
  const businesses = await fetchGitHubBusinesses();
  const client = getPublicSupabaseClient();

  if (!client) {
    return attachPublicOffers(loadDemoDb().offers, businesses, today);
  }

  return businesses.flatMap((business) =>
    (business.active_offers ?? [])
      .filter((offer) => isOfferCurrentlyValid(offer, today))
      .map((offer) => ({ ...offer, business }))
  );
}

export async function fetchEmergencyContactsAdmin(): Promise<EmergencyContactRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('emergency_contacts').select('*').order('sort_order');
    if (error) throw error;
    return (data ?? []) as EmergencyContactRow[];
  }
  return loadDemoDb().emergency_contacts;
}

export async function fetchLocalAuthorities(): Promise<LocalAuthorityRow[]> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    const rows = (snapshot?.public_content?.local_authorities ?? []) as Array<Record<string, unknown>>;
    return rows.map(({ public_email, ...row }) => ({ ...row, email: typeof public_email === 'string' ? public_email : null } as unknown as LocalAuthorityRow));
  }
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('local_authorities').select('*')
      .eq('is_active', true).order('sort_order').order('name_en');
    if (error) throw error;
    return (data ?? []) as LocalAuthorityRow[];
  }
  return (loadDemoDb().local_authorities ?? []).filter((item) => item.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export async function fetchLocalAuthoritiesAdmin(): Promise<LocalAuthorityRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('local_authorities').select('*')
      .order('sort_order').order('name_en');
    if (error) throw error;
    return (data ?? []) as LocalAuthorityRow[];
  }
  return [...(loadDemoDb().local_authorities ?? [])].sort((a, b) => a.sort_order - b.sort_order);
}

export async function fetchAuthorityProfiles(): Promise<AuthorityProfileRow[]> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    const rows = (snapshot?.public_content?.authority_profiles ?? []) as Array<Record<string, unknown>>;
    return rows.map(({ contact_email, ...row }) => ({ ...row, email: typeof contact_email === 'string' ? contact_email : null } as unknown as AuthorityProfileRow));
  }
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client.from('authority_profiles').select('*')
    .eq('is_active', true).order('sort_order').order('name_en');
  if (error) throw error;
  return (data ?? []) as AuthorityProfileRow[];
}

export async function fetchAuthorityProfilesAdmin(): Promise<AuthorityProfileRow[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client.from('authority_profiles').select('*')
    .order('sort_order').order('name_en');
  if (error) throw error;
  return (data ?? []) as AuthorityProfileRow[];
}

export async function upsertAuthorityProfile(
  item: Partial<AuthorityProfileRow> & { name_en: string; slug: string },
  actorId: string
): Promise<AuthorityProfileRow> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Authority profile management requires the live database.');
  const payload = {
    ...item,
    city_id: item.city_id ?? await getDefaultCityId(),
    updated_by: actorId,
    verified_at: item.source_url ? (item.verified_at ?? nowIso()) : null,
    updated_at: nowIso(),
  };
  const { data, error } = await client.from('authority_profiles')
    .upsert(payload).select().single();
  if (error) throw error;
  return data as AuthorityProfileRow;
}

const AUTHORITY_PROFILE_MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;
const AUTHORITY_PROFILE_MAX_COMPRESSED_BYTES = 8 * 1024 * 1024;
const AUTHORITY_PROFILE_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const AUTHORITY_PROFILE_R2_BASE_URL = 'https://media.hellosadiqabad.com';
const AUTHORITY_PROFILE_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function uploadAuthorityProfilePhoto(file: File): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Authority profile photo upload requires the live Admin session.');
  if (!AUTHORITY_PROFILE_IMAGE_TYPES.has(file.type)) throw new Error('JPG, PNG, WebP ya AVIF image select karein.');
  if (file.size <= 0 || file.size > AUTHORITY_PROFILE_MAX_ORIGINAL_BYTES) {
    throw new Error('Original profile photo 15 MB se chhoti honi chahiye.');
  }
  if (typeof createImageBitmap === 'undefined') {
    throw new Error('Is browser mein image compression supported nahi. Updated Chrome/Edge use karein.');
  }

  const compressed = await compressImageFile(file, {
    maxDimension: 900, quality: 0.86,
    maxInputBytes: AUTHORITY_PROFILE_MAX_ORIGINAL_BYTES,
    maxOutputBytes: AUTHORITY_PROFILE_MAX_COMPRESSED_BYTES,
  });
  if (compressed.file.type !== 'image/webp' || compressed.compressedBytes <= 0 ||
      compressed.compressedBytes >= compressed.originalBytes ||
      compressed.compressedBytes > AUTHORITY_PROFILE_MAX_COMPRESSED_BYTES) {
    throw new Error('Profile photo WebP compression original se size kam nahi kar saki. Doosri image select karein.');
  }

  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError || !authData.user) throw new Error('Profile photo upload ke liye Super Admin login dobara verify karein.');

  const { data: authorization, error: authorizationError } = await client.functions.invoke('create-admin-authority-profile-photo-upload', {
    body: { action: 'upload', mime_type: compressed.file.type, file_size_bytes: compressed.file.size },
  });
  const upload = authorization?.data;
  if (authorizationError || authorization?.ok !== true ||
      typeof upload?.path !== 'string' || typeof upload?.capability !== 'string' ||
      typeof upload?.cleanup_capability !== 'string') {
    throw new Error(authorization?.error || authorizationError?.message || 'Secure Authority Profile R2 upload permission could not be prepared.');
  }

  const pathParts = upload.path.split('/');
  const validPath = pathParts.length === 3 && pathParts[0] === 'authority-profiles' &&
    pathParts[1] === authData.user.id && pathParts[2].endsWith('.webp') &&
    AUTHORITY_PROFILE_UUID_PATTERN.test(pathParts[2].slice(0, -5));
  const expectedPublicUrl = AUTHORITY_PROFILE_R2_BASE_URL + '/' + upload.path;
  if (!validPath) throw new Error('Authority Profile upload returned an invalid R2 object path.');

  try {
    const response = await fetch('/api/media/upload', {
      method: 'POST',
      headers: { 'Content-Type': compressed.file.type, 'X-Media-Capability': upload.capability },
      body: compressed.file,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true || result?.data?.object_key !== upload.path ||
        result?.data?.public_url !== expectedPublicUrl) {
      throw new Error(result?.error || 'Cloudflare R2 Authority Profile photo upload failed.');
    }
    return expectedPublicUrl;
  } catch (error) {
    let cleaned = false;
    try {
      const cleanup = await fetch('/api/media/ops', {
        method: 'POST', headers: { 'X-Media-Capability': upload.cleanup_capability },
      });
      cleaned = cleanup.ok;
    } catch { cleaned = false; }
    if (!cleaned) throw new Error('R2 upload fail hui aur temporary image cleanup confirm nahi ho saki. Admin support se rabta karein.');
    throw error;
  }
}

export async function fetchAnnouncements(activeOnly = true): Promise<AnnouncementRow[]> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    const rows = (snapshot?.public_content?.announcements ?? []) as unknown as AnnouncementRow[];
    const now = Date.now();
    return rows.filter((item) => !activeOnly || (item.is_active &&
      new Date(item.start_date).getTime() <= now && new Date(item.end_date).getTime() >= now))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('announcements').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    const now = Date.now();
    return ((data ?? []) as AnnouncementRow[])
      .filter((item) => !activeOnly || (
        item.is_active &&
        new Date(item.start_date).getTime() <= now &&
        new Date(item.end_date).getTime() >= now
      ))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }
  const now = Date.now();
  return [...SEED_ANNOUNCEMENTS]
    .filter((item) => !activeOnly || (
      item.is_active &&
      new Date(item.start_date).getTime() <= now &&
      new Date(item.end_date).getTime() >= now
    ))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function fetchAnnouncementsForOffline(): Promise<AnnouncementRow[]> {
  const client = getSupabaseClient();
  if (!client) return [...SEED_ANNOUNCEMENTS].filter((item) => item.is_active);
  const { data, error } = await client.from('announcements').select('*')
    .eq('is_active', true).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AnnouncementRow[];
}

export async function fetchPublishedPagesForOffline(): Promise<PageRow[]> {
  const client = getSupabaseClient();
  if (!client) return SEED_PAGES.filter((page) => page.is_published);
  const { data, error } = await client.from('pages').select('*')
    .eq('is_published', true).order('slug');
  if (error) throw error;
  return (data ?? []) as PageRow[];
}

function hashOfflineVersionValue(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function getPublicOfflineContentVersion(): Promise<string> {
  const client = getSupabaseClient();
  if (!client) return 'supabase-directory-only-v2';
  const queries = await Promise.all([
    client.from('businesses').select('id,updated_at').eq('status', 'published').order('id'),
    client.from('business_products').select('id,updated_at').eq('is_active', true).order('id'),
    client.from('offers').select('id,updated_at').eq('status', 'active').lte('valid_from', todayDateStr()).gte('valid_to', todayDateStr()).order('id'),
    client.from('reviews').select('id,updated_at').eq('status', 'approved').order('id'),
    client.from('ads').select('id,updated_at').eq('status', 'active').lte('start_date', todayDateStr()).gte('end_date', todayDateStr()).order('id'),
    client.from('categories').select('id,updated_at').eq('is_active', true).order('id'),
    client.from('areas').select('id,updated_at').eq('is_active', true).order('id'),
    client.from('emergency_contacts').select('id,updated_at').eq('is_active', true).order('id'),
    client.from('news_articles').select('id,updated_at').eq('status', 'published').not('published_at', 'is', null).lte('published_at', nowIso()).order('id'),
    client.from('announcements').select('id,updated_at').eq('is_active', true).order('id'),
    client.from('local_authorities').select('id,updated_at').eq('is_active', true).order('id'),
    client.from('authority_profiles').select('id,updated_at').eq('is_active', true).order('id'),
    client.from('government_jobs').select('id,updated_at').in('status', ['published','closed','expired']).not('published_at', 'is', null).lte('published_at', nowIso()).order('id'),
    client.from('government_schemes').select('id,updated_at').eq('status', 'published').not('published_at', 'is', null).lte('published_at', nowIso()).order('id'),
    client.from('pages').select('id,updated_at').eq('is_published', true).order('id'),
    client.from('site_settings').select('key,updated_at').eq('is_public', true).order('key'),
    client.from('owner_public_profile_directory').select('owner_id,display_name,photo_url,phone,email').order('owner_id'),
    client.from('owner_public_profile_businesses').select('owner_id,business_id').order('owner_id'),
  ]);
  const names = ['businesses','business_products','offers','reviews','ads','categories','areas','emergency_contacts','news','announcements','local_authorities','authority_profiles','government_jobs','government_schemes','pages','site_settings','owner_public_profile_directory','owner_public_profile_businesses'];
  const signature = queries.map((result, index) => {
    if (result.error) throw result.error;
    return names[index] + ':' + JSON.stringify(result.data ?? []);
  }).join('|');

  // Bump this source contract whenever public business data sources change.
  // This prompts visitors with an older offline snapshot to download the Supabase-only directory.
  return hashOfflineVersionValue('supabase-directory-only-v2|' + signature);
}

export async function fetchActiveAds(placement?: AdPlacement): Promise<AdRow[]> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    const today = todayDateStr();
    return ((snapshot?.public_content?.active_ads ?? []) as unknown as Array<Omit<AdRow, 'notes' | 'impressions' | 'clicks' | 'created_by' | 'reviewed_by'>>)
      .filter((ad) => ad.status === 'active' && ad.start_date <= today && ad.end_date >= today && (!placement || ad.placement === placement))
      .map((ad) => ({ ...ad, notes: null, impressions: 0, clicks: 0, created_by: null, reviewed_by: null } as AdRow));
  }
  const today = todayDateStr();
  const client = getPublicSupabaseClient();
  if (client) {
    let query = client.from('ads').select('*')
      .eq('status', 'active')
      .lte('start_date', today)
      .gte('end_date', today)
      .order('created_at', { ascending: false });
    if (placement) query = query.eq('placement', placement);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as AdRow[];
  }
  return [...SEED_ADS]
    .filter((ad) => ad.status === 'active' && ad.start_date <= today && ad.end_date >= today && (!placement || ad.placement === placement));
}

export async function fetchPageBySlug(slug: string): Promise<PageRow | null> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    return ((snapshot?.public_content?.pages ?? []) as unknown as PageRow[]).find((page) => page.slug === slug && page.is_published) ?? null;
  }
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('pages').select('*')
      .eq('slug', slug).eq('is_published', true).maybeSingle();
    if (error) throw error;
    return (data as PageRow | null) ?? null;
  }
  return SEED_PAGES.find((page) => page.slug === slug && page.is_published) ?? null;
}

export async function fetchBusinessesByIds(ids:string[]):Promise<BusinessPublicView[]> {
  if(!ids.length)return [];const requested=new Set(ids);
  return (await fetchGitHubBusinesses()).filter((business)=>requested.has(business.id));
}

// ---------------------------------------------------------------------------
// PUBLIC EDGE FUNCTION WRITES (Reviews, Inquiries, Submissions, Tracking)
// ---------------------------------------------------------------------------

export async function trackBusinessEvent(
  businessId: string,
  eventType: BusinessEventType,
  adId?: string
): Promise<void> {
  if (isBrowserOffline()) return;
  const sessionId = getOrCreateSessionId();
  const client = getSupabaseClient();
  const isDatabaseBusinessId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(businessId);
  if (client && isDatabaseBusinessId) {
    if (eventType === 'call' || eventType === 'whatsapp' || eventType === 'directions') {
      trackSiteAnalyticsEvent('cta_click',{
        pagePath:typeof window!=='undefined'?window.location.pathname:'/business',
        entityType:'business',
        entityId:businessId,
        filters:{cta:eventType},
      });
    } else if (eventType === 'share') {
      trackSiteAnalyticsEvent('content_share',{
        pagePath:typeof window!=='undefined'?window.location.pathname:'/business',
        entityType:'business',
        entityId:businessId,
        filters:{content_type:'business',action:'native'},
      });
    }
    await client.functions.invoke('track-event', { body: { business_id: businessId, event_type: eventType, ad_id: adId, session_id: sessionId } });
    return;
  }
  if (client && !isDatabaseBusinessId) return;

  const db = loadDemoDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  if (biz) {
    if (eventType === 'view') biz.view_count += 1;
    if (eventType === 'call') biz.call_count += 1;
    if (eventType === 'whatsapp') biz.whatsapp_count += 1;
  }

  const today = todayDateStr();
  let stat = db.daily_stats.find((s) => s.business_id === businessId && s.stat_date === today);
  if (!stat) {
    stat = { business_id: businessId, stat_date: today, views: 0, calls: 0, whatsapp: 0, directions: 0, shares: 0 };
    db.daily_stats.push(stat);
  }
  if (eventType === 'view') stat.views += 1;
  if (eventType === 'call') stat.calls += 1;
  if (eventType === 'whatsapp') stat.whatsapp += 1;
  if (eventType === 'directions') stat.directions += 1;
  if (eventType === 'share') stat.shares += 1;

  if (adId) {
    const ad = db.ads.find((a) => a.id === adId);
    if (ad) ad.clicks += 1;
  }
  saveDemoDb(db);
}

export async function trackAdImpression(adId: string): Promise<void> {
  if (!adId) return;
  if (isBrowserOffline()) return;
  const client = getSupabaseClient();
  if (client) {
    try {
      await client.functions.invoke('track-event', {
        body: { ad_id: adId, event_type: 'ad_impression', session_id: getOrCreateSessionId() },
      });
    } catch {
      // ignore non-critical telemetry error
    }
    return;
  }
  const db = loadDemoDb();
  const ad = db.ads.find((a) => a.id === adId);
  if (ad) {
    ad.impressions += 1;
    saveDemoDb(db);
  }
}

export async function submitPublicReview(input: {
  business_id: string;
  author_name: string;
  rating: number;
  comment: string;
  website_hp?: string;
  session_id?: string;
}): Promise<EdgeFunctionResult> {
  if (input.website_hp) return { ok: true }; // honeypot silent ignore
  if (isBrowserOffline()) return { ok: false, error: 'Connect to the internet before submitting. Your information has not been sent or saved.' };
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.functions.invoke('submit-review', {
      body: { ...input, session_id: input.session_id ?? getOrCreateSessionId() },
    });
    if (error) return { ok: false, error: error.message };
    return (data as EdgeFunctionResult) ?? { ok: true };
  }

  const db = loadDemoDb();
  const settings = parseSiteSettings(db.site_settings);
  const autoApprove = !settings.reviews_require_approval;
  const review: ReviewRow = {
    id: uid('rev'),
    business_id: input.business_id,
    author_name: input.author_name.trim(),
    rating: Math.max(1, Math.min(5, Math.round(input.rating))),
    comment: input.comment.trim(),
    status: autoApprove ? 'approved' : 'pending',
    owner_reply: null,
    owner_reply_at: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.reviews.unshift(review);

  const biz = db.businesses.find((b) => b.id === input.business_id);
  if (biz && autoApprove) {
    const approved = db.reviews.filter((r) => r.business_id === biz.id && r.status === 'approved');
    biz.rating_count = approved.length;
    biz.rating_avg =
      approved.length > 0
        ? Math.round((approved.reduce((s, r) => s + r.rating, 0) / approved.length) * 10) / 10
        : null;
  }
  if (biz?.owner_id) {
    db.notifications.unshift({
      id: uid('notif'),
      user_id: biz.owner_id,
      type: 'review',
      title_en: `New review from ${review.author_name}`,
      title_ur: `${review.author_name} کی طرف سے نیا تبصرہ`,
      body_en: `${review.rating}★ — ${review.comment.slice(0, 80)}`,
      body_ur: `${review.rating}★ — ${review.comment.slice(0, 80)}`,
      link_path: '/owner/reviews',
      is_read: false,
      created_at: nowIso(),
    });
  }
  saveDemoDb(db);
  return { ok: true, data: review };
}

export async function submitPublicInquiry(input: {
  business_id: string;
  name: string;
  phone: string;
  message: string;
  website_hp?: string;
}): Promise<EdgeFunctionResult> {
  if (input.website_hp) return { ok: true };
  if (isBrowserOffline()) return { ok: false, error: 'Connect to the internet before submitting. Your information has not been sent or saved.' };
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.functions.invoke('submit-inquiry', {
      body: { ...input, session_id: getOrCreateSessionId() },
    });
    if (error) return { ok: false, error: error.message };
    return (data as EdgeFunctionResult) ?? { ok: true };
  }

  const db = loadDemoDb();
  const inq: InquiryRow = {
    id: uid('inq'),
    business_id: input.business_id,
    name: input.name.trim(),
    phone: input.phone.trim(),
    message: input.message.trim(),
    status: 'new',
    handled_by: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.inquiries.unshift(inq);

  const biz = db.businesses.find((b) => b.id === input.business_id);
  if (biz?.owner_id) {
    db.notifications.unshift({
      id: uid('notif'),
      user_id: biz.owner_id,
      type: 'inquiry',
      title_en: `New Inquiry from ${inq.name}`,
      title_ur: `${inq.name} کی جانب سے نیا پیغام`,
      body_en: inq.message.slice(0, 100),
      body_ur: inq.message.slice(0, 100),
      link_path: '/owner/inquiries',
      is_read: false,
      created_at: nowIso(),
    });
  }
  saveDemoDb(db);
  return { ok: true, data: inq };
}

export async function submitPublicSuggestion(input: {
  type: SubmissionType;
  business_id?: string | null;
  payload: Record<string, unknown>;
  owner_password?: string;
  contact_name?: string;
  contact_phone?: string;
  website_hp?: string;
  session_id?: string;
}): Promise<EdgeFunctionResult> {
  if (input.website_hp) return { ok: true };
  if (isBrowserOffline()) return { ok: false, error: 'Connect to the internet before submitting. Your information has not been sent or saved.' };
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.functions.invoke('submit-suggestion', {
      // Preserve the upload-session ID used to create signed media paths.
      body: { ...input, session_id: input.session_id || getOrCreateSessionId() },
    });
    if (error) {
      const context = (error as { context?: unknown }).context;
      if (context instanceof Response) {
        const responseBody = await context.clone().json().catch(() => null) as { error?: unknown; message?: unknown } | null;
        const serverMessage = typeof responseBody?.error === 'string'
          ? responseBody.error
          : typeof responseBody?.message === 'string' ? responseBody.message : null;
        if (serverMessage) return { ok: false, error: serverMessage };
      }
      return { ok: false, error: error.message };
    }
    return (data as EdgeFunctionResult) ?? { ok: true };
  }

  const db = loadDemoDb();
  const sub: SubmissionRow = {
    id: uid('sub'),
    type: input.type,
    business_id: input.business_id ?? null,
    payload: input.payload,
    contact_name: input.contact_name?.trim() || null,
    contact_phone: input.contact_phone?.trim() || null,
    status: 'new',
    assigned_to: null,
    admin_note: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.submissions.unshift(sub);
  saveDemoDb(db);
  return { ok: true, data: sub };
}

// ---------------------------------------------------------------------------
// OWNER PORTAL READS & MUTATIONS
// ---------------------------------------------------------------------------

export async function fetchOwnerListings(ownerId: string): Promise<BusinessPublicView[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('businesses')
      .select(ADMIN_BUSINESS_DETAIL_SELECT)
      .eq('owner_id', ownerId)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    const db = loadDemoDb();
    return ((data ?? []) as BusinessRow[]).map((b) => enrichBusiness(b, db));
  }
  const db = loadDemoDb();
  return db.businesses
    .filter((b) => b.owner_id === ownerId)
    .map((b) => enrichBusiness(b, db));
}

export async function submitPlanUpgradeRequest(input: {
  businessId: string;
  requestedPlan: 'premium';
  billingCycle: 'monthly' | 'yearly';
  paymentMethod: 'jazzcash' | 'easypaisa' | 'ubl';
  transactionReference: string;
  ownerConfirmedPaid: boolean;
  note?: string;
}): Promise<{ submission_id: string; status: string; requested_plan: string; billing_cycle: string; total_price_pkr: number; payment_amount_pkr: number; price_version_id: string }> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Plan payment requests require your live Owner account.');
  const { data, error } = await client.rpc('submit_plan_upgrade_request', {
    p_business_id: input.businessId, p_requested_plan: input.requestedPlan,
    p_payment_method: input.paymentMethod, p_transaction_reference: input.transactionReference,
    p_owner_confirmed_paid: input.ownerConfirmedPaid, p_note: input.note?.trim() || null,
    p_billing_cycle: input.billingCycle,
  });
  if (error) throw error;
  return data as { submission_id: string; status: string; requested_plan: string; billing_cycle: string; total_price_pkr: number; payment_amount_pkr: number; price_version_id: string };
}

export async function submitPremiumTrialRequest(input: { businessId: string; note?: string }): Promise<{ submission_id: string; status: string; business_id: string }> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Premium free-trial requests require your live Owner account.');
  const { data, error } = await client.rpc('submit_premium_trial_request', { p_business_id: input.businessId, p_note: input.note?.trim() || null });
  if (error) throw error;
  return data as { submission_id: string; status: string; business_id: string };
}

export async function reviewPremiumTrialRequest(submissionId: string, action: 'approve' | 'reject', adminNote: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Premium free-trial review requires the live Admin account.');
  const { error } = await client.rpc('review_premium_trial_request', { p_submission_id: submissionId, p_action: action, p_admin_note: adminNote.trim() || null });
  if (error) throw error;
}

export async function reviewPlanUpgradeRequest(submissionId: string, action: 'approve' | 'reject', adminNote: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Plan payment review requires the live Admin account.');
  const { error } = await client.rpc('review_plan_upgrade_request', {
    p_submission_id: submissionId, p_action: action, p_admin_note: adminNote.trim() || null,
  });
  if (error) throw error;
}



export interface AdminFinanceSummary {
  received_today_pkr: number;
  received_month_pkr: number;
  received_lifetime_pkr: number;
  outstanding_pkr: number;
  waived_lifetime_pkr: number;
  basic_collections_pkr: number;
  premium_collections_pkr: number;
  payment_methods: Record<string, number>;
  assignment_kinds: Record<string, number>;
  active_paid_subscriptions: number;
  expiring_in_14_days: number;
}

export interface AdminFinanceReceipt {
  receipt_id: string;
  assignment_id: string;
  business_id: string | null;
  business_name: string;
  owner_id: string | null;
  owner_name: string;
  plan_code: 'basic' | 'premium';
  period_start: string | null;
  period_end: string | null;
  amount_pkr: number;
  original_amount_pkr?: number;
  adjustment_total_pkr?: number;
  payment_method: string;
  transaction_reference: string | null;
  received_at: string;
  recorded_at: string;
  recorded_by_name: string;
  receipt_source: string;
  assignment_source: string;
}

export interface AdminFinanceBalance {
  assignment_id: string;
  business_id: string | null;
  business_name: string;
  owner_id: string | null;
  owner_name: string;
  plan_code: 'basic' | 'premium';
  standard_price_pkr: number;
  agreed_fee_pkr: number;
  waived_amount_pkr: number;
  received_pkr: number;
  outstanding_pkr: number;
  period_start: string | null;
  period_end: string | null;
  source: string;
  assignment_kind: string;
  assigned_at: string;
  internal_note: string | null;
}

export interface AdminFinanceAssignment {
  assignment_id: string;
  business_id: string | null;
  business_name: string;
  owner_id: string | null;
  owner_name: string;
  plan_code: 'free' | 'basic' | 'premium';
  billing_cycle: 'monthly' | 'yearly';
  standard_price_pkr: number;
  agreed_fee_pkr: number;
  waived_amount_pkr: number;
  received_pkr: number;
  outstanding_pkr: number;
  period_start: string | null;
  period_end: string | null;
  source: string;
  assignment_kind: string;
  assigned_at: string;
  assigned_by_name: string;
  internal_note: string | null;
  installments: Array<{
    installment_no: number;
    percentage: number;
    amount_pkr: number;
    due_date: string;
    status: 'pending' | 'overdue' | 'paid' | 'defaulted';
    paid_at: string | null;
  }>;
}

export async function assignBusinessPlan(input: {
  businessId: string;
  planCode: 'free' | 'basic' | 'premium';
  agreedFeePkr: number;
  receivedNowPkr: number;
  paymentMethod?: string | null;
  transactionReference?: string | null;
  adminNote?: string | null;
}): Promise<Record<string, unknown>> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Direct plan assignment requires the live Super Admin account.');
  const { data, error } = await client.rpc('admin_assign_business_plan', {
    p_business_id: input.businessId,
    p_plan_code: input.planCode,
    p_agreed_fee_pkr: input.agreedFeePkr,
    p_received_now_pkr: input.receivedNowPkr,
    p_payment_method: input.paymentMethod || null,
    p_transaction_reference: input.transactionReference?.trim() || null,
    p_admin_note: input.adminNote?.trim() || null,
  });
  if (error) throw error;
  return (data ?? {}) as Record<string, unknown>;
}

export async function fetchAdminFinanceDashboard(): Promise<AdminFinanceSummary> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Finance dashboard requires the live Super Admin account.');
  const { data, error } = await client.rpc('admin_finance_dashboard');
  if (error) throw error;
  if (!data) throw new Error('Finance dashboard could not be loaded.');
  return data as AdminFinanceSummary;
}

export async function fetchAdminFinanceLedger(filters: {
  search?: string;
  plan?: string;
  method?: string;
  source?: string;
  from?: string | null;
  to?: string | null;
}): Promise<AdminFinanceReceipt[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Finance ledger requires the live Super Admin account.');
  const { data, error } = await client.rpc('admin_finance_ledger', {
    p_search: filters.search?.trim() || null,
    p_plan: filters.plan || null,
    p_method: filters.method || null,
    p_source: filters.source || null,
    p_from: filters.from || null,
    p_to: filters.to || null,
  });
  if (error) throw error;
  return (data ?? []) as AdminFinanceReceipt[];
}

export async function fetchAdminFinanceBalances(search = ''): Promise<AdminFinanceBalance[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Outstanding balances require the live Super Admin account.');
  const { data, error } = await client.rpc('admin_finance_balances', {
    p_search: search.trim() || null,
  });
  if (error) throw error;
  return (data ?? []) as AdminFinanceBalance[];
}

export async function fetchAdminFinanceAssignments(filters: {
  search?: string;
  plan?: string;
  source?: string;
}): Promise<AdminFinanceAssignment[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Plan assignment history requires the live Super Admin account.');
  const { data, error } = await client.rpc('admin_finance_assignments', {
    p_search: filters.search?.trim() || null,
    p_plan: filters.plan || null,
    p_source: filters.source || null,
  });
  if (error) throw error;
  return (data ?? []) as AdminFinanceAssignment[];
}

export async function configureMonthlyPlanInstallments(input: {
  assignmentId: string;
  installmentCount: number;
  firstDueDate: string;
}): Promise<Record<string, unknown>> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Monthly installment schedules require the live Super Admin account.');
  const { data, error } = await client.rpc('admin_record_plan_installment', {
    p_assignment_id: input.assignmentId,
    p_amount_pkr: null,
    p_payment_method: null,
    p_transaction_reference: null,
    p_admin_note: null,
    p_installment_count: input.installmentCount,
    p_first_due_date: input.firstDueDate,
  });
  if (error) throw error;
  return (data ?? {}) as Record<string, unknown>;
}

export async function recordPlanInstallment(input: {
  assignmentId: string;
  amountPkr: number;
  paymentMethod: string;
  transactionReference?: string | null;
  adminNote?: string | null;
}): Promise<Record<string, unknown>> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Recording instalments requires the live Super Admin account.');
  const { data, error } = await client.rpc('admin_record_plan_installment', {
    p_assignment_id: input.assignmentId,
    p_amount_pkr: input.amountPkr,
    p_payment_method: input.paymentMethod,
    p_transaction_reference: input.transactionReference?.trim() || null,
    p_admin_note: input.adminNote?.trim() || null,
  });
  if (error) throw error;
  return (data ?? {}) as Record<string, unknown>;
}

const OWNER_VISIBLE_SUBMISSION_TYPES: SubmissionType[] = [
  'new_business', 'claim', 'plan_upgrade', 'premium_trial_request', 'owner_product', 'owner_service', 'owner_offer',
];

export async function fetchOwnerSubmissions(ownerId: string): Promise<SubmissionRow[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from('submissions')
    .select('id,type,business_id,payload,contact_name,contact_phone,submitted_by,status,created_at,updated_at')
    .eq('submitted_by', ownerId)
    .in('type', OWNER_VISIBLE_SUBMISSION_TYPES)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []) as SubmissionRow[];
}

export async function fetchOwnerSubmissionsPage(
  ownerId: string,
  offset = 0,
  pageSize = 20
): Promise<OwnerListPage<SubmissionRow>> {
  if (!ownerId) return { items: [], hasMore: false };
  const client = getSupabaseClient();
  if (!client) return { items: [], hasMore: false };
  const { data, error } = await client
    .from('submissions')
    .select('id,type,business_id,payload,contact_name,contact_phone,submitted_by,status,created_at,updated_at')
    .eq('submitted_by', ownerId)
    .in('type', OWNER_VISIBLE_SUBMISSION_TYPES)
    .order('created_at', { ascending: false })
    .range(offset, offset + pageSize);
  if (error) throw error;
  const rows = (data ?? []) as SubmissionRow[];
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export async function fetchOwnerSubmissionsAwaitingReviewCount(ownerId: string): Promise<number> {
  if (!ownerId) return 0;
  const client = getSupabaseClient();
  if (client) {
    const { count, error } = await client
      .from('submissions')
      .select('id', { count: 'exact', head: true })
      .eq('submitted_by', ownerId)
      .in('type', OWNER_VISIBLE_SUBMISSION_TYPES)
      .in('status', ['new', 'in_review']);
    if (error) throw error;
    return count ?? 0;
  }

  return loadDemoDb().submissions.filter((submission) =>
    submission.submitted_by === ownerId &&
    OWNER_VISIBLE_SUBMISSION_TYPES.includes(submission.type) &&
    (submission.status === 'new' || submission.status === 'in_review')
  ).length;
}

export async function fetchOwnerDashboardStats(
  businessId: string,
  days = 30
): Promise<OwnerDashboardStats> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc('owner_dashboard_stats', {
      p_business_id: businessId,
      p_days: days,
    });
    if (error) throw error;
    if (!data) throw new Error('Owner analytics could not be loaded.');
    return data as OwnerDashboardStats;
  }

  const db = loadDemoDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  const series = db.daily_stats
    .filter((s) => s.business_id === businessId)
    .sort((a, b) => a.stat_date.localeCompare(b.stat_date))
    .slice(-days);

  const totals = series.reduce(
    (acc, s) => ({
      views: acc.views + s.views,
      calls: acc.calls + s.calls,
      whatsapp: acc.whatsapp + s.whatsapp,
      directions: acc.directions + s.directions,
      shares: acc.shares + s.shares,
    }),
    { views: 0, calls: 0, whatsapp: 0, directions: 0, shares: 0 }
  );

  if (totals.views === 0 && biz) {
    totals.views = biz.view_count;
    totals.calls = biz.call_count;
    totals.whatsapp = biz.whatsapp_count;
  }

  return {
    totals,
    series,
    top_search_terms: [
      { query: biz?.name_en.split(' ')[0].toLowerCase() ?? 'mart', count: 42 },
      { query: 'rail bazaar grocery', count: 29 },
      { query: 'home delivery sadiqabad', count: 18 },
    ],
  };
}

export async function updateOwnerBusiness(
  businessId: string,
  patch: Partial<BusinessRow>,
  actorId: string
): Promise<BusinessRow> {
  // Never let owner mutate protected billing/verification columns directly
  const {
    plan_code: _pc,
    plan_expires_at: _pe,
    is_verified: _iv,
    is_featured: _if,
    owner_id: _oid,
    status: requestedStatus,
    services_en: requestedServicesEn,
    services_ur: requestedServicesUr,
    ...safePatch
  } = patch;

  const client = getSupabaseClient();
  if (client) {
    const updatePayload: Record<string, unknown> = { ...safePatch, updated_at: nowIso() };
    const { data: curr, error: currentError } = await client
      .from('businesses')
      .select('*')
      .eq('id', businessId)
      .single();
    if (currentError || !curr) {
      throw new Error('Unable to verify listing status before saving changes.');
    }
    if (
      requestedStatus === 'pending_approval' &&
      (curr.status === 'draft' || curr.status === 'rejected')
    ) {
      updatePayload.status = 'pending_approval';
    }
    const servicesEn = requestedServicesEn ?? (curr.services_en as string[]);
    const servicesUr = requestedServicesUr ?? (curr.services_ur as string[]);
    const servicesChanged =
      (requestedServicesEn !== undefined && JSON.stringify(requestedServicesEn) !== JSON.stringify(curr.services_en)) ||
      (requestedServicesUr !== undefined && JSON.stringify(requestedServicesUr) !== JSON.stringify(curr.services_ur));
    // Service changes are submitted separately and are not public until approved.
    const { data, error } = await client
      .from('businesses')
      .update(updatePayload)
      .eq('id', businessId)
      .select()
      .single();
    if (error) throw error;
    if (servicesChanged) {
      const { error: requestError } = await client.rpc('submit_owner_content_request', {
        p_business_id: businessId, p_type: 'owner_service',
        p_payload: { action: 'upsert', services_en: servicesEn, services_ur: servicesUr },
      });
      if (requestError) throw requestError;
    }
    return data as BusinessRow;
  }

  const db = loadDemoDb();
  const idx = db.businesses.findIndex((b) => b.id === businessId);
  if (idx === -1) throw new Error('Listing not found');
  const current = db.businesses[idx];
  const servicesChanged =
    (requestedServicesEn !== undefined && JSON.stringify(requestedServicesEn) !== JSON.stringify(current.services_en)) ||
    (requestedServicesUr !== undefined && JSON.stringify(requestedServicesUr) !== JSON.stringify(current.services_ur));
  if (servicesChanged) db.submissions.unshift({
    id: uid('sub'), type: 'owner_service', business_id: businessId,
    payload: { action: 'upsert', services_en: requestedServicesEn ?? current.services_en, services_ur: requestedServicesUr ?? current.services_ur },
    contact_name: null, contact_phone: null, submitted_by: actorId, status: 'new',
    assigned_to: null, admin_note: null, created_at: nowIso(), updated_at: nowIso(),
  });
  const requiresApproval = parseSiteSettings(db.site_settings).owner_edits_require_approval;
  let nextStatus = current.status;
  if (
    requestedStatus === 'pending_approval' &&
    (current.status === 'draft' || current.status === 'rejected')
  ) {
    nextStatus = 'pending_approval';
  } else if (current.status === 'published' && requiresApproval) {
    nextStatus = 'pending_approval';
  }
  const updated: BusinessRow = {
    ...current,
    ...safePatch,
    status: nextStatus,
    phone_normalized: safePatch.phone_primary
      ? normalizePkPhone(safePatch.phone_primary)
      : current.phone_normalized,
    updated_at: nowIso(),
  };
  db.businesses[idx] = updated;
  appendAuditDemo(db, actorId, 'business.owner_update', 'businesses', businessId, {
    fields: Object.keys(safePatch),
    status_transition: current.status !== nextStatus ? `${current.status}->${nextStatus}` : null,
  });
  saveDemoDb(db);
  return updated;
}

export type OwnerOptionalContentField =
  | 'services_en'
  | 'services_ur'
  | 'video_urls'
  | 'facebook_url'
  | 'instagram_url'
  | 'youtube_url'
  | 'tiktok_url';

/** Remove one already-saved optional value. Live authorization is enforced by the Owner-scoped RPC. */
export async function removeOwnerOptionalBusinessContent(
  businessId: string,
  fieldKey: OwnerOptionalContentField,
  value: string | null,
  actorId: string
): Promise<BusinessRow> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc('owner_remove_optional_business_content', {
      p_business_id: businessId,
      p_field_key: fieldKey,
      p_value: value,
    });
    if (error) throw error;
    const updated = Array.isArray(data) ? data[0] : data;
    if (!updated) throw new Error('The business content could not be refreshed after removal.');
    return updated as BusinessRow;
  }

  const db = loadDemoDb();
  const business = db.businesses.find((row) => row.id === businessId);
  if (!business || business.owner_id !== actorId) throw new Error('You do not own this business.');

  let removedValue: string | null = null;
  let pendingRequestUpdated = false;
  const removeFirst = (items: string[], target: string): string[] => {
    const index = items.indexOf(target);
    if (index < 0) throw new Error('This saved optional content no longer exists.');
    removedValue = items[index];
    return [...items.slice(0, index), ...items.slice(index + 1)];
  };

  if (fieldKey === 'services_en') {
    if (!value || value.trim().length === 0 || value.length > 100) throw new Error('Select a valid saved service entry.');
    business.services_en = removeFirst(business.services_en ?? [], value);
  } else if (fieldKey === 'services_ur') {
    if (!value || value.trim().length === 0 || value.length > 100) throw new Error('Select a valid saved service entry.');
    business.services_ur = removeFirst(business.services_ur ?? [], value);
  } else if (fieldKey === 'video_urls') {
    if (!value || value.trim().length === 0 || value.length > 1000) throw new Error('Select a valid saved video URL.');
    business.video_urls = removeFirst(business.video_urls ?? [], value);
  } else {
    if (value !== null) throw new Error('Social link removal does not accept a replacement value.');
    const currentValue = business[fieldKey];
    if (!currentValue) throw new Error('This saved optional content no longer exists.');
    removedValue = currentValue;
    business[fieldKey] = null;
  }

  if (fieldKey === 'services_en' || fieldKey === 'services_ur') {
    for (const request of db.submissions) {
      if (request.business_id !== businessId || request.submitted_by !== actorId ||
          request.type !== 'owner_service' || (request.status !== 'new' && request.status !== 'in_review')) continue;
      const pendingValues = request.payload?.[fieldKey];
      if (!Array.isArray(pendingValues) || !value) continue;
      const index = pendingValues.indexOf(value);
      if (index < 0) continue;
      request.payload = { ...request.payload, [fieldKey]: [...pendingValues.slice(0, index), ...pendingValues.slice(index + 1)] };
      request.updated_at = nowIso();
      pendingRequestUpdated = true;
    }
  }

  business.updated_at = nowIso();
  appendAuditDemo(db, actorId, 'owner.optional_content_deleted', 'businesses', businessId, {
    field_key: fieldKey,
    removed_value: removedValue,
    pending_owner_service_request_updated: pendingRequestUpdated,
  });
  saveDemoDb(db);
  return business;
}

export async function fetchOwnerPublicProfileBusinessIds(ownerId: string): Promise<string[]> {
  const client = getSupabaseClient(); if (!client) return [];
  const { data, error } = await client.from('owner_public_profile_businesses').select('business_id').eq('owner_id', ownerId);
  if (error) throw error; return (data ?? []).map((row) => String(row.business_id));
}
export async function setOwnerPublicProfileBusinessIds(businessIds: string[]): Promise<void> {
  const client = getSupabaseClient(); if (!client) throw new Error('Public profile settings are unavailable while offline.');
  const { error } = await client.rpc('set_owner_public_profile_businesses', { p_business_ids: [...new Set(businessIds)] });
  if (error) throw error;
}
export async function fetchPublicOwnerProfileBusinesses(ownerId: string): Promise<BusinessPublicView[]> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    const row = ((snapshot?.public_content?.owner_public_profiles ?? []) as Array<Record<string, unknown>>)
      .find((item) => item.profile_id === ownerId);
    const ids = Array.isArray(row?.business_ids) ? new Set(row.business_ids.filter((id): id is string => typeof id === 'string')) : new Set<string>();
    return (snapshot?.businesses ?? []).filter((business) => ids.has(business.id)).map(offlineBusinessToPublicView);
  }
  const client = getSupabaseClient(); if (!client) return [];
  const { data: selections, error: selectionError } = await client.from('owner_public_profile_businesses').select('business_id').eq('owner_id', ownerId);
  if (selectionError) throw selectionError;
  const ids = (selections ?? []).map((row) => String(row.business_id)); if (!ids.length) return [];
  const { data, error } = await client.from('businesses').select(ADMIN_BUSINESS_DETAIL_SELECT).in('id', ids).eq('status', 'published');
  if (error) throw error;
  const db = loadDemoDb(); return ((data ?? []) as BusinessRow[]).map((business) => enrichBusiness(business, db));
}

export async function fetchPublicBusinessProductImageUrls(businessIds: string[]): Promise<string[]> {
  const client = getSupabaseClient();
  if (!client || businessIds.length === 0) return [];
  const uniqueIds = [...new Set(businessIds.filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)))];
  const imageUrls: string[] = [];
  for (let index = 0; index < uniqueIds.length; index += 100) {
    const batch = uniqueIds.slice(index, index + 100);
    const { data, error } = await client.from('business_products')
      .select('image_url')
      .eq('is_active', true)
      .in('business_id', batch);
    if (error) throw error;
    for (const row of (data ?? []) as Array<{ image_url: string | null }>) {
      if (row.image_url) imageUrls.push(row.image_url);
    }
  }
  return imageUrls;
}

async function getProductEntitledBusinessIds(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  businessIds: string[]
): Promise<string[]> {
  if (businessIds.length === 0) return [];
  const { data: businesses, error: businessError } = await client
    .from('businesses')
    .select('id,plan_code,plan_expires_at')
    .eq('status', 'published')
    .in('id', businessIds);
  if (businessError) throw businessError;
  if (!businesses?.length) return [];

  const { data: plans, error: plansError } = await client.from('plans').select('code,limits');
  if (plansError) throw plansError;
  const productLimits = new Map<string, number>(
    (plans ?? []).map((plan): [string, number] => [
      plan.code,
      Number((plan.limits as { products?: number } | null)?.products ?? 0),
    ])
  );
  const now = Date.now();
  return businesses
    .filter((business) => {
      const expired = Boolean(business.plan_expires_at && Date.parse(business.plan_expires_at) < now);
      const effectiveCode = expired ? 'free' : business.plan_code;
      return (productLimits.get(effectiveCode) ?? 0) > 0;
    })
    .map((business) => business.id);
}

async function attachBusinessProductVariants(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  products: ProductRow[],
  includeInactive = false
): Promise<ProductRow[]> {
  if (products.length === 0) return [];
  const productIds = products.map((product) => product.id);
  let query = client
    .from('business_product_variants')
    .select('*')
    .in('product_id', productIds);
  if (!includeInactive) query = query.eq('is_active', true);
  const { data, error } = await query
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  const variantsByProduct = new Map<string, ProductVariantRow[]>();
  for (const variant of (data ?? []) as ProductVariantRow[]) {
    const current = variantsByProduct.get(variant.product_id) ?? [];
    current.push(variant);
    variantsByProduct.set(variant.product_id, current);
  }
  return products.map((product) => ({
    ...product,
    variants: variantsByProduct.get(product.id) ?? [],
  }));
}

export async function fetchBusinessProductsForOffline(businessIds: string[]): Promise<ProductRow[]> {
  const client = getSupabaseClient();
  if (!client || businessIds.length === 0) return [];
  const uniqueIds = [...new Set(businessIds.filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)))];
  const eligibleIds = await getProductEntitledBusinessIds(client, uniqueIds);
  if (eligibleIds.length === 0) return [];
  const products: ProductRow[] = [];
  for (let index = 0; index < eligibleIds.length; index += 100) {
    const batch = eligibleIds.slice(index, index + 100);
    const { data, error } = await client.from('business_products').select('*')
      .eq('is_active', true).is('deleted_at', null).in('business_id', batch)
      .order('sort_order', { ascending: true }).order('created_at', { ascending: true });
    if (error) throw error;
    products.push(...((data ?? []) as ProductRow[]));
  }
  return attachBusinessProductVariants(client, products);
}

export interface PublicProductDetail {
  product: ProductRow;
  business: BusinessPublicView;
}

export async function fetchBusinessProducts(
  businessId: string,
  includeInactive = false,
  publicPlanCode?: PlanRow['code'],
  publicPlanExpiresAt?: string | null
): Promise<ProductRow[]> {
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    return ((snapshot?.public_content?.business_products ?? []) as unknown as ProductRow[])
      .filter((product) => product.business_id === businessId && product.is_active && !product.deleted_at)
      .sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  }
  const client = getSupabaseClient();
  if (!client || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(businessId)) {
    return [];
  }
  if (!includeInactive && (!publicPlanCode || effectivePlanCode(publicPlanCode, publicPlanExpiresAt) === 'free')) {
    return [];
  }
  let query = client
    .from('business_products')
    .select('*')
    .eq('business_id', businessId)
    .is('deleted_at', null)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (!includeInactive) query = query.eq('is_active', true);
  const { data, error } = await query.limit(includeInactive ? 200 : 80);
  if (error) throw error;
  return attachBusinessProductVariants(client, (data ?? []) as ProductRow[], includeInactive);
}

export async function fetchPublicProductBySlug(slug: string): Promise<PublicProductDetail | null> {
  const safeSlug = slug.trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(safeSlug) || safeSlug.length > 120) return null;

  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    if (!snapshot) return null;
    const product = ((snapshot.public_content?.business_products ?? []) as unknown as ProductRow[])
      .find((row) => row.slug === safeSlug && row.is_active && !row.deleted_at);
    if (!product) return null;
    const sourceBusiness = snapshot.businesses.find((row) => row.id === product.business_id && row.status === 'published');
    if (!sourceBusiness) return null;
    return { product, business: offlineBusinessToPublicView(sourceBusiness) };
  }

  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('business_products')
    .select('*')
    .eq('slug', safeSlug)
    .eq('is_active', true)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const { data: businessSummary, error: businessError } = await client
    .from('businesses')
    .select('slug')
    .eq('id', data.business_id)
    .eq('status', 'published')
    .maybeSingle();
  if (businessError) throw businessError;
  if (!businessSummary?.slug) return null;

  const business = await fetchBusinessBySlug(businessSummary.slug);
  if (!business) return null;
  const [product] = await attachBusinessProductVariants(client, [data as ProductRow]);
  return product ? { product, business } : null;
}


export interface PublicOfferDetail {
  offer: OfferRow;
  business: BusinessPublicView;
  products: ProductRow[];
}

/** Public offer lookup. All reads remain subject to the existing anonymous RLS policies. */
export async function fetchPublicOfferBySlug(slug: string): Promise<PublicOfferDetail | null> {
  const safeSlug = slug.trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(safeSlug) || safeSlug.length > 120 || isBrowserOffline()) return null;
  const client = getSupabaseClient();
  if (!client) return null;
  const today = getPakistanDateString();
  const { data: offerData, error: offerError } = await client.from('offers').select('*')
    .eq('slug', safeSlug).eq('status', 'active').is('deleted_at', null).lte('valid_from', today).gte('valid_to', today).maybeSingle();
  if (offerError) throw offerError;
  if (!offerData) return null;

  const { data: businessSummary, error: businessError } = await client.from('businesses')
    .select('slug').eq('id', offerData.business_id).eq('status', 'published').maybeSingle();
  if (businessError) throw businessError;
  if (!businessSummary?.slug) return null;
  const business = await fetchBusinessBySlug(businessSummary.slug);
  if (!business || Number(business.effective_limits?.offers ?? business.plan?.limits?.offers ?? 0) <= 0) return null;

  const { data: links, error: linksError } = await client.from('offer_products')
    .select('product_id,sort_order').eq('offer_id', offerData.id).eq('business_id', offerData.business_id)
    .order('sort_order', { ascending: true });
  if (linksError) throw linksError;
  const ids = (links ?? []).map((link) => link.product_id).filter((id): id is string => typeof id === 'string');
  let products: ProductRow[] = [];
  if (ids.length) {
    const { data: rows, error: productsError } = await client.from('business_products').select('*')
      .eq('business_id', offerData.business_id).eq('is_active', true).is('deleted_at', null).in('id', ids);
    if (productsError) throw productsError;
    const order = new Map(ids.map((id, index) => [id, index]));
    const visible = (rows ?? []).sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999)) as ProductRow[];
    products = await attachBusinessProductVariants(client, visible);
  }
  return { offer: offerData as OfferRow, business, products };
}

export async function upsertBusinessProduct(
  product: Partial<ProductRow> & { business_id: string; name_en: string },
  requestKey?: string,
  primaryImageFile?: File | null,
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Product catalogue is unavailable while the app is offline.');
  const activeRequestKey = product.id ? undefined : requestKey ?? crypto.randomUUID();
  let compressedImage: File | null = null;
  if (primaryImageFile && !product.id) {
    const compressed = await compressImageFile(primaryImageFile, {
      maxDimension: 1600,
      quality: 0.80,
      maxInputBytes: 15 * 1024 * 1024,
      maxOutputBytes: 5 * 1024 * 1024,
    });
    if (compressed.compressedBytes >= compressed.originalBytes ||
        compressed.file.type !== 'image/webp' || compressed.file.size > 5 * 1024 * 1024) {
      throw new Error('Image must convert to a WebP file smaller than the original and no larger than 5 MB.');
    }
    compressedImage = compressed.file;
  }
  const payload = {
    ...(product.id ? { id: product.id } : {
      request_key: activeRequestKey,
      ...(compressedImage ? { new_product_id: activeRequestKey, primary_image_required: true } : {}),
    }),
    name_en: product.name_en.trim(),
    name_ur: product.name_ur?.trim() || null,
    description_en: product.description_en?.trim() || null,
    description_ur: product.description_ur?.trim() || null,
    price: product.price ?? null,
    image_url: product.image_url?.trim() || null,
    is_active: product.is_active ?? true,
    meta_title_en: product.meta_title_en?.trim() || null,
    meta_description_en: product.meta_description_en?.trim() || null,
    sort_order: product.sort_order ?? 0,
    ...(product.variants ? { variants: product.variants.map((variant, index) => ({
      ...(variant.id ? { id: variant.id } : {}),
      name_en: variant.name_en.trim(),
      name_ur: variant.name_ur?.trim() || null,
      price_override: variant.price_override ?? null,
      is_active: variant.is_active ?? true,
      sort_order: variant.sort_order ?? index,
    })) } : {}),
    action: 'upsert',
  };
  const { data: submissionId, error } = await client.rpc('submit_owner_content_request', {
    p_business_id: product.business_id, p_type: 'owner_product', p_payload: payload,
  });
  if (error) throw error;
  if (!compressedImage) return;
  if (typeof submissionId !== 'string') throw new Error('Product request ID could not be confirmed.');

  const { data: existingAsset, error: existingAssetError } = await client.from('business_media_assets')
    .select('id,status')
    .eq('submission_id', submissionId)
    .eq('media_field', 'product')
    .in('status', ['pending_review', 'approved_pending_promotion', 'approved_published'])
    .maybeSingle();
  if (existingAssetError) throw existingAssetError;
  if (existingAsset) return;

  let cleanupCapability: string | null = null;
  try {
    const { data: authorization, error: authorizationError } = await client.functions.invoke('create-business-media-upload', {
      body: {
        mode: 'owner_product_submission',
        business_id: product.business_id,
        submission_id: submissionId,
        media_field: 'product',
        mime_type: compressedImage.type,
        file_size_bytes: compressedImage.size,
      },
    });
    const r2 = authorization?.data?.r2;
    cleanupCapability = typeof r2?.cleanup_capability === 'string' ? r2.cleanup_capability : null;
    if (authorizationError || !authorization?.ok ||
        typeof r2?.path !== 'string' || typeof r2?.capability !== 'string' ||
        !cleanupCapability || r2.upload_url !== '/api/media/upload') {
      throw new Error(authorization?.error || authorizationError?.message || 'Secure primary product image upload could not be prepared.');
    }
    const uploadResponse = await fetch(r2.upload_url, {
      method: 'POST',
      headers: { 'Content-Type': compressedImage.type, 'X-Media-Capability': r2.capability },
      body: compressedImage,
    });
    const uploadResult = await uploadResponse.json().catch(() => null);
    if (!uploadResponse.ok || uploadResult?.ok !== true || uploadResult?.data?.object_key !== r2.path) {
      throw new Error(uploadResult?.error || 'Primary product image could not be uploaded to private R2 storage.');
    }
    const { data: assetId, error: assetError } = await client.rpc('request_business_product_submission_photo', {
      p_business_id: product.business_id,
      p_submission_id: submissionId,
      p_storage_path: r2.path,
      p_mime_type: compressedImage.type,
      p_file_size_bytes: compressedImage.size,
    });
    if (assetError || !assetId) throw assetError ?? new Error('Primary product image could not be attached to the product request.');
    cleanupCapability = null;
  } catch (uploadError) {
    let cleanupFailed = false;
    if (cleanupCapability) {
      try {
        const cleanupResponse = await fetch('/api/media/ops', {
          method: 'POST',
          headers: { 'X-Media-Capability': cleanupCapability },
        });
        cleanupFailed = !cleanupResponse.ok;
      } catch {
        cleanupFailed = true;
      }
    }
    const message = uploadError instanceof Error ? uploadError.message : 'Primary product image upload failed.';
    throw new Error(cleanupFailed
      ? message + ' Temporary image cleanup could not be confirmed; Admin support se rabta karein.'
      : message);
  }
}
export async function retryOwnerBusinessMediaCleanup(businessId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { data, error } = await client.functions.invoke('owner-delete-business-media', {
      body: { mode: 'retry', business_id: businessId },
    });
    return !error && data?.ok === true && data?.cleanup_complete === true;
  } catch {
    return false;
  }
}

export async function deleteOwnerBusinessMediaAsset(assetId: string, businessId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Media deletion is unavailable while the app is offline.');
  const { error } = await client.rpc('owner_delete_business_media_asset', { p_asset_id: assetId });
  if (error) throw error;
  return retryOwnerBusinessMediaCleanup(businessId);
}

export async function deleteBusinessProduct(productId: string, businessId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Product catalogue is unavailable while the app is offline.');
  const { error } = await client.rpc('owner_delete_business_product', { p_product_id: productId });
  if (error) throw error;
  return retryOwnerBusinessMediaCleanup(businessId);
}

export async function fetchBusinessOffers(businessId: string): Promise<OfferRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('offers')
      .select('*')
      .eq('business_id', businessId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (error) throw error;
    const rows = (data ?? []) as OfferRow[];
    if (rows.length === 0) return rows;
    const { data: links, error: linkError } = await client
      .from('offer_products')
      .select('offer_id,product_id,sort_order')
      .in('offer_id', rows.map((offer) => offer.id))
      .order('sort_order', { ascending: true });
    if (linkError) throw linkError;
    const linkedByOffer = new Map<string, string[]>();
    for (const link of links ?? []) {
      const current = linkedByOffer.get(link.offer_id) ?? [];
      current.push(link.product_id);
      linkedByOffer.set(link.offer_id, current);
    }
    return rows.map((offer) => ({ ...offer, product_ids: linkedByOffer.get(offer.id) ?? [] }));
  }
  return loadDemoDb().offers.filter((o) => o.business_id === businessId && !o.deleted_at);
}

export async function upsertOffer(offer: Partial<OfferRow> & { business_id: string; title: string; valid_from: string; valid_to: string }): Promise<OfferRow> {
  const client = getSupabaseClient();
  if (client) {
    const payload = { ...(offer.id ? { id: offer.id } : {}), title: offer.title.trim(), description: offer.description?.trim() || null,
      image_url: offer.image_url?.trim() || null, valid_from: offer.valid_from, valid_to: offer.valid_to,
      status: offer.status ?? 'active', discount_type: offer.discount_type ?? 'none',
      discount_value: offer.discount_type === 'none' ? null : offer.discount_value ?? null,
      terms_and_conditions: offer.terms_and_conditions?.trim() || null,
      meta_title_en: offer.meta_title_en?.trim() || null,
      meta_description_en: offer.meta_description_en?.trim() || null,
      product_ids: offer.product_ids ?? [], action: 'upsert' };
    const { data: submissionId, error } = await client.rpc('submit_owner_content_request', { p_business_id: offer.business_id, p_type: 'owner_offer', p_payload: payload });
    if (error) throw error;
    if (typeof submissionId !== 'string') throw new Error('Offer request ID could not be confirmed.');
    const { data: submission, error: submissionError } = await client.from('submissions').select('payload').eq('id', submissionId).maybeSingle();
    if (submissionError || !submission) throw submissionError ?? new Error('Submitted offer details could not be read.');
    const payloadRecord = submission.payload as Record<string, unknown>;
    const offerId = typeof payloadRecord.id === 'string' ? payloadRecord.id : '';
    if (!offerId) throw new Error('Offer ID was not generated for the submitted request.');
    return { ...offer, id: offerId, status: offer.status ?? 'active' } as OfferRow;
  }
  const db = loadDemoDb();
  if (offer.id) {
    const idx = db.offers.findIndex((o) => o.id === offer.id);
    if (idx !== -1) {
      db.offers[idx] = { ...db.offers[idx], ...offer, updated_at: nowIso() };
      saveDemoDb(db);
      return db.offers[idx];
    }
  }
  const created: OfferRow = {
    id: uid('offer'),
    business_id: offer.business_id,
    title: offer.title,
    description: offer.description ?? null,
    image_url: offer.image_url ?? null,
    valid_from: offer.valid_from,
    valid_to: offer.valid_to,
    status: offer.status ?? 'active',
    discount_type: offer.discount_type ?? 'none',
    discount_value: offer.discount_value ?? null,
    terms_and_conditions: offer.terms_and_conditions ?? null,
    meta_title_en: offer.meta_title_en ?? null,
    meta_description_en: offer.meta_description_en ?? null,
    product_ids: offer.product_ids ?? [],
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.offers.unshift(created);
  saveDemoDb(db);
  return created;
}

export async function deleteOffer(offerId: string, businessId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc('owner_delete_offer', { p_offer_id: offerId });
    if (error) throw error;
    return retryOwnerBusinessMediaCleanup(businessId);
  }
  const db = loadDemoDb();
  db.offers = db.offers.filter((offer) => offer.id !== offerId);
  saveDemoDb(db);
  return true;
}

export async function fetchOwnerReviews(businessIds: string[]): Promise<ReviewRow[]> {
  if (businessIds.length === 0) return [];
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('reviews')
      .select('*')
      .in('business_id', businessIds)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as ReviewRow[];
  }
  return loadDemoDb().reviews.filter(
    (r) => businessIds.includes(r.business_id) && r.status === 'approved'
  );
}

export interface OwnerListPage<T> {
  items: T[];
  hasMore: boolean;
}

export type OwnerReviewReplyFilter = 'all' | 'replied' | 'not_replied';
export type OwnerInquiryStatusFilter = 'all' | InquiryStatus;

export async function fetchOwnerReviewsPage(
  businessId: string,
  offset = 0,
  pageSize = 20,
  replyFilter: OwnerReviewReplyFilter = 'all'
): Promise<OwnerListPage<ReviewRow>> {
  if (!businessId) return { items: [], hasMore: false };
  const client = getSupabaseClient();
  if (client) {
    let query = client
      .from('reviews')
      .select('*')
      .eq('business_id', businessId)
      .eq('status', 'approved');
    if (replyFilter === 'replied') query = query.not('owner_reply', 'is', null);
    if (replyFilter === 'not_replied') query = query.is('owner_reply', null);
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + pageSize);
    if (error) throw error;
    const rows = (data ?? []) as ReviewRow[];
    return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
  }
  const rows = loadDemoDb().reviews
    .filter((review) =>
      review.business_id === businessId &&
      review.status === 'approved' &&
      (replyFilter === 'all' ||
        (replyFilter === 'replied' ? Boolean(review.owner_reply?.trim()) : !review.owner_reply?.trim()))
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(offset, offset + pageSize + 1);
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export async function replyToReview(reviewId: string, replyText: string): Promise<void> {
  const trimmed = replyText.trim();
  if (!trimmed) {
    throw new Error('Reply cannot be empty.');
  }
  if (trimmed.length > 500) {
    throw new Error('Reply must be 500 characters or fewer.');
  }
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc('owner_reply_to_review', {
      p_review_id: reviewId,
      p_reply: trimmed,
    });
    if (error) throw error;
    return;
  }
  const db = loadDemoDb();
  const rev = db.reviews.find((r) => r.id === reviewId);
  if (!rev) throw new Error('Review not found');
  rev.owner_reply = trimmed;
  rev.owner_reply_at = nowIso();
  rev.updated_at = nowIso();
  saveDemoDb(db);
}

export async function fetchOwnerInquiries(businessIds: string[]): Promise<InquiryRow[]> {
  if (businessIds.length === 0) return [];
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('inquiries')
      .select('*')
      .in('business_id', businessIds)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as InquiryRow[];
  }
  return loadDemoDb().inquiries.filter((i) => businessIds.includes(i.business_id));
}

export async function fetchOwnerInquiriesPage(
  businessId: string,
  offset = 0,
  pageSize = 20,
  statusFilter: OwnerInquiryStatusFilter = 'all'
): Promise<OwnerListPage<InquiryRow>> {
  if (!businessId) return { items: [], hasMore: false };
  const client = getSupabaseClient();
  if (client) {
    let query = client
      .from('inquiries')
      .select('*')
      .eq('business_id', businessId);
    if (statusFilter !== 'all') query = query.eq('status', statusFilter);
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + pageSize);
    if (error) throw error;
    const rows = (data ?? []) as InquiryRow[];
    return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
  }
  const rows = loadDemoDb().inquiries
    .filter((inquiry) => inquiry.business_id === businessId && (statusFilter === 'all' || inquiry.status === statusFilter))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(offset, offset + pageSize + 1);
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

export async function updateInquiryStatus(
  inquiryId: string,
  status: InquiryStatus,
  handledBy?: string | null
): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const patch: { status: InquiryStatus; updated_at: string; handled_by?: string } = {
      status,
      updated_at: nowIso(),
    };
    if (status === 'handled' && handledBy) patch.handled_by = handledBy;
    const { error } = await client
      .from('inquiries')
      .update(patch)
      .eq('id', inquiryId);
    if (error) throw error;
    return;
  }
  const db = loadDemoDb();
  const inq = db.inquiries.find((i) => i.id === inquiryId);
  if (inq) {
    inq.status = status;
    if (status === 'handled' && handledBy) inq.handled_by = handledBy;
    inq.updated_at = nowIso();
    saveDemoDb(db);
  }
}

export async function fetchUnreadNotificationCount(userId: string): Promise<number> {
  if (!userId) return 0;
  const client = getSupabaseClient();
  if (client) {
    const { count, error } = await client
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false);
    if (error) throw error;
    return count ?? 0;
  }
  return loadDemoDb().notifications.filter((notification) => notification.user_id === userId && !notification.is_read).length;
}

export async function fetchNotifications(userId: string): Promise<NotificationRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as NotificationRow[];
  }
  return loadDemoDb().notifications.filter((n) => n.user_id === userId);
}

export async function markNotificationsRead(userId: string, ids?: string[]): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.rpc('mark_notifications_read', { p_ids: ids ?? null });
    if (error) throw error;
    return;
  }
  const db = loadDemoDb();
  for (const n of db.notifications) {
    if (n.user_id === userId && (!ids || ids.includes(n.id))) {
      n.is_read = true;
    }
  }
  saveDemoDb(db);
}

export async function setNotificationRead(userId: string, notificationId: string, isRead: boolean): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client
      .from('notifications')
      .update({ is_read: isRead })
      .eq('id', notificationId)
      .eq('user_id', userId);
    if (error) throw error;
    return;
  }
  const db = loadDemoDb();
  const notification = db.notifications.find((item) => item.id === notificationId && item.user_id === userId);
  if (notification) {
    notification.is_read = isRead;
    saveDemoDb(db);
  }
}

// ---------------------------------------------------------------------------
// ADMIN & STAFF PORTAL
// ---------------------------------------------------------------------------

export async function fetchMyPermissions(userId: string): Promise<MyPermissionsRpcResult> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc('my_permissions');
    if (!error && data && typeof data === 'object' && 'role' in data) {
      return data as MyPermissionsRpcResult;
    }
    // Never grant a default owner role when the profile/RPC is missing in production.
    return { role: 'owner', is_active: false, staff_types: [], permissions: [] };
  }
  const db = loadDemoDb();
  const profile = db.profiles.find((p) => p.id === userId);
  const staff = db.staff_members.find((s) => s.user_id === userId);
  const role: UserRole = profile?.role ?? 'owner';
  const isActive = db.user_active[userId] ?? true;

  if (role === 'super_admin') {
    return {
      role,
      is_active: true,
      staff_types: [],
      permissions: [
        'business.create',
        'business.edit_own',
        'business.publish',
        'import.run',
        'leads.manage',
        'owners.create',
        'tiers.manage',
        'ads.review',
        'moderation.review',
        'support.read',
        'analytics.view',
        'announcements.manage',
        'settings.manage',
      ],
    };
  }

  if (role === 'staff' && staff) {
    const typePerms: Record<StaffType, MyPermissionsRpcResult['permissions']> = {
      data_entry: ['business.create', 'business.edit_own'],
      importer: ['import.run'],
      sales_onboarding: ['leads.manage', 'owners.create', 'tiers.manage', 'ads.review'],
      listing_manager: ['business.create', 'business.edit_own', 'business.publish'],
      moderator: ['moderation.review'],
      support: ['support.read', 'moderation.review'],
    };
    const set = new Set<MyPermissionsRpcResult['permissions'][number]>();
    for (const st of staff.staff_types) {
      for (const p of typePerms[st] ?? []) set.add(p);
    }
    for (const [k, v] of Object.entries(staff.permissions ?? {})) {
      if (v) set.add(k as MyPermissionsRpcResult['permissions'][number]);
      else set.delete(k as MyPermissionsRpcResult['permissions'][number]);
    }
    return {
      role,
      is_active: staff.is_active && isActive,
      staff_types: staff.staff_types,
      permissions: Array.from(set),
    };
  }

  return {
    role: 'owner',
    is_active: isActive,
    staff_types: [],
    permissions: [],
  };
}

export async function fetchAdminDashboardCounts(): Promise<AdminDashboardCounts> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc('admin_dashboard_counts');
    if (error) throw error;
    if (!data) throw new Error('Admin dashboard counts could not be loaded.');
    return data as AdminDashboardCounts;
  }
  const db = loadDemoDb();
  return {
    pending_businesses: db.businesses.filter((b) => b.status === 'pending_approval').length,
    pending_reviews: db.reviews.filter((r) => r.status === 'pending').length,
    new_submissions: db.submissions.filter(
      (s) => s.status === 'new' || s.status === 'in_review'
    ).length,
    business_field_approvals: db.submissions.filter(
      (s) => s.type === 'new_business' && (s.status === 'new' || s.status === 'in_review')
    ).length,
    moderation_queue: db.reviews.filter((r) => r.status === 'pending').length +
      db.submissions.filter((s) => s.type !== 'new_business' && (s.status === 'new' || s.status === 'in_review')).length,
    open_leads: db.leads.filter((l) => !['converted', 'dropped', 'not_interested'].includes(l.status)).length,
    expiring_plans: db.businesses.filter((b) => {
      if (b.plan_code === 'free' || !b.plan_expires_at) return false;
      const d = daysUntil(b.plan_expires_at);
      return d !== null && d <= 14;
    }).length,
    published_businesses: db.businesses.filter((b) => b.status === 'published').length,
  };
}

const ADMIN_BUSINESS_LIST_SELECT = 'id,owner_id,name_en,name_ur,category_id,area_id,address_en,address_ur,landmark_en,lat,lng,phone_primary,whatsapp,description_en,logo_url,cover_url,opening_hours,is_open_24h,home_delivery,status,rejection_reason,plan_code,plan_expires_at,is_verified,is_featured,gallery_urls,created_at,updated_at,categories:categories!businesses_category_id_fkey(id,name_en,name_ur,slug),areas:areas!businesses_area_id_fkey(id,name_en,name_ur,slug)';

const ADMIN_BUSINESS_DETAIL_SELECT = '*,categories:categories!businesses_category_id_fkey(*),areas:areas!businesses_area_id_fkey(*),plans:plans!businesses_plan_code_fkey(*)';

export async function fetchAdminBusinesses(): Promise<BusinessPublicView[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('businesses')
      .select(ADMIN_BUSINESS_LIST_SELECT)
      .order('updated_at', { ascending: false });
    if (error) throw error;
    const db = loadDemoDb();
    return ((data ?? []) as unknown as BusinessRow[]).map((b) => enrichBusiness(b, db));
  }
  const db = loadDemoDb();
  return db.businesses.map((b) => enrichBusiness(b, db));
}

export async function fetchAdminBusinessById(id: string): Promise<BusinessPublicView | null> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('businesses')
      .select(ADMIN_BUSINESS_DETAIL_SELECT)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return enrichBusiness(data as BusinessRow, loadDemoDb());
  }
  const db = loadDemoDb();
  const business = db.businesses.find((item) => item.id === id);
  return business ? enrichBusiness(business, db) : null;
}

export async function fetchBusinessAuditMetadata(businessIds: string[]): Promise<BusinessAuditMetadataRow[]> {
  const ids = [...new Set(businessIds.filter((id) => typeof id === 'string' && id.length > 0))];
  if (ids.length === 0) return [];

  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('business_audit_metadata')
      .select('*')
      .in('business_id', ids);
    if (error) throw error;
    return (data ?? []) as BusinessAuditMetadataRow[];
  }

  const db = loadDemoDb();
  return db.businesses
    .filter((business) => ids.includes(business.id))
    .map((business) => ({
      business_id: business.id,
      created_by: business.created_by ?? null,
      created_at: business.created_at,
      updated_by: null,
      updated_at: business.updated_at,
    }));
}

export async function adminUpsertBusiness(
  input: Partial<Omit<BusinessRow, 'plan_code' | 'plan_expires_at'>> & { name_en: string; phone_primary: string; category_id: string },
  actorId: string
): Promise<BusinessRow> {
  const normalized = normalizePkPhone(input.phone_primary);
  const slug = input.slug?.trim() || `${slugify(input.name_en)}-${Math.random().toString(36).slice(2, 5)}`;
  const safeInput = { ...input } as Partial<BusinessRow>;
  delete safeInput.plan_code;
  delete safeInput.plan_expires_at;

  const client = getSupabaseClient();
  if (client) {
    const payload = {
      ...safeInput,
      // Record staff ownership for newly created drafts so the database can
      // enforce the business.edit_own row scope. Omit this field on updates.
      ...(!input.id ? { created_by: actorId } : {}),
      slug,
      city_id: input.city_id ?? (await getDefaultCityId()),
      phone_normalized: normalized,
      updated_at: nowIso(),
    };
    const { data, error } = await client.from('businesses').upsert(payload).select().single();
    if (error) throw error;
    return data as BusinessRow;
  }

  const db = loadDemoDb();
  if (input.id) {
    const idx = db.businesses.findIndex((b) => b.id === input.id);
    if (idx !== -1) {
      const updated: BusinessRow = {
        ...db.businesses[idx],
        ...safeInput,
        phone_normalized: normalized,
        published_at:
          input.status === 'published' && !db.businesses[idx].published_at
            ? nowIso()
            : db.businesses[idx].published_at,
        updated_at: nowIso(),
      };
      db.businesses[idx] = updated;
      appendAuditDemo(db, actorId, 'business.update', 'businesses', updated.id, {
        status: updated.status,
        plan_code: updated.plan_code,
      });
      saveDemoDb(db);
      return updated;
    }
  }

  const created: BusinessRow = {
    id: uid('biz'),
    city_id: db.city.id,
    owner_id: input.owner_id ?? null,
    name_en: input.name_en,
    name_ur: input.name_ur ?? null,
    slug,
    category_id: input.category_id,
    area_id: input.area_id ?? null,
    address_en: input.address_en ?? null,
    address_ur: input.address_ur ?? null,
    landmark_en: input.landmark_en ?? null,
    landmark_ur: input.landmark_ur ?? null,
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    phone_primary: input.phone_primary,
    phone_secondary: input.phone_secondary ?? null,
    phone_normalized: normalized,
    whatsapp: input.whatsapp ?? null,
    email: input.email ?? null,
    website_url: input.website_url ?? null,
    facebook_url: input.facebook_url ?? null,
    instagram_url: input.instagram_url ?? null,
    youtube_url: input.youtube_url ?? null,
    tiktok_url: input.tiktok_url ?? null,
    description_en: input.description_en ?? null,
    description_ur: input.description_ur ?? null,
    services_en: input.services_en ?? [],
    services_ur: input.services_ur ?? [],
    logo_url: input.logo_url ?? null,
    cover_url: input.cover_url ?? null,
    owner_name: input.owner_name ?? null,
    owner_photo_url: input.owner_photo_url ?? null,
    gallery_urls: input.gallery_urls ?? [],
    video_urls: input.video_urls ?? [],
    opening_hours: input.opening_hours ?? null,
    is_open_24h: input.is_open_24h ?? false,
    home_delivery: input.home_delivery ?? false,
    established_year: input.established_year ?? null,
    status: input.status ?? 'pending_approval',
    rejection_reason: input.rejection_reason ?? null,
    plan_code: 'free',
    plan_expires_at: null,
    is_verified: input.is_verified ?? false,
    is_featured: input.is_featured ?? false,
    tags: input.tags ?? [],
    meta_title_en: input.meta_title_en ?? null,
    meta_description_en: input.meta_description_en ?? null,
    rating_avg: null,
    rating_count: 0,
    view_count: 0,
    call_count: 0,
    whatsapp_count: 0,
    source: input.source ?? 'admin',
    created_by: actorId,
    assigned_to: input.assigned_to ?? null,
    published_at: input.status === 'published' ? nowIso() : null,
    claimed_at: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.businesses.unshift(created);
  appendAuditDemo(db, actorId, 'business.create', 'businesses', created.id, {
    name_en: created.name_en,
  });
  saveDemoDb(db);
  return created;
}

export async function findDuplicateBusinesses(
  phone: string,
  name: string,
  areaId?: string | null,
  address?: string | null,
  lat?: number | null,
  lng?: number | null
): Promise<BusinessRow[]> {
  const norm = normalizePkPhone(phone);
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc('find_duplicate_businesses', {
      p_phone_normalized: norm,
      p_name: name,
      p_area_id: areaId ?? null,
      p_address: address ?? null,
      p_lat: lat ?? null,
      p_lng: lng ?? null,
      p_city_id: await getDefaultCityId(),
    });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Duplicate check returned an invalid response.');
    return data as BusinessRow[];
  }
  const db = loadDemoDb();
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const candidateName = normalize(name);
  const candidateAddress = normalize(address ?? '');
  return db.businesses.filter((business) => {
    const phoneMatch = Boolean(norm && norm !== '+92' && norm !== '+920000000000' && business.phone_normalized === norm);
    const nameMatch = candidateName.length >= 4 && normalize(business.name_en) === candidateName;
    const addressMatch = candidateAddress.length > 0 && normalize(business.address_en ?? '') === candidateAddress;
    const nearMatch = lat != null && lng != null && business.lat != null && business.lng != null
      && Math.abs(business.lat - lat) <= 0.0004 && Math.abs(business.lng - lng) <= 0.0004;
    return (phoneMatch && (nameMatch || addressMatch)) ||
      (nameMatch && (business.area_id === (areaId ?? null) || addressMatch || nearMatch));
  });
}

export async function fetchBusinessNotes(businessId: string): Promise<BusinessNoteRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('business_notes')
      .select('*')
      .eq('business_id', businessId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as BusinessNoteRow[];
  }
  return loadDemoDb().business_notes.filter((n) => n.business_id === businessId);
}

export async function addBusinessNote(
  businessId: string,
  authorId: string,
  note: string
): Promise<BusinessNoteRow> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('business_notes')
      .insert({ business_id: businessId, author_id: authorId, note })
      .select()
      .single();
    if (error) throw error;
    return data as BusinessNoteRow;
  }
  const db = loadDemoDb();
  const created: BusinessNoteRow = {
    id: uid('note'),
    business_id: businessId,
    author_id: authorId,
    note: note.trim(),
    created_at: nowIso(),
  };
  db.business_notes.unshift(created);
  saveDemoDb(db);
  return created;
}

export async function fetchAllReviewsAdmin(): Promise<ReviewRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('reviews')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as ReviewRow[];
  }
  return loadDemoDb().reviews;
}

export async function moderateReview(
  reviewId: string,
  status: 'approved' | 'rejected',
  actorId: string
): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client
      .from('reviews')
      .update({ status, updated_at: nowIso() })
      .eq('id', reviewId);
    if (error) throw error;
    return;
  }
  const db = loadDemoDb();
  const rev = db.reviews.find((r) => r.id === reviewId);
  if (!rev) return;
  rev.status = status;
  rev.updated_at = nowIso();

  const biz = db.businesses.find((b) => b.id === rev.business_id);
  if (biz) {
    const approved = db.reviews.filter((r) => r.business_id === biz.id && r.status === 'approved');
    biz.rating_count = approved.length;
    biz.rating_avg =
      approved.length > 0
        ? Math.round((approved.reduce((s, r) => s + r.rating, 0) / approved.length) * 10) / 10
        : null;
  }
  appendAuditDemo(db, actorId, `review.${status}`, 'reviews', reviewId, {
    business_id: rev.business_id,
  });
  saveDemoDb(db);
}

export async function fetchAllSubmissionsAdmin(): Promise<SubmissionRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc('admin_moderation_submissions');
    if (error) throw error;
    const rows = (data ?? []) as SubmissionRow[];
    const mediaSubmissionIds = rows
      .filter((row) =>
        (row.type === 'owner_product' && row.payload.primary_image_required === true) ||
        row.type === 'owner_offer'
      )
      .map((row) => row.id);
    if (!mediaSubmissionIds.length) return rows;
    const { data: assets, error: assetsError } = await client.from('business_media_assets')
      .select('id,submission_id,business_id,product_id,offer_id,media_field,bucket_id,storage_path,mime_type,file_size_bytes,uploader_id,status,created_at')
      .in('media_field', ['product', 'offer'])
      .in('submission_id', mediaSubmissionIds)
      .order('created_at', { ascending: false });
    if (assetsError) throw assetsError;
    const primaryBySubmission = new Map<string, NonNullable<SubmissionRow['primary_image_asset']>>();
    const posterBySubmission = new Map<string, NonNullable<SubmissionRow['offer_poster_asset']>>();
    for (const asset of assets ?? []) {
      if (!asset.submission_id) continue;
      if (asset.media_field === 'product' && !primaryBySubmission.has(asset.submission_id)) {
        primaryBySubmission.set(asset.submission_id, asset as NonNullable<SubmissionRow['primary_image_asset']>);
      }
      if (asset.media_field === 'offer' && !posterBySubmission.has(asset.submission_id)) {
        posterBySubmission.set(asset.submission_id, asset as NonNullable<SubmissionRow['offer_poster_asset']>);
      }
    }
    return rows.map((row) => ({
      ...row,
      ...(row.type === 'owner_product' && row.payload.primary_image_required === true
        ? { primary_image_asset: primaryBySubmission.get(row.id) ?? null }
        : {}),
      ...(row.type === 'owner_offer'
        ? { offer_poster_asset: posterBySubmission.get(row.id) ?? null }
        : {}),
    }));
  }
  return loadDemoDb().submissions;
}

export async function fetchPrivateBusinessMediaPreview(assetId: string): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Private media preview is unavailable while offline.');
  const { data: preview, error } = await client.functions.invoke('review-business-media', {
    body: { asset_id: assetId, action: 'preview' },
  });
  if (error || !preview?.ok || typeof preview.capability !== 'string' || typeof preview.preview_url !== 'string') {
    throw new Error(preview?.error || error?.message || 'Private image preview permission could not be issued.');
  }
  const response = await fetch(preview.preview_url, {
    method: 'POST',
    headers: { 'X-Media-Capability': preview.capability },
  });
  if (!response.ok) throw new Error('Private image preview could not be loaded.');
  return URL.createObjectURL(await response.blob());
}

export async function reviewOwnerProductSubmissionWithImage(
  assetId: string,
  action: 'approve' | 'reject',
  adminNote: string,
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Admin moderation is unavailable while offline.');
  const { data, error } = await client.functions.invoke('review-business-media', {
    body: {
      asset_id: assetId,
      action: action === 'approve' ? 'approved_published' : 'rejected',
      admin_note: adminNote || null,
    },
  });
  if (error || !data?.ok) {
    throw new Error(data?.error || error?.message || 'Product and primary image review failed.');
  }
}

export async function reviewOwnerOfferSubmissionWithPoster(
  assetId: string,
  action: 'approve' | 'reject',
  adminNote: string,
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Admin moderation is unavailable while offline.');
  const { data, error } = await client.functions.invoke('review-business-media', {
    body: {
      asset_id: assetId,
      action: action === 'approve' ? 'owner_offer_approve' : 'owner_offer_reject',
      admin_note: adminNote || null,
    },
  });
  if (error || !data?.ok) {
    throw new Error(data?.error || error?.message || 'Offer and poster review failed.');
  }
}

export async function reviewSubmission(
  submissionId: string,
  action: 'approve' | 'reject' | 'in_review',
  adminNote: string,
  actorId: string
): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    if (action === 'approve') {
      const { error } = await client.rpc('approve_submission', {
        p_submission_id: submissionId,
        p_action: 'approve',
      });
      if (error) throw error;
      return;
    }
    const status: SubmissionStatus = action === 'reject' ? 'rejected' : 'in_review';
    const { error } = await client
      .from('submissions')
      .update({ status, admin_note: adminNote || null, updated_at: nowIso() })
      .eq('id', submissionId);
    if (error) throw error;
    return;
  }

  const db = loadDemoDb();
  const sub = db.submissions.find((s) => s.id === submissionId);
  if (!sub) return;
  sub.admin_note = adminNote || sub.admin_note;
  sub.updated_at = nowIso();

  if (action === 'approve') {
    sub.status = 'done';
    const p = sub.payload as Record<string, unknown>;
    if (sub.type === 'new_business') {
      await adminUpsertBusiness(
        {
          name_en: String(p.name_en || 'New Sadiqabad Business'),
          name_ur: typeof p.name_ur === 'string' ? p.name_ur : null,
          category_id: String(p.category_id || db.categories[0].id),
          area_id: typeof p.area_id === 'string' ? p.area_id : null,
          address_en: typeof p.address_en === 'string' ? p.address_en : null,
          landmark_en: typeof p.landmark_en === 'string' ? p.landmark_en : null,
          description_en: typeof p.description_en === 'string' ? p.description_en : null,
          phone_primary: String(p.phone_primary || sub.contact_phone || '0300-0000000'),
          whatsapp: typeof p.whatsapp === 'string' ? p.whatsapp : null,
          logo_url: typeof p.logo_url === 'string' ? p.logo_url : null,
          cover_url: typeof p.cover_url === 'string' ? p.cover_url : null,
          services_en: Array.isArray(p.services_en) ? (p.services_en as string[]) : [],
          status: 'published',
          source: 'visitor_submission',
        },
        actorId
      );
    } else if ((sub.type === 'correction' || sub.type === 'phone_suggestion') && sub.business_id) {
      const biz = db.businesses.find((b) => b.id === sub.business_id);
      if (biz) {
        if (typeof p.phone_primary === 'string' && p.phone_primary) {
          biz.phone_primary = p.phone_primary;
          biz.phone_normalized = normalizePkPhone(p.phone_primary);
        }
        if (typeof p.address_en === 'string' && p.address_en) biz.address_en = p.address_en;
        if (typeof p.reason === 'string' && p.reason.toLowerCase().includes('permanently closed')) {
          biz.status = 'archived';
        }
        biz.updated_at = nowIso();
      }
    } else if (sub.type === 'claim' && sub.business_id) {
      const biz = db.businesses.find((b) => b.id === sub.business_id);
      if (biz) {
        biz.claimed_at = nowIso();
        biz.is_verified = true;
        if (typeof p.owner_name === 'string' && p.owner_name) biz.owner_name = p.owner_name;
        biz.updated_at = nowIso();
      }
    } else if (sub.type === 'report' && sub.business_id) {
      const biz = db.businesses.find((b) => b.id === sub.business_id);
      if (biz && typeof p.reason === 'string' && p.reason.toLowerCase().includes('permanently closed')) {
        biz.status = 'archived';
        biz.updated_at = nowIso();
      }
    } else if (sub.type === 'broken_image' && sub.business_id) {
      const biz = db.businesses.find((b) => b.id === sub.business_id);
      if (biz) {
        biz.updated_at = nowIso();
      }
    } else if (sub.type === 'plan_upgrade' && sub.business_id) {
      const biz = db.businesses.find((b) => b.id === sub.business_id);
      if (biz && p.requested_plan === 'premium') {
        biz.plan_code = 'premium';
        const nextYr = new Date();
        nextYr.setFullYear(nextYr.getFullYear() + 1);
        biz.plan_expires_at = nextYr.toISOString();
        biz.updated_at = nowIso();
      }
    }
  } else {
    sub.status = action === 'reject' ? 'rejected' : 'in_review';
  }
  appendAuditDemo(db, actorId, `submission.${action}`, 'submissions', submissionId);
  saveDemoDb(db);
}

export async function deleteBusinessPermanently(id: string, actorId: string): Promise<void> {
  if (!id) throw new Error('Business ID is required.');
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('businesses')
      .delete()
      .eq('id', id)
      .select('id')
      .single();
    if (error) throw error;
    if (!data?.id) throw new Error('Business delete was not confirmed.');
    return;
  }

  const db = loadDemoDb();
  const index = db.businesses.findIndex((business) => business.id === id);
  if (index < 0) throw new Error('Business not found.');
  db.businesses.splice(index, 1);
  appendAuditDemo(db, actorId, 'business.delete', 'businesses', id, { deleted: true });
  saveDemoDb(db);
}

export async function bulkUpdateBusinesses(
  ids: string[],
  patch: Partial<Pick<BusinessRow, 'status' | 'category_id' | 'area_id' | 'assigned_to' | 'is_verified'>>,
  actorId: string
): Promise<void> {
  if (ids.length === 0) return;
  const client = getSupabaseClient();
  if (client) {
    const updatePayload: Record<string, unknown> = { ...patch, updated_at: nowIso() };
    if (patch.status === 'published') updatePayload.published_at = nowIso();
    const { error } = await client.from('businesses').update(updatePayload).in('id', ids);
    if (error) throw error;
    return;
  }

  const db = loadDemoDb();
  for (const id of ids) {
    const biz = db.businesses.find((b) => b.id === id);
    if (!biz) continue;
    Object.assign(biz, patch);
    if (patch.status === 'published' && !biz.published_at) {
      biz.published_at = nowIso();
    }
    biz.updated_at = nowIso();
  }
  appendAuditDemo(db, actorId, 'business.bulk_update', 'businesses', ids.join(','), patch);
  saveDemoDb(db);
}

export async function fetchAllInquiriesAdmin(): Promise<InquiryRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('inquiries')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as InquiryRow[];
  }
  return loadDemoDb().inquiries;
}

export async function fetchLeads(): Promise<LeadRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('leads')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as LeadRow[];
  }
  return loadDemoDb().leads;
}

export async function upsertLead(
  input: Partial<LeadRow> & { name: string; phone: string },
  actorId: string
): Promise<LeadRow> {
  const norm = normalizePkPhone(input.phone);
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('leads')
      .upsert({
        ...input,
        phone_normalized: norm,
        created_by: input.created_by ?? actorId,
        updated_at: nowIso(),
      })
      .select()
      .single();
    if (error) throw error;
    return data as LeadRow;
  }

  const db = loadDemoDb();
  if (input.id) {
    const idx = db.leads.findIndex((l) => l.id === input.id);
    if (idx !== -1) {
      db.leads[idx] = { ...db.leads[idx], ...input, phone_normalized: norm, updated_at: nowIso() };
      saveDemoDb(db);
      return db.leads[idx];
    }
  }
  const created: LeadRow = {
    id: uid('lead'),
    name: input.name,
    phone: input.phone,
    phone_normalized: norm,
    category_text: input.category_text ?? null,
    area_text: input.area_text ?? null,
    address: input.address ?? null,
    status: (input.status as LeadStatus) ?? 'new',
    notes: input.notes ?? null,
    assigned_to: input.assigned_to ?? actorId,
    created_by: actorId,
    converted_business_id: null,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.leads.unshift(created);
  saveDemoDb(db);
  return created;
}

export async function convertLeadToBusiness(leadId: string, actorId: string): Promise<string> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc('convert_lead', { p_lead_id: leadId });
    if (error) throw error;
    return String(data);
  }
  const db = loadDemoDb();
  const lead = db.leads.find((l) => l.id === leadId);
  if (!lead) throw new Error('Lead not found');
  const matchingCat =
    db.categories.find((c) =>
      c.name_en.toLowerCase().includes((lead.category_text ?? '').toLowerCase())
    ) ?? db.categories[0];
  const created = await adminUpsertBusiness(
    {
      name_en: lead.name,
      phone_primary: lead.phone,
      category_id: matchingCat.id,
      address_en: lead.address,
      status: 'draft',
      source: 'lead_conversion',
    },
    actorId
  );
  lead.status = 'converted';
  lead.converted_business_id = created.id;
  lead.updated_at = nowIso();
  appendAuditDemo(db, actorId, 'lead.convert', 'leads', leadId, {
    converted_business_id: created.id,
  });
  saveDemoDb(db);
  return created.id;
}

export async function fetchProfilesAdmin(): Promise<
  Array<ProfileRow & { email?: string; is_active?: boolean; staff?: StaffMemberRow | null }>
> {
  const db = loadDemoDb();
  const client = getSupabaseClient();
  if (client) {
    const [profRes, staffRes] = await Promise.all([
      client.from('profiles').select('*').order('created_at', { ascending: false }),
      client.from('staff_members').select('*'),
    ]);
    if (profRes.error) throw profRes.error;
    if (staffRes.error) throw staffRes.error;
    const staffRows = (staffRes.data ?? []) as StaffMemberRow[];
    return ((profRes.data ?? []) as ProfileRow[]).map((p) => ({
      ...p,
      staff: staffRows.find((s) => s.user_id === p.id) ?? null,
    }));
  }
  return db.profiles.map((p) => ({
    ...p,
    email: db.user_emails[p.id],
    is_active: db.user_active[p.id] ?? true,
    staff: db.staff_members.find((s) => s.user_id === p.id) ?? null,
  }));
}

export async function adminCreateUser(
  input: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    role: UserRole;
    staff_types?: StaffType[];
    permissions?: Record<string, boolean>;
    assign_business_id?: string;
    identity_verified?: boolean;
  },
  actorId: string
): Promise<EdgeFunctionResult<{ user_id: string }>> {
  if (input.password.length < 12 || input.password.length > 128) {
    return { ok: false, error: 'Temporary passwords must be between 12 and 128 characters.' };
  }
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.functions.invoke('admin-create-user', { body: input });
    if (error) return { ok: false, error: error.message };
    return (data as EdgeFunctionResult<{ user_id: string }>) ?? { ok: true };
  }

  const db = loadDemoDb();
  const newId = uid('user');
  db.profiles.unshift({
    id: newId,
    role: input.role,
    full_name: input.full_name,
    phone: input.phone ?? null,
    avatar_url: null,
    must_change_password: true,
    is_active: true,
    created_at: nowIso(),
    updated_at: nowIso(),
  });
  db.user_emails[newId] = input.email.toLowerCase();
  db.user_active[newId] = true;

  if (input.role === 'staff') {
    db.staff_members.push({
      id: uid('staff'),
      user_id: newId,
      staff_types: input.staff_types ?? ['data_entry'],
      permissions: input.permissions ?? {},
      is_active: true,
      created_at: nowIso(),
      updated_at: nowIso(),
    });
  }
  if (input.assign_business_id) {
    const biz = db.businesses.find((b) => b.id === input.assign_business_id);
    if (biz) {
      biz.owner_id = newId;
      biz.claimed_at = nowIso();
    }
  }
  appendAuditDemo(db, actorId, 'user.create', 'profiles', newId, {
    role: input.role,
    email: input.email,
  });
  saveDemoDb(db);
  return { ok: true, data: { user_id: newId } };
}

export async function adminManageOwnerListings(
  ownerId: string,
  businessIds: string[],
  actorId: string
): Promise<EdgeFunctionResult<{ assigned_count: number }>> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.functions.invoke('admin-manage-owner-listings', {
      body: { owner_id: ownerId, business_ids: businessIds, actor_id: actorId },
    });
    if (error) return { ok: false, error: error.message };
    return (data as EdgeFunctionResult<{ assigned_count: number }>) ?? { ok: true };
  }

  const db = loadDemoDb();
  const owner = db.profiles.find((profile) => profile.id === ownerId && profile.role === 'owner');
  if (!owner) return { ok: false, error: 'Owner account not found.' };
  const available = db.businesses.filter((business) => businessIds.includes(business.id));
  if (available.length !== new Set(businessIds).size || available.some((business) => business.owner_id && business.owner_id !== ownerId)) {
    return { ok: false, error: 'One or more listings are unavailable or assigned to another owner.' };
  }
  for (const business of db.businesses) {
    if (business.owner_id === ownerId) business.owner_id = businessIds.includes(business.id) ? ownerId : null;
    else if (businessIds.includes(business.id)) business.owner_id = ownerId;
  }
  saveDemoDb(db);
  return { ok: true, data: { assigned_count: businessIds.length } };
}

export async function adminResetUserPassword(
  userId: string,
  newPassword: string,
  actorId: string
): Promise<EdgeFunctionResult> {
  if (newPassword.length < 12 || newPassword.length > 128) {
    return { ok: false, error: 'Temporary passwords must be between 12 and 128 characters.' };
  }
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.functions.invoke('admin-reset-password', {
      body: { user_id: userId, new_password: newPassword },
    });
    if (error) return { ok: false, error: error.message };
    return (data as EdgeFunctionResult) ?? { ok: true };
  }
  const db = loadDemoDb();
  const prof = db.profiles.find((p) => p.id === userId);
  if (prof) {
    prof.must_change_password = true;
    prof.updated_at = nowIso();
  }
  appendAuditDemo(db, actorId, 'user.reset_password', 'profiles', userId);
  saveDemoDb(db);
  return { ok: true };
}

export async function adminSetUserActive(
  userId: string,
  isActive: boolean,
  actorId: string
): Promise<EdgeFunctionResult> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.functions.invoke('admin-set-user-active', {
      body: { user_id: userId, is_active: isActive },
    });
    if (error) return { ok: false, error: error.message };
    return (data as EdgeFunctionResult) ?? { ok: true };
  }
  const db = loadDemoDb();
  db.user_active[userId] = isActive;
  const staff = db.staff_members.find((s) => s.user_id === userId);
  if (staff) staff.is_active = isActive;
  appendAuditDemo(db, actorId, 'user.set_active', 'profiles', userId, { is_active: isActive });
  saveDemoDb(db);
  return { ok: true };
}

export async function upsertStaffMember(
  userId: string,
  staffTypes: StaffType[],
  permissions: Record<string, boolean>,
  isActive: boolean,
  actorId: string
): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client.from('staff_members').upsert({
      user_id: userId,
      staff_types: staffTypes,
      permissions,
      is_active: isActive,
      updated_at: nowIso(),
    });
    if (error) throw error;
    return;
  }
  const db = loadDemoDb();
  const existing = db.staff_members.find((s) => s.user_id === userId);
  if (existing) {
    existing.staff_types = staffTypes;
    existing.permissions = permissions;
    existing.is_active = isActive;
    existing.updated_at = nowIso();
  } else {
    db.staff_members.push({
      id: uid('staff'),
      user_id: userId,
      staff_types: staffTypes,
      permissions,
      is_active: isActive,
      created_at: nowIso(),
      updated_at: nowIso(),
    });
  }
  appendAuditDemo(db, actorId, 'staff.update', 'staff_members', userId, { staffTypes });
  saveDemoDb(db);
}

export async function fetchAllAdsAdmin(): Promise<AdRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('ads')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as AdRow[];
  }
  return loadDemoDb().ads;
}

export async function upsertAd(
  ad: Partial<AdRow> & { business_id: string; title: string; placement: AdPlacement; image_url: string | null },
  actorId: string
): Promise<AdRow> {
  const client = getSupabaseClient();
  const campaign = {
    business_id: ad.business_id, title: ad.title.trim(), placement: ad.placement,
    image_url: ad.image_url, target_url: ad.target_url ?? null,
    start_date: ad.start_date ?? todayDateStr(), end_date: ad.end_date ?? '2027-12-31',
    status: ad.status ?? 'active', notes: ad.notes ?? null,
  };
  if (client) {
    const write = ad.id
      ? client.from('ads').update({ ...campaign, reviewed_by: actorId, updated_at: nowIso() }).eq('id', ad.id)
      : client.from('ads').insert({ ...campaign, created_by: actorId, reviewed_by: actorId, updated_at: nowIso() });
    const { data, error } = await write.select().single();
    if (error) throw error;
    return data as AdRow;
  }
  const db = loadDemoDb();
  if (ad.id) {
    const idx = db.ads.findIndex((a) => a.id === ad.id);
    if (idx !== -1) {
      db.ads[idx] = { ...db.ads[idx], ...campaign, reviewed_by: actorId, updated_at: nowIso() };
      appendAuditDemo(db, actorId, 'ad.update', 'ads', ad.id, { status: db.ads[idx].status });
      saveDemoDb(db);
      return db.ads[idx];
    }
  }
  const created: AdRow = {
    id: uid('ad'), ...campaign, impressions: 0, clicks: 0,
    created_by: actorId, reviewed_by: actorId, created_at: nowIso(), updated_at: nowIso(),
  };
  db.ads.unshift(created);
  appendAuditDemo(db, actorId, 'ad.create', 'ads', created.id);
  saveDemoDb(db);
  return created;
}

export async function updatePlanRow(plan: PlanRow, actorId: string): Promise<PlanRow> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('plans')
      .update({
        name_en: plan.name_en,
        name_ur: plan.name_ur,
        limits: plan.limits,
        features: plan.features,
        price_note: plan.price_note,
        is_active: plan.is_active,
        updated_at: nowIso(),
      })
      .eq('id', plan.id)
      .select()
      .single();
    if (error) throw error;
    return data as PlanRow;
  }
  const db = loadDemoDb();
  const idx = db.plans.findIndex((p) => p.id === plan.id);
  if (idx !== -1) db.plans[idx] = { ...plan, updated_at: nowIso() };
  appendAuditDemo(db, actorId, 'plan.update', 'plans', plan.id, { code: plan.code });
  saveDemoDb(db);
  return plan;
}

export async function upsertCategory(
  cat: Partial<CategoryRow> & { name_en: string; name_ur: string; slug: string },
  actorId: string
): Promise<CategoryRow> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('categories')
      .upsert({ ...cat, updated_at: nowIso() })
      .select()
      .single();
    if (error) throw error;
    return data as CategoryRow;
  }
  const db = loadDemoDb();
  if (cat.id) {
    const idx = db.categories.findIndex((c) => c.id === cat.id);
    if (idx !== -1) {
      db.categories[idx] = { ...db.categories[idx], ...cat, updated_at: nowIso() };
      saveDemoDb(db);
      return db.categories[idx];
    }
  }
  const created: CategoryRow = {
    id: uid('cat'),
    name_en: cat.name_en,
    name_ur: cat.name_ur,
    slug: cat.slug || slugify(cat.name_en),
    parent_id: cat.parent_id ?? null,
    icon: cat.icon ?? 'Store',
    color: cat.color ?? '#006948',
    sort_order: cat.sort_order ?? db.categories.length + 1,
    synonyms: cat.synonyms ?? [],
    is_active: cat.is_active ?? true,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.categories.push(created);
  appendAuditDemo(db, actorId, 'category.create', 'categories', created.id);
  saveDemoDb(db);
  return created;
}

export async function upsertArea(
  area: Partial<AreaRow> & { name_en: string; name_ur: string; slug: string },
  actorId: string
): Promise<AreaRow> {
  const client = getSupabaseClient();
  if (client) {
    const cityId = area.city_id ?? (await getDefaultCityId());
    const payload = {
      ...area,
      city_id: cityId,
      slug: area.slug.trim() || slugify(area.name_en),
      name_en: area.name_en.trim(),
      name_ur: area.name_ur.trim(),
      updated_at: nowIso(),
    };
    const query = area.id
      ? client.from('areas').update(payload).eq('id', area.id)
      : client.from('areas').insert({ ...payload, is_active: area.is_active ?? true });
    const { data, error } = await query.select().single();
    if (error) throw error;
    if (!data) throw new Error('Supabase ne area save karne ke baad koi record return nahi kiya.');
    return data as AreaRow;
  }
  const db = loadDemoDb();
  if (area.id) {
    const idx = db.areas.findIndex((a) => a.id === area.id);
    if (idx !== -1) {
      db.areas[idx] = { ...db.areas[idx], ...area, updated_at: nowIso() };
      saveDemoDb(db);
      return db.areas[idx];
    }
  }
  const created: AreaRow = {
    id: uid('area'),
    city_id: db.city.id,
    name_en: area.name_en,
    name_ur: area.name_ur,
    slug: area.slug || slugify(area.name_en),
    is_active: area.is_active ?? true,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.areas.push(created);
  appendAuditDemo(db, actorId, 'area.create', 'areas', created.id);
  saveDemoDb(db);
  return created;
}

export async function upsertEmergencyContact(
  item: Partial<EmergencyContactRow> & { name_en: string; name_ur: string; phone: string },
  actorId: string
): Promise<EmergencyContactRow> {
  const client = getSupabaseClient();
  const verifiedAt = item.source_url ? (item.verified_at ?? nowIso()) : (item.verified_at ?? null);
  if (client) {
    const { data, error } = await client
      .from('emergency_contacts')
      .upsert({ ...item, verified_at: verifiedAt, city_id: item.city_id ?? (await getDefaultCityId()), updated_at: nowIso() })
      .select()
      .single();
    if (error) throw error;
    return data as EmergencyContactRow;
  }
  const db = loadDemoDb();
  if (item.id) {
    const idx = db.emergency_contacts.findIndex((e) => e.id === item.id);
    if (idx !== -1) {
      db.emergency_contacts[idx] = { ...db.emergency_contacts[idx], ...item, verified_at: verifiedAt, updated_at: nowIso() };
      saveDemoDb(db);
      return db.emergency_contacts[idx];
    }
  }
  const created: EmergencyContactRow = {
    id: uid('em'), city_id: db.city.id, name_en: item.name_en, name_ur: item.name_ur,
    phone: item.phone, category: item.category ?? 'general', icon: item.icon ?? 'Phone',
    sort_order: item.sort_order ?? db.emergency_contacts.length + 1, is_active: item.is_active ?? true,
    description_en: item.description_en ?? null, description_ur: item.description_ur ?? null,
    whatsapp: item.whatsapp ?? null, source_url: item.source_url ?? null, verified_at: verifiedAt,
    created_at: nowIso(), updated_at: nowIso(),
  };
  db.emergency_contacts.push(created);
  appendAuditDemo(db, actorId, 'emergency.create', 'emergency_contacts', created.id);
  saveDemoDb(db);
  return created;
}

export async function upsertLocalAuthority(
  item: Partial<LocalAuthorityRow> & { name_en: string; name_ur: string; authority_type: LocalAuthorityRow['authority_type']; source_url: string },
  actorId: string
): Promise<LocalAuthorityRow> {
  const client = getSupabaseClient();
  const payload = { ...item, verified_at: item.verified_at ?? nowIso(), updated_at: nowIso() };
  if (client) {
    const { data, error } = await client.from('local_authorities')
      .upsert({ ...payload, city_id: item.city_id ?? (await getDefaultCityId()) })
      .select().single();
    if (error) throw error;
    return data as LocalAuthorityRow;
  }
  const db = loadDemoDb();
  db.local_authorities ??= [];
  if (item.id) {
    const index = db.local_authorities.findIndex((row) => row.id === item.id);
    if (index >= 0) {
      db.local_authorities[index] = { ...db.local_authorities[index], ...payload } as LocalAuthorityRow;
      appendAuditDemo(db, actorId, 'authority.update', 'local_authorities', item.id);
      saveDemoDb(db);
      return db.local_authorities[index];
    }
  }
  const created: LocalAuthorityRow = {
    id: uid('authority'), city_id: db.city.id, name_en: item.name_en, name_ur: item.name_ur,
    authority_type: item.authority_type, description_en: item.description_en ?? null,
    description_ur: item.description_ur ?? null, phone: item.phone ?? null,
    phone_secondary: item.phone_secondary ?? null, email: item.email ?? null,
    address_en: item.address_en ?? null, address_ur: item.address_ur ?? null,
    website_url: item.website_url ?? null, map_url: item.map_url ?? null,
    office_hours_en: item.office_hours_en ?? null, office_hours_ur: item.office_hours_ur ?? null,
    source_url: item.source_url, verified_at: payload.verified_at as string,
    sort_order: item.sort_order ?? db.local_authorities.length + 1, is_active: item.is_active ?? true,
    created_at: nowIso(), updated_at: nowIso(),
  };
  db.local_authorities.push(created);
  appendAuditDemo(db, actorId, 'authority.create', 'local_authorities', created.id);
  saveDemoDb(db);
  return created;
}

export async function upsertAnnouncement(
  ann: Partial<AnnouncementRow> & { title_en: string; title_ur: string; body_en: string; body_ur: string },
  actorId: string
): Promise<AnnouncementRow> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('announcements')
      .upsert({ ...ann, created_by: ann.created_by ?? actorId, updated_at: nowIso() })
      .select()
      .single();
    if (error) throw error;
    return data as AnnouncementRow;
  }
  const db = loadDemoDb();
  if (ann.id) {
    const idx = db.announcements.findIndex((a) => a.id === ann.id);
    if (idx !== -1) {
      db.announcements[idx] = { ...db.announcements[idx], ...ann, updated_at: nowIso() };
      saveDemoDb(db);
      return db.announcements[idx];
    }
  }
  const created: AnnouncementRow = {
    id: uid('ann'),
    title_en: ann.title_en,
    title_ur: ann.title_ur,
    body_en: ann.body_en,
    body_ur: ann.body_ur,
    link_url: ann.link_url ?? null,
    start_date: ann.start_date ?? nowIso(),
    end_date: ann.end_date ?? '2027-12-31T00:00:00Z',
    is_active: ann.is_active ?? true,
    created_by: actorId,
    created_at: nowIso(),
    updated_at: nowIso(),
  };
  db.announcements.unshift(created);
  appendAuditDemo(db, actorId, 'announcement.create', 'announcements', created.id);
  saveDemoDb(db);
  return created;
}

export async function fetchImportBatches(): Promise<ImportBatchRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('import_batches')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as ImportBatchRow[];
  }
  return loadDemoDb().import_batches;
}

export async function recordImportBatch(
  batch: Omit<ImportBatchRow, 'id' | 'created_at'>,
  rowsToInsert: Array<Partial<BusinessRow> & { name_en: string; phone_primary: string; category_id: string }>,
  actorId: string
): Promise<ImportBatchRow> {
  for (const row of rowsToInsert) {
    await adminUpsertBusiness(row, actorId);
  }
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('import_batches')
      .insert({ ...batch, created_by: actorId })
      .select()
      .single();
    if (error) throw error;
    return data as ImportBatchRow;
  }
  const db = loadDemoDb();
  const created: ImportBatchRow = {
    id: uid('imp'),
    ...batch,
    created_by: actorId,
    created_at: nowIso(),
  };
  db.import_batches.unshift(created);
  appendAuditDemo(db, actorId, 'import.run', 'import_batches', created.id, {
    imported: batch.imported_count,
    failed: batch.failed_count,
  });
  saveDemoDb(db);
  return created;
}

export async function fetchAdminAnalytics(days = 30): Promise<AdminAnalyticsData> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.rpc('admin_analytics', { p_days: days });
    if (error) throw error;
    if (!data) throw new Error('Admin analytics could not be loaded.');
    return data as AdminAnalyticsData;
  }

  const db = loadDemoDb();
  const dateMap = new Map<string, { views: number; calls: number; whatsapp: number }>();
  for (const s of db.daily_stats) {
    const prev = dateMap.get(s.stat_date) ?? { views: 0, calls: 0, whatsapp: 0 };
    dateMap.set(s.stat_date, {
      views: prev.views + s.views,
      calls: prev.calls + s.calls,
      whatsapp: prev.whatsapp + s.whatsapp,
    });
  }
  const daily_traffic = Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-days)
    .map(([date, val]) => ({ date, ...val }));

  const top_businesses = [...db.businesses]
    .sort((a, b) => b.view_count - a.view_count)
    .slice(0, 8)
    .map((b) => ({
      id: b.id,
      name_en: b.name_en,
      slug: b.slug,
      views: b.view_count,
      calls: b.call_count,
    }));

  const catCounts = new Map<string, number>();
  for (const b of db.businesses) {
    catCounts.set(b.category_id, (catCounts.get(b.category_id) ?? 0) + 1);
  }
  const top_categories = db.categories
    .map((c) => ({
      id: c.id,
      name_en: c.name_en,
      name_ur: c.name_ur,
      count: catCounts.get(c.id) ?? 0,
    }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const searchMap = new Map<string, number>();
  const zeroMap = new Map<string, number>();
  for (const sl of db.search_logs) {
    const q = sl.query.toLowerCase();
    searchMap.set(q, (searchMap.get(q) ?? 0) + 1);
    if (sl.results_count === 0) zeroMap.set(q, (zeroMap.get(q) ?? 0) + 1);
  }

  return {
    daily_traffic,
    top_businesses,
    top_categories,
    top_searches: Array.from(searchMap.entries())
      .map(([query, count]) => ({ query, count }))
      .sort((a, b) => b.count - a.count),
    zero_result_searches: Array.from(zeroMap.entries())
      .map(([query, count]) => ({ query, count }))
      .sort((a, b) => b.count - a.count),
    ad_performance: db.ads.map((a) => ({
      id: a.id,
      title: a.title,
      placement: a.placement,
      impressions: a.impressions,
      clicks: a.clicks,
      ctr: a.impressions > 0 ? Math.round((a.clicks / a.impressions) * 1000) / 10 : 0,
    })),
  };
}

export async function fetchAllSiteSettingsAdmin(): Promise<SiteSettingRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('site_settings').select('*').order('key');
    if (error) throw error;
    return (data ?? []) as SiteSettingRow[];
  }
  return loadDemoDb().site_settings;
}

export async function updateSiteSetting(key: string, value: unknown, actorId: string): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    const { error } = await client
      .from('site_settings')
      .update({ value, updated_at: nowIso() })
      .eq('key', key);
    if (error) throw error;
    return;
  }
  const db = loadDemoDb();
  const row = db.site_settings.find((s) => s.key === key);
  if (row) row.value = value;
  appendAuditDemo(db, actorId, 'settings.update', 'site_settings', key, { value });
  saveDemoDb(db);
}

export async function fetchAllPagesAdmin(): Promise<PageRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.from('pages').select('*').order('slug');
    if (error) throw error;
    return (data ?? []) as PageRow[];
  }
  return loadDemoDb().pages;
}

export async function upsertStaticPage(page: PageRow, actorId: string): Promise<PageRow> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('pages')
      .upsert({ ...page, updated_by: actorId, updated_at: nowIso() })
      .select()
      .single();
    if (error) throw error;
    return data as PageRow;
  }
  const db = loadDemoDb();
  const idx = db.pages.findIndex((p) => p.id === page.id || p.slug === page.slug);
  const next = { ...page, updated_by: actorId, updated_at: nowIso() };
  if (idx !== -1) db.pages[idx] = next;
  else db.pages.push(next);
  appendAuditDemo(db, actorId, 'page.update', 'pages', page.slug);
  saveDemoDb(db);
  return next;
}

export async function fetchAuditLogs(limit = 100): Promise<AuditLogRow[]> {
  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as AuditLogRow[];
  }
  return loadDemoDb().audit_logs.slice(0, limit);
}

export function generateSitemapXml(baseUrl = supabaseConfig.siteUrl): string {
  const db = loadDemoDb();
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const urls: string[] = [
    '/',
    '/search',
    '/categories',
    '/offers',
    '/map',
    '/emergency',
    '/government-helplines',
    '/local-authorities',
    '/authority-profiles',
    '/announcements',
    '/add-business',
  ];
  for (const cat of db.categories.filter((c) => c.is_active)) {
    urls.push(`/category/${cat.slug}`);
  }
  for (const area of db.areas.filter((a) => a.is_active)) {
    urls.push(`/area/${area.slug}`);
  }
  for (const biz of db.businesses.filter((b) => b.status === 'published')) {
    urls.push(`/business/${biz.slug}`);
  }
  for (const page of db.pages.filter((p) => p.is_published)) {
    urls.push(`/${page.slug}`);
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => `  <url><loc>${cleanBase}${u}</loc></url>`),
    '</urlset>',
  ].join('\n');
}

export async function fetchPublishedNewsArticles(limit = 24): Promise<NewsArticleRow[]> {
  const safeLimit = Math.max(1, Math.min(500, Math.trunc(limit) || 24));
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    return ((snapshot?.public_content?.news_articles ?? []) as unknown as NewsArticleRow[]).slice(0, safeLimit);
  }
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from('news_articles')
    .select('*')
    .eq('status', 'published')
    .not('published_at', 'is', null)
    .lte('published_at', nowIso())
    .order('published_at', { ascending: false })
    .limit(safeLimit);
  if (error) throw error;
  return (data ?? []) as NewsArticleRow[];
}

export async function fetchPublishedNewsArticleBySlug(slug: string): Promise<NewsArticleRow | null> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  if (isBrowserOffline()) {
    const snapshot = await getActiveOfflineDirectorySnapshot();
    return ((snapshot?.public_content?.news_articles ?? []) as unknown as NewsArticleRow[]).find((row) => row.slug === slug) ?? null;
  }
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('news_articles')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .not('published_at', 'is', null)
    .lte('published_at', nowIso())
    .maybeSingle();
  if (error) throw error;
  return (data as NewsArticleRow | null) ?? null;
}

export async function fetchAllNewsArticlesAdmin(): Promise<NewsArticleRow[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from('news_articles')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as NewsArticleRow[];
}

export async function upsertNewsArticle(
  article: Partial<NewsArticleRow> & {
    slug: string;
    title_en: string;
    title_ur: string;
    excerpt_en: string;
    excerpt_ur: string;
    content_en: string;
    content_ur: string;
  },
  actorId: string
): Promise<NewsArticleRow> {
  const slug = article.slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error('Use a URL-friendly slug with lowercase letters, numbers and hyphens.');
  }
  const required = [
    article.title_en, article.title_ur, article.excerpt_en,
    article.excerpt_ur, article.content_en, article.content_ur,
  ];
  if (required.some((value) => !value.trim())) throw new Error('Complete both English and Urdu news fields.');
  if (article.cover_image_url && !/^https:\/\//i.test(article.cover_image_url.trim())) {
    throw new Error('Cover image URL must use HTTPS.');
  }
  const imageUrls = (article.image_urls ?? []).map((url) => url.trim()).filter(Boolean);
  if (imageUrls.length > 12) throw new Error('An article can contain a maximum of 12 additional images.');
  for (const imageUrl of imageUrls) {
    let parsedImageUrl: URL;
    try { parsedImageUrl = new URL(imageUrl); } catch {
      throw new Error('Every article image must be a valid HTTPS URL.');
    }
    if (parsedImageUrl.protocol !== 'https:' || imageUrl.length > 500) {
      throw new Error('Every article image must be a valid HTTPS URL of 500 characters or fewer.');
    }
  }
  const youtubeUrl = article.youtube_url?.trim() || null;
  if (youtubeUrl) {
    let parsedYouTubeUrl: URL;
    try { parsedYouTubeUrl = new URL(youtubeUrl); } catch {
      throw new Error('Enter a valid YouTube video URL.');
    }
    const host = parsedYouTubeUrl.hostname.toLowerCase();
    const allowedHosts = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'];
    const videoId = host === 'youtu.be'
      ? parsedYouTubeUrl.pathname.split('/').filter(Boolean)[0] ?? ''
      : parsedYouTubeUrl.searchParams.get('v') ?? parsedYouTubeUrl.pathname.match(/^\/(?:embed|shorts)\/([^/?]+)/)?.[1] ?? '';
    if (parsedYouTubeUrl.protocol !== 'https:' || !allowedHosts.includes(host) || !/^[A-Za-z0-9_-]{11}$/.test(videoId) || youtubeUrl.length > 500) {
      throw new Error('Enter a valid HTTPS YouTube watch, short, or embed URL.');
    }
  }
  const client = getSupabaseClient();
  if (!client) throw new Error('News publishing requires the connected database.');
  const status = article.status ?? 'draft';
  const payload = {
    ...article,
    slug,
    status,
    published_at: status === 'published' ? (article.published_at ?? nowIso()) : null,
    cover_image_url: article.cover_image_url?.trim() || null,
    image_urls: imageUrls,
    youtube_url: youtubeUrl,
    created_by: article.created_by ?? actorId,
    updated_by: actorId,
    updated_at: nowIso(),
  };
  const { data, error } = await client.from('news_articles').upsert(payload).select().single();
  if (error) throw error;
  return data as NewsArticleRow;
}


export interface SiteAnalyticsReport {
  timezone: string;
  range: { start: string; end: string };
  summary: {
    page_views: number;
    unique_visitors: number;
    sessions: number;
    avg_engagement_seconds: number;
    pages_per_session: number;
    returning_visitors: number;
  };
  daily: Array<{ date: string; page_views: number; cta_clicks: number; content_shares: number; searches: number }>;
  top_pages: Array<{ page_type: string; page_path: string; views: number }>;
  channels: Array<{ channel: string; page_views: number }>;
  devices: Array<{ device_class: string; page_views: number }>;
  engagement: Array<{ event_name: string; total: number }>;
  search: { searches: number; zero_result_searches: number };
}

export async function fetchSiteAnalyticsReport(days: 7 | 30 | 90 = 30): Promise<SiteAnalyticsReport> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Live site analytics is unavailable in demo mode.');
  const end = new Date();
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  const { data, error } = await client.rpc('admin_site_analytics_report', {
    p_start: start.toISOString(),
    p_end: end.toISOString(),
    p_page_type: null,
    p_channel: null,
    p_device_class: null,
    p_entity_id: null,
  });
  if (error) throw error;
  if (!data || typeof data !== 'object') throw new Error('Site analytics report returned no data.');
  return data as SiteAnalyticsReport;
}


export async function fetchAdminLiveVisitorCount(): Promise<number> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Live visitor count is unavailable in demo mode.');
  const { data, error } = await client.rpc('admin_live_visitor_count');
  if (error) throw error;
  const count = Number(data);
  if (!Number.isInteger(count) || count < 0) throw new Error('Live visitor count returned an invalid value.');
  return count;
}

export async function fetchPublishedGovernmentJobs(): Promise<GovernmentJobRow[]> {
 if (isBrowserOffline()) {
  const snapshot=await getActiveOfflineDirectorySnapshot();
  return (snapshot?.public_content?.government_jobs ?? []) as unknown as GovernmentJobRow[];
 }
 const client=getSupabaseClient(); if(!client)return [];
 const {data,error}=await client.from('government_jobs').select('*')
  .in('status',['published','closed','expired']).not('published_at','is',null).lte('published_at',nowIso())
  .order('deadline_at',{ascending:true,nullsFirst:false}).order('updated_at',{ascending:false});
 if(error)throw error; return (data??[]) as GovernmentJobRow[];
}
export async function fetchPublishedGovernmentJobBySlug(slug:string):Promise<GovernmentJobRow|null> {
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return null;
 if (isBrowserOffline()) {
  const snapshot=await getActiveOfflineDirectorySnapshot();
  return ((snapshot?.public_content?.government_jobs ?? []) as unknown as GovernmentJobRow[]).find((job)=>job.slug===slug) ?? null;
 }
 const client=getSupabaseClient();if(!client)return null;
 const {data,error}=await client.from('government_jobs').select('*').eq('slug',slug)
  .in('status',['published','closed','expired']).not('published_at','is',null).lte('published_at',nowIso()).maybeSingle();
 if(error)throw error;return (data as GovernmentJobRow|null)??null;
}
export async function fetchAllGovernmentJobsAdmin():Promise<GovernmentJobRow[]> {
 const client=getSupabaseClient();if(!client)throw new Error('Government Jobs management requires the connected database.');
 const {data,error}=await client.from('government_jobs').select('*').order('updated_at',{ascending:false}).limit(500);
 if(error)throw error;return (data??[]) as GovernmentJobRow[];
}
export async function upsertGovernmentJob(
 job:Partial<GovernmentJobRow>&Pick<GovernmentJobRow,'slug'|'title_en'|'department_name'|'department_scope'|'job_type'|'location_text'|'qualification_text'>,
 actorId:string,
):Promise<GovernmentJobRow> {
 const slug=job.slug.trim().toLowerCase();
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new Error('Use a URL-safe slug with lowercase letters, numbers and hyphens.');
 if(job.title_en.trim().length<3||job.title_en.trim().length>180)throw new Error('Job title must contain between 3 and 180 characters.');
 if(job.summary_en&&job.summary_en.length>600)throw new Error('English job summary must be 600 characters or fewer.');
 if(job.summary_ur&&job.summary_ur.length>600)throw new Error('Urdu job summary must be 600 characters or fewer.');
 if(!job.department_name.trim()||!job.location_text.trim()||!job.qualification_text.trim())throw new Error('Department, work location and minimum qualification are required.');
 if(job.vacancy_count!==null&&job.vacancy_count!==undefined&&(!Number.isInteger(job.vacancy_count)||job.vacancy_count<0))throw new Error('Vacancies must be a whole number greater than or equal to zero.');
 if(job.application_open_at&&job.deadline_at&&job.application_open_at>job.deadline_at)throw new Error('Application opening date cannot be after the closing date.');
 const urlFields=[['official source URL',job.source_url],['official source document URL',job.source_document_url],['advertisement URL',job.advertisement_url],['application URL',job.apply_url]] as const;
 for(const [label,value] of urlFields)if(value&&!isSafeGovernmentJobUrl(value))throw new Error(label+' must be a valid HTTPS URL and cannot be a shortened link.');
 const status=job.status??'draft';
 if(status==='published'&&!job.id){
  const publicationErrors=getGovernmentPublicationErrors({titleUr:job.title_ur,summaryEn:job.summary_en,summaryUr:job.summary_ur,imageUrl:job.image_url,sourceName:job.source_name,sourceUrl:job.source_url,verifiedAt:job.verified_at,qualificationEn:job.qualification_text,qualificationUr:job.qualification_text_ur,experienceEn:job.experience_text,experienceUr:job.experience_text_ur,ageEn:job.age_text,ageUr:job.age_text_ur,domicileEn:job.domicile_text,domicileUr:job.domicile_text_ur,quotaEn:job.gender_or_quota_text,quotaUr:job.gender_or_quota_text_ur,otherEligibilityEn:job.other_eligibility_text,otherEligibilityUr:job.other_eligibility_text_ur,applicationStepsEn:job.application_steps,applicationStepsUr:job.application_steps_ur,feesEn:job.application_fee_text,feesUr:job.application_fee_text_ur});
  if(publicationErrors.length)throw new Error(publicationErrors.join(' '));
 }
 if(status==='published'||status==='closed'||status==='expired'){
  if(!job.summary_en?.trim()||job.summary_en.trim().length<20)throw new Error('Before publishing, provide an English summary of at least 20 characters.');
  if(!job.source_name?.trim()||!job.source_url?.trim()||!job.verified_at)throw new Error('Before publishing, provide the official source name, source URL and verified date.');
 }
 const client=getSupabaseClient();if(!client)throw new Error('Government Jobs management requires the connected database.');
 const payload={...job,slug,title_en:job.title_en.trim(),title_ur:job.title_ur?.trim()||null,
  department_name:job.department_name.trim(),location_text:job.location_text.trim(),qualification_text:job.qualification_text.trim(),
  source_name:job.source_name?.trim()||null,source_url:job.source_url?.trim()||null,
  source_document_url:job.source_document_url?.trim()||null,advertisement_url:job.advertisement_url?.trim()||null,
  apply_url:job.apply_url?.trim()||null,status,published_at:status==='draft'?null:(job.published_at??nowIso()),
  published_by:status==='published'?(job.published_by??actorId):(job.published_by??null),
  created_by:job.created_by??actorId,updated_by:actorId,updated_at:nowIso()};
 const {data,error}=await client.from('government_jobs').upsert(payload).select().single();
 if(error)throw error;return data as GovernmentJobRow;
}


export interface OwnerPasswordChangeRequest {
  id: string;
  status: 'pending' | 'approved' | 'rejected' | 'consumed' | 'expired';
  requested_at: string;
  reviewed_at: string | null;
  expires_at: string | null;
  admin_note: string | null;
}

export async function fetchOwnerPasswordChangeRequests(): Promise<OwnerPasswordChangeRequest[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Password-change requests require your signed-in Owner account.');
  const { data, error } = await client.from('owner_password_change_requests')
    .select('id,status,requested_at,reviewed_at,expires_at,admin_note')
    .order('requested_at', { ascending: false }).limit(10);
  if (error) throw error;
  return (data ?? []) as OwnerPasswordChangeRequest[];
}

export async function submitOwnerPasswordChangeRequest(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Password-change requests require your signed-in Owner account.');
  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError || !authData.user) throw new Error('Sign in again before requesting a password change.');
  const { error } = await client.from('owner_password_change_requests').insert({ user_id: authData.user.id, status: 'pending' });
  if (error) throw error;
}

export interface OwnerPaymentReceipt {
  receipt_id: string;
  assignment_id: string;
  business_id: string | null;
  business_name: string;
  plan_code: 'basic' | 'premium';
  period_start: string | null;
  period_end: string | null;
  original_amount_pkr: number;
  amount_pkr: number;
  adjustment_total_pkr: number;
  payment_method: string;
  transaction_reference: string | null;
  received_at: string;
  recorded_at: string;
  receipt_source: string;
}
export interface OwnerPlanSchedule {
  assignment_id: string;
  business_id: string;
  business_name: string;
  plan_code: 'basic' | 'premium';
  billing_cycle: 'monthly' | 'yearly';
  total_price_pkr: number;
  period_start: string | null;
  period_end: string | null;
  received_pkr: number;
  outstanding_pkr: number;
  installments: Array<{
    installment_no: number;
    percentage: number;
    amount_pkr: number;
    due_date: string;
    status: 'pending' | 'overdue' | 'paid' | 'defaulted';
    paid_at: string | null;
  }>;
}
export interface OwnerPaymentHistory {
  business_count: number;
  paid_pkr: number;
  outstanding_pkr: number;
  active_paid_plans: number;
  businesses: Array<{ business_id: string; business_name: string; plan_code: string; plan_expires_at: string | null }>;
  plan_schedules: OwnerPlanSchedule[];
  receipts: OwnerPaymentReceipt[];
  payment_correction_requests: Array<{
    id: string; receipt_id: string; requested_amount_pkr: number; reason: string;
    evidence_reference: string | null; status: string; admin_response: string | null; created_at: string; reviewed_at: string | null;
  }>;
  profile_change_requests: Array<{
    id: string; current_full_name: string | null; current_phone: string | null;
    requested_full_name: string | null; requested_phone: string | null; reason: string;
    status: string; admin_response: string | null; created_at: string; reviewed_at: string | null;
  }>;
}
export interface AdminOwnerFinancialProfile {
  owner: { id: string; full_name: string | null; phone: string | null; email?: string; role: string; is_active: boolean; created_at: string };
  summary: { business_count: number; paid_pkr: number; outstanding_pkr: number; waived_pkr: number };
  businesses: Array<Record<string, unknown>>;
  assignments: Array<Record<string, unknown>>;
  receipts: Array<Record<string, unknown>>;
  payment_correction_requests: Array<Record<string, unknown>>;
  profile_change_requests: Array<Record<string, unknown>>;
  audit: Array<Record<string, unknown>>;
}

export async function fetchOwnerPaymentHistory(): Promise<OwnerPaymentHistory> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Payment history requires your signed-in Owner account.');
  const { data, error } = await client.rpc('owner_my_payment_history');
  if (error) throw error;
  if (!data) throw new Error('Payment history could not be loaded.');
  return data as OwnerPaymentHistory;
}

export async function submitOwnerPaymentCorrectionRequest(input: {
  receiptId: string; requestedAmountPkr: number; reason: string; evidenceReference?: string;
}): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Payment correction requests require your signed-in Owner account.');
  const { data, error } = await client.rpc('owner_submit_payment_correction_request', {
    p_receipt_id: input.receiptId,
    p_requested_amount_pkr: input.requestedAmountPkr,
    p_reason: input.reason.trim(),
    p_evidence_reference: input.evidenceReference?.trim() || null,
  });
  if (error) throw error;
  return data as string;
}

export async function submitOwnerProfileChangeRequest(input: {
  fullName: string; phone: string; reason: string;
}): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Profile change requests require your signed-in Owner account.');
  const { data, error } = await client.rpc('owner_submit_profile_change_request', {
    p_full_name: input.fullName.trim() || null,
    p_phone: input.phone.trim() || null,
    p_reason: input.reason.trim(),
  });
  if (error) throw error;
  return data as string;
}

export async function fetchAdminOwnerFinancialProfile(ownerId: string): Promise<AdminOwnerFinancialProfile> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Owner financial profiles require the live Super Admin account.');
  const { data, error } = await client.rpc('admin_owner_financial_profile', { p_owner_id: ownerId });
  if (error) throw error;
  if (!data) throw new Error('Owner financial profile could not be loaded.');
  return data as AdminOwnerFinancialProfile;
}

export async function reviewOwnerPaymentCorrectionRequest(requestId: string, decision: 'approve' | 'reject', adminResponse: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Payment correction review requires the live Super Admin account.');
  const { error } = await client.rpc('admin_review_owner_payment_correction', {
    p_request_id: requestId, p_decision: decision, p_admin_response: adminResponse.trim() || null,
  });
  if (error) throw error;
}

export async function reviewOwnerProfileChangeRequest(requestId: string, decision: 'approve' | 'reject', adminResponse: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Owner profile review requires the live Super Admin account.');
  const { error } = await client.rpc('admin_review_owner_profile_change_request', {
    p_request_id: requestId, p_decision: decision, p_admin_response: adminResponse.trim() || null,
  });
  if (error) throw error;
}

export async function correctPlanReceipt(input: { receiptId: string; correctedAmountPkr: number; reason: string }): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Receipt corrections require the live Super Admin account.');
  const { error } = await client.rpc('admin_correct_plan_receipt', {
    p_receipt_id: input.receiptId, p_corrected_amount_pkr: input.correctedAmountPkr, p_reason: input.reason.trim(),
  });
  if (error) throw error;
}

export interface OwnerPresenceSnapshot {
  owner_id: string;
  last_seen_at: string | null;
}

export async function sendOwnerPresenceHeartbeat(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.functions.invoke('owner-presence-heartbeat', { body: {} });
  if (error) throw error;
}

export async function fetchAdminOwnerPresence(): Promise<OwnerPresenceSnapshot[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Owner presence is unavailable without the live Supabase session.');
  const { data, error } = await client.functions.invoke('get-owner-presence', { body: {} });
  if (error) throw error;
  const payload = data as { owners?: Array<{ owner_id?: unknown; last_seen_at?: unknown }> } | null;
  if (!Array.isArray(payload?.owners)) throw new Error('Owner presence response was invalid.');
  return payload.owners.flatMap((row) =>
    typeof row.owner_id === 'string'
      ? [{ owner_id: row.owner_id, last_seen_at: typeof row.last_seen_at === 'string' ? row.last_seen_at : null }]
      : []
  );
}


export async function fetchOwnerStoreSettings(businessId: string): Promise<OwnerStoreSettingsConfig> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Store settings require your signed-in Owner account.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(businessId)) {
    throw new Error('Select a valid business before loading store settings.');
  }
  const [settingsResult, methodsResult, areasResult] = await Promise.all([
    client.from('business_store_settings').select('business_id,cod_enabled,cod_delivery_fee_pkr,cod_minimum_order_pkr').eq('business_id', businessId).maybeSingle(),
    client.from('business_store_payment_methods').select('method,is_enabled,account_title,bank_name,account_number,iban,mobile_number').eq('business_id', businessId),
    client.from('business_store_delivery_areas').select('area_id').eq('business_id', businessId),
  ]);
  if (settingsResult.error) throw settingsResult.error;
  if (methodsResult.error) throw methodsResult.error;
  if (areasResult.error) throw areasResult.error;

  const defaults = createEmptyOwnerStoreSettings(businessId);
  const methodRows = (methodsResult.data ?? []) as Array<Record<string, unknown>>;
  return {
    ...defaults,
    cod_enabled: settingsResult.data?.cod_enabled === true,
    cod_delivery_fee_pkr: Number(settingsResult.data?.cod_delivery_fee_pkr ?? 0),
    cod_minimum_order_pkr: Number(settingsResult.data?.cod_minimum_order_pkr ?? 0),
    delivery_area_ids: ((areasResult.data ?? []) as Array<{ area_id: string }>).map((row) => row.area_id),
    payment_methods: defaults.payment_methods.map((method) => {
      const row = methodRows.find((item) => item.method === method.method);
      return {
        ...method,
        enabled: row?.is_enabled === true,
        account_title: typeof row?.account_title === 'string' ? row.account_title : '',
        bank_name: typeof row?.bank_name === 'string' ? row.bank_name : '',
        account_number: typeof row?.account_number === 'string' ? row.account_number : '',
        iban: typeof row?.iban === 'string' ? row.iban : '',
        mobile_number: typeof row?.mobile_number === 'string' ? row.mobile_number : '',
      };
    }),
  };
}

export async function saveOwnerStoreSettings(settings: OwnerStoreSettingsConfig): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Store settings require your signed-in Owner account.');
  const validationError = validateOwnerStoreSettings(settings);
  if (validationError) throw new Error(validationError);
  const { error } = await client.rpc('owner_save_business_store_settings', {
    p_business_id: settings.business_id,
    p_methods: settings.payment_methods.map((method) => ({
      method: method.method,
      enabled: method.enabled,
      account_title: method.account_title.trim() || null,
      bank_name: method.bank_name.trim() || null,
      account_number: method.account_number.trim() || null,
      iban: method.iban.trim() || null,
      mobile_number: method.mobile_number.trim() || null,
    })),
    p_cod_enabled: settings.cod_enabled,
    p_cod_delivery_fee_pkr: settings.cod_delivery_fee_pkr,
    p_cod_minimum_order_pkr: settings.cod_minimum_order_pkr,
    p_delivery_area_ids: settings.delivery_area_ids,
  });
  if (error) throw error;
}


export interface PublicStorePaymentMethod {
  method: StorePaymentMethodKey;
  account_title: string;
  bank_name: string;
  account_number: string;
  iban: string;
  mobile_number: string;
}
export interface PublicStoreCheckoutOptions {
  home_delivery: boolean;
  areas: AreaRow[];
  payment_methods: PublicStorePaymentMethod[];
  cod_enabled: boolean;
  cod_delivery_fee_pkr: number;
  cod_minimum_order_pkr: number;
  cod_area_ids: string[];
}
export interface GuestStoreOrderPayload {
  business_id: string;
  area_id: string;
  idempotency_key: string;
  guest_access_token: string;
  customer_name: string;
  phone: string;
  delivery_address: string;
  delivery_instructions?: string | null;
  payment_method: StorePaymentMethodKey | 'cod';
  items: Array<{ product_id: string; variant_id: string | null; quantity: number }>;
}
export interface GuestStoreOrderResult {
  order: {
    order_id: string;
    order_number: string;
    items_subtotal_pkr: number;
    delivery_fee_pkr: number;
    total_pkr: number;
    payment_method: string;
    payment_status: string;
    fulfillment_status: string;
    replayed: boolean;
  };
  guest_access_token: string;
}

export async function fetchPublicStoreCheckoutOptions(businessId: string): Promise<PublicStoreCheckoutOptions> {
  const client = getSupabaseClient();
  if (!client || isBrowserOffline()) throw new Error('Checkout details require an active internet connection.');
  const { data: business, error: businessError } = await client.from('businesses')
    .select('city_id,home_delivery').eq('id', businessId).eq('status', 'published').maybeSingle();
  if (businessError) throw businessError;
  if (!business?.city_id) throw new Error('This business is not available for checkout.');

  const [methodsResult, settingsResult, areasResult] = await Promise.all([
    client.from('business_store_payment_methods')
      .select('method,account_title,bank_name,account_number,iban,mobile_number')
      .eq('business_id', businessId).eq('is_enabled', true),
    client.from('business_store_settings')
      .select('cod_enabled,cod_delivery_fee_pkr,cod_minimum_order_pkr')
      .eq('business_id', businessId).eq('cod_enabled', true).maybeSingle(),
    client.from('areas').select('id,city_id,name_en,name_ur,slug,is_active,created_at,updated_at')
      .eq('city_id', business.city_id).eq('is_active', true).order('name_en', { ascending: true }),
  ]);
  if (methodsResult.error) throw methodsResult.error;
  if (settingsResult.error) throw settingsResult.error;
  if (areasResult.error) throw areasResult.error;

  const codEnabled = settingsResult.data?.cod_enabled === true && business.home_delivery === true;
  let codAreaIds: string[] = [];
  if (codEnabled) {
    const { data, error } = await client.from('business_store_delivery_areas')
      .select('area_id').eq('business_id', businessId);
    if (error) throw error;
    codAreaIds = (data ?? []).map((row) => row.area_id);
  }
  const methods = (methodsResult.data ?? []).filter((row) =>
    row.method === 'bank_transfer' || row.method === 'jazzcash' || row.method === 'easypaisa'
  ).map((row) => ({
    method: row.method as StorePaymentMethodKey,
    account_title: row.account_title ?? '',
    bank_name: row.bank_name ?? '',
    account_number: row.account_number ?? '',
    iban: row.iban ?? '',
    mobile_number: row.mobile_number ?? '',
  }));
  return {
    home_delivery: business.home_delivery === true,
    areas: (areasResult.data ?? []) as AreaRow[],
    payment_methods: methods,
    cod_enabled: codEnabled,
    cod_delivery_fee_pkr: Number(settingsResult.data?.cod_delivery_fee_pkr ?? 0),
    cod_minimum_order_pkr: Number(settingsResult.data?.cod_minimum_order_pkr ?? 0),
    cod_area_ids: codAreaIds,
  };
}

export function normalizeGuestStoreDeliveryInstructions(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new Error('Delivery instructions must be text.');
  const normalized = value.trim();
  if (normalized.length > 500) throw new Error('Delivery instructions must not exceed 500 characters.');
  return normalized || null;
}

export async function createGuestStoreOrder(payload: GuestStoreOrderPayload): Promise<GuestStoreOrderResult> {
  const client = getSupabaseClient();
  if (!client || isBrowserOffline()) throw new Error('Internet connection is required to place an order.');
  const deliveryInstructions = normalizeGuestStoreDeliveryInstructions(payload.delivery_instructions);
  const { data, error } = await client.functions.invoke('create-guest-store-order', {
    body: { ...payload, delivery_instructions: deliveryInstructions },
  });
  if (error || !data?.ok || !data?.order || typeof data.guest_access_token !== 'string') {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Order could not be submitted. Please try again.');
  }
  return data as GuestStoreOrderResult;
}

export interface GuestStorePaymentProofUpload {
  evidence_id: string;
  upload_url: string;
  upload_capability: string;
  expires_at: string;
}
export interface GuestStorePaymentProofRetry {
  evidence_id: string;
  already_uploaded: boolean;
  upload_url?: string;
  upload_capability?: string;
  expires_at?: string;
}
export async function createGuestStorePaymentProofUpload(
  orderId: string, guestAccessToken: string, transactionReference: string, sizeBytes: number,
): Promise<GuestStorePaymentProofUpload> {
  const client = getSupabaseClient();
  if (!client || isBrowserOffline()) throw new Error('Internet connection is required to submit payment proof.');
  const { data, error } = await client.functions.invoke('store-payment-proof', {
    body: { action: 'create_upload', order_id: orderId, guest_access_token: guestAccessToken,
      transaction_reference: transactionReference, size_bytes: sizeBytes },
  });
  if (error || !data?.ok || typeof data.evidence_id !== 'string' ||
      typeof data.upload_url !== 'string' || typeof data.upload_capability !== 'string') {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Payment proof upload could not be started.');
  }
  return data as GuestStorePaymentProofUpload;
}
export async function retryGuestStorePaymentProofUpload(
  orderId: string, evidenceId: string, guestAccessToken: string,
): Promise<GuestStorePaymentProofRetry> {
  const client = getSupabaseClient();
  if (!client || isBrowserOffline()) throw new Error('Internet connection is required to retry payment proof.');
  const { data, error } = await client.functions.invoke('store-payment-proof', {
    body: { action: 'retry_upload', order_id: orderId, evidence_id: evidenceId, guest_access_token: guestAccessToken },
  });
  if (error || !data?.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Payment proof upload could not be resumed.');
  return data as GuestStorePaymentProofRetry;
}
export async function confirmGuestStorePaymentProofUpload(
  orderId: string, evidenceId: string, guestAccessToken: string,
): Promise<{ payment_status: 'pending_verification'; replayed: boolean }> {
  const client = getSupabaseClient();
  if (!client || isBrowserOffline()) throw new Error('Internet connection is required to confirm payment proof.');
  const { data, error } = await client.functions.invoke('store-payment-proof', {
    body: { action: 'confirm_upload', order_id: orderId, evidence_id: evidenceId, guest_access_token: guestAccessToken },
  });
  if (error || !data?.ok || data.payment_status !== 'pending_verification') {
    throw new Error(typeof data?.error === 'string' ? data.error : 'Payment proof could not be submitted. Please retry.');
  }
  return data as { payment_status: 'pending_verification'; replayed: boolean };
}
