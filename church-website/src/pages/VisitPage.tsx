import React, { useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { CHURCH_CONFIG } from '../data/churchConfig';
import { toTelHref } from '../data/siteStore';
import { useLanguage } from '../context/LanguageContext';
import { useSiteStore } from '../context/SiteStoreContext';
import { EditorialPhotoSlot } from '../components/ui/EditorialPhotoSlot';
import { Reveal } from '../components/ui/Reveal';

export const VisitPage: React.FC = () => {
  const { lang, t } = useLanguage();
  const { store, addSignup } = useSiteStore();
  const { maintenance } = store;

  const [form, setForm] = useState({
    fullName: '',
    contact: '',
    service: maintenance.services[0]?.title || 'Sunday Divine Worship',
    guests: '1–2 Guests',
    bringingKids: false,
    note: '',
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return;
    addSignup({
      type: 'visit',
      fullName: form.fullName,
      contact: form.contact,
      summary: `${form.service} · ${form.guests}${form.bringingKids ? ' (with kids)' : ''}`,
      details: {
        service: form.service,
        guests: form.guests,
        bringingKids: form.bringingKids,
        note: form.note.trim(),
      },
    });
    setSubmitted(true);
  };

  const expectations = [
    {
      num: '01',
      title: { en: 'Come As You Are', ceb: 'Anhi Sumala sa Imong Kahimtang' },
      body: {
        en: 'Dress comfortably or in Sunday attire—there is no dress code. You will be greeted warmly at the door.',
        ceb: 'Walay estrikto nga sinina. Mainiton kang abi-abihon inig abot nimo sa pultahan.',
      },
    },
    {
      num: '02',
      title: { en: 'Sincere Worship', ceb: 'Tinud-anay nga Pagdayeg' },
      body: {
        en: 'We begin with live congregational music in Cebuano and English, followed by clear preaching from the Bible.',
        ceb: 'Magsugod kita sa live nga pagdayeg sa Binisaya ug English, gisundan sa pagtulon-an gikan sa Bibliya.',
      },
    },
    {
      num: '03',
      title: { en: 'Kids Are Welcome', ceb: 'Giabi-abi ang mga Bata' },
      body: {
        en: 'Our New Life Kids teachers care deeply for children and make Sunday morning joyful and safe for families.',
        ceb: 'Ang mga magtutudlo sa New Life Kids nag-atiman sa mga bata aron malipayon ug luwas ang ilang Domingo.',
      },
    },
    {
      num: '04',
      title: { en: 'Stay for Fellowship', ceb: 'Pabilin alang sa Panaghigalaay' },
      body: {
        en: 'After service, stay for coffee, conversation, and a chance to meet Bishop Eldeflor and Pastors Aldrick & Mario.',
        ceb: 'Human sa pagsimba, pakighimamat sa mga pastor ug sa tibuok pamilya sa simbahan.',
      },
    },
  ];

  return (
    <div className="bg-white pt-20 text-[#101612]">
      {/* Header Split */}
      <section className="border-b border-[#E2E0D9] bg-[#F5F4F0] py-16 md:py-24">
        <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
          <div className="lg:col-span-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
              {lang === 'ceb' ? 'Maayong Pag-abot' : 'Plan Your Visit'}
            </p>
            <h1 className="mt-4 font-serif text-5xl leading-[0.98] text-[#111713] sm:text-6xl lg:text-7xl">
              {lang === 'ceb' ? 'Nagpaabot kami kanimo.' : 'We can’t wait to welcome you.'}
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-[#525D56]">
              {lang === 'ceb'
                ? 'Ania ang mga oras sa pagsimba, lokasyon, ug yano nga porma aron maandam namo ang mainitong pag-abiabi alang kanimo.'
                : 'Here is everything you need to know for your first Sunday with us—service times, directions, and a quick way to let our welcome team know you are coming.'}
            </p>

            <div className="mt-8 grid gap-4 border-t border-[#E2E0D9] pt-6 sm:grid-cols-2">
              {maintenance.services.map((svc) => (
                <div key={svc.id} className="border border-[#E2E0D9] bg-white p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#135E3B]">
                    {svc.badge}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#111713]">{svc.title}</p>
                  <p className="mt-0.5 font-mono text-xs text-[#525D56]">
                    {svc.day} · {svc.time}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <EditorialPhotoSlot slotId="churchExterior" aspectClass="aspect-[16/11]" showCaption />
          </div>
        </div>
      </section>

      {/* What to Expect Grid */}
      <section className="border-b border-[#E2E0D9] bg-white py-20">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
            {lang === 'ceb' ? 'Unsay Malauman' : 'What to Expect'}
          </p>
          <div className="mt-8 grid border-t border-l border-[#E2E0D9] sm:grid-cols-2 lg:grid-cols-4">
            {expectations.map((item, idx) => (
              <Reveal
                key={item.num}
                delay={idx * 0.05}
                className="border-r border-b border-[#E2E0D9] p-7"
              >
                <span className="font-mono text-xs text-[#135E3B]">{item.num}</span>
                <h2 className="mt-5 font-serif text-3xl text-[#111713]">{t(item.title)}</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#525D56]">{t(item.body)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* RSVP Form + Directions Map */}
      <section className="bg-[#F5F4F0] py-20 md:py-24">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:px-12">
          {/* Form */}
          <div className="lg:col-span-6">
            <div className="border border-[#111713] bg-white p-7 sm:p-10">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#135E3B]">
                {lang === 'ceb' ? 'Pahibal-a Kami' : 'Guest RSVP'}
              </p>
              <h2 className="mt-2 font-serif text-4xl text-[#111713]">
                {lang === 'ceb' ? 'Mag-andam Kami Alang Kanimo' : 'Let Us Know You’re Coming'}
              </h2>

              {submitted ? (
                <div className="mt-8 border border-[#135E3B] bg-[#EEF4EF] p-6">
                  <div className="flex items-center gap-2.5 text-[#135E3B]">
                    <Check className="h-5 w-5" />
                    <p className="font-serif text-2xl text-[#111713]">
                      {lang === 'ceb'
                        ? `Nagpaabot kami kanimo, ${form.fullName}.`
                        : `We look forward to welcoming you, ${form.fullName}.`}
                    </p>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#525D56]">
                    {lang === 'ceb'
                      ? `Natipigan na ang imong detalye alang sa ${form.service} (${form.guests}). Mahimo ka usab motawag sa ${maintenance.contactMobile}.`
                      : `Your visit details for ${form.service} (${form.guests}) have been saved for our welcome team. Need help on Sunday? Call ${maintenance.contactMobile}.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-6 border border-[#111713] bg-white px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#111713]"
                  >
                    {lang === 'ceb' ? 'Bag-ong Porma' : 'Submit Another'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-7 space-y-5">
                  <div>
                    <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                      {lang === 'ceb' ? 'Imong Ngalan *' : 'Full Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Juan / Maria Santos"
                      className="mt-2 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm text-[#111713] outline-none transition focus:border-[#111713] focus:bg-white"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                        {lang === 'ceb' ? 'Mobile o Email' : 'Mobile or Email'}
                      </label>
                      <input
                        type="text"
                        value={form.contact}
                        onChange={(e) => setForm({ ...form, contact: e.target.value })}
                        placeholder="09XX XXX XXXX"
                        className="mt-2 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm text-[#111713] outline-none transition focus:border-[#111713] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                        {lang === 'ceb' ? 'Pila Kabuok' : 'Guests'}
                      </label>
                      <select
                        value={form.guests}
                        onChange={(e) => setForm({ ...form, guests: e.target.value })}
                        className="mt-2 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm text-[#111713] outline-none focus:border-[#111713] focus:bg-white"
                      >
                        <option>Just Me</option>
                        <option>1–2 Guests</option>
                        <option>Family (3–5)</option>
                        <option>Group (6+)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                      {lang === 'ceb' ? 'Serbisyo' : 'Service'}
                    </label>
                    <select
                      value={form.service}
                      onChange={(e) => setForm({ ...form, service: e.target.value })}
                      className="mt-2 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm text-[#111713] outline-none focus:border-[#111713] focus:bg-white"
                    >
                      {maintenance.services.map((svc) => (
                        <option key={svc.id} value={`${svc.title} (${svc.time})`}>
                          {svc.title} — {svc.day} · {svc.time}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-3 border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm text-[#111713]">
                    <input
                      type="checkbox"
                      checked={form.bringingKids}
                      onChange={(e) => setForm({ ...form, bringingKids: e.target.checked })}
                      className="h-4 w-4 accent-[#135E3B]"
                    />
                    <span>
                      {lang === 'ceb'
                        ? 'Magdala ko og mga bata (New Life Kids)'
                        : 'I’m bringing children (New Life Kids)'}
                    </span>
                  </label>

                  <div>
                    <label className="block font-mono text-[11px] uppercase tracking-[0.14em] text-[#525D56]">
                      {lang === 'ceb' ? 'Nota o Pangutana' : 'Questions or Prayer Note (Optional)'}
                    </label>
                    <textarea
                      rows={3}
                      value={form.note}
                      onChange={(e) => setForm({ ...form, note: e.target.value })}
                      className="mt-2 w-full border border-[#E2E0D9] bg-[#FAF9F6] px-4 py-3 text-sm text-[#111713] outline-none focus:border-[#111713] focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-[#135E3B] py-4 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-[#0E472C]"
                  >
                    {lang === 'ceb' ? 'Ipadala ang Plano sa Pagbisita' : 'Confirm My Visit'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Map & Location Info */}
          <div className="lg:col-span-6">
            <div className="border border-[#E2E0D9] bg-white">
              <iframe
                title="Church Location Map"
                src={CHURCH_CONFIG.location.googleMapsEmbedUrl}
                className="h-[360px] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="border-t border-[#E2E0D9] p-7 sm:p-8">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#135E3B]">
                  {lang === 'ceb' ? 'Lokasyon ug Direksyon' : 'Location & Directions'}
                </p>
                <h3 className="mt-2 font-serif text-3xl text-[#111713]">
                  {maintenance.contactAddress}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#525D56]">
                  {t(CHURCH_CONFIG.location.directionsNote)}
                </p>

                <div className="mt-6 flex flex-wrap gap-3 border-t border-[#E2E0D9] pt-6">
                  <a
                    href={CHURCH_CONFIG.location.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-[#111713] px-5 py-3 font-mono text-[11px] uppercase tracking-[0.14em] text-white transition hover:bg-[#135E3B]"
                  >
                    Google Maps <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={toTelHref(maintenance.contactMobile)}
                    className="inline-flex items-center gap-2 border border-[#E2E0D9] px-5 py-3 font-mono text-[11px] uppercase tracking-[0.14em] text-[#111713] transition hover:border-[#111713]"
                  >
                    Call {maintenance.contactMobile}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
