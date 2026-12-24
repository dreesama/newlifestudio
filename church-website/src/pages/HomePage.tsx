import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Play } from 'lucide-react';
import { CHURCH_CONFIG, PHOTO_SLOTS } from '../data/churchConfig';
import { toTelHref } from '../data/siteStore';
import { useLanguage } from '../context/LanguageContext';
import { useSiteStore } from '../context/SiteStoreContext';
import { EditorialPhotoSlot } from '../components/ui/EditorialPhotoSlot';
import { Reveal } from '../components/ui/Reveal';
import { ScriptureBanner } from '../components/ui/ScriptureBanner';

export const HomePage: React.FC = () => {
  const { lang, t } = useLanguage();
  const { store } = useSiteStore();
  const { maintenance } = store;

  const heroSrc =
    maintenance.photoSlots.heroWorship?.dataUrl || PHOTO_SLOTS.heroWorship.defaultSrc;

  return (
    <div className="bg-white text-[#101612]">
      {/* =====================================================================
          01 · FULL-BLEED CINEMATIC REAL PHOTOGRAPHY HERO
      ====================================================================== */}
      <section className="relative flex min-h-[92vh] w-full flex-col justify-between overflow-hidden bg-[#101612]">
        {/* Full-Bleed Real Sunday Worship Photo */}
        <img
          src={heroSrc}
          alt="Sunday worship at New Life Church of Jesus Christ Philippines"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="hero-scrim-top pointer-events-none absolute inset-x-0 top-0 h-44" />
        <div className="hero-scrim-bottom pointer-events-none absolute inset-0" />

        {/* Spacer for transparent fixed navbar */}
        <div className="h-24" />

        {/* Monumental Editorial Hero Copy */}
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 pb-12 pt-20 sm:px-8 lg:px-14 lg:pb-16">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#9CE3A1]"
          >
            {maintenance.heroEyebrow}
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 max-w-4xl font-display text-[3.35rem] font-extrabold leading-[0.94] tracking-[-0.04em] text-white sm:text-[5rem] lg:text-[6.75rem]"
          >
            {lang === 'ceb' ? 'Giabi-abi ka dinhi.' : maintenance.heroHeadline}
          </motion.h1>

          <div className="mt-8 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.18 }}
              className="max-w-xl text-base leading-relaxed text-white/85 sm:text-lg"
            >
              {lang === 'ceb'
                ? 'Usa ka pamilya sa pagtuo diha kang Jesu-Kristo—nagadayeg sa Dios, nagatubo sa Kasulatan, ug bukas alang sa matag henerasyon.'
                : maintenance.heroSubtitle}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.25 }}
              className="flex flex-wrap gap-3"
            >
              <Link
                to="/visit"
                className="inline-flex items-center gap-2.5 bg-white px-7 py-4 text-xs font-bold uppercase tracking-[0.14em] text-[#101612] transition hover:bg-[#60BC67] hover:text-white"
              >
                {lang === 'ceb' ? 'Planoha ang Bisita' : 'Plan a Visit'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/watch"
                className="inline-flex items-center gap-2.5 border border-white/60 bg-white/10 px-7 py-4 text-xs font-bold uppercase tracking-[0.14em] text-white backdrop-blur-sm transition hover:bg-white hover:text-[#101612]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {lang === 'ceb' ? 'Tan-awa Live' : 'Watch Live'}
              </Link>
            </motion.div>
          </div>
        </div>

        {/* Crisp Architectural White Service Dock Anchored to Hero Bottom */}
        <div className="relative z-10 border-t border-white/15 bg-white text-[#101612]">
          <div className="mx-auto grid max-w-[1440px] divide-y divide-[#E3E1DA] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {maintenance.services.slice(0, 2).map((svc) => (
              <div key={svc.id} className="px-5 py-5 sm:px-8 lg:px-10">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#135E3B]">
                  {svc.badge}
                </p>
                <p className="mt-1 font-display text-xl font-bold tracking-[-0.02em] text-[#101612]">
                  {svc.day} · {svc.time}
                </p>
                <p className="mt-0.5 text-xs text-[#525E57]">{svc.title}</p>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 bg-[#F4F3EE] px-5 py-5 sm:px-8 lg:px-10">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#135E3B]">
                  {lang === 'ceb' ? 'Lokasyon ug Kontak' : 'Directions & Info'}
                </p>
                <p className="mt-1 text-sm font-bold text-[#101612]">{maintenance.contactMobile}</p>
                <p className="mt-0.5 text-xs text-[#525E57]">{maintenance.contactAddress}</p>
              </div>
              <Link
                to="/visit"
                aria-label="Open directions and visit page"
                className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#135E3B] text-white transition hover:bg-[#101612]"
              >
                <ArrowUpRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Editable Admin Announcement Line (subtle, never chokes the header) */}
      {maintenance.announcementEnabled && maintenance.announcementText.trim() && (
        <div className="border-b border-[#E3E1DA] bg-[#EAF2EC] px-5 py-3.5 sm:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#135E3B]">
            <span>{maintenance.announcementText}</span>
            <Link
              to={maintenance.announcementLinkTo || '/visit'}
              className="inline-flex items-center gap-1 font-bold uppercase tracking-[0.14em] underline underline-offset-4"
            >
              {maintenance.announcementLinkLabel || 'Learn More'}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* =====================================================================
          02 · ASYMMETRIC EDITORIAL STORY & REAL BUILDING + CONGREGATION
      ====================================================================== */}
      <section className="py-20 md:py-32">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
            <Reveal className="lg:col-span-8">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#135E3B]">
                {lang === 'ceb' ? 'Maayong Pag-abot' : 'Welcome Home'}
              </p>
              <h2 className="mt-4 font-display text-4xl font-bold leading-[1.02] tracking-[-0.035em] text-[#101612] sm:text-5xl lg:text-[4rem]">
                {lang === 'ceb'
                  ? 'Usa ka buhing simbahan diin ang matag pamilya makasinati sa grasya ni Jesus.'
                  : 'A living church family where every generation encounters the grace of Jesus.'}
              </h2>
            </Reveal>
            <Reveal delay={0.08} className="lg:col-span-4">
              <p className="text-sm leading-relaxed text-[#525E57] sm:text-base">
                {lang === 'ceb'
                  ? 'Bisan unsa pa ang imong kagahapon, adunay dapit alang kanimo dinhi—puno sa kinasing-kasing nga pagdayeg, klaro nga Pulong sa Dios, ug tinuod nga panaghigalaay.'
                  : 'Wherever you are in your journey of faith, our doors are open wide. Come experience sincere worship, practical Bible preaching, and warm community.'}
              </p>
              <Link
                to="/about"
                className="mt-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#135E3B] nav-underline"
              >
                {lang === 'ceb' ? 'Ilha ang Atong Simbahan' : 'Read Our Story'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Reveal>
          </div>

          {/* Staggered Asymmetric Photo Composition */}
          <div className="mt-14 grid gap-6 lg:grid-cols-12 lg:items-start">
            <Reveal className="lg:col-span-7">
              <EditorialPhotoSlot slotId="churchExterior" aspectClass="aspect-[16/10]" />
            </Reveal>
            <Reveal delay={0.1} className="lg:col-span-5 lg:mt-14">
              <EditorialPhotoSlot slotId="congregation" aspectClass="aspect-[4/3]" />
              <div className="mt-5 flex items-center justify-between border-t border-[#E3E1DA] pt-4 text-xs text-[#525E57]">
                <span className="font-semibold text-[#101612]">
                  {lang === 'ceb' ? 'Tibuok Pamilya sa Pagsimba' : 'Multi-Generational Worship'}
                </span>
                <a
                  href={maintenance.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#135E3B] hover:underline"
                >
                  @nlcjcp.org ↗
                </a>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* =====================================================================
          03 · EDGE-TO-EDGE REAL PHOTOGRAPHY MINISTRY GALLERY
      ====================================================================== */}
      <section className="bg-[#F4F3EE] py-20 md:py-28">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
          <Reveal className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#135E3B]">
                {lang === 'ceb' ? 'Mga Ministeryo' : 'Life Together'}
              </p>
              <h2 className="mt-3 font-display text-4xl font-bold leading-[1.03] text-[#101612] sm:text-5xl">
                {lang === 'ceb' ? 'Pagtubo ug Pag-alagad nga Magkauban.' : 'Find your people. Serve with joy.'}
              </h2>
            </div>
            <Link
              to="/connect"
              className="inline-flex items-center gap-2 bg-[#101612] px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-[#135E3B]"
            >
              {lang === 'ceb' ? 'Tanang Ministeryo' : 'Explore Ministries'}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Reveal>

          <div className="mt-12 grid gap-4 md:grid-cols-12">
            {[
              {
                slotId: 'kidsMinistry',
                span: 'md:col-span-7',
                aspect: 'aspect-[16/10]',
                eyebrow: '#newlifekids · Sundays 9:00 AM',
                title: 'New Life Kids',
                to: '/connect',
                imgPos: 'object-cover object-center',
              },
              {
                slotId: 'youthPortrait',
                span: 'md:col-span-5',
                aspect: 'aspect-[4/4] md:h-full md:aspect-auto md:min-h-[340px]',
                eyebrow: 'Next Generation',
                title: 'Youth & Young Adults',
                to: '/connect',
                imgPos: 'object-cover object-top',
              },
              {
                slotId: 'worshipPulpit',
                span: 'md:col-span-5',
                aspect: 'aspect-[4/3]',
                eyebrow: 'Vocals · Live Instruments · Media',
                title: 'Worship & Music',
                to: '/watch',
                imgPos: 'object-cover object-top',
              },
              {
                slotId: 'fellowshipHall',
                span: 'md:col-span-7',
                aspect: 'aspect-[16/10]',
                eyebrow: 'Hospitality & Community',
                title: 'Family & Fellowship',
                to: '/connect',
                imgPos: 'object-cover object-center',
              },
            ].map((card, i) => (
              <Reveal key={card.slotId} delay={i * 0.06} className={card.span}>
                <Link
                  to={card.to}
                  className="group relative block h-full overflow-hidden bg-[#101612]"
                >
                  <EditorialPhotoSlot
                    slotId={card.slotId}
                    aspectClass={card.aspect}
                    imgClassName={card.imgPos}
                    className="h-full"
                  />
                  <div className="hero-scrim-bottom pointer-events-none absolute inset-0" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 sm:p-8">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9CE3A1]">
                        {card.eyebrow}
                      </p>
                      <h3 className="mt-1.5 font-display text-3xl font-bold text-white sm:text-4xl">
                        {card.title}
                      </h3>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-white text-[#101612] transition group-hover:bg-[#60BC67] group-hover:text-white">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          04 · PASTORAL LEADERSHIP EDITORIAL SPLIT (NO PLAIN BOXES)
      ====================================================================== */}
      <section className="bg-white py-20 md:py-30">
        <div className="mx-auto grid max-w-[1440px] gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:items-center lg:px-14">
          <Reveal className="lg:col-span-5">
            <div className="photo-frame aspect-[4/5] w-full">
              <img
                src="/assets/church/leader-hosting.jpg"
                alt="Fellowship leadership at New Life Church Philippines"
                className="h-full w-full object-cover object-top"
                loading="lazy"
              />
            </div>
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-7 lg:pl-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#135E3B]">
              {lang === 'ceb' ? 'Espirituhanong Pagpanguna' : 'Pastoral Leadership'}
            </p>
            <h2 className="mt-3 font-display text-4xl font-bold leading-[1.03] text-[#101612] sm:text-5xl">
              {lang === 'ceb'
                ? 'Mga magbalantay nga naghigugma sa Dios ug sa katawhan.'
                : 'Shepherds committed to Scripture, prayer, and people.'}
            </h2>

            <div className="mt-10 divide-y divide-[#E3E1DA] border-y border-[#E3E1DA]">
              {CHURCH_CONFIG.leaders.map((leader, idx) => (
                <div
                  key={leader.id}
                  className="grid gap-2 py-6 sm:grid-cols-12 sm:items-baseline"
                >
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#135E3B] sm:col-span-3">
                    0{idx + 1} · {t(leader.role)}
                  </span>
                  <div className="sm:col-span-9">
                    <h3 className="font-display text-2xl font-bold text-[#101612] sm:text-3xl">
                      {leader.name}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#525E57]">
                      {t(leader.bio)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap gap-6">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 bg-[#135E3B] px-6 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-[#0D472C]"
              >
                {lang === 'ceb' ? 'About & Pagtuo' : 'Meet Leadership & Beliefs'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={toTelHref(maintenance.contactMobile)}
                className="inline-flex items-center text-xs font-bold uppercase tracking-[0.14em] text-[#525E57] hover:text-[#101612]"
              >
                Call {maintenance.contactMobile}
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* =====================================================================
          05 · BILINGUAL SCRIPTURE STATEMENT
      ====================================================================== */}
      <ScriptureBanner />

      {/* =====================================================================
          06 · FULL-BLEED PHOTOGRAPHIC CLOSING INVITATION
      ====================================================================== */}
      <section className="relative overflow-hidden bg-[#101612] py-24 md:py-32">
        <img
          src="/assets/church/community-hall.jpg"
          alt="Warm church family gathering"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
          loading="lazy"
        />
        <div className="hero-scrim-bottom pointer-events-none absolute inset-0" />

        <div className="relative z-10 mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
          <div className="max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9CE3A1]">
              {lang === 'ceb' ? 'Magkita Kita Karong Domingo' : 'See You Sunday · 9:00 AM Onwards'}
            </p>
            <h2 className="mt-4 font-display text-4xl font-extrabold leading-[0.98] tracking-[-0.035em] text-white sm:text-6xl">
              {lang === 'ceb'
                ? 'Andam ang among pultahan alang kanimo ug sa imong pamilya.'
                : 'Come experience a Sunday morning with us.'}
            </h2>
            <p className="mt-5 max-w-xl text-base text-white/85">
              {lang === 'ceb'
                ? 'Pahibal-a kami nga moanhi ka o ipadala ang imong hangyo sa pag-ampo karon.'
                : 'Let our welcome team know you are visiting this Sunday, or send a prayer request we can lift up this week.'}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                to="/visit"
                className="inline-flex items-center gap-2 bg-white px-7 py-4 text-xs font-bold uppercase tracking-[0.15em] text-[#101612] transition hover:bg-[#60BC67] hover:text-white"
              >
                {lang === 'ceb' ? 'Planoha ang Pagbisita' : 'Plan Your Visit'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/prayer"
                className="inline-flex items-center gap-2 border border-white/65 bg-white/10 px-7 py-4 text-xs font-bold uppercase tracking-[0.15em] text-white backdrop-blur-sm transition hover:bg-white hover:text-[#101612]"
              >
                {lang === 'ceb' ? 'Hangyo sa Pag-ampo' : 'Request Prayer'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
