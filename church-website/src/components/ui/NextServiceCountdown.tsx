import React, { useEffect, useState } from 'react';
import { Sun } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

function getNextSundayCountdown() {
  const now = new Date();
  // Target: Sunday 9:00 AM local time (Asia/Manila for PH visitors)
  const next = new Date(now);
  const day = now.getDay(); // 0 = Sun
  const daysUntilSunday = day === 0 ? (now.getHours() < 9 ? 0 : 7) : 7 - day;
  next.setDate(now.getDate() + daysUntilSunday);
  next.setHours(9, 0, 0, 0);

  const isLiveNow = day === 0 && now.getHours() >= 9 && now.getHours() < 12;
  const diffMs = Math.max(0, next.getTime() - now.getTime());
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diffMs / (1000 * 60)) % 60);

  return { isLiveNow, days, hours, minutes };
}

export const NextServiceCountdown: React.FC = () => {
  const { lang } = useLanguage();
  const [countdown, setCountdown] = useState(getNextSundayCountdown);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getNextSundayCountdown()), 30000);
    return () => window.clearInterval(id);
  }, []);

  if (countdown.isLiveNow) {
    return (
      <div className="inline-flex items-center gap-2.5 rounded-full border border-[#60BC67]/40 bg-[#ECF5ED] px-4 py-1.5 text-xs font-semibold text-[#173B23]">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#60BC67] opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#2E8B45]" />
        </span>
        <span className="font-mono uppercase tracking-[0.14em]">
          {lang === 'ceb'
            ? 'Nagapadayon Karon · Domingo 9:00 AM'
            : 'Worship Happening Now · Sunday 9:00 AM'}
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#14261B]/10 bg-white/85 px-4 py-1.5 text-xs text-[#173B23] shadow-sm backdrop-blur-md">
      <Sun className="h-3.5 w-3.5 text-[#C2953B]" />
      <span className="font-mono text-[11px] font-medium uppercase tracking-[0.13em] text-[#4A5F52]">
        {lang === 'ceb' ? 'Sunod nga Domingo 9:00 AM:' : 'Next Sunday 9:00 AM:'}
      </span>
      <span className="font-mono text-[11px] font-semibold text-[#173B23]">
        {countdown.days}d {countdown.hours}h {countdown.minutes}m
      </span>
    </div>
  );
};
