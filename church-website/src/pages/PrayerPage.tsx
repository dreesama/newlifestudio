import React, { useState } from 'react';
import { Check, Heart } from 'lucide-react';
import { toTelHref } from '../data/siteStore';
import { useLanguage } from '../context/LanguageContext';
import { useSiteStore } from '../context/SiteStoreContext';

export const PrayerPage: React.FC = () => {
  const { lang } = useLanguage();
  const { store, addSignup, addPrayerWallEntry, incrementPrayerCount } = useSiteStore();
  const { maintenance, prayerWall } = store;

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [category, setCategory] = useState('Healing & Peace');
  const [message, setMessage] = useState('');
  const [shareOnWall, setShareOnWall] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [prayedIds, setPrayedIds] = useState<Record<string, boolean>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    const authorName = name.trim() || 'Church Family Member';
    addSignup({
      type: 'prayer',
      fullName: authorName,
      contact: contact.trim(),
      summary: `[${category}] ${message.trim().slice(0, 120)}`,
      details: {
        category,
        message: message.trim(),
        sharedPublicly: shareOnWall,
      },
    });

    if (shareOnWall) {
      addPrayerWallEntry({
        author: authorName,
        category,
        message: message.trim(),
      });
    }

    setSubmitted(true);
    setMessage('');
  };

  const handlePray = (id: string) => {
    if (prayedIds[id]) return;
    incrementPrayerCount(id);
    setPrayedIds((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div className="bg-white pt-20 text-[#101612]">
      {/* Header */}
      <section className="border-b border-[#E2E0D9] bg-[#F5F4F0] py-16 md:py-24">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
            {lang === 'ceb' ? 'Pag-ampo ug Pag-atiman' : 'Prayer & Pastoral Care'}
          </p>
          <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[0.98] text-[#111713] sm:text-6xl lg:text-7xl">
            {lang === 'ceb' ? 'Unsaon namo pag-ampo alang kanimo?' : 'How can we pray for you today?'}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#525D56]">
            {lang === 'ceb'
              ? 'Ipadala ang imong hangyo sa pag-ampo o pasalamat. Ang atong mga pastor ug simbahan mag-ampo uban kanimo.'
              : 'Share your prayer request or praise report below. Our bishop, pastors, and prayer team would be honored to pray with you.'}
          </p>
        </div>
      </section>

      {/* Form + Prayer Wall */}
      <section className="py-16 md:py-24">
        <div className="mx-auto grid max-w-[1440px] gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
          {/* Submission Form */}
          <div className="lg:col-span-5">
            <div className="border border-[#111713] bg-white p-7 sm:p-9">
              <h2 className="font-serif text-3xl text-[#111713]">
                {lang === 'ceb' ? 'Ipadala ang Pag-ampo' : 'Submit a Request'}
              </h2>

              {submitted ? (
                <div className="mt-6 border border-[#135E3B] bg-[#EEF4EF] p-6">
                  <div className="flex items-center gap-2 text-[#135E3B]">
                    <Check className="h-5 w-5" />
                    <p className="font-serif text-2xl text-[#111713]">We are praying with you.</p>
                  </div>
                  <p className="mt-2 text-sm text-[#525D56]">
                    Your request has been received by our pastoral team.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-5 bg-[#111713] px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white"
                  >
                    Send Another
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                      Your Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Name or Anonymous"
                      className="mt-1.5 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm outline-none focus:border-[#111713] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                      Mobile / Contact (Optional)
                    </label>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="If you'd like a pastor to reach out"
                      className="mt-1.5 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm outline-none focus:border-[#111713] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1.5 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm outline-none focus:border-[#111713] focus:bg-white"
                    >
                      <option>Healing &amp; Peace</option>
                      <option>Family &amp; Relationships</option>
                      <option>Provision &amp; Guidance</option>
                      <option>Thanksgiving &amp; Praise</option>
                      <option>Salvation of Loved Ones</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                      Prayer Request *
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="mt-1.5 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm outline-none focus:border-[#111713] focus:bg-white"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-3 border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-xs text-[#111713]">
                    <input
                      type="checkbox"
                      checked={shareOnWall}
                      onChange={(e) => setShareOnWall(e.target.checked)}
                      className="h-4 w-4 accent-[#135E3B]"
                    />
                    <span>Also share on the Community Prayer Wall</span>
                  </label>
                  <button
                    type="submit"
                    className="w-full bg-[#135E3B] py-4 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#0E472C]"
                  >
                    Submit Prayer Request
                  </button>
                </form>
              )}

              <div className="mt-6 border-t border-[#E2E0D9] pt-5 text-xs text-[#525D56]">
                Need urgent pastoral care? Call or text{' '}
                <a
                  href={toTelHref(maintenance.contactMobile)}
                  className="font-mono font-semibold text-[#111713] underline"
                >
                  {maintenance.contactMobile}
                </a>
                .
              </div>
            </div>
          </div>

          {/* Prayer Wall */}
          <div className="lg:col-span-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
              Community Prayer Wall
            </p>
            <h2 className="mt-2 font-serif text-4xl text-[#111713]">Praying for One Another</h2>

            <div className="mt-8 divide-y divide-[#E2E0D9] border-y border-[#111713]">
              {prayerWall.map((entry) => {
                const prayed = Boolean(prayedIds[entry.id]);
                return (
                  <article key={entry.id} className="bg-white py-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif text-2xl text-[#111713]">{entry.author}</h3>
                      <span className="border border-[#E2E0D9] bg-[#F5F4F0] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#135E3B]">
                        {entry.category}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#525D56]">“{entry.message}”</p>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-[#525D56]">
                        {entry.prayedCount} prayed
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePray(entry.id)}
                        disabled={prayed}
                        className={`inline-flex items-center gap-1.5 border px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] transition ${
                          prayed
                            ? 'border-[#135E3B] bg-[#EEF4EF] text-[#135E3B]'
                            : 'border-[#111713] bg-white text-[#111713] hover:bg-[#111713] hover:text-white'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${prayed ? 'fill-[#135E3B]' : ''}`} />
                        {prayed ? 'Prayed' : 'Pray for This'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
