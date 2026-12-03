import {
  fetchActiveAds,
  fetchAllAreas,
  fetchAllCategories,
  fetchAnnouncementsForOffline,
  fetchAuthorityProfiles,
  fetchBusinessProductsForOffline,
  fetchBusinessesForOfflineDownload,
  fetchEmergencyContacts,
  fetchLocalAuthorities,
  fetchPublishedGovernmentJobs,
  fetchPublishedNewsArticles,
  fetchPublishedPagesForOffline,
  fetchPublicBusinessProductImageUrls,
  fetchPublicOwnerProfilesForOffline,
  fetchSiteSettings,
  getPublicOfflineContentVersion,
} from './api';
import { fetchPublishedGovernmentSchemes } from './governmentSchemes';
import { cacheOfflineImages, getOfflineImageDisplayUrl } from './offlineImages';
import {
  beginOfflineDownload,
  finishOfflineDownload,
  getOfflineDownloadController,
  publishOfflineDownloadState,
} from './offlineDownloadState';
import {
  isOfflineDirectorySupported,
  saveOfflineDirectorySnapshot,
  toOfflineArea,
  toOfflineBusiness,
  toOfflineCategory,
  toOfflineEmergencyContact,
  validateOfflineDirectorySnapshot,
  OFFLINE_DIRECTORY_SCHEMA_VERSION,
  type OfflineSnapshotMetadata,
} from './offlineDirectory';

type DownloadLanguage = 'en' | 'ur';
type OfflineDownloadOptions = {
  language?: DownloadLanguage;
  onSaved?: (metadata: OfflineSnapshotMetadata) => void | Promise<void>;
};

