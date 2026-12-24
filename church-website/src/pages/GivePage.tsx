import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { toTelHref } from '../data/siteStore';
import { useLanguage } from '../context/LanguageContext';
import { useSiteStore } from '../context/SiteStoreContext';

type GiveTab = 'gcash' | 'bank' | 'inperson';

export const GivePage: React.FC = () => {
  const { lang } = useLanguage();
  const { store } = useSiteStore();
  const { maintenance } = store;

  const [tab, setTab] = useState<GiveTab>('gcash');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const el = document.createElement('textarea');
        el.value = value;
        el.style.position = 'fixed';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  return (
    <div className="bg-white pt-20 text-[#101612]">
      {/* Header */}
      <section className="border-b border-[#E2E0D9] bg-[#F5F4F0] py-16 md:py-24">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
            {lang === 'ceb' ? 'Paghatag ug Ikapulo' : 'Generosity & Giving'}
          </p>
          <h1 className="mt-4 font-serif text-5xl leading-[0.98] text-[#111713] sm:text-6xl lg:text-7xl">
            {lang === 'ceb' ? 'Malipayong Paghatag.' : 'Give with a cheerful heart.'}
          </h1>
          <blockquote className="mt-6 max-w-2xl border-l-2 border-[#135E3B] pl-5 font-serif text-2xl italic leading-snug text-[#525D56]">
            {lang === 'ceb'
              ? '“Ang matag-usa kinahanglan mohatag sa kinasing-kasing gayod... kay gihigugma sa Dios ang mga naghatag nga malipayon.” — 2 Mga Taga-Corinto 9:7'
              : '“Every man according as he purposeth in his heart, so let him give; not grudgingly, or of necessity: for God loveth a cheerful giver.” — 2 Corinthians 9:7'}
          </blockquote>
        </div>
      </section>

      {/* Giving Methods */}
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          {/* Treasury Placeholder Notice */}
          <div className="mb-8 border-l-4 border-[#135E3B] bg-[#EEF4EF] p-5 text-sm leading-relaxed text-[#111713]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#135E3B]">
              Treasury Notice
            </p>
            <p className="mt-1">{maintenance.givingNotice}</p>
          </div>

          {/* Sharp Tab Bar */}
          <div className="grid grid-cols-3 border-t border-l border-[#111713]">
            {[
              { id: 'gcash' as const, label: 'GCash / Maya' },
              { id: 'bank' as const, label: 'Bank Transfer' },
              { id: 'inperson' as const, label: 'In Service' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`border-r border-b border-[#111713] px-4 py-4 font-mono text-xs uppercase tracking-[0.14em] transition ${
                  tab === item.id
                    ? 'bg-[#111713] text-white'
                    : 'bg-white text-[#111713] hover:bg-[#F5F4F0]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Panel */}
          <div className="border-x border-b border-[#111713] bg-white p-7 sm:p-10">
            {tab === 'gcash' && (
              <div className="space-y-6">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#135E3B]">
                    E-Wallet · Placeholder Details
                  </p>
                  <h2 className="mt-2 font-serif text-3xl text-[#111713]">GCash &amp; Maya</h2>
                </div>

                <div className="divide-y divide-[#E2E0D9] border border-[#E2E0D9] bg-[#FAF9F6]">
                  <div className="p-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525D56]">
                      Account Name
                    </p>
                    <p className="mt-1 text-base font-semibold text-[#111713]">
                      {maintenance.givingGcashName}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525D56]">
                        Account Number
                      </p>
                      <p className="mt-1 font-mono text-base font-semibold text-[#111713]">
                        {maintenance.givingGcashNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('gcash', maintenance.givingGcashNumber)}
                      className="inline-flex items-center gap-2 border border-[#111713] bg-white px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#111713] hover:bg-[#111713] hover:text-white"
                    >
                      {copiedKey === 'gcash' ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'bank' && (
              <div className="space-y-6">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#135E3B]">
                    Bank Deposit · Placeholder Details
                  </p>
                  <h2 className="mt-2 font-serif text-3xl text-[#111713]">
                    Philippine Bank Transfer
                  </h2>
                </div>

                <div className="grid border-t border-l border-[#E2E0D9] bg-[#FAF9F6] sm:grid-cols-2">
                  <div className="border-r border-b border-[#E2E0D9] p-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525D56]">
                      Bank Name
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#111713]">
                      {maintenance.givingBankName}
                    </p>
                  </div>
                  <div className="border-r border-b border-[#E2E0D9] p-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525D56]">
                      Branch
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#111713]">
                      {maintenance.givingBankBranch}
                    </p>
                  </div>
                  <div className="border-r border-b border-[#E2E0D9] p-5 sm:col-span-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525D56]">
                      Account Name
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#111713]">
                      {maintenance.givingBankAccountName}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4 border-r border-b border-[#E2E0D9] p-5 sm:col-span-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#525D56]">
                        Account Number
                      </p>
                      <p className="mt-1 font-mono text-base font-semibold text-[#111713]">
                        {maintenance.givingBankAccountNumber}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('bank', maintenance.givingBankAccountNumber)}
                      className="inline-flex items-center gap-2 border border-[#111713] bg-white px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#111713] hover:bg-[#111713] hover:text-white"
                    >
                      {copiedKey === 'bank' ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'inperson' && (
              <div className="space-y-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#135E3B]">
                  In-Person Worship
                </p>
                <h2 className="font-serif text-3xl text-[#111713]">
                  Give During Weekly Services
                </h2>
                <p className="max-w-2xl text-sm leading-relaxed text-[#525D56]">
                  Tithes and thanksgiving offerings may be given in person during our Sunday
                  Divine Worship (9:00 AM onwards) or Wednesday Midweek Night Service.
                </p>
                <div className="border border-[#E2E0D9] bg-[#FAF9F6] p-5 text-sm">
                  <p className="font-semibold text-[#111713]">{maintenance.contactAddress}</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <a
                      href={toTelHref(maintenance.contactMobile)}
                      className="inline-flex items-center gap-2 bg-[#111713] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white"
                    >
                      Call {maintenance.contactMobile}
                    </a>
                    <a
                      href={maintenance.facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 border border-[#111713] bg-white px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#111713]"
                    >
                      Message on Facebook <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
