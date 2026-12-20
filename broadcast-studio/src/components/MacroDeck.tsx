import React, { useEffect } from 'react';
import {
  BookOpen,
  Clock,
  Flame,
  PartyPopper,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useToast } from './ToastContext';

interface MacroDeckProps {
  emit: (event: string, payload?: unknown) => void;
}

interface MacroAction {
  key: string;
  label: string;
  sub: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

export const MacroDeck: React.FC<MacroDeckProps> = ({ emit }) => {
  const { pushToast } = useToast();

  const macros: MacroAction[] = [
    {
      key: 'F1',
      label: '10m Countdown',
      sub: 'Start Pre-Service',
      accent: 'text-[#f3d29a]',
      icon: Clock,
      run: () => {
        emit('broadcast:countdownStart', 600);
        pushToast({ type: 'success', message: 'F1: 10-minute pre-service countdown started LIVE.' });
      },
    },
    {
      key: 'F2',
      label: 'Opening Stinger',
      sub: '3D Gold Intro',
      accent: 'text-[#f3d29a]',
      icon: Sparkles,
      run: () => {
        emit('broadcast:transition', {
          type: 'curtain-wipe',
          eyebrow: 'NEW LIFE CHURCH OF JESUS CHRIST',
          title: 'SUNDAY WORSHIP',
          subtitle: 'Welcome to the House of the Lord',
          durationMs: 4000,
        });
        pushToast({ type: 'info', message: 'F2: Triggered Service Opening Stinger.' });
      },
    },
    {
      key: 'F3',
      label: 'Worship → Word',
      sub: 'Sermon Stinger',
      accent: 'text-[#60bc67]',
      icon: Wand2,
      run: () => {
        emit('broadcast:transition', {
          type: 'split-shutter',
          eyebrow: 'THE MINISTRY OF THE WORD',
          title: 'SUNDAY MESSAGE',
          subtitle: 'New Life Church of Jesus Christ',
          durationMs: 3800,
        });
        pushToast({ type: 'info', message: 'F3: Triggered Worship → Sermon Stinger.' });
      },
    },
    {
      key: 'F4',
      label: '2 Cor 9:15 KJV',
      sub: 'Theme Scripture',
      accent: 'text-[#f3d29a]',
      icon: BookOpen,
      run: () => {
        emit('broadcast:scripture', {
          visible: true,
          reference: '2 Corinthians 9:15',
          book: '2 Corinthians',
          chapter: 9,
          verseRange: '15',
          translation: 'KJV',
          text: 'Thanks be unto God for his unspeakable gift.',
          displayMode: 'lower-third',
        });
        pushToast({ type: 'success', message: 'F4: 2 Corinthians 9:15 (KJV) Lower-Third LIVE.' });
      },
    },
    {
      key: 'F5',
      label: 'Ch.01 Promised',
      sub: 'Isaiah 9:6 Bumper',
      accent: 'text-[#cfaf78]',
      icon: Flame,
      run: () => {
        emit('broadcast:transition', {
          type: 'chapter-bumper',
          eyebrow: 'MESSAGE 01 • ISAIAH 9:6',
          title: 'GIFT WAS PROMISED',
          subtitle: 'Before Bethlehem',
          artworkUrl: '/media/files/chapter-promised-1920x1080.png',
          durationMs: 3600,
        });
        pushToast({ type: 'info', message: 'F5: Chapter 01 (Isaiah 9:6) Bumper triggered.' });
      },
    },
    {
      key: 'F6',
      label: 'Ch.02 Manifested',
      sub: 'John 1:14 Bumper',
      accent: 'text-[#cfaf78]',
      icon: Flame,
      run: () => {
        emit('broadcast:transition', {
          type: 'chapter-bumper',
          eyebrow: 'MESSAGE 02 • JOHN 1:14',
          title: 'GIFT WAS MANIFESTED',
          subtitle: 'The Word Became Flesh',
          artworkUrl: '/media/files/chapter-manifested-1920x1080.png',
          durationMs: 3600,
        });
        pushToast({ type: 'info', message: 'F6: Chapter 02 (John 1:14) Bumper triggered.' });
      },
    },
    {
      key: 'F7',
      label: 'Ch.03 Gratitude',
      sub: 'Col 2:6–7 Bumper',
      accent: 'text-[#cfaf78]',
      icon: Flame,
      run: () => {
        emit('broadcast:transition', {
          type: 'chapter-bumper',
          eyebrow: 'MESSAGE 03 • COLOSSIANS 2:6–7',
          title: 'RECEIVED WITH GRATITUDE',
          subtitle: 'Rooted & Abounding in Thanksgiving',
          artworkUrl: '/media/files/chapter-gratitude-1920x1080.png',
          durationMs: 3600,
        });
        pushToast({ type: 'info', message: 'F7: Chapter 03 (Colossians 2:6–7) Bumper triggered.' });
      },
    },
    {
      key: 'F8',
      label: 'Party Sparkle',
      sub: '3D Gold Burst',
      accent: 'text-[#ffd25a]',
      icon: PartyPopper,
      run: () => {
        emit('broadcast:sparkle');
        pushToast({ type: 'success', message: 'F8: 3D Golden Celebration Sparkle Burst fired!' });
      },
    },
  ];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      const match = macros.find((m) => m.key === e.key);
      if (match) {
        e.preventDefault();
        match.run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="studio-rack p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#f3d29a]" />
          <h2 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#FAF5EB]">
            Stream Deck Macro Cue Pads (Hotkeys F1–F8)
          </h2>
        </div>
        <span className="text-[10px] font-mono uppercase text-[#938775]">
          1-Tap Service &amp; Broadcast Triggers
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
        {macros.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.key}
              onClick={m.run}
              className="studio-pad p-3 flex flex-col items-start justify-between text-left min-h-[82px] cursor-pointer group"
            >
              <div className="w-full flex items-center justify-between">
                <Icon className={`w-4 h-4 ${m.accent}`} />
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-[#0b0a09] border border-white/10 text-[#CFC2AC] group-hover:border-[#cfaf78]/60">
                  {m.key}
                </span>
              </div>
              <div className="mt-2">
                <div className="text-[11px] font-bold text-[#FAF5EB] leading-tight">{m.label}</div>
                <div className="text-[10px] text-[#938775] mt-0.5 leading-tight">{m.sub}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
