import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, RefreshCw, WifiOff, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useOnlineStatus } from '../../lib/hooks';
import { useI18n } from '../../lib/i18n';
import { AppHeader } from './AppHeader';
import { AnnouncementBar } from './AnnouncementBar';
import { AppBottomNav } from './AppBottomNav';
import { AppFooter } from './AppFooter';
import { PopupAdModal } from '../directory/AdBanner';
import { DemoModeNotice } from '../ui/DemoModeNotice';
import { ChatbotWidget } from './ChatbotWidget';
import { GlobalWhatsAppButton } from './GlobalWhatsAppButton';
import { refreshOfflinePackageIfStale } from '../../lib/offlineUpdates';
import { cancelOfflineDownload, getOfflineDownloadState, subscribeOfflineDownloadState, type OfflineDownloadState } from '../../lib/offlineDownloadState';


function BackgroundOfflineDownloadIndicator() {
  const [download, setDownload] = useState<OfflineDownloadState>(() => getOfflineDownloadState());
  useEffect(() => subscribeOfflineDownloadState(setDownload), []);
  if (download.status !== 'downloading' && download.status !== 'saving') return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 md:bottom-5 end-4 z-[70] w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-2xl"
    >
      <div className="flex items-center gap-2">
        <Download className="h-4 w-4 shrink-0 text-primary" />
        <p className="min-w-0 flex-1 truncate text-xs font-bold text-on-surface">
          {download.status === 'saving' ? 'Saving offline directory…' : 'Downloading offline directory…'}
        </p>
        <span className="text-xs font-bold tabular-nums text-primary">{download.progress}%</span>
        <button type="button" onClick={cancelOfflineDownload} aria-label="Cancel offline download" className="rounded-lg p-1 text-on-surface-variant hover:bg-surface-container">
          <XCircle className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-container">
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: download.progress + '%' }} />
      </div>
      {download.message && <p className="mt-2 text-[11px] leading-4 text-on-surface-variant">{download.message}</p>}
    </div>
  );
}

export function PwaUpdateToast() {
  const [hasUpdate, setHasUpdate] = useState(false);

  useEffect(() => {
    const onUpdate = () => setHasUpdate(true);
    window.addEventListener('hs-sw-update', onUpdate);
    return () => window.removeEventListener('hs-sw-update', onUpdate);
  }, []);

  if (!hasUpdate) return null;

  return (
    <div className="fixed top-20 end-4 z-50 bg-inverse-surface text-inverse-on-surface px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-semibold">
      <span>Directory update available</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="px-3 py-1.5 rounded-lg bg-primary text-on-primary inline-flex items-center gap-1 cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" /> Refresh
      </button>
    </div>
  );
}

export function AppShell({
  children,
  hideFooter = false,
  hideBottomNav = false,
  hideHeader = false,
}: {
  children: React.ReactNode;
  hideFooter?: boolean;
  hideBottomNav?: boolean;
  hideHeader?: boolean;
}) {
  const location = useLocation();
  const isOnline = useOnlineStatus();
  const { t, lang } = useI18n();
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  useEffect(() => {
    let active = true;
    import('../../lib/api').then(({ fetchPublicSiteSettings }) =>
      fetchPublicSiteSettings()
        .then((s) => {
          if (active) setMaintenanceMode(Boolean(s.maintenance_mode));
        })
        .catch(() => undefined)
    );
    return () => {
      active = false;
    };
  }, []);

  const showFooter = !hideFooter;
  const showBottomNav = !hideBottomNav;
  const isAdminPath = location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const isOwnerPortalPath = location.pathname === '/owner' || location.pathname.startsWith('/owner/');
  useEffect(() => {
    if (isAdminPath || isOwnerPortalPath) return;
    const check = (force = false) => {
      void refreshOfflinePackageIfStale(lang === 'ur' ? 'ur' : 'en', force);
    };
    const onOnline = () => check(true);
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    check();
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => check(), 5 * 60 * 1000);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [isAdminPath, isOwnerPortalPath, lang]);

  const showGlobalWhatsApp = !isAdminPath && !['/login', '/owner-register', '/forgot-password', '/reset-password', '/change-password'].includes(location.pathname);
  const showChatbot = !hideHeader && !isAdminPath && !isOwnerPortalPath &&
    !['/login', '/owner-register', '/forgot-password', '/reset-password', '/change-password'].includes(location.pathname);

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface overflow-x-clip">
      {!hideHeader && <AppHeader />}

      {/* Clearance for fixed AppHeader (~92px mobile / ~100px desktop) and frozen footer / bottom nav */}
      {!hideHeader && <div className="pt-[93px] sm:pt-[102px]">
        <DemoModeNotice />
        <AnnouncementBar />

        {maintenanceMode && (
          <div className="bg-secondary-fixed text-on-secondary-fixed px-4 py-2 text-xs font-semibold border-b border-secondary/30">
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
              <span>
                Scheduled Directory Maintenance Active — Public lookup &amp; 24/7 emergency helplines remain open.
              </span>
              <Link to="/emergency" className="underline font-bold shrink-0">
                1122 / 15
              </Link>
            </div>
          </div>
        )}

        {!isOnline && (
          <div className="bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100 px-4 py-2 text-xs font-semibold border-b border-amber-300/60">
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0" />
                {t('offline.banner', 'You are offline. Emergency numbers remain available.')}
              </span>
              <Link to="/emergency" className="underline font-bold shrink-0">
                Open Emergency
              </Link>
            </div>
          </div>
        )}
      </div>}

      <main
        className={`flex-1 w-full min-w-0 ${
          showBottomNav && showFooter
            ? 'pb-28 md:pb-16'
            : showBottomNav
            ? 'pb-20 md:pb-8'
            : showFooter
            ? 'pb-14 md:pb-16'
            : 'pb-8'
        }`}
      >
        <div key={location.pathname} className="hs-page-enter">
          {children}
        </div>
      </main>

      {showFooter && <AppFooter withBottomNavOffset={showBottomNav} />}
      {showBottomNav && <AppBottomNav />}
      <BackgroundOfflineDownloadIndicator />
      <PwaUpdateToast />
      {!hideHeader && <PopupAdModal />}
      {showChatbot && <ChatbotWidget />}
      {showGlobalWhatsApp && <GlobalWhatsAppButton />}
    </div>
  );
}
