import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { CHURCH_CONFIG } from '../../data/churchConfig';
import { toTelHref } from '../../data/siteStore';
import { useLanguage } from '../../context/LanguageContext';
import { useSiteStore } from '../../context/SiteStoreContext';

export const Footer: React.FC = () => {
  const { lang } = useLanguage();
  const { store } = useSiteStore();
  const { maintenance } = store;

  return (
    <footer className="border-t border-[#E3E1DA] bg-[#F4F3EE] pb-20 pt-18 text-[#101612] lg:pb-12">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
        <div className="grid gap-12 border-b border-[#E3E1DA] pb-14 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-5">
            <Link to="/" className="inline-flex items-center gap-3.5">
              <img
                src={CHURCH_CONFIG.logo}
                alt="New Life Church Emblem"
                className="h-11 w-11 object-contain"
              />
              <div className="leading-none">
                <p className="font-display text-2xl font-extrabold tracking-[-0.04em] text-[#101612]">
                  newlifechurch
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#135E3B]">
                  Of Jesus Christ · Philippines
                </p>
              </div>
            </Link>

            <p className="mt-6 max-w-sm text-sm leading-relaxed text-[#525E57]">
              {lang === 'ceb'
                ? 'Usa ka mainiton nga pamilya sa pagtuo diha kang Jesu-Kristo—nagadayeg sa Dios, nagatubo sa Kasulatan, ug nag-abiabi sa matag henerasyon.'
                : 'A welcoming church family centered on Jesus Christ—gathered in worship, grounded in Scripture, and open to every generation.'}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={maintenance.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#101612] px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-[#135E3B]"
              >
                Facebook · @nlcjcp.org
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <a
                href={toTelHref(maintenance.contactMobile)}
                className="inline-flex items-center gap-2 border border-[#101612]/20 bg-white px-5 py-3 text-xs font-bold tracking-[0.06em] text-[#101612] transition hover:border-[#101612]"
              >
                {maintenance.contactMobile}
              </a>
            </div>
          </div>

          {/* Sitemap Columns */}
          <div className="grid grid-cols-2 gap-8 lg:col-span-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#135E3B]">
                {lang === 'ceb' ? 'Simbahan' : 'Explore'}
              </p>
              <ul className="mt-4 space-y-3 text-sm font-medium text-[#525E57]">
                <li>
                  <Link to="/about" className="nav-underline hover:text-[#101612]">
                    {lang === 'ceb' ? 'Mahitungod Kanamo' : 'About & Pastors'}
                  </Link>
                </li>
                <li>
                  <Link to="/visit" className="nav-underline hover:text-[#101612]">
                    {lang === 'ceb' ? 'Planoha ang Pagbisita' : 'Plan a Visit'}
                  </Link>
                </li>
                <li>
                  <Link to="/connect" className="nav-underline hover:text-[#101612]">
                    {lang === 'ceb' ? 'Mga Ministeryo' : 'Ministries'}
                  </Link>
                </li>
                <li>
                  <Link to="/watch" className="nav-underline hover:text-[#101612]">
                    {lang === 'ceb' ? 'Tan-awa Live' : 'Watch Live'}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#135E3B]">
                {lang === 'ceb' ? 'Lihok' : 'Connect'}
              </p>
              <ul className="mt-4 space-y-3 text-sm font-medium text-[#525E57]">
                <li>
                  <Link to="/give" className="nav-underline hover:text-[#101612]">
                    {lang === 'ceb' ? 'Paghatag' : 'Give'}
                  </Link>
                </li>
                <li>
                  <Link to="/prayer" className="nav-underline hover:text-[#101612]">
                    {lang === 'ceb' ? 'Pag-ampo' : 'Prayer Requests'}
                  </Link>
                </li>
                <li>
                  <a
                    href={CHURCH_CONFIG.location.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nav-underline hover:text-[#101612]"
                  >
                    {lang === 'ceb' ? 'Direksyon sa Mapa' : 'Get Directions'}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Weekly Services & Address */}
          <div className="lg:col-span-4">
            <div className="border-t-2 border-[#135E3B] bg-white p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#135E3B]">
                {lang === 'ceb' ? 'Iskedyul ug Lokasyon' : 'Weekly Gatherings'}
              </p>
              <div className="mt-4 divide-y divide-[#E3E1DA]">
                {maintenance.services.map((svc) => (
                  <div key={svc.id} className="py-3 first:pt-0">
                    <p className="text-sm font-bold text-[#101612]">{svc.title}</p>
                    <p className="mt-0.5 text-xs font-medium text-[#525E57]">
                      {svc.day} · {svc.time}
                    </p>
                  </div>
                ))}
                <div className="pt-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#525E57]">
                    Location
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#101612]">
                    {maintenance.contactAddress}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Baseline (with discreet Staff Portal link) */}
        <div className="mt-8 flex flex-col items-start justify-between gap-3 text-xs font-medium text-[#525E57] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} New Life Church of Jesus Christ Philippines · {CHURCH_CONFIG.hashtag}</p>
          <div className="flex items-center gap-6">
            <span>You belong here.</span>
            <Link
              to="/admin"
              className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#525E57]/75 transition hover:text-[#101612]"
            >
              Staff Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
