import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { CHURCH_CONFIG, MinistryItem } from '../data/churchConfig';
import { useLanguage } from '../context/LanguageContext';
import { useSiteStore } from '../context/SiteStoreContext';
import { EditorialPhotoSlot } from '../components/ui/EditorialPhotoSlot';
import { Reveal } from '../components/ui/Reveal';

type FilterCat = 'all' | 'worship' | 'nextgen' | 'family' | 'community';

export const MinistriesPage: React.FC = () => {
  const { lang, t } = useLanguage();
  const { addSignup } = useSiteStore();
  const [filter, setFilter] = useState<FilterCat>('all');
  const [selected, setSelected] = useState<MinistryItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [joined, setJoined] = useState(false);

  const filters: { id: FilterCat; label: { en: string; ceb: string } }[] = [
    { id: 'all', label: { en: 'All', ceb: 'Tanan' } },
    { id: 'worship', label: { en: 'Worship & Music', ceb: 'Pagdayeg' } },
    { id: 'nextgen', label: { en: 'Kids & Youth', ceb: 'Kabataan' } },
    { id: 'family', label: { en: 'Family', ceb: 'Pamilya' } },
    { id: 'community', label: { en: 'Outreach', ceb: 'Outreach' } },
  ];

  const items =
    filter === 'all'
      ? CHURCH_CONFIG.ministries
      : CHURCH_CONFIG.ministries.filter((m) => m.category === filter);

  const openModal = (m: MinistryItem) => {
    setSelected(m);
    setJoined(false);
    setFullName('');
    setContact('');
    setNote('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !fullName.trim()) return;
    addSignup({
      type: 'connect',
      fullName,
      contact,
      summary: `Ministry Interest: ${selected.name.en}`,
      details: {
        ministry: selected.name.en,
        note: note.trim(),
      },
    });
    setJoined(true);
  };

  return (
    <div className="bg-white pt-20 text-[#101612]">
      {/* Header */}
      <section className="border-b border-[#E2E0D9] bg-[#F5F4F0] py-16 md:py-24">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
            {lang === 'ceb' ? 'Mga Ministeryo ug Pag-alagad' : 'Ministries & Connect'}
          </p>
          <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[0.98] text-[#111713] sm:text-6xl lg:text-7xl">
            {lang === 'ceb'
              ? 'Adunay dapit diin makatubo ug makaalagad ka.'
              : 'Find your place to grow and serve.'}
          </h1>

          {/* Sharp Architectural Filter Bar */}
          <div className="mt-10 flex flex-wrap border-t border-l border-[#E2E0D9] w-fit bg-white">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`border-r border-b border-[#E2E0D9] px-5 py-3 font-mono text-[11px] uppercase tracking-[0.14em] transition ${
                  filter === f.id
                    ? 'bg-[#111713] text-white'
                    : 'bg-white text-[#525D56] hover:text-[#111713]'
                }`}
              >
                {t(f.label)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Grid of Real Ministry Photos */}
      <section className="py-16 md:py-24">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {items.map((m, idx) => (
              <Reveal key={m.id} delay={idx * 0.05}>
                <article className="flex h-full flex-col border border-[#E2E0D9] bg-white">
                  <EditorialPhotoSlot
                    slotId={m.slotId}
                    src={m.defaultImage}
                    aspectClass="aspect-[4/3]"
                    imgClassName={m.id === 'youth' ? 'object-cover object-top' : 'object-cover'}
                  />
                  <div className="flex flex-1 flex-col justify-between p-7">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#135E3B]">
                        {t(m.tagline)}
                      </p>
                      <h2 className="mt-2 font-serif text-3xl text-[#111713]">{t(m.name)}</h2>
                      <p className="mt-3 text-sm leading-relaxed text-[#525D56]">
                        {t(m.description)}
                      </p>
                    </div>

                    <div className="mt-7 flex items-center justify-between border-t border-[#E2E0D9] pt-4">
                      <span className="font-mono text-[11px] text-[#525D56]">
                        {t(m.schedule)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openModal(m)}
                        className="bg-[#111713] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white transition hover:bg-[#135E3B]"
                      >
                        {lang === 'ceb' ? 'Apil' : 'Join'}
                      </button>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Sharp Architectural Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111713]/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-lg border border-[#111713] bg-white p-7 sm:p-9">
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close modal"
              className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center border border-[#E2E0D9] text-[#111713] hover:border-[#111713]"
            >
              <X className="h-4 w-4" />
            </button>

            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#135E3B]">
              {t(selected.tagline)}
            </p>
            <h3 className="mt-1 font-serif text-3xl text-[#111713]">{t(selected.name)}</h3>

            {joined ? (
              <div className="mt-6 border border-[#135E3B] bg-[#EEF4EF] p-5">
                <div className="flex items-center gap-2 text-[#135E3B]">
                  <Check className="h-5 w-5" />
                  <p className="font-serif text-2xl text-[#111713]">
                    {lang === 'ceb' ? `Salamat, ${fullName}.` : `Thank you, ${fullName}.`}
                  </p>
                </div>
                <p className="mt-2 text-sm text-[#525D56]">
                  {lang === 'ceb'
                    ? 'Nadawat na sa atong ministry team ang imong detalye.'
                    : 'Your signup has been saved for our ministry leaders. We will connect with you soon.'}
                </p>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="mt-5 bg-[#111713] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm outline-none focus:border-[#111713] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                    Mobile Number or Facebook Name
                  </label>
                  <input
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    className="mt-1.5 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm outline-none focus:border-[#111713] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                    Note (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="mt-1.5 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm outline-none focus:border-[#111713] focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-[#135E3B] py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#0E472C]"
                >
                  Submit Interest
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
