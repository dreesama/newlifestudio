import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { CHURCH_CONFIG } from '../../data/churchConfig';
import { toTelHref } from '../../data/siteStore';
import { useSiteStore } from '../../context/SiteStoreContext';

export const MaintenanceOverlay: React.FC = () => {
  const { store } = useSiteStore();
  const { maintenance } = store;

  return (
    <div className="flex min-h-screen flex-col justify-between bg-white text-[#111713]">
      <header className="border-b border-[#E2E0D9] px-6 py-5 sm:px-12">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={CHURCH_CONFIG.logo} alt="New Life Church Logo" className="h-9 w-9 object-contain" />
            <span className="font-serif text-xl text-[#111713]">New Life Church of Jesus Christ</span>
          </div>
          <Link
            to="/admin"
            className="border border-[#E2E0D9] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56] transition hover:border-[#111713] hover:text-[#111713]"
          >
            Staff Admin
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-16 sm:px-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
            Maintenance Mode Active
          </p>
          <h1 className="mt-4 font-serif text-5xl leading-[1.02] text-[#111713] sm:text-6xl">
            {maintenance.maintenanceTitle}
          </h1>
          <p className="mt-5 text-base leading-relaxed text-[#525D56]">
            {maintenance.maintenanceMessage}
          </p>

          <div className="mt-8 border-t border-[#E2E0D9] pt-6">
            <div className="grid gap-4 sm:grid-cols-2">
              {maintenance.services.map((svc) => (
                <div key={svc.id} className="border border-[#E2E0D9] bg-[#F5F4F0] p-4">
                  <p className="text-sm font-semibold text-[#111713]">{svc.title}</p>
                  <p className="mt-1 font-mono text-xs text-[#135E3B]">
                    {svc.day} · {svc.time}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={maintenance.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#135E3B] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white"
            >
              Facebook Page <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href={toTelHref(maintenance.contactMobile)}
              className="inline-flex items-center gap-2 border border-[#111713] px-6 py-3.5 font-mono text-xs uppercase tracking-[0.14em] text-[#111713]"
            >
              Call {maintenance.contactMobile}
            </a>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="photo-frame aspect-[4/3] w-full border border-[#E2E0D9]">
            <img
              src="/assets/church/church-exterior.jpg"
              alt="New Life Church building"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-[#E2E0D9] px-6 py-5 text-center font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
        {maintenance.contactAddress}
      </footer>
    </div>
  );
};
