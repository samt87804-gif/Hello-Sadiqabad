export type PublicDataScope = 'directory' | 'content' | 'jobs' | 'civic' | 'profiles' | 'settings';

export const PUBLIC_DATA_TABLE_SCOPES = {
  businesses: 'directory',
  categories: 'directory',
  areas: 'directory',
  plans: 'directory',
  offers: 'directory',
  reviews: 'directory',
  business_products: 'directory',
  ads: 'content',
  announcements: 'content',
  news_articles: 'content',
  pages: 'content',
  site_settings: 'settings',
  government_jobs: 'jobs',
  government_schemes: 'jobs',
  sdk_jobs: 'jobs',
  local_authorities: 'civic',
  authority_profiles: 'civic',
  emergency_contacts: 'civic',
  owner_public_profiles: 'profiles',
  owner_public_profile_businesses: 'profiles',
} as const satisfies Record<string, PublicDataScope>;

export type PublicDataTable = keyof typeof PUBLIC_DATA_TABLE_SCOPES;

export interface RealtimeDataChangeDetail {
  table: string;
  operation: string;
  scope: string;
  source: 'broadcast' | 'postgres' | 'lifecycle';
}

export const PORTAL_REALTIME_TABLES = [
  'ads',
  'announcements',
  'areas',
  'authority_profiles',
  'business_field_reviews',
  'business_image_change_requests',
  'business_media_assets',
  'business_notes',
  'business_products',
  'businesses',
  'categories',
  'chatbot_knowledge_sync_runs',
  'daily_business_stats',
  'emergency_contacts',
  'government_jobs',
  'government_scheme_reports',
  'government_scheme_revisions',
  'government_schemes',
  'import_batches',
  'inquiries',
  'leads',
  'local_authorities',
  'news_articles',
  'notifications',
  'offers',
  'owner_password_change_requests',
  'owner_public_profile_businesses',
  'owner_registration_requests',
  'pages',
  'plans',
  'profiles',
  'reviews',
  'sdk_job_admin_notes',
  'sdk_job_status_history',
  'sdk_jobs',
  'site_settings',
  'staff_members',
] as const;

export const ADMIN_PORTAL_REALTIME_TABLES = PORTAL_REALTIME_TABLES;

export const OWNER_PORTAL_REALTIME_TABLES = [
  'businesses',
  'business_products',
  'offers',
  'reviews',
  'inquiries',
  'notifications',
  'business_image_change_requests',
  'business_media_assets',
  'owner_password_change_requests',
  'owner_public_profile_businesses',
  'profiles',
  'daily_business_stats',
  'sdk_jobs',
] as const;

const DIRECTORY_DATA_TABLES = new Set<string>([
  'businesses',
  'categories',
  'areas',
  'plans',
  'offers',
  'reviews',
  'business_products',
]);

export function isDirectoryDataTable(table: string): boolean {
  return DIRECTORY_DATA_TABLES.has(table);
}

export function parsePublicDataChange(payload: unknown): Omit<RealtimeDataChangeDetail, 'source'> | null {
  if (!payload || typeof payload !== 'object') return null;
  const candidate = payload as Record<string, unknown>;
  const nested = candidate.payload && typeof candidate.payload === 'object'
    ? candidate.payload as Record<string, unknown>
    : candidate;
  const table = nested.table;
  if (typeof table !== 'string' || !Object.prototype.hasOwnProperty.call(PUBLIC_DATA_TABLE_SCOPES, table)) return null;
  const scope = PUBLIC_DATA_TABLE_SCOPES[table as PublicDataTable];
  const operation = typeof nested.operation === 'string' ? nested.operation : 'UPDATE';
  if (!['INSERT', 'UPDATE', 'DELETE'].includes(operation)) return null;
  return { table, operation, scope };
}

export function getOwnerRealtimeFilter(table: string, userId: string): string | null {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  if (table === 'businesses') return 'owner_id=eq.' + userId;
  if (table === 'profiles') return 'id=eq.' + userId;
  if (table === 'notifications') return 'user_id=eq.' + userId;
  if (table === 'owner_password_change_requests') return 'user_id=eq.' + userId;
  if (table === 'owner_public_profile_businesses') return 'owner_id=eq.' + userId;
  return null;
}
