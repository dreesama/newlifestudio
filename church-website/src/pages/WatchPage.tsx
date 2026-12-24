import React from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { CHURCH_CONFIG } from '../data/churchConfig';
import { useLanguage } from '../context/LanguageContext';
import { useSiteStore } from '../context/SiteStoreContext';
import { EditorialPhotoSlot } from '../components/ui/EditorialPhotoSlot';
import { Reveal } from '../components/ui/Reveal';
import { ScriptureBanner } from '../components/ui/ScriptureBanner';

export const WatchPage: React.FC = () => {
  const { lang, t } = useLanguage();
  const { store } = useSiteStore();
  const { maintenance } = store;

  return (
    <div className="bg-white pt-20 text-[#101612]">
      {/* Header & Livestream Split */}
      <section className="border-b border-[#E2E0D9] bg-[#F5F4F0] py-16 md:py-24">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
            {lang === 'ceb' ? 'Tan-awa Live' : 'Watch & Listen'} · {CHURCH_CONFIG.hashtag}
          </p>
          <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[0.98] text-[#111713] sm:text-6xl lg:text-7xl">
            {lang === 'ceb'
              ? 'Pagsimba ug Pulong sa Dios bisan asa ka.'
              : 'Worship with us from wherever you are.'}
          </h1>

          <div className="mt-12 grid border border-[#111713] bg-white lg:grid-cols-12">
            <div className="relative lg:col-span-7">
              <EditorialPhotoSlot
                slotId="worshipPulpit"
                aspectClass="h-full min-h-[300px]"
                imgClassName="object-cover object-top"
                className="h-full"
              />
              <a
                href={maintenance.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Watch livestream on Facebook"
                className="absolute bottom-5 left-5 inline-flex items-center gap-2.5 bg-white px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#111713] border border-[#111713] transition hover:bg-[#135E3B] hover:border-[#135E3B] hover:text-white"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Facebook Live
              </a>
            </div>

            <div className="flex flex-col justify-between border-t border-[#111713] p-8 sm:p-10 lg:col-span-5 lg:border-t-0 lg:border-l">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#135E3B]">
                  Official Broadcast Channel
                </p>
                <h2 className="mt-3 font-serif text-4xl text-[#111713]">
                  New Life Church Philippines Live
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#525D56]">
                  {lang === 'ceb'
                    ? 'Ang among pagsimba sa Domingo ug mga espesyal nga serbisyo makita nga live sa opisyal nga Facebook page.'
                    : 'Join our Sunday morning worship, live instrumental music, preaching, and church family highlights directly on our official Facebook page.'}
                </p>

                <div className="mt-6 divide-y divide-[#E2E0D9] border-y border-[#E2E0D9]">
                  {maintenance.services.map((svc) => (
                    <div key={svc.id} className="flex items-center justify-between py-3 text-xs">
                      <span className="font-semibold text-[#111713]">{svc.title}</span>
                      <span className="font-mono text-[#525D56]">
                        {svc.day} · {svc.time}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8">
                <a
                  href={maintenance.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 bg-[#135E3B] px-6 py-4 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#0E472C]"
                >
                  Open Facebook Page (@nlcjcp.org)
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Gatherings & Replays Grid */}
      <section className="py-20 md:py-24">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
            {lang === 'ceb' ? 'Mga Pagsimba' : 'Weekly Services & Highlights'}
          </p>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {CHURCH_CONFIG.messages.map((msg, idx) => (
              <Reveal key={msg.id} delay={idx * 0.06}>
                <article className="flex h-full flex-col border border-[#E2E0D9] bg-white">
                  <div className="photo-frame aspect-[16/10] w-full">
                    <img
                      src={msg.image}
                      alt={t(msg.title)}
                      className="h-full w-full object-cover object-top"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#135E3B]">
                        {msg.tag} · {msg.scripture}
                      </p>
                      <h3 className="mt-2 font-serif text-3xl text-[#111713]">{t(msg.title)}</h3>
                      <p className="mt-1 font-mono text-xs text-[#525D56]">{msg.speaker}</p>
                      <p className="mt-3 text-sm leading-relaxed text-[#525D56]">
                        {t(msg.summary)}
                      </p>
                    </div>
                    <a
                      href={maintenance.facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-6 inline-flex items-center gap-1.5 border-t border-[#E2E0D9] pt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-[#111713] hover:text-[#135E3B]"
                    >
                      Watch on Facebook <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <ScriptureBanner />
    </div>
  );
};
