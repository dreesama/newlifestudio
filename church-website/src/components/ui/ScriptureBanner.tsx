import React, { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { BILINGUAL_SCRIPTURES } from '../../data/scriptures';
import { useLanguage } from '../../context/LanguageContext';

export const ScriptureBanner: React.FC = () => {
  const { lang, setLang, t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const current = BILINGUAL_SCRIPTURES[index];

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % BILINGUAL_SCRIPTURES.length);
    setCopied(false);
  };

  const handleCopy = async () => {
    const verseText = `“${t(current.text)}” — ${t(current.ref)}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(verseText);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section className="border-y border-[#E3E1DA] bg-[#F4F3EE] py-20 md:py-28">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#135E3B]">
              {lang === 'ceb' ? 'Pulong sa Adlaw' : 'Scripture'} · {t(current.theme)}
            </p>
            <blockquote className="mt-5 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#101612] sm:text-4xl lg:text-5xl">
              “{t(current.text)}”
            </blockquote>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-[#525E57]">
              — {t(current.ref)}
            </p>
          </div>

          <div className="flex flex-col items-start gap-4 lg:col-span-4 lg:items-end">
            <div className="inline-flex border border-[#101612] bg-white">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] transition ${
                  lang === 'en' ? 'bg-[#101612] text-white' : 'text-[#101612]'
                }`}
              >
                KJV English
              </button>
              <button
                type="button"
                onClick={() => setLang('ceb')}
                className={`border-l border-[#101612] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] transition ${
                  lang === 'ceb' ? 'bg-[#101612] text-white' : 'text-[#101612]'
                }`}
              >
                Cebuano
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-2 border border-[#E3E1DA] bg-white px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#101612] transition hover:border-[#101612]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#135E3B]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 bg-[#135E3B] px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition hover:bg-[#0D472C]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {lang === 'ceb' ? 'Sunod' : 'Next Verse'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