function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new DOMException('Download cancelled.', 'AbortError'));
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      reject(new DOMException('Download cancelled.', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

export async function downloadOfflineDirectory(options: OfflineDownloadOptions = {}): Promise<boolean> {
  const isUrdu = options.language === 'ur';
  const setStatus = (status: 'downloading' | 'saving' | 'success' | 'success-with-warnings' | 'error' | 'cancelled') =>
    publishOfflineDownloadState({ status });
  const setProgress = (progress: number) => publishOfflineDownloadState({ progress });
  const setMessage = (message: string) => publishOfflineDownloadState({ message });
  const setEstimatedBytes = (estimatedBytes: number) => publishOfflineDownloadState({ estimatedBytes });

  if (getOfflineDownloadController()) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    setStatus('error');
    setMessage(isUrdu ? 'آف لائن ڈیٹا ڈاؤن لوڈ کرنے کے لیے پہلے انٹرنیٹ سے منسلک ہوں۔' : 'Connect to the internet before downloading the offline directory.');
    return false;
  }
  if (!isOfflineDirectorySupported()) {
    setStatus('error');
    setMessage(isUrdu ? 'یہ براؤزر آف لائن اسٹوریج کو سپورٹ نہیں کرتا۔' : 'This browser does not support the required offline storage.');
    return false;
  }

  const controller = beginOfflineDownload();
  if (!controller) return false;
  const signal = controller.signal;
  setStatus('downloading');
  setProgress(5);
  setEstimatedBytes(0);
  try {
   from 'react';
  import { Download, HardDrive, Wifi, WifiOff, XCircle } from 'lucide-react';
  import { AppShell } from '../components/layout/AppShell';
  import { fetchActiveAds, fetchAllAreas, fetchAllCategories, fetchAnnouncementsForOffline, fetchAuthorityProfiles, fetchBusinessBySlug, fetchBusinessProductsForOffline, fetchBusinessesForOfflineDownload, fetchEmergencyContacts, fetchLocalAuthorities, fetchPublishedGovernmentJobs, fetchPublishedNewsArticles, fetchPublishedPagesForOffline, fetchPublicBusinessProductImageUrls, fetchPublicOwnerProfilesForOffline, fetchSiteSettings, getPublicOfflineContentVersion, searchBusinesses } from '../lib/api';
  import { fetchPublishedGovernmentSchemes } from '../lib/governmentSchemes';
  import { cacheOfflineImages, getOfflineImageDisplayUrl } from '../lib/offlineImages';
  import { beginOfflineDownload, cancelOfflineDownload, finishOfflineDownload, getOfflineDownloadController, getOfflineDownloadState, publishOfflineDownloadState, subscribeOfflineDownloadState } from '../lib/offlineDownloadState';
  import { clearOfflineUpdateAvailable } from '../lib/offlineUpdates';
  import { useI18n } from '../lib/i18n';
  import {
    getOfflineDirectoryMetadata,
    isOfflineDirectorySupported,
    saveOfflineDirectorySnapshot,
    toOfflineArea,
    toOfflineBusiness,
    toOfflineCategory,
    toOfflineEmergencyContact,
    validateOfflineDirectorySnapshot,
    OFFLINE_DIRECTORY_SCHEMA_VERSION,
    type OfflineSnapshotMetadata,
  } from '../lib/offlineDirectory';
  
  type DownloadStatus = 'idle' | 'downloading' | 'saving' | 'success' | 'success-with-warnings' | 'error' | 'cancelled';
  
  type OfflineReadinessReport = {
    serviceWorkerSupported: boolean;
    indexedDbWriteReadPassed: boolean;
    indexedDbAbortRollbackPassed: boolean;
    indexedDbConcurrentTransactionsPassed: boolean;
    activeWorker: boolean;
    waitingWorker: boolean;
    appShellCached: boolean;
    emergencyFallbackCached: boolean;
    manifestAssetCount: number;
    cachedAssetCount: number;
    missingAssets: string[];
    directoryPackageSaved: boolean;
    offlineReadAdaptersPassed: boolean;
    offlineReadCounts?: {
      businesses: number;
      categories: number;
      areas: number;
      emergencyContacts: number;
    };
    error?: string;
    checkedAt: string;
  };
  
  async function runOfflineReadAdapterProbe(): Promise<{
    passed: boolean;
    counts: { businesses: number; categories: number; areas: number; emergencyContacts: number };
  }> {
    const empty = { businesses: 0, categories: 0, areas: 0, emergencyContacts: 0 };
    const originalDescriptor = Object.getOwnPropertyDescriptor(navigator, 'onLine');
    let overrideApplied = false;
  
    try {
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
      overrideApplied = navigator.onLine === false;
      if (!overrideApplied) return { passed: false, counts: empty };
  
      const [searchResult, categories, areas, emergency] = await Promise.all([
        searchBusinesses({}, { page: 1, limit: 1, logSearch: false }),
        fetchAllCategories(),
        fetchAllAreas(),
        fetchEmergencyContacts(),
      ]);
      const firstBusiness = searchResult.items[0];
      const businessDetail = firstBusiness ? await fetchBusinessBySlug(firstBusiness.slug) : null;
      const metadata = await getOfflineDirectoryMetadata();
      const counts = {
        businesses: searchResult.total,
        categories: categories.length,
        areas: areas.length,
        emergencyContacts: emergency.items.length,
      };
  
      return {
        passed: metadata !== null &&
          counts.businesses === metadata.counts.businesses &&
          counts.categories === metadata.counts.categories &&
          counts.areas === metadata.counts.areas &&
          counts.emergencyContacts === metadata.counts.emergency_contacts &&
          (!firstBusiness || businessDetail?.id === firstBusiness.id),
        counts,
      };
    } catch {
      return { passed: false, counts: empty };
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(navigator, 'onLine', originalDescriptor);
      } else if (overrideApplied) {
        delete (navigator as unknown as { onLine?: boolean }).onLine;
      }
    }
  }
  
  async function runNativeIndexedDbProbe(): Promise<{
    writeReadPassed: boolean;
    abortRollbackPassed: boolean;
    concurrentTransactionsPassed: boolean;
  }> {
    if (typeof indexedDB === 'undefined') {
      return { writeReadPassed: false, abortRollbackPassed: false, concurrentTransactionsPassed: false };
    }
  
    const databaseName = 'hs-offline-readiness-probe-' +
      Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    let database: IDBDatabase | null = null;
  
    try {
      database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(databaseName, 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('probe', { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed.'));
        request.onblocked = () => reject(new Error('Temporary IndexedDB probe was blocked.'));
      });
  
      await new Promise<void>((resolve, reject) => {
        const transaction = database!.transaction('probe', 'readwrite');
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB write failed.'));
        transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB write aborted.'));
        transaction.objectStore('probe').put({ id: 'committed', value: 'verified' });
      });
  
      const storedValue = await new Promise<unknown>((resolve, reject) => {
        const transaction = database!.transaction('probe', 'readonly');
        const request = transaction.objectStore('probe').get('committed');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed.'));
      });
      const writeReadPassed = Boolean(
        storedValue && typeof storedValue === 'object' &&
        (storedValue as { value?: unknown }).value === 'verified'
      );
  
      const abortEventObserved = await new Promise<boolean>((resolve) => {
        const transaction = database!.transaction('probe', 'readwrite');
        transaction.onabort = () => resolve(true);
        transaction.onerror = () => undefined;
        transaction.oncomplete = () => resolve(false);
        transaction.objectStore('probe').put({ id: 'aborted', value: 'must-not-persist' });
        transaction.abort();
      });
  
      const abortedValue = await new Promise<unknown>((resolve, reject) => {
        const transaction = database!.transaction('probe', 'readonly');
        const request = transaction.objectStore('probe').get('aborted');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('IndexedDB abort verification failed.'));
      });
  
      const writeConcurrentRecord = (id: string) => new Promise<void>((resolve, reject) => {
        const transaction = database!.transaction('probe', 'readwrite');
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error('Concurrent IndexedDB write failed.'));
        transaction.onabort = () => reject(transaction.error ?? new Error('Concurrent IndexedDB write aborted.'));
        transaction.objectStore('probe').put({ id, value: id });
      });
      await Promise.all([
        writeConcurrentRecord('concurrent-a'),
        writeConcurrentRecord('concurrent-b'),
      ]);
      const concurrentValues = await Promise.all(['concurrent-a', 'concurrent-b'].map((id) =>
        new Promise<unknown>((resolve, reject) => {
          const transaction = database!.transaction('probe', 'readonly');
          const request = transaction.objectStore('probe').get(id);
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error ?? new Error('Concurrent IndexedDB read failed.'));
        })
      ));
      const concurrentTransactionsPassed = concurrentValues.every((value, index) =>
        Boolean(value && typeof value === 'object' && (value as { value?: unknown }).value ===
          (index === 0 ? 'concurrent-a' : 'concurrent-b'))
      );
  
      return {
        writeReadPassed,
        abortRollbackPassed: abortEventObserved && abortedValue === undefined,
        concurrentTransactionsPassed,
      };
    } catch {
      return { writeReadPassed: false, abortRollbackPassed: false, concurrentTransactionsPassed: false };
    } finally {
      database?.close();
      await new Promise<void>((resolve) => {
        const request = indexedDB.deleteDatabase(databaseName);
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
        request.onblocked = () => resolve();
      });
    }
  }
  
  function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '—';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }
  
  function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
    if (signal.aborted) return Promise.reject(new DOMException('Download cancelled.', 'AbortError'));
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        signal.removeEventListener('abort', onAbort);
        reject(new DOMException('Download cancelled.', 'AbortError'));
      };
      signal.addEventListener('abort', onAbort, { once: true });
      promise.then(
        (value) => {
          signal.removeEventListener('abort', onAbort);
          resolve(value);
        },
        (error) => {
          signal.removeEventListener('abort', onAbort);
          reject(error);
        }
      );
    });
  }
  
  export function OfflineData() {
    const { lang } = useI18n();
    const isUrdu = lang === 'ur';
    const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
    const initialDownloadState = getOfflineDownloadState();
    const [status, setStatusLocal] = useState<DownloadStatus>(initialDownloadState.status);
    const [progress, setProgressLocal] = useState(initialDownloadState.progress);
    const [message, setMessageLocal] = useState(initialDownloadState.message);
    const [estimatedBytes, setEstimatedBytesLocal] = useState(initialDownloadState.estimatedBytes);
    const setStatus = (value: DownloadStatus) => { setStatusLocal(value); publishOfflineDownloadState({ status: value }); };
    const setProgress = (value: number) => { setProgressLocal(value); publishOfflineDownloadState({ progress: value }); };
    const setMessage = (value: string) => { setMessageLocal(value); publishOfflineDownloadState({ message: value }); };
    const setEstimatedBytes = (value: number) => { setEstimatedBytesLocal(value); publishOfflineDownloadState({ estimatedBytes: value }); }
    const [storageUsage, setStorageUsage] = useState<{ usage: number; quota: number } | null>(null);
    const [metadata, setMetadata] = useState<OfflineSnapshotMetadata | null>(null);
    const [readiness, setReadiness] = useState<OfflineReadinessReport | null>(null);
    const [checkingReadiness, setCheckingReadiness] = useState(false);
  
    useEffect(() => {
      const unsubscribeDownload = subscribeOfflineDownloadState((value) => {
        setStatusLocal(value.status);
        setProgressLocal(value.progress);
        setMessageLocal(value.message);
        setEstimatedBytesLocal(value.estimatedBytes);
      });
      const onOnline = () => setIsOnline(true);
      const onOffline = () => setIsOnline(false);
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
  
      if (isOfflineDirectorySupported()) {
        getOfflineDirectoryMetadata().then(setMetadata).catch(() => setMetadata(null));
        void refreshStorageEstimate();
      }
  
      return () => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        unsubscribeDownload();
      };
    }, []);
  
    const busy = status === 'downloading' || status === 'saving';
    const supported = isOfflineDirectorySupported();
  
    const refreshStorageEstimate = async () => {
      if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
        setStorageUsage(null);
        return;
      }
      try {
        const estimate = await navigator.storage.estimate();
        if (typeof estimate.usage === 'number' && typeof estimate.quota === 'number' && estimate.quota > 0) {
          setStorageUsage({ usage: estimate.usage, quota: estimate.quota });
        } else {
          setStorageUsage(null);
        }
      } catch {
        setStorageUsage(null);
      }
    };
  
    const runReadinessCheck = async () => {
      setCheckingReadiness(true);
      try {
        if (!('serviceWorker' in navigator) || !('caches' in window)) {
          const idbProbe = await runNativeIndexedDbProbe();
          setReadiness({
            serviceWorkerSupported: false,
            indexedDbWriteReadPassed: idbProbe.writeReadPassed,
            indexedDbAbortRollbackPassed: idbProbe.abortRollbackPassed,
            indexedDbConcurrentTransactionsPassed: idbProbe.concurrentTransactionsPassed,
            activeWorker: false,
            waitingWorker: false,
            appShellCached: false,
            emergencyFallbackCached: false,
            manifestAssetCount: 0,
            cachedAssetCount: 0,
            missingAssets: [],
            directoryPackageSaved: Boolean(await getOfflineDirectoryMetadata().catch(() => null)),
            offlineReadAdaptersPassed: false,
            error: 'This browser does not expose Service Worker and Cache Storage APIs.',
            checkedAt: new Date().toISOString(),
          });
          return;
        }
  
        let registration = await navigator.serviceWorker.getRegistration('/');
        if (!registration) registration = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
  
        const cache = await caches.open('hs-sadiqabad-shell-v4');
        const [appShell, emergencyFallback] = await Promise.all([
          cache.match(new URL('/', window.location.origin).href),
          cache.match(new URL('/offline.html', window.location.origin).href),
        ]);
  
        let manifestResponse = await cache.match(new URL('/offline-precache.json', window.location.origin).href);
        if (!manifestResponse) {
          const networkManifest = await fetch('/offline-precache.json', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
          if (!networkManifest.ok) throw new Error('The app asset manifest is not available in this browser.');
          manifestResponse = networkManifest;
        }
  
        const manifestValue: unknown = await manifestResponse.json();
        const manifestAssets = Array.isArray(manifestValue)
          ? manifestValue.filter((path): path is string =>
              typeof path === 'string' &&
              path.startsWith('/assets/') &&
              /-[A-Za-z0-9_-]{6,}\.(?:js|css)$/.test(path)
            )
          : [];
        const cachedRequests = await cache.keys();
        const cachedPaths = new Set(cachedRequests.map((request) => new URL(request.url).pathname));
        const missingAssets = manifestAssets.filter((path) => !cachedPaths.has(path));
        const savedMetadata = await getOfflineDirectoryMetadata().catch(() => null);
        const idbProbe = await runNativeIndexedDbProbe();
        const offlineReadProbe = savedMetadata
          ? await runOfflineReadAdapterProbe()
          : { passed: false, counts: { businesses: 0, categories: 0, areas: 0, emergencyContacts: 0 } };
  
        setMetadata(savedMetadata);
        setReadiness({
          serviceWorkerSupported: true,
          indexedDbWriteReadPassed: idbProbe.writeReadPassed,
          indexedDbAbortRollbackPassed: idbProbe.abortRollbackPassed,
          indexedDbConcurrentTransactionsPassed: idbProbe.concurrentTransactionsPassed,
          activeWorker: Boolean(registration.active),
          waitingWorker: Boolean(registration.waiting),
          appShellCached: Boolean(appShell),
          emergencyFallbackCached: Boolean(emergencyFallback),
          manifestAssetCount: manifestAssets.length,
          cachedAssetCount: manifestAssets.length - missingAssets.length,
          missingAssets,
          directoryPackageSaved: Boolean(savedMetadata),
          offlineReadAdaptersPassed: offlineReadProbe.passed,
          offlineReadCounts: offlineReadProbe.counts,
          checkedAt: new Date().toISOString(),
        });
      } catch (error) {
        const idbProbe = await runNativeIndexedDbProbe();
        setReadiness({
          serviceWorkerSupported: 'serviceWorker' in navigator && 'caches' in window,
          indexedDbWriteReadPassed: idbProbe.writeReadPassed,
          indexedDbAbortRollbackPassed: idbProbe.abortRollbackPassed,
          indexedDbConcurrentTransactionsPassed: idbProbe.concurrentTransactionsPassed,
          activeWorker: false,
          waitingWorker: false,
          appShellCached: false,
          emergencyFallbackCached: false,
          manifestAssetCount: 0,
          cachedAssetCount: 0,
          missingAssets: [],
          directoryPackageSaved: Boolean(await getOfflineDirectoryMetadata().catch(() => null)),
          offlineReadAdaptersPassed: false,
          error: error instanceof Error ? error.message : 'Offline readiness could not be checked.',
          checkedAt: new Date().toISOString(),
        });
      } finally {
        setCheckingReadiness(false);
      }
    };
  
    const startDownload = async () => {
      if (getOfflineDownloadController()) return false;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setStatus('error');
        setMessage(isUrdu ? 'آف لائن ڈیٹا ڈاؤن لوڈ کرنے کے لیے پہلے انٹرنیٹ سے منسلک ہوں۔' : 'Connect to the internet before downloading the offline directory.');
        return;
      }
      if (!isOfflineDirectorySupported()) {
        setStatus('error');
        setMessage(isUrdu ? 'یہ براؤزر آف لائن اسٹوریج کو سپورٹ نہیں کرتا۔' : 'This browser does not support the required offline storage.');
        return;
      }
  
      const controller = beginOfflineDownload();
      if (!controller) return;
      const signal = controller.signal;
      setStatus('downloading');
      setProgress(5);
      setEstimatedBytes(0);
      try {
        setMessage(isUrdu ? 'عوامی مواد کی تازہ فہرست حاصل کی جا رہی ہے…' : 'Checking the latest public content version…');
        const versionBefore = await raceWithAbort(getPublicOfflineContentVersion(), signal);
        setMessage(isUrdu ? 'عوامی کاروباری ڈائریکٹری حاصل کی جا رہی ہے…' : 'Fetching the published public business directory…');
        const businesses = await raceWithAbort(fetchBusinessesForOfflineDownload(), signal);
        if (!businesses.length) throw new Error('No published business records were returned. The previous offline package was kept.');
        setProgress(38);
  
        setMessage(isUrdu ? 'فعال کیٹیگریز حاصل کی جا رہی ہیں…' : 'Fetching active categories…');
        const categories = await raceWithAbort(fetchAllCategories(), signal);
        if (!categories.length) throw new Error('Active categories could not be verified. The previous offline package was kept.');
        setProgress(52);
  
        setMessage(isUrdu ? 'علاقوں کی فہرست حاصل کی جا رہی ہے…' : 'Fetching active areas…');
        const areas = await raceWithAbort(fetchAllAreas(), signal);
        if (!areas.length) throw new Error('Active areas could not be verified. The previous offline package was kept.');
        setProgress(66);
  
        setMessage(isUrdu ? 'ایمرجنسی نمبرز تازہ کیے جا رہے ہیں…' : 'Refreshing emergency contacts…');
        const emergency = await raceWithAbort(fetchEmergencyContacts(), signal);
        if (emergency.fromCache) throw new Error('Emergency contacts could not be refreshed from the live public source. The previous offline package was kept.');
        if (!emergency.items.length) throw new Error('No active emergency contacts were returned. The previous offline package was kept.');
        setProgress(78);
  
        setMessage(isUrdu ? 'عوامی تصاویر اور بینرز حاصل کیے جا رہے ہیں…' : 'Collecting public images and banners…');
        const [siteSettings, publishedNews, authorityProfiles, activeAds, productImageUrls, announcements, localAuthorities, governmentJobs, governmentSchemes, publicPages, businessProducts, ownerPublicProfiles] = await Promise.all([
          raceWithAbort(fetchSiteSettings(), signal),
          raceWithAbort(fetchPublishedNewsArticles(500), signal),
          raceWithAbort(fetchAuthorityProfiles(), signal),
          raceWithAbort(fetchActiveAds(), signal),
          raceWithAbort(fetchPublicBusinessProductImageUrls(businesses.map((business) => business.id)), signal),
          raceWithAbort(fetchAnnouncementsForOffline(), signal),
          raceWithAbort(fetchLocalAuthorities(), signal),
          raceWithAbort(fetchPublishedGovernmentJobs(), signal),
          raceWithAbort(fetchPublishedGovernmentSchemes(), signal),
          raceWithAbort(fetchPublishedPagesForOffline(), signal),
          raceWithAbort(fetchBusinessProductsForOffline(businesses.map((business) => business.id)), signal),
          raceWithAbort(fetchPublicOwnerProfilesForOffline(), signal),
        ]);
  
        if (signal.aborted) throw new DOMException('Download cancelled.', 'AbortError');
        const versionAfter = await raceWithAbort(getPublicOfflineContentVersion(), signal);
        if (versionBefore !== versionAfter) {
          throw new Error('Public content changed while downloading. Please retry so every section belongs to the same update.');
        }
  
        const publicContent = {
          news_articles: publishedNews.map(({ created_by, updated_by, ...row }) => row),
          announcements: announcements.map(({ created_by, ...row }) => row),
          local_authorities: localAuthorities.map(({ email, ...row }) => ({ ...row, public_email: email })),
          authority_profiles: authorityProfiles.map(({ email, created_by, updated_by, ...row }) => ({
            ...row, contact_email: row.show_contact ? email : null,
          })),
          government_jobs: governmentJobs.map(({ created_by, updated_by, published_by, ...row }) => row),
          government_schemes: governmentSchemes.map(({ created_by, updated_by, published_by, ...row }) => row),
          pages: publicPages.map(({ updated_by, ...row }) => row),
          business_products: businessProducts,
          active_ads: activeAds.map(({ notes, impressions, clicks, created_by, reviewed_by, ...row }) => row),
          owner_public_profiles: ownerPublicProfiles,
        };
  
        const snapshot = {
          schema_version: OFFLINE_DIRECTORY_SCHEMA_VERSION,
          downloaded_at: new Date().toISOString(),
          content_version: versionBefore,
          hero_banner_url: siteSettings.hero_banner_url,
          public_settings: {
            site_name: siteSettings.site_name,
            contact_phone: siteSettings.contact_phone,
            contact_whatsapp: siteSettings.contact_whatsapp,
            public_contact_email: siteSettings.contact_email,
            social_links: siteSettings.social_links,
            default_language: siteSettings.default_language,
            ads_enabled: siteSettings.ads_enabled,
            maintenance_mode: siteSettings.maintenance_mode,
          },
          public_content: publicContent,
          businesses: businesses.map(toOfflineBusiness),
          categories: categories.filter((item) => item.is_active).map(toOfflineCategory),
          areas: areas.filter((item) => item.is_active).map(toOfflineArea),
          emergency_contacts: emergency.items.map(toOfflineEmergencyContact),
          directory_image_urls: siteSettings.directory_image_urls,
        };
  
        if (!validateOfflineDirectorySnapshot(snapshot)) {
          throw new Error('The downloaded public data did not pass validation. The previous offline package was kept.');
        }
  
        const directoryImages = siteSettings.directory_image_urls;
        const manifestResponse = await raceWithAbort(fetch('/offline-precache.json', { cache: 'no-store', signal: AbortSignal.timeout(8000) }), signal);
        if (!manifestResponse.ok) throw new Error('The public image manifest could not be verified. The previous offline package was kept.');
        const manifestValue: unknown = await raceWithAbort(manifestResponse.json(), signal);
        const staticImagePaths = Array.isArray(manifestValue)
          ? manifestValue.filter((path): path is string =>
              typeof path === 'string' && path.startsWith('/') &&
              /\.(?:avif|gif|jpe?g|png|svg|webp|ico)$/i.test(path)
            )
          : [];
        const publicImageUrls = [
          ...staticImagePaths,
          '/assets/hero-sadiqabad.svg',
          '/favicon.png',
          '/icons/groceries.svg',
          '/icons/healthcare.svg',
          '/icons/icon-192.png',
          '/icons/icon-512.png',
          '/icons/pharmacy.svg',
          '/icons/restaurant.svg',
          '/site-logo.png',
          ...businesses.flatMap((business) => [business.logo_url, business.cover_url, ...(business.gallery_urls ?? []), ...(business.active_offers ?? []).map((offer) => offer.image_url)]),
          ...productImageUrls,
          ...businessProducts.map((product) => product.image_url),
          siteSettings.hero_banner_url,
          ...Object.values(directoryImages).flatMap((items) => Object.values(items ?? {})),
          // Pre-cache same-origin proxy URLs for category and helpline cards.
          // Service Workers cannot intercept direct cross-origin Supabase image requests.
          ...[...Object.values(directoryImages.categories), ...Object.values(directoryImages.helplines)]
            .map((url) => getOfflineImageDisplayUrl(url, window.location.origin)),
          ...publishedNews.flatMap((article) => [
            article.cover_image_url,
            ...(article.image_urls ?? []),
            ...[article.content_en, article.content_ur].flatMap((content) =>
              [...(content ?? '').matchAll(/!\[[^\]]*\]\((https:\/\/[^)]+)\)/g)].map((match) => match[1])
            ),
          ]),
          ...authorityProfiles.map((profile) => profile.photo_url),
          ...ownerPublicProfiles.map((profile) => typeof profile.photo_url === 'string' ? profile.photo_url : null),
          ...governmentJobs.map((job) => job.image_url),
          ...governmentSchemes.map((scheme) => scheme.image_url),
          ...publicPages.flatMap((page) => {
            const markdown = [page.body_md_en, page.body_md_ur].join('\n');
            return [...markdown.matchAll(/!\[[^\]]*\]\((https:\/\/[^)]+)\)/g)].map((match) => match[1]);
          }),
          ...activeAds.map((ad) => ad.image_url),
        ].filter((url): url is string => typeof url === 'string' && url.trim().length > 0);
        const imageResult = await cacheOfflineImages(publicImageUrls, signal, (completed, total) => {
          if (total > 0) setProgress(78 + Math.round((completed / total) * 10));
        });
        const bytes = new Blob([JSON.stringify(snapshot)]).size + imageResult.bytes;
        setEstimatedBytes(bytes);
        setProgress(90);
        setMessage(isUrdu ? 'ڈیٹا اور تصاویر کی تصدیق مکمل؛ محفوظ کیا جا رہا ہے…' : 'Directory and public images verified. Saving the offline package…');
        setStatus('saving');
  
        if (signal.aborted) throw new DOMException('Download cancelled.', 'AbortError');
        const saved = await saveOfflineDirectorySnapshot(snapshot);
        await options.onSaved?.(saved);
        clearOfflineUpdateAvailable();
        await refreshStorageEstimate();
        setProgress(100);
        const cachedImageCount = imageResult.downloaded + imageResult.alreadyCached;
        const hasImageWarnings = imageResult.skipped > 0;
        setStatus(hasImageWarnings ? 'success-with-warnings' : 'success');
        setMessage(isUrdu
          ? hasImageWarnings
            ? `آف لائن ڈائریکٹری محفوظ ہو گئی۔ ${cachedImageCount} تصاویر محفوظ ہوئیں؛ ${imageResult.skipped} تصاویر دستیاب یا قابلِ کیش نہیں تھیں۔ ڈائریکٹری، تلاش، کیٹیگریز اور عوامی مواد آف لائن دستیاب رہیں گے؛ غیر محفوظ تصاویر انٹرنیٹ کے بغیر نظر نہیں آئیں گی۔`
            : `آف لائن ڈائریکٹری محفوظ ہو گئی۔ تمام ${cachedImageCount} عوامی تصاویر دستیاب ہیں۔`
          : hasImageWarnings
            ? `Offline directory saved with an image warning. ${cachedImageCount} images are cached; ${imageResult.skipped} were unavailable or unsupported. Your public directory, search, categories and public content are saved; missing images may not appear offline.`
            : `Offline directory saved. All ${cachedImageCount} public images are cached.`);
        return true;
      } catch (error) {
        if (signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
          setStatus('cancelled');
          setMessage(isUrdu ? 'ڈاؤن لوڈ منسوخ ہو گیا؛ پچھلا محفوظ ڈیٹا برقرار ہے۔' : 'Download cancelled. Your previous saved offline data was kept.');
        } else {
          setStatus('error');
          setMessage(error instanceof Error ? error.message : 'The offline directory could not be downloaded. Your previous saved data was kept.');
        }
        return false;
      } finally {
        finishOfflineDownload();
      }
  } finally {
    finishOfflineDownload();
  }
}
