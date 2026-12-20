import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  EyeOff,
  Film,
  Grid3x3,
  LayoutGrid,
  Layers,
  Maximize2,
  Minimize2,
  MonitorOff,
  Music,
  Pause,
  Pin,
  PinOff,
  Radio,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppSettings, BroadcastState, ObsStatus, Song } from '../../shared/types';
import { apiJson, formatClock } from '../lib/api';
import { buildSlidesFromSections, findMatchingSanctuarySlideIndex } from '../../shared/lyricsParser';

interface MiniStreamDeckProps {
  state: BroadcastState;
  settings: AppSettings | null;
  obsStatus: ObsStatus | null;
  emit: (event: string, payload?: unknown) => void;
}

type MiniTab = 'show' | 'layouts' | 'stingers' | 'obs';

interface MiniPad {
  id: string;
  label: string;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  danger?: boolean;
  onClick: () => void;
}

interface DocumentPiPApi {
  requestWindow: (opts?: { width?: number; height?: number }) => Promise<Window>;
  window?: Window | null;
}

function copyStylesToWindow(targetWin: Window) {
  const doc = targetWin.document;
  doc.documentElement.className = document.documentElement.className;
  doc.documentElement.style.cssText = document.documentElement.style.cssText;
  doc.body.style.margin = '0';
  doc.body.style.padding = '0';
  doc.body.style.backgroundColor = '#0e0e10';
  doc.body.style.overflow = 'hidden';

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      if (sheet.href) {
        const link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.href = sheet.href;
        doc.head.appendChild(link);
      } else {
        const rules = Array.from(sheet.cssRules).map((r) => r.cssText).join('\n');
        const style = doc.createElement('style');
        style.textContent = rules;
        doc.head.appendChild(style);
      }
    } catch {
      if (sheet.href) {
        const link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.href = sheet.href;
        doc.head.appendChild(link);
      }
    }
  }
}

/**
 * Compact, Minimizable Floating Stream Deck with OS-Level Always-On-Top Overlay (Document PiP).
 * Click "Pin On Top" to float above all browser tabs AND above OBS Studio / EasyWorship / other windows.
 */
