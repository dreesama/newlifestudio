import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { CHURCH_CONFIG, PHOTO_SLOTS } from '../data/churchConfig';
import { useLanguage } from '../context/LanguageContext';
import { useSiteStore } from '../context/SiteStoreContext';
import { EditorialPhotoSlot } from '../components/ui/EditorialPhotoSlot';
import { Reveal } from '../components/ui/Reveal';

export const AboutPage: React.FC = () => {
  const { lang, t } = useLanguage();
  const { store } = useSiteStore();
  const { maintenance } = store;

  const [activeBeliefId, setActiveBeliefId] = useState<string>(CHURCH_CONFIG.beliefs[0].id);
  const activeBelief =
    CHURCH_CONFIG.beliefs.find((b) => b.id === activeBeliefId) || CHURCH_CONFIG.beliefs[0];

  const heroSrc =
    maintenance.photoSlots.churchExterior?.dataUrl || PHOTO_SLOTS.churchExterior.defaultSrc;

  return (
    <div className="bg-white text-[#101612]">
      {/* =====================================================================
          01 · FULL-BLEED PHOTOGRAPHIC ABOUT HERO
      ====================================================================== */}
      <section className="relative flex min-h-[76vh] w-full flex-col justify-between overflow-hidden bg-[#101612]">
        <img
          src={heroSrc}
          alt="New Life Church of Jesus Christ Philippines Sanctuary Exterior"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="hero-scrim-top pointer-events-none absolute inset-x-0 top-0 h-44" />
        <div className="hero-scrim-bottom pointer-events-none absolute inset-0" />

        <div className="h-24" />

        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 pb-14 pt-16 sm:px-8 lg:px-14 lg:pb-20">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#9CE3A1]"
          >
            {lang === 'ceb' ? 'Mahitungod Kanamo' : 'About New Life Church'}
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08 }}
            className="mt-4 max-w-4xl font-display text-[3.1rem] font-extrabold leading-[0.95] tracking-[-0.04em] text-white sm:text-[4.75rem] lg:text-[6rem]"
          >
            {lang === 'ceb'
              ? 'Gitukod kang Jesus. Buhi uban sa Katawhan.'
              : 'Built on Jesus. Alive with people.'}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16 }}
            className="mt-6 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg"
          >
            {lang === 'ceb'
              ? 'Usa ka buhing pamilya sa pagtuo nga nagadayeg sa Dios, nagasunod sa Iyang Pulong, ug nagahigugma sa matag henerasyon.'
              : 'We are a multi-generational church family gathered around the Word of God, heartfelt praise, and genuine love for our neighbors.'}
          </motion.p>
        </div>

        {/* Clean Section Jump Rail */}
        <div className="relative z-10 border-t border-white/15 bg-white text-[#101612]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-14">
            <div className="flex flex-wrap items-center gap-6 sm:gap-10">
              {[
                ['#story', '01 Our Story'],
                ['#pastors', '02 Pastors'],
                ['#dna', '03 Our DNA'],
                ['#beliefs', '04 What We Believe'],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  className="text-xs font-bold uppercase tracking-[0.14em] text-[#525E57] transition hover:text-[#135E3B]"
                >
                  {label}
                </a>
              ))}
            </div>
            <span className="hidden text-xs font-semibold text-[#135E3B] md:inline">
              {CHURCH_CONFIG.hashtag} · Est. 2019
            </span>
          </div>
        </div>
      </section>

      {/* =====================================================================
          02 · OUR STORY — MONUMENTAL MANIFESTO + ASYMMETRIC PHOTO SPREAD
      ====================================================================== */}
      <section id="story" className="scroll-mt-24 py-20 md:py-32">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
          <div className="grid gap-14 lg:grid-cols-12 lg:items-start">
            <Reveal className="lg:col-span-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#135E3B]">
                01 · {lang === 'ceb' ? 'Atong Sugilanon' : 'Our Story'}
              </p>
              <h2 className="mt-4 font-display text-4xl font-bold leading-[1.03] tracking-[-0.035em] text-[#101612] sm:text-5xl">
                {lang === 'ceb'
                  ? 'Ang simbahan labaw pa sa usa ka oras sa Domingo—kini usa ka pamilya.'
                  : 'Church is more than a Sunday gathering—it is a home where lives are made new.'}
              </h2>

              <div className="mt-8 space-y-5 text-base leading-relaxed text-[#525E57]">
                <p>
                  {lang === 'ceb'
                    ? 'Sa New Life Church of Jesus Christ Philippines, nagatuo kami nga walay kinabuhi nga layo ra kaayo sa grasya sa Dios. Matag Domingo sa alas 9:00 sa buntag ug matag Miyerkules sa gabii, magkatigom ang mga bata, kabatan-onan, ginikanan, ug mga katigulangan aron sa pagsimba sa Ginoo.'
                    : 'At New Life Church of Jesus Christ Philippines, we believe no one is ever too far from the grace of Jesus. Every Sunday morning and Wednesday night, children, youth, parents, and elders gather under one roof to lift up the name of the Lord.'}
                </p>
                <p>
                  {lang === 'ceb'
                    ? 'Gikan sa atong live nga musika ug pagdayeg sa Binisaya ug English hangtod sa pagpanagsalo human sa pagsimba, gipaningkamotan namo nga ang matag bisita mobati nga tinuod nga gihigugma ug giabi-abi.'
                    : 'From vibrant Cebuano and English worship led by singers and live instrumentalists to shared coffee and laughter after service, our prayer is simple: that every person who walks through our doors experiences real faith and lasting family.'}
                </p>
              </div>

              {/* Clean Fact Strip */}
              <div className="mt-10 grid grid-cols-3 border-t border-[#E3E1DA] pt-7">
                <div>
                  <p className="font-display text-3xl font-extrabold text-[#135E3B] sm:text-4xl">
                    9:00 AM
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#525E57]">
                    Sunday Worship
                  </p>
                </div>
                <div>
                  <p className="font-display text-3xl font-extrabold text-[#101612] sm:text-4xl">
                    7:00 PM
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#525E57]">
                    Wednesday Night
                  </p>
                </div>
                <div>
                  <p className="font-display text-3xl font-extrabold text-[#101612] sm:text-4xl">
                    All Ages
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#525E57]">
                    One Family
                  </p>
                </div>
              </div>
            </Reveal>

            {/* Staggered Real Editorial Collage */}
            <div className="lg:col-span-6">
              <Reveal delay={0.08}>
                <EditorialPhotoSlot slotId="congregation" aspectClass="aspect-[16/11]" />
              </Reveal>
              <Reveal delay={0.14} className="mt-6 grid grid-cols-12 gap-6">
                <div className="col-span-7">
                  <EditorialPhotoSlot slotId="fellowshipHall" aspectClass="aspect-[4/3]" />
                </div>
                <div className="col-span-5 flex flex-col justify-between bg-[#F4F3EE] p-5 sm:p-6">
                  <img
                    src={CHURCH_CONFIG.logo}
                    alt="New Life Leaf Emblem"
                    className="h-10 w-10 object-contain"
                  />
                  <div>
                    <p className="font-display text-xl font-bold leading-tight text-[#101612]">
                      “You belong here.”
                    </p>
                    <p className="mt-2 text-xs text-[#525E57]">2 Corinthians 5:17</p>
                  </div>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          03 · OUR PASTORS — MAGAZINE EDITORIAL LEADERSHIP SPREAD
      ====================================================================== */}
      <section id="pastors" className="scroll-mt-24 border-t border-[#E3E1DA] bg-[#F4F3EE] py-20 md:py-32">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
          <div className="grid gap-12 lg:grid-cols-12">
            {/* Sticky Editorial Visual Column */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-28">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#135E3B]">
                  02 · {lang === 'ceb' ? 'Espirituhanong Pagpanguna' : 'Pastoral Leadership'}
                </p>
                <h2 className="mt-3 font-display text-4xl font-bold leading-[1.02] text-[#101612] sm:text-5xl">
                  {lang === 'ceb' ? 'Ilha ang Atong Bishop ug mga Pastor.' : 'Our Bishop & Pastors.'}
                </h2>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-[#525E57] sm:text-base">
                  {lang === 'ceb'
                    ? 'Nagagiya uban sa pagpaubos, pag-ampo, ug gugma alang sa Pulong sa Dios ug sa matag pamilya.'
                    : 'Leading with humility, biblical conviction, and a shepherd’s heart for every household in our congregation.'}
                </p>

                <div className="mt-8 grid grid-cols-2 gap-4">
                  <div className="photo-frame aspect-[3/4]">
                    <img
                      src="/assets/church/leader-hosting.jpg"
                      alt="Church leadership during fellowship"
                      className="h-full w-full object-cover object-top"
                      loading="lazy"
                    />
                  </div>
                  <div className="photo-frame aspect-[3/4] mt-8">
                    <img
                      src="/assets/church/worship-pulpit.jpg"
                      alt="Worship at the New Life pulpit"
                      className="h-full w-full object-cover object-top"
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Elevated Leadership Stack */}
            <div className="lg:col-span-7 lg:pl-8">
              <div className="space-y-4">
                {CHURCH_CONFIG.leaders.map((leader, idx) => (
                  <Reveal key={leader.id} delay={idx * 0.08}>
                    <article className="group border-l-4 border-[#135E3B] bg-white p-8 transition hover:bg-[#FAF9F6] sm:p-10">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="bg-[#EAF2EC] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#135E3B]">
                          {t(leader.role)}
                        </span>
                        <span className="font-display text-3xl font-extrabold text-[#E3E1DA] transition group-hover:text-[#135E3B]">
                          0{idx + 1}
                        </span>
                      </div>
                      <h3 className="mt-5 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#101612] sm:text-4xl">
                        {leader.name}
                      </h3>
                      <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#525E57]">
                        {t(leader.bio)}
                      </p>
                    </article>
                  </Reveal>
                ))}
              </div>

              {/* Ministry Teams Bar */}
              <Reveal delay={0.18} className="mt-8 bg-white p-8 sm:p-10">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3E1DA] pb-6">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#135E3B]">
                      Serving Together
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-bold text-[#101612]">
                      {lang === 'ceb' ? 'Mga Grupo sa Ministeryo' : 'Ministry Leadership Teams'}
                    </h3>
                  </div>
                  <Link
                    to="/connect"
                    className="inline-flex items-center gap-2 bg-[#101612] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-[#135E3B]"
                  >
                    {lang === 'ceb' ? 'Apil sa Pag-alagad' : 'Join a Team'}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {CHURCH_CONFIG.teamRoles.map((role, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between border-b border-[#E3E1DA] pb-3.5"
                    >
                      <span className="text-sm font-bold text-[#101612]">{t(role)}</span>
                      <span className="text-xs font-semibold text-[#525E57]">0{i + 1}</span>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          04 · OUR DNA — RICH BOTANICAL EMERALD CONTRAST FEATURE BAND
      ====================================================================== */}
      <section id="dna" className="scroll-mt-24 bg-[#0F3F28] py-20 text-white md:py-32">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
            <Reveal className="lg:col-span-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#9CE3A1]">
                03 · {lang === 'ceb' ? 'Atong Kinaiya' : 'Our DNA'}
              </p>
              <h2 className="mt-4 font-display text-4xl font-extrabold leading-[1.0] tracking-[-0.035em] text-white sm:text-5xl lg:text-6xl">
                {lang === 'ceb'
                  ? 'Unsa ang nagalihok sa sulod sa among simbahan.'
                  : 'What shapes our culture every week.'}
              </h2>
            </Reveal>
            <Reveal delay={0.08} className="lg:col-span-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="photo-frame aspect-[4/3]">
                  <img
                    src="/assets/church/kids-teachers.jpg"
                    alt="New Life Kids and Teachers"
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="photo-frame aspect-[4/3]">
                  <img
                    src="/assets/church/community-hall.jpg"
                    alt="Church fellowship gathering"
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
              </div>
            </Reveal>
          </div>

          <div className="mt-14 grid gap-px bg-white/15 sm:grid-cols-2 lg:grid-cols-4">
            {CHURCH_CONFIG.values.map((val, idx) => (
              <Reveal key={val.number} delay={idx * 0.05} className="bg-[#0F3F28] p-7 sm:p-8">
                <span className="text-xs font-bold tracking-[0.16em] text-[#9CE3A1]">
                  {val.number}
                </span>
                <h3 className="mt-5 font-display text-2xl font-bold text-white sm:text-3xl">
                  {t(val.title)}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-white/75">{t(val.body)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          05 · WHAT WE BELIEVE — INTERACTIVE SPLIT-SCREEN DOCTRINE READER
      ====================================================================== */}
      <section id="beliefs" className="scroll-mt-24 bg-white py-20 md:py-32">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
          <Reveal className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#135E3B]">
              04 · {lang === 'ceb' ? 'Atong Pagtuo' : 'Statement of Faith'}
            </p>
            <h2 className="mt-3 font-display text-4xl font-bold leading-[1.03] text-[#101612] sm:text-5xl">
              {lang === 'ceb' ? 'Unsay Atong Gituohan.' : 'What We Believe.'}
            </h2>
          </Reveal>

          <div className="mt-12 grid gap-8 lg:grid-cols-12">
            {/* Left Selector Rail */}
            <div className="divide-y divide-[#E3E1DA] border-y border-[#E3E1DA] lg:col-span-5">
              {CHURCH_CONFIG.beliefs.map((belief) => {
                const active = belief.id === activeBelief.id;
                return (
                  <button
                    key={belief.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveBeliefId(belief.id)}
                    className={`flex w-full items-center justify-between gap-4 border-l-4 px-5 py-6 text-left transition ${
                      active
                        ? 'border-[#135E3B] bg-[#F4F3EE] text-[#101612]'
                        : 'border-transparent bg-white text-[#525E57] hover:bg-[#FAF9F6] hover:text-[#101612]'
                    }`}
                  >
                    <div className="flex items-baseline gap-4">
                      <span
                        className={`text-xs font-bold tracking-[0.14em] ${
                          active ? 'text-[#135E3B]' : 'text-[#525E57]'
                        }`}
                      >
                        {belief.number}
                      </span>
                      <span className="font-display text-2xl font-bold sm:text-3xl">
                        {t(belief.title)}
                      </span>
                    </div>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        active ? 'translate-x-1 text-[#135E3B]' : 'opacity-30'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Right High-Craft Editorial Reading Panel */}
            <div className="flex flex-col justify-between bg-[#F4F3EE] p-8 sm:p-12 lg:col-span-7 lg:p-14">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#135E3B]">
                  {activeBelief.number} · Biblical Foundation
                </p>
                <h3 className="mt-4 font-display text-4xl font-extrabold leading-[1.03] text-[#101612] sm:text-5xl">
                  {t(activeBelief.title)}
                </h3>
                <p className="mt-6 text-lg leading-relaxed text-[#101612]/90 sm:text-xl">
                  {t(activeBelief.summary)}
                </p>
              </div>

              <div className="mt-10 border-t border-[#E3E1DA] pt-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#525E57]">
                  Scripture References
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeBelief.references.map((ref) => (
                    <span
                      key={ref}
                      className="bg-white px-3.5 py-2 text-xs font-bold text-[#135E3B]"
                    >
                      {ref}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Closing Visit CTA */}
          <div className="mt-16 flex flex-col items-start justify-between gap-6 border-t border-[#E3E1DA] pt-10 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-display text-3xl font-bold text-[#101612]">
                {lang === 'ceb' ? 'Gusto ka makighimamat kanamo?' : 'Want to experience Sunday in person?'}
              </h3>
              <p className="mt-1 text-sm text-[#525E57]">{maintenance.contactAddress}</p>
            </div>
            <Link
              to="/visit"
              className="inline-flex items-center gap-2 bg-[#135E3B] px-7 py-4 text-xs font-bold uppercase tracking-[0.15em] text-white transition hover:bg-[#0D472C]"
            >
              {lang === 'ceb' ? 'Planoha ang Pagbisita' : 'Plan Your Visit'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
