import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { CHURCH_CONFIG } from '../../data/churchConfig';
import { useLanguage } from '../../context/LanguageContext';
import { useSiteStore } from '../../context/SiteStoreContext';

const NAV_ITEMS = [
  { to: '/about', label: { en: 'About', ceb: 'Mahitungod' } },
  { to: '/connect', label: { en: 'Ministries', ceb: 'Ministeryo' } },
  { to: '/watch', label: { en: 'Watch', ceb: 'Tan-awa' } },
  { to: '/give', label: { en: 'Give', ceb: 'Paghatag' } },
  { to: '/prayer', label: { en: 'Prayer', ceb: 'Pag-ampo' } },
];

// Pages that open with a full-bleed photographic hero where header sits transparently over imagery
const FULL_BLEED_HERO_ROUTES = new Set(['/', '/about']);

export const Navbar: React.FC = () => {
  const { lang, toggleLang, t } = useLanguage();
  const { store } = useSiteStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { maintenance } = store;

  const hasPhotoHero = FULL_BLEED_HERO_ROUTES.has(location.pathname.replace(/\/+$/, '') || '/');
  const isTransparent = hasPhotoHero && !scrolled && !mobileOpen;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          isTransparent
            ? 'bg-transparent text-white'
            : 'border-b border-[#E3E1DA] bg-white/95 text-[#101612] backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-14">
          {/* Modern Minimal Brand Lockup */}
          <Link to="/" className="group flex min-w-0 items-center gap-3">
            <img
              src={CHURCH_CONFIG.logo}
              alt="New Life Church of Jesus Christ Emblem"
              className="h-9 w-9 shrink-0 object-contain transition-transform duration-300 group-hover:scale-105"
            />
            <div className="min-w-0 leading-none">
              <span
                className={`block font-display text-[21px] font-extrabold tracking-[-0.04em] ${
                  isTransparent ? 'text-white' : 'text-[#101612]'
                }`}
              >
                newlife
              </span>
              <span
                className={`mt-0.5 block text-[9.5px] font-semibold uppercase tracking-[0.22em] ${
                  isTransparent ? 'text-white/75' : 'text-[#525E57]'
                }`}
              >
                Philippines
              </span>
            </div>
          </Link>

          {/* Effortless Centered Desktop Navigation */}
          <nav className="hidden items-center gap-9 lg:flex" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `nav-underline text-[13px] font-semibold tracking-[0.02em] transition-opacity ${
                    isTransparent
                      ? isActive
                        ? 'text-white opacity-100'
                        : 'text-white/85 hover:text-white'
                      : isActive
                        ? 'text-[#135E3B]'
                        : 'text-[#525E57] hover:text-[#101612]'
                  }`
                }
                end={false}
              >
                {({ isActive }) => (
                  <span data-active={isActive ? 'true' : 'false'}>{t(item.label)}</span>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Clean Right Actions (Zero Clunky Boxes) */}
          <div className="flex shrink-0 items-center gap-5">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Switch language between English and Cebuano"
              className={`text-[11px] font-bold uppercase tracking-[0.18em] transition ${
                isTransparent
                  ? 'text-white/80 hover:text-white'
                  : 'text-[#525E57] hover:text-[#101612]'
              }`}
            >
              {lang === 'en' ? 'CEB' : 'EN'}
            </button>

            <Link
              to="/visit"
              className={`hidden items-center gap-2 px-5 py-2.5 text-[12px] font-bold uppercase tracking-[0.12em] transition sm:inline-flex ${
                isTransparent
                  ? 'bg-white text-[#101612] hover:bg-[#60BC67] hover:text-white'
                  : 'bg-[#135E3B] text-white hover:bg-[#0D472C]'
              }`}
            >
              {lang === 'ceb' ? 'Bisita Kanamo' : 'Plan a Visit'}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className={`inline-flex h-10 w-10 items-center justify-center transition lg:hidden ${
                isTransparent ? 'text-white' : 'text-[#101612]'
              }`}
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Modern Mobile Menu */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-between bg-white px-6 pb-24 pt-28 text-[#101612] lg:hidden">
          <nav className="flex flex-col border-t border-[#E3E1DA]" aria-label="Mobile navigation">
            <Link
              to="/"
              className="flex items-baseline justify-between border-b border-[#E3E1DA] py-4 font-display text-3xl font-bold tracking-[-0.03em]"
            >
              <span>{lang === 'ceb' ? 'Sinugdanan' : 'Home'}</span>
              <span className="text-xs font-semibold text-[#525E57]">00</span>
            </Link>
            {NAV_ITEMS.map((item, idx) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-baseline justify-between border-b border-[#E3E1DA] py-4 font-display text-3xl font-bold tracking-[-0.03em]"
              >
                <span>{t(item.label)}</span>
                <span className="text-xs font-semibold text-[#525E57]">0{idx + 1}</span>
              </Link>
            ))}
            <Link
              to="/visit"
              className="mt-6 flex items-center justify-center gap-2 bg-[#135E3B] px-6 py-4 text-xs font-bold uppercase tracking-[0.16em] text-white"
            >
              {lang === 'ceb' ? 'Planoha ang Pagbisita' : 'Plan a Visit'}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </nav>

          <div className="border-t border-[#E3E1DA] pt-4 text-xs text-[#525E57]">
            <p className="font-semibold text-[#101612]">{maintenance.contactAddress}</p>
            <p className="mt-1">{maintenance.contactMobile} · Sunday 9:00 AM Onwards</p>
          </div>
        </div>
      )}
    </>
  );
};