export const MiniStreamDeck: React.FC<MiniStreamDeckProps> = ({
  state,
  settings,
  obsStatus,
  emit,
}) => {
  const [minimized, setMinimized] = useState<boolean>(() => {
    const saved = localStorage.getItem('nl_mini_deck_minimized');
    return saved === null ? true : saved === '1';
  });
  const [tab, setTab] = useState<MiniTab>('show');
  const [songs, setSongs] = useState<Song[]>([]);
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [pipCollapsed, setPipCollapsed] = useState<boolean>(false);
  const [quickBibleRef, setQuickBibleRef] = useState('');
  const [quickBibleBi, setQuickBibleBi] = useState(false);

  const fireQuickBible = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickBibleRef.trim()) return;
    try {
      const res = await apiJson<{
        book: string;
        chapter: number;
        verseRange: string;
        reference: string;
        translation: string;
        text: string;
        bilingual: boolean;
        secondaryTranslation?: string;
        secondaryReference?: string;
        secondaryText?: string;
      }>(
        `/api/scripture/quick?ref=${encodeURIComponent(quickBibleRef.trim())}&translation=KJV&bilingual=${quickBibleBi ? '1' : '0'}`
      );
      emit('broadcast:scripture', {
        visible: true,
        reference: res.reference,
        book: res.book,
        chapter: res.chapter,
        verseRange: res.verseRange,
        translation: res.translation,
        text: res.text,
        displayMode: 'lower-third',
        bilingual: res.bilingual,
        secondaryTranslation: res.secondaryTranslation || '',
        secondaryReference: res.secondaryReference || '',
        secondaryText: res.secondaryText || '',
      });
      setQuickBibleRef('');
    } catch {
      // keep text so operator can correct typo
    }
  };

  useEffect(() => {
    localStorage.setItem('nl_mini_deck_minimized', minimized ? '1' : '0');
  }, [minimized]);

  useEffect(() => {
    apiJson<Song[]>('/api/songs').then(setSongs).catch(() => {});
  }, []);

  // Keep dynamic theme CSS variables synced inside the Always-On-Top window
  useEffect(() => {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.document.documentElement.style.cssText = document.documentElement.style.cssText;
    }
  }, [pipWindow, settings?.uiTheme, settings?.customAccentColor]);

  // Clean up PiP window on unmount
  useEffect(() => {
    return () => {
      if (pipWindow && !pipWindow.closed) {
        pipWindow.close();
      }
    };
  }, [pipWindow]);

  const accent = settings?.lowerThirdStyle?.accentColor || '#CFAF78';

  const openAlwaysOnTop = async (startCollapsed = false) => {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.focus();
      return;
    }
    const dpip = (window as unknown as { documentPictureInPicture?: DocumentPiPApi })
      .documentPictureInPicture;
    if (!dpip) {
      // Fallback for browsers without Document PiP (Firefox/Safari)
      window.open('/deck', 'nl_stream_deck', 'popup,width=450,height=340');
      return;
    }
    try {
      const win = await dpip.requestWindow({
        width: startCollapsed ? 390 : 440,
        height: startCollapsed ? 68 : 265,
      });
      copyStylesToWindow(win);
      win.document.title = 'New Life Stream Deck (Always On Top)';
      win.addEventListener('pagehide', () => {
        setPipWindow(null);
      });
      setPipCollapsed(startCollapsed);
      setPipWindow(win);
      setMinimized(true);
    } catch {
      window.open('/deck', 'nl_stream_deck', 'popup,width=450,height=340');
    }
  };

  const closeAlwaysOnTop = () => {
    if (pipWindow && !pipWindow.closed) {
      pipWindow.close();
    }
    setPipWindow(null);
  };

  const togglePipCollapsed = () => {
    const next = !pipCollapsed;
    setPipCollapsed(next);
    if (pipWindow && !pipWindow.closed) {
      try {
        pipWindow.resizeTo(next ? 390 : 440, next ? 68 : 265);
      } catch {
        // some platforms lock resize
      }
    }
  };

  const stepLyrics = (delta: number) => {
    const song = songs.find((s) => s.id === state.lyrics.songId) || songs[0];
    if (!song) return;
    const lsSlides = buildSlidesFromSections(
      song.sections,
      settings?.livestreamLyricsStyle?.maxLines || 2
    );
    const sancSlides = buildSlidesFromSections(
      song.sections,
      settings?.sanctuaryLyricsStyle?.maxLines || 4
    );
    if (!lsSlides.length) return;
    const base =
      state.lyrics.visible && state.lyrics.songId === song.id ? state.lyrics.livestreamSlideIndex : -1;
    const nextIdx = Math.max(0, Math.min(lsSlides.length - 1, base + delta));
    const slide = lsSlides[nextIdx];
    const nextSlide = lsSlides[nextIdx + 1] || null;
    const sancIdx = findMatchingSanctuarySlideIndex(slide, sancSlides);
    const sancSlide = sancSlides[sancIdx] || slide;

    emit('broadcast:lyrics', {
      visible: true,
      blank: false,
      songId: song.id,
      songTitle: song.title,
      artist: song.artist,
      sectionLabel: slide.sectionLabel,
      livestreamSlideIndex: nextIdx,
      livestreamLines: slide.lines,
      nextLivestreamLines: nextSlide ? nextSlide.lines : [],
      livestreamTotalSlides: lsSlides.length,
      sanctuarySlideIndex: sancIdx,
      sanctuaryLines: sancSlide.lines,
      sanctuaryTotalSlides: sancSlides.length,
    });
  };

  const stepPresentation = (delta: number) => {
    if (!state.presentation.fileUrl) return;
    const next = Math.max(
      1,
      Math.min(state.presentation.totalPages || 1, state.presentation.currentPage + delta)
    );
    emit('broadcast:presentation', { visible: true, blackScreen: false, currentPage: next });
  };

  const showPads: MiniPad[] = [
    {
      id: 'lp',
      label: 'Prev Lyric',
      sub: state.lyrics.visible ? `${state.lyrics.livestreamSlideIndex + 1}/${state.lyrics.livestreamTotalSlides || 1}` : '—',
      icon: ChevronLeft,
      onClick: () => stepLyrics(-1),
    },
    {
      id: 'ln',
      label: 'Next Lyric',
      sub: 'Live',
      icon: ChevronRight,
      active: state.lyrics.visible && !state.lyrics.blank,
      onClick: () => stepLyrics(1),
    },
    {
      id: 'lc',
      label: 'Clear Lyric',
      icon: Music,
      onClick: () => emit('broadcast:lyricsClear'),
    },
    {
      id: 'pp',
      label: 'Prev Slide',
      sub: state.presentation.visible ? `${state.presentation.currentPage}/${state.presentation.totalPages}` : 'Slides',
      icon: ChevronLeft,
      onClick: () => stepPresentation(-1),
    },
    {
      id: 'pn',
      label: 'Next Slide',
      sub: 'Live',
      icon: ChevronRight,
      active: state.presentation.visible && !state.presentation.blackScreen,
      onClick: () => stepPresentation(1),
    },
    {
      id: 'tm',
      label: state.countdown.status === 'running' ? 'Pause' : 'Timer',
      sub: formatClock(state.countdown.remainingSeconds),
      icon: state.countdown.status === 'running' ? Pause : Clock,
      active: state.countdown.status === 'running',
      onClick: () =>
        state.countdown.status === 'running'
          ? emit('broadcast:countdownPause')
          : state.countdown.status === 'paused'
            ? emit('broadcast:countdownResume')
            : emit('broadcast:countdownStart'),
    },
    {
      id: 'vl',
      label: 'Video Loop',
      sub: state.videoLoop.visible ? 'On' : 'Off',
      icon: Film,
      active: state.videoLoop.visible,
      onClick: () =>
        emit('broadcast:videoLoop', {
          visible: !state.videoLoop.visible,
          title: 'Thanksgiving 1080p60 Loop',
          fileUrl: '/media/files/thanksgiving-live-loop-1080p60.mp4',
          loop: true,
          playing: true,
          muted: true,
        }),
    },
    {
      id: 'hg',
      label: state.graphicsHidden ? 'Show GFX' : 'Hide GFX',
      icon: EyeOff,
      danger: state.graphicsHidden,
      onClick: () => emit('broadcast:graphicsHidden', !state.graphicsHidden),
    },
    {
      id: 'bl',
      label: state.emergencyBlank ? 'Unblank' : 'Blank',
      icon: MonitorOff,
      danger: true,
      active: state.emergencyBlank,
      onClick: () => emit('broadcast:emergencyBlank', !state.emergencyBlank),
    },
    {
      id: 'op',
      label: 'Silk Veil',
      sub: 'Stinger',
      icon: Sparkles,
      onClick: () =>
        emit('broadcast:transition', {
          type: 'curtain-wipe',
          eyebrow: 'New Life Church',
          title: 'Sunday Worship',
          subtitle: 'Welcome',
          accentColor: accent,
          durationMs: 4200,
        }),
    },
  ];

  const layoutPads: MiniPad[] = [
    {
      id: 'c1',
      label: '1F Main',
      sub: 'Cam 1',
      icon: Camera,
      active: state.cameras.activeId === '1',
      onClick: () => emit('broadcast:cameraActive', '1'),
    },
    {
      id: 'c2',
      label: '1F Angle 2',
      sub: 'Cam 2',
      icon: Camera,
      active: state.cameras.activeId === '2',
      onClick: () => emit('broadcast:cameraActive', '2'),
    },
    {
      id: 'c3',
      label: '2F Band',
      sub: 'Cam 3',
      icon: Camera,
      active: state.cameras.activeId === '3',
      onClick: () => emit('broadcast:cameraActive', '3'),
    },
    {
      id: 'ad',
      label: 'Auto-Cam',
      sub: state.cameras.autoDirector?.enabled ? `${state.cameras.autoDirector.intervalSec}s ON` : 'Worship',
      icon: Sparkles,
      active: Boolean(state.cameras.autoDirector?.enabled),
      onClick: () =>
        emit('broadcast:cameraAutoDirector', {
          enabled: !state.cameras.autoDirector?.enabled,
        }),
    },
    {
      id: 'l-cam',
      label: 'Full Cam',
      icon: LayoutGrid,
      active: state.programLayout === 'full-cam',
      onClick: () => emit('broadcast:programLayout', 'full-cam'),
    },
    {
      id: 'l-sld',
      label: 'Full Slides',
      icon: LayoutGrid,
      active: state.programLayout === 'full-slides',
      onClick: () => emit('broadcast:programLayout', 'full-slides'),
    },
    {
      id: 'l-70',
      label: '70/30 Split',
      sub: 'Slides+1F',
      icon: LayoutGrid,
      active: state.programLayout === 'split-70-30',
      onClick: () => emit('broadcast:programLayout', 'split-70-30'),
    },
    {
      id: 'l-pip-br',
      label: 'Slides+PiP',
      sub: 'Bot-Right',
      icon: LayoutGrid,
      active: state.programLayout === 'pip-cam-br',
      onClick: () => emit('broadcast:programLayout', 'pip-cam-br'),
    },
    {
      id: 'l-cam-tr',
      label: 'Cam+Slide',
      sub: 'Top-Right',
      icon: LayoutGrid,
      active: state.programLayout === 'pip-slides-tr',
      onClick: () => emit('broadcast:programLayout', 'pip-slides-tr'),
    },
    {
      id: 'l-band-split',
      label: '1F+2F Split',
      sub: 'Worship',
      icon: LayoutGrid,
      active: state.programLayout === 'cam-split-worship',
      onClick: () => emit('broadcast:programLayout', 'cam-split-worship'),
    },
    {
      id: 'l-band-pip',
      label: '1F+2F PiP',
      sub: 'Band Inset',
      icon: LayoutGrid,
      active: state.programLayout === 'cam-pip-band',
      onClick: () => emit('broadcast:programLayout', 'cam-pip-band'),
    },
  ];

  const stingerPads: MiniPad[] = [
    {
      id: 's1',
      label: 'Silk Veil',
      sub: 'Opening',
      icon: Sparkles,
      onClick: () =>
        emit('broadcast:transition', {
          type: 'curtain-wipe',
          eyebrow: 'New Life Church',
          title: 'The Unspeakable Gift',
          subtitle: 'Service Opening',
          accentColor: accent,
          durationMs: 4200,
        }),
    },
    {
      id: 's2',
      label: 'Letterbox',
      sub: 'The Word',
      icon: Sparkles,
      onClick: () =>
        emit('broadcast:transition', {
          type: 'split-shutter',
          eyebrow: 'The Word',
          title: '2 Corinthians 9:15',
          subtitle: 'New Life Church',
          accentColor: accent,
          durationMs: 4200,
        }),
    },
    {
      id: 's3',
      label: 'Msg 1',
      sub: 'Isa 9:6',
      icon: Layers,
      onClick: () =>
        emit('broadcast:transition', {
          type: 'chapter-matte',
          eyebrow: 'Message 01',
          title: 'Gift Was Promised',
          subtitle: 'Isaiah 9:6',
          artworkUrl: '/media/files/chapter-promised-1920x1080.png',
          accentColor: accent,
          durationMs: 4500,
        }),
    },
    {
      id: 's4',
      label: 'Msg 2',
      sub: 'Jn 1:14',
      icon: Layers,
      onClick: () =>
        emit('broadcast:transition', {
          type: 'chapter-matte',
          eyebrow: 'Message 02',
          title: 'Gift Was Manifested',
          subtitle: 'John 1:14',
          artworkUrl: '/media/files/chapter-manifested-1920x1080.png',
          accentColor: accent,
          durationMs: 4500,
        }),
    },
    {
      id: 's5',
      label: 'Msg 3',
      sub: 'Col 2:6-7',
      icon: Layers,
      onClick: () =>
        emit('broadcast:transition', {
          type: 'chapter-matte',
          eyebrow: 'Message 03',
          title: 'Received With Gratitude',
          subtitle: 'Colossians 2:6–7',
          artworkUrl: '/media/files/chapter-gratitude-1920x1080.png',
          accentColor: accent,
          durationMs: 4500,
        }),
    },
    {
      id: 's6',
      label: 'Mist Sweep',
      sub: 'Closing',
      icon: Sparkles,
      onClick: () =>
        emit('broadcast:transition', {
          type: 'ribbon-sweep',
          eyebrow: 'Benediction',
          title: 'God Bless You',
          subtitle: 'New Life Church',
          accentColor: accent,
          durationMs: 4200,
        }),
    },
  ];

  const obsPads: MiniPad[] = obsStatus?.connected
    ? [
        ...obsStatus.scenes.slice(0, 6).map((scene) => ({
          id: `sc-${scene}`,
          label: scene,
          sub: scene === obsStatus.currentScene ? 'PGM' : 'Scene',
          icon: Radio,
          active: scene === obsStatus.currentScene,
          onClick: () =>
            apiJson('/api/obs/scene', { method: 'POST', body: JSON.stringify({ sceneName: scene }) }),
        })),
        ...obsStatus.audioInputs.slice(0, 4).map((a) => ({
          id: `au-${a.inputName}`,
          label: a.inputName,
          sub: a.inputMuted ? 'Muted' : 'Live',
          icon: a.inputMuted ? VolumeX : Volume2,
          danger: a.inputMuted,
          onClick: () =>
            apiJson('/api/obs/audio-mute', {
              method: 'POST',
              body: JSON.stringify({ inputName: a.inputName, muted: !a.inputMuted }),
            }),
        })),
      ]
    : [];

  const pads =
    tab === 'show'
      ? showPads
      : tab === 'layouts'
        ? layoutPads
        : tab === 'stingers'
          ? stingerPads
          : obsPads;

  const renderDeckBody = (inPip: boolean) => (
    <div
      className={
        inPip
          ? 'w-full h-full bg-[#111114] text-studio-ink flex flex-col overflow-hidden select-none'
          : 'fixed bottom-3 left-1/2 -translate-x-1/2 z-50 w-[430px] max-w-[94vw] rounded-xl bg-[#111114]/96 border border-white/15 shadow-[0_18px_48px_rgba(0,0,0,0.78)] overflow-hidden select-none'
      }
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between px-2.5 py-2 bg-[#17171b] border-b border-white/10 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Grid3x3 className="w-3.5 h-3.5 text-studio-accent shrink-0" />
          <div className="flex items-center gap-0.5 text-[11px]">
            {(
              [
                ['show', 'Show'],
                ['layouts', 'Cam'],
                ['stingers', 'Stingers'],
                ['obs', 'OBS'],
              ] as Array<[MiniTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  tab === id ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {inPip ? (
            <>
              <button
                onClick={togglePipCollapsed}
                className="p-1 rounded text-studio-muted hover:text-studio-ink cursor-pointer"
                title="Collapse to compact bar"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={closeAlwaysOnTop}
                className="p-1 rounded text-studio-accent hover:text-white cursor-pointer"
                title="Unpin Always-On-Top overlay"
              >
                <PinOff className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => void openAlwaysOnTop(false)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-studio-surface border border-studio text-[10px] font-semibold text-studio-accent hover:border-white/30 cursor-pointer"
                title="Lock Stream Deck Always On Top — stays above all Chrome tabs, OBS, and Windows apps"
              >
                <Pin className="w-3 h-3" /> Pin On Top
              </button>
              <a
                href="/deck"
                target="_blank"
                rel="noreferrer"
                className="p-1 rounded text-studio-muted hover:text-studio-ink"
                title="Open standalone /deck window"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={() => setMinimized(true)}
                className="p-1 rounded text-studio-muted hover:text-studio-ink cursor-pointer"
                title="Minimize Stream Deck"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sleek 5-Column Compact Pads */}
      <div className="p-2.5 flex-1 overflow-y-auto space-y-2">
        {pads.length === 0 ? (
          <div className="py-5 text-center text-[11px] text-studio-muted">
            Connect OBS to show live Scene &amp; Audio pads.
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-1.5">
            {pads.map((pad) => {
              const Icon = pad.icon;
              return (
                <button
                  key={pad.id}
                  onClick={pad.onClick}
                  className={`h-[64px] rounded-lg px-1 py-1.5 flex flex-col items-center justify-center text-center gap-0.5 border transition-all active:scale-95 cursor-pointer ${
                    pad.active && pad.danger
                      ? 'bg-[#e53935] border-red-300 text-white'
                      : pad.active
                        ? 'bg-[#2a1212] border-[#e53935] text-white'
                        : pad.danger
                          ? 'bg-[#1c1111] border-red-900/70 text-red-200 hover:border-red-500'
                          : 'bg-[#1a1a1f] border-white/10 text-studio-ink hover:border-white/30'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      pad.active ? 'text-white' : pad.danger ? 'text-red-400' : 'text-studio-accent'
                    }`}
                  />
                  <span className="text-[10px] font-semibold leading-none truncate max-w-full">
                    {pad.label}
                  </span>
                  {'sub' in pad && pad.sub && (
                    <span className="text-[9px] opacity-65 leading-none truncate max-w-full">
                      {pad.sub}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {tab === 'show' && (
          <form onSubmit={(e) => void fireQuickBible(e)} className="flex items-center gap-1.5 pt-1 border-t border-white/10">
            <BookOpen className="w-3.5 h-3.5 text-studio-accent shrink-0" />
            <input
              value={quickBibleRef}
              onChange={(e) => setQuickBibleRef(e.target.value)}
              placeholder='Quick verse (e.g. "2 cor 9:15")'
              className="studio-input flex-1 px-2 py-1 rounded text-[11px] min-w-0"
            />
            <button
              type="button"
              onClick={() => setQuickBibleBi((v) => !v)}
              className={`px-1.5 py-1 rounded text-[10px] font-semibold cursor-pointer shrink-0 ${
                quickBibleBi ? 'btn-primary' : 'btn-surface'
              }`}
              title="Toggle KJV + Bisaya bilingual"
            >
              EN+BIS
            </button>
            <button
              type="submit"
              className="btn-primary px-2 py-1 rounded text-[10px] font-semibold cursor-pointer shrink-0"
            >
              Live
            </button>
          </form>
        )}
      </div>
    </div>
  );

  const renderCollapsedPipBar = () => (
    <div className="w-full h-full bg-[#111114] text-studio-ink px-2.5 flex items-center justify-between gap-1.5 select-none">
      <button
        onClick={togglePipCollapsed}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-studio-ink hover:text-white cursor-pointer"
        title="Expand Stream Deck"
      >
        <Grid3x3 className="w-3.5 h-3.5 text-studio-accent" />
        <span>Deck</span>
        <Maximize2 className="w-3 h-3 text-studio-muted" />
      </button>

      <div className="flex items-center gap-1 text-[11px]">
        <button
          onClick={() => stepLyrics(1)}
          className="px-2 py-1 rounded bg-[#1d1d22] border border-white/10 hover:border-white/30 font-medium cursor-pointer"
        >
          Next Lyric
        </button>
        <button
          onClick={() => stepPresentation(1)}
          className="px-2 py-1 rounded bg-[#1d1d22] border border-white/10 hover:border-white/30 font-medium cursor-pointer"
        >
          Next Slide
        </button>
        <button
          onClick={() => emit('broadcast:emergencyBlank', !state.emergencyBlank)}
          className={`px-2 py-1 rounded font-semibold cursor-pointer ${
            state.emergencyBlank ? 'bg-[#e53935] text-white' : 'bg-red-950/60 border border-red-800/60 text-red-200'
          }`}
        >
          {state.emergencyBlank ? 'Unblank' : 'Blank'}
        </button>
        <button
          onClick={closeAlwaysOnTop}
          className="p-1 text-studio-muted hover:text-white cursor-pointer"
          title="Close Always-On-Top Overlay"
        >
          <PinOff className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  // If Always-On-Top Document PiP window is open, portal the live deck into it!
  if (pipWindow && !pipWindow.closed) {
    return (
      <>
        {createPortal(
          pipCollapsed ? renderCollapsedPipBar() : renderDeckBody(true),
          pipWindow.document.body
        )}
        <button
          onClick={closeAlwaysOnTop}
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-studio-panel border border-studio shadow-[0_8px_24px_rgba(0,0,0,0.65)] text-xs font-medium text-studio-accent cursor-pointer"
          title="Stream Deck is pinned Always On Top — click to return it to this window"
        >
          <Pin className="w-3.5 h-3.5" />
          <span>Stream Deck Pinned On Top</span>
        </button>
      </>
    );
  }

  // Minimized pill centered cleanly at the bottom (with 1-click Pin On Top icon)
  if (minimized) {
    return (
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 inline-flex items-center rounded-full bg-studio-panel border border-studio shadow-[0_8px_24px_rgba(0,0,0,0.65)] overflow-hidden text-xs font-medium text-studio-ink">
        <button
          onClick={() => setMinimized(false)}
          className="inline-flex items-center gap-2 pl-4 pr-3 py-1.5 hover:bg-white/5 cursor-pointer"
          title="Open Stream Deck"
        >
          <Grid3x3 className="w-3.5 h-3.5 text-studio-accent" />
          <span>Stream Deck</span>
        </button>
        <div className="w-[1px] h-4 bg-white/10" />
        <button
          onClick={() => void openAlwaysOnTop(false)}
          className="px-3 py-1.5 text-studio-muted hover:text-studio-accent hover:bg-white/5 cursor-pointer"
          title="Pin Always On Top (stays visible over OBS, other tabs & Windows apps)"
        >
          <Pin className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return renderDeckBody(false);
};
