import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ChevronDown, Landmark, Moon, PlusCircle, Search, ShieldCheck, Sun, User, UsersRound } from 'lucide-react';
import { useTheme } from '../../lib/theme';
import { useI18n } from '../../lib/i18n';
import { useAuth } from '../../lib/auth';
import { LanguageMenu } from './LanguageMenu';
import { ImageWithFallback } from '../ui/ImageWithFallback';
import { fetchPublicSiteSettings } from '../../lib/api';
import { DEFAULT_SITE_LOGO_URL } from '../../lib/siteSettings';

export function AppHeader() {
  const { theme, toggleTheme } = useTheme();
  const { lang, urduHints, t } = useI18n();
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [civicMenuOpen, setCivicMenuOpen] = useState(false);
  const [brandLogoUrl, setBrandLogoUrl] = useState(DEFAULT_SITE_LOGO_URL);

  useEffect(() => {
    let active = true;
    void fetchPublicSiteSettings()
      .then((settings) => { if (active) setBrandLogoUrl(settings.site_logo_url || DEFAULT_SITE_LOGO_URL); })
      .catch(() => { if (active) setBrandLogoUrl(DEFAULT_SITE_LOGO_URL); });
    return () => { active = false; };
  }, []);

  const portalLink = user
    ? role === 'owner'
      ? '/owner'
      : '/admin'
    : '/login';

  const navItems = [
    { to: '/', label: t('nav.home', 'Home') },
    { to: '/search', label: t('nav.search', 'Search') },
    { to: '/categories', label: t('nav.categories', 'Categories') },
    { to: '/offers', label: t('nav.offers', 'Offers') },
    { to: '/news', label: 'News' },
    { to: '/government-jobs', label: lang === 'ur' ? 'سرکاری نوکریاں' : 'Gov Jobs' },
    { to: '/sdk-jobs', label: lang === 'ur' ? 'مقامی نوکریاں' : 'SDK Jobs' },
    { to: '/government-schemes', label: lang === 'ur' ? 'سرکاری اسکیمیں' : 'Schemes' },
    { to: '/map', label: t('nav.map', 'Map') },
    { to: '/emergency', label: t('nav.emergency', 'Emergency') },
  ];

  return (
    <header
      data-testid="frozen-app-header"
      className="fixed top-0 inset-x-0 z-40 pt-safe bg-surface/95 backdrop-blur-xl border-b border-outline-variant/30 shadow-xs"
    >
      {/* Stitch Civic Strip */}
      <div className="bg-primary text-on-primary px-4 py-1 flex items-center justify-center gap-2 text-center overflow-hidden">
        <ShieldCheck className="w-3.5 h-3.5 text-primary-fixed shrink-0" />
        {(lang === 'ur' || urduHints) && (
          <span className="font-urdu text-[11px] font-semibold tracking-wide truncate" dir="rtl">
            صادق آباد کا اپنا لوکل ڈائریکٹری پورٹل
          </span>
        )}
        {lang === 'en' && urduHints && <span className="opacity-50 text-[10px]">|</span>}
        {lang === 'en' && (
          <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
            {t('brand.civicStrip', 'Sadiqabad Local Directory')}
          </span>
        )}
      </div>

      {/* Main Nav Row */}
      <div className="max-w-[1440px] mx-auto h-14 sm:h-16 px-3 sm:px-5 xl:px-7 flex items-center justify-between gap-2 min-w-0">
        <Link to="/" className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink">
          <ImageWithFallback src={brandLogoUrl} alt="Hello Sadiqabad" className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-contain shrink-0" fallbackLabel="HS"/>
          <div className="flex flex-col leading-none min-w-0">
            <div
              dir="ltr"
              className="flex items-center gap-1 text-[15px] sm:text-lg font-extrabold tracking-tight truncate"
            >
              <span className="text-primary">Hello</span>
              <span className="text-secondary-container">Sadiqabad</span>
            </div>
            {(lang === 'ur' || urduHints) ? (
              <span className="font-urdu text-[10px] text-on-surface-variant leading-relaxed -mt-0.5 truncate" dir="rtl">
                رحیم یار خان، پنجاب
              </span>
            ) : (
              <span className="text-[10px] text-on-surface-variant font-medium truncate">
                Rahim Yar Khan, Punjab
              </span>
            )}
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden lg:flex items-center gap-0.5" aria-label="Main navigation">
          {navItems.slice(0, 4).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `px-2 py-2 rounded-xl text-xs xl:text-sm font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="relative">
            <button
              type="button"
              aria-expanded={civicMenuOpen}
              aria-haspopup="true"
              onClick={() => setCivicMenuOpen((open) => !open)}
              className="px-2 py-2 rounded-xl text-xs xl:text-sm font-semibold whitespace-nowrap inline-flex items-center gap-1 text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors"
            >
              More <ChevronDown className={`w-3.5 h-3.5 transition-transform ${civicMenuOpen ? 'rotate-180' : ''}`} />
            </button>
            {civicMenuOpen && (
              <div className="absolute end-0 top-full mt-2 w-64 max-h-[70vh] overflow-y-auto rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-2 shadow-xl z-50">
                {navItems.slice(4).map((item) => (
                  <NavLink key={item.to} to={item.to} onClick={() => setCivicMenuOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-low">
                    {item.label}
                  </NavLink>
                ))}
                <div className="my-1 border-t border-outline-variant/30" />
                <NavLink to="/gov" onClick={() => setCivicMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-low">
                  <Landmark className="w-5 h-5 text-primary" />
                  <span><span className="block">{lang === 'ur' ? 'سرکاری خدمات' : 'Gov services'}</span><span className="block text-[11px] font-normal text-on-surface-variant">Jobs, schemes & civic directories</span></span>
                </NavLink>
                <NavLink to="/local-authorities" onClick={() => setCivicMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-low">
                  <Landmark className="w-5 h-5 text-primary" />
                  <span><span className="block">Local Authorities</span><span className="block text-[11px] font-normal text-on-surface-variant">Government offices & public contacts</span></span>
                </NavLink>
                <NavLink to="/authority-profiles" onClick={() => setCivicMenuOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-low">
                  <UsersRound className="w-5 h-5 text-primary" />
                  <span><span className="block">Authority Profiles</span><span className="block text-[11px] font-normal text-on-surface-variant">People, office-holders & representatives</span></span>
                </NavLink>
              </div>
            )}
          </div>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <Link
            to="/add-business"
            className="hidden xl:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl bg-secondary-fixed text-on-secondary-fixed text-xs font-bold hover:brightness-95 transition-all whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t('nav.addBusiness', 'Add Business')}</span>
          </Link>

          <LanguageMenu />

          <button
            type="button"
            aria-label="Quick Search"
            onClick={() => navigate('/search')}
            className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors cursor-pointer shrink-0"
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleTheme}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-primary transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 sm:w-5 sm:h-5" /> : <Moon className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>

          <Link
            to={portalLink}
            aria-label={user ? 'Open Portal' : 'Portal Login'}
            title={user ? 'Open Portal' : 'Portal Login'}
            className="w-9 h-9 sm:w-auto sm:h-10 sm:px-3 rounded-full bg-primary text-on-primary flex items-center justify-center gap-1.5 shadow-sm hover:bg-primary-container transition-colors shrink-0"
          >
            <User className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">
              {user ? (role === 'owner' ? 'Owner' : 'Admin') : 'Portal'}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
