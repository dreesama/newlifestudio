import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  Film,
  LayoutGrid,
  Layers,
  MonitorOff,
  Music,
  Pause,
  Play,
  QrCode,
  Radio,
  Sparkles,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import { useBroadcastConnection } from '../lib/socket';
import { apiJson, formatClock } from '../lib/api';
import { applyStudioTheme } from '../lib/theme';
import type { Song } from '../../shared/types';
import { buildSlidesFromSections, findMatchingSanctuarySlideIndex } from '../../shared/lyricsParser';

type DeckPage = 'show' | 'layouts' | 'overlays' | 'obs';

interface DeckButton {
  id: string;
  label: string;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  danger?: boolean;
  accent?: boolean;
  onPress: () => void;
}

/**
 * /deck — Standalone Touch Stream Deck for Phone, Tablet (LAN), or Side Window.
 * Real live tally indicators, 1-tap worship/slide/stinger/video/OBS controls.
 */
export const StreamDeckRenderer: React.FC = () => {
  const { state, settings, obsStatus, socketConnected, emit } = useBroadcastConnection('operator');
  const [page, setPage] = useState<DeckPage>('show');
  const [size, setSize] = useState<'compact' | 'medium'>('compact');
  const [minimized, setMinimized] = useState(false);
  const [songs, setSongs] = useState<Song[]>([]);

  useEffect(() => {
    if (settings) {
      applyStudioTheme(settings.uiTheme || 'charcoal-neutral', settings.customAccentColor);
    }
  }, [settings?.uiTheme, settings?.customAccentColor]);

  useEffect(() => {
    apiJson<Song[]>('/api/songs').then(setSongs).catch(() => {});
  }, []);

  if (!state) {
    return (
      <div className="w-screen h-screen bg-[#0c0c0e] text-zinc-400 flex items-center justify-center text-sm">
        Connecting Stream Deck...
      </div>
    );
  }

  const accent = settings?.lowerThirdStyle?.accentColor || '#CFAF78';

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
    const base = state.lyrics.visible && state.lyrics.songId === song.id ? state.lyrics.livestreamSlideIndex : -1;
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

  const showPads: DeckButton[] = [
    {
      id: 'lyric-prev',
      label: 'Prev Lyric',
      sub: state.lyrics.visible
        ? `${state.lyrics.livestreamSlideIndex + 1}/${state.lyrics.livestreamTotalSlides || 1}`
        : 'Standby',
      icon: ChevronLeft,
      onPress: () => stepLyrics(-1),
    },
    {
      id: 'lyric-next',
      label: 'Next Lyric',
      sub: state.lyrics.songTitle || 'Start Song',
      icon: ChevronRight,
      active: state.lyrics.visible && !state.lyrics.blank,
      onPress: () => stepLyrics(1),
    },
    {
      id: 'lyric-clear',
      label: 'Clear Lyrics',
      sub: state.lyrics.visible ? 'On Air' : 'Clear',
      icon: Music,
      onPress: () => emit('broadcast:lyricsClear'),
    },
    {
      id: 'slide-prev',
      label: 'Prev Slide',
      sub: state.presentation.visible
        ? `${state.presentation.currentPage}/${state.presentation.totalPages}`
        : 'Slides',
      icon: ChevronLeft,
      onPress: () => stepPresentation(-1),
    },
    {
      id: 'slide-next',
      label: 'Next Slide',
      sub: state.presentation.title || 'Slides',
      icon: ChevronRight,
      active: state.presentation.visible && !state.presentation.blackScreen,
      onPress: () => stepPresentation(1),
    },
    {
      id: 'countdown',
      label: state.countdown.status === 'running' ? 'Pause Timer' : 'Start Timer',
      sub: formatClock(state.countdown.remainingSeconds),
      icon: state.countdown.status === 'running' ? Pause : Clock,
      active: state.countdown.status === 'running',
      onPress: () =>
        state.countdown.status === 'running'
          ? emit('broadcast:countdownPause')
          : state.countdown.status === 'paused'
            ? emit('broadcast:countdownResume')
            : emit('broadcast:countdownStart'),
    },
    {
      id: 'stinger-open',
      label: 'Opening',
      sub: 'Curtain Wipe',
      icon: Sparkles,
      accent: true,
      onPress: () =>
        emit('broadcast:transition', {
          type: 'curtain-wipe',
          eyebrow: 'New Life Church',
          title: 'The Unspeakable Gift',
          subtitle: 'Welcome to Worship',
          accentColor: accent,
          durationMs: 2600,
        }),
    },
    {
      id: 'stinger-word',
      label: 'Word Bumper',
      sub: 'Split Shutter',
      icon: Sparkles,
      accent: true,
      onPress: () =>
        emit('broadcast:transition', {
          type: 'split-shutter',
          eyebrow: 'The Ministry of the Word',
          title: '2 Corinthians 9:15',
          subtitle: 'New Life Church',
          accentColor: accent,
          durationMs: 2600,
        }),
    },
    {
      id: 'stinger-ch1',
      label: 'Message 1',
      sub: 'Isaiah 9:6',
      icon: Layers,
      onPress: () =>
        emit('broadcast:transition', {
          type: 'chapter-matte',
          eyebrow: 'Message 01',
          title: 'Gift Was Promised',
          subtitle: 'Isaiah 9:6',
          artworkUrl: '/media/files/chapter-promised-1920x1080.png',
          accentColor: accent,
          durationMs: 2800,
        }),
    },
    {
      id: 'stinger-ch2',
      label: 'Message 2',
      sub: 'John 1:14',
      icon: Layers,
      onPress: () =>
        emit('broadcast:transition', {
          type: 'chapter-matte',
          eyebrow: 'Message 02',
          title: 'Gift Was Manifested',
          subtitle: 'John 1:14',
          artworkUrl: '/media/files/chapter-manifested-1920x1080.png',
          accentColor: accent,
          durationMs: 2800,
        }),
    },
    {
      id: 'stinger-ch3',
      label: 'Message 3',
      sub: 'Col 2:6–7',
      icon: Layers,
      onPress: () =>
        emit('broadcast:transition', {
          type: 'chapter-matte',
          eyebrow: 'Message 03',
          title: 'Received With Gratitude',
          subtitle: 'Colossians 2:6–7',
          artworkUrl: '/media/files/chapter-gratitude-1920x1080.png',
          accentColor: accent,
          durationMs: 2800,
        }),
    },
    {
      id: 'video-loop',
      label: 'Video Loop',
      sub: state.videoLoop.visible ? 'Playing' : 'Stopped',
      icon: Film,
      active: state.videoLoop.visible,
      onPress: () =>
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
      id: 'scripture-toggle',
      label: 'Scripture',
      sub: state.scripture.visible ? state.scripture.reference : 'Hide / Show',
      icon: BookOpen,
      active: state.scripture.visible,
      onPress: () => emit('broadcast:scripture', { visible: !state.scripture.visible }),
    },
    {
      id: 'hide-gfx',
      label: state.graphicsHidden ? 'Show GFX' : 'Hide GFX',
      sub: 'All Overlays',
      icon: EyeOff,
      danger: state.graphicsHidden,
      onPress: () => emit('broadcast:graphicsHidden', !state.graphicsHidden),
    },
    {
      id: 'blank',
      label: state.emergencyBlank ? 'UNBLANK' : 'BLANK ALL',
      sub: 'Emergency',
      icon: MonitorOff,
      danger: true,
      active: state.emergencyBlank,
      onPress: () => emit('broadcast:emergencyBlank', !state.emergencyBlank),
    },
  ];

  const overlayPads: DeckButton[] = [
    {
      id: 'bug',
      label: 'Channel Bug',
      sub: state.channelBug.visible ? 'On Air' : 'Off',
      icon: Radio,
      active: state.channelBug.visible,
      onPress: () => emit('broadcast:bug', { visible: !state.channelBug.visible }),
    },
    {
      id: 'ticker',
      label: 'Ticker Bar',
      sub: state.ticker.visible ? 'Scrolling' : 'Off',
      icon: Layers,
      active: state.ticker.visible,
      onPress: () => emit('broadcast:ticker', { visible: !state.ticker.visible }),
    },
    {
      id: 'qr',
      label: 'QR Code',
      sub: state.qrOverlay.visible ? state.qrOverlay.title : 'Off',
      icon: QrCode,
      active: state.qrOverlay.visible,
      onPress: () => emit('broadcast:qr', { visible: !state.qrOverlay.visible }),
    },
    {
      id: 'gfx-clear',
      label: 'Hide Graphic',
      sub: state.graphics.visible ? state.graphics.name : 'Clear',
      icon: EyeOff,
      onPress: () => emit('broadcast:graphicHide'),
    },
    {
      id: 'pres-black',
      label: 'Black Slides',
      sub: state.presentation.blackScreen ? 'Black' : 'Normal',
      icon: MonitorOff,
      active: state.presentation.blackScreen,
      onPress: () => emit('broadcast:presentation', { blackScreen: !state.presentation.blackScreen }),
    },
    {
      id: 'close-stinger',
      label: 'Closing',
      sub: 'Ribbon Sweep',
      icon: Play,
      accent: true,
      onPress: () =>
        emit('broadcast:transition', {
          type: 'ribbon-sweep',
          eyebrow: 'Benediction',
          title: 'God Bless You',
          subtitle: 'New Life Church of Jesus Christ',
          accentColor: accent,
          durationMs: 2800,
        }),
    },
  ];

  const obsPads: DeckButton[] = obsStatus?.connected
    ? [
        ...obsStatus.scenes.map((scene) => ({
          id: `scene-${scene}`,
          label: scene,
          sub: scene === obsStatus.currentScene ? 'PROGRAM' : 'OBS Scene',
          icon: Radio,
          active: scene === obsStatus.currentScene,
          onPress: () =>
            apiJson('/api/obs/scene', { method: 'POST', body: JSON.stringify({ sceneName: scene }) }),
        })),
        ...obsStatus.audioInputs.map((a) => ({
          id: `aud-${a.inputName}`,
          label: a.inputName,
          sub: a.inputMuted ? 'MUTED' : `${a.inputVolumeDb.toFixed(0)} dB`,
          icon: a.inputMuted ? VolumeX : Volume2,
          danger: a.inputMuted,
          onPress: () =>
            apiJson('/api/obs/audio-mute', {
              method: 'POST',
              body: JSON.stringify({ inputName: a.inputName, muted: !a.inputMuted }),
            }),
        })),
      ]
    : [];

  const layoutPads: DeckButton[] = [
    {
      id: 'cam-1',
      label: '1F Main',
      sub: 'Cam 1',
      icon: Camera,
      active: state.cameras.activeId === '1',
      onPress: () => emit('broadcast:cameraActive', '1'),
    },
    {
      id: 'cam-2',
      label: '1F Angle 2',
      sub: 'Cam 2',
      icon: Camera,
      active: state.cameras.activeId === '2',
      onPress: () => emit('broadcast:cameraActive', '2'),
    },
    {
      id: 'cam-3',
      label: '2F Band',
      sub: 'Cam 3',
      icon: Camera,
      active: state.cameras.activeId === '3',
      onPress: () => emit('broadcast:cameraActive', '3'),
    },
    {
      id: 'lay-full-cam',
      label: 'Full Cam',
      sub: 'Camera Only',
      icon: LayoutGrid,
      active: state.programLayout === 'full-cam',
      onPress: () => emit('broadcast:programLayout', 'full-cam'),
    },
    {
      id: 'lay-full-slides',
      label: 'Full Slides',
      sub: 'Slides Only',
      icon: LayoutGrid,
      active: state.programLayout === 'full-slides',
      onPress: () => emit('broadcast:programLayout', 'full-slides'),
    },
    {
      id: 'lay-70-30',
      label: '70/30 Split',
      sub: 'Slides + 1F',
      icon: LayoutGrid,
      active: state.programLayout === 'split-70-30',
      accent: true,
      onPress: () => emit('broadcast:programLayout', 'split-70-30'),
    },
    {
      id: 'lay-pip-br',
      label: 'Slides + PiP',
      sub: 'Cam Bot-Right',
      icon: LayoutGrid,
      active: state.programLayout === 'pip-cam-br',
      accent: true,
      onPress: () => emit('broadcast:programLayout', 'pip-cam-br'),
    },
    {
      id: 'lay-cam-tr',
      label: 'Cam + Slide',
      sub: 'Slide Top-Right',
      icon: LayoutGrid,
      active: state.programLayout === 'pip-slides-tr',
      onPress: () => emit('broadcast:programLayout', 'pip-slides-tr'),
    },
    {
      id: 'lay-band-split',
      label: '1F + 2F Split',
      sub: 'Pulpit + Band',
      icon: LayoutGrid,
      active: state.programLayout === 'cam-split-worship',
      accent: true,
      onPress: () => emit('broadcast:programLayout', 'cam-split-worship'),
    },
    {
      id: 'lay-band-pip',
      label: '1F + 2F PiP',
      sub: 'Band Inset',
      icon: LayoutGrid,
      active: state.programLayout === 'cam-pip-band',
      accent: true,
      onPress: () => emit('broadcast:programLayout', 'cam-pip-band'),
    },
  ];

  const activePads =
    page === 'show'
      ? showPads
      : page === 'layouts'
        ? layoutPads
        : page === 'overlays'
          ? overlayPads
          : obsPads;

  if (minimized) {
    return (
      <div className="w-screen h-screen bg-[#0a0a0c] text-studio-ink flex items-start justify-start p-3 select-none">
        <div className="inline-flex items-center gap-2 bg-studio-panel border border-studio rounded-full px-3.5 py-2 shadow-xl text-xs">
          <img src="/brand/new-life-logo.png" alt="" className="w-5 h-5 rounded-full" />
          <span className="font-semibold">Stream Deck</span>
          <button
            onClick={() => stepLyrics(1)}
            className="px-2 py-0.5 rounded bg-studio-surface border border-studio hover:border-white/30 cursor-pointer"
          >
            Next Lyric
          </button>
          <button
            onClick={() => emit('broadcast:emergencyBlank', !state.emergencyBlank)}
            className={`px-2 py-0.5 rounded cursor-pointer ${
              state.emergencyBlank ? 'bg-[#e53935] text-white' : 'bg-red-950/60 text-red-200'
            }`}
          >
            {state.emergencyBlank ? 'Unblank' : 'Blank'}
          </button>
          <button
            onClick={() => setMinimized(false)}
            className="p-1 text-studio-muted hover:text-white cursor-pointer"
            title="Expand Stream Deck"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-[100dvh] bg-[#0a0a0c] text-studio-ink flex flex-col p-3 gap-3 select-none overflow-hidden">
      {/* Compact Top Deck Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-studio-panel border border-studio rounded-lg px-3 py-2">
        <div className="flex items-center gap-2.5">
          <img src="/brand/new-life-logo.png" alt="" className="w-6 h-6 rounded-full" />
          <span className="text-xs font-semibold">Stream Deck</span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] ${
              socketConnected ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {socketConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          </span>
        </div>

        <div className="flex items-center gap-1 bg-studio-app p-0.5 rounded border border-studio text-[11px]">
          {(
            [
              ['show', 'Show'],
              ['layouts', 'Cam & Split'],
              ['overlays', 'Overlays'],
              ['obs', `OBS (${obsStatus?.scenes.length || 0})`],
            ] as Array<[DeckPage, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setPage(id)}
              className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                page === id ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 text-[11px]">
          <button
            onClick={() => setSize((s) => (s === 'compact' ? 'medium' : 'compact'))}
            className="btn-surface px-2 py-1 rounded cursor-pointer"
          >
            {size === 'compact' ? 'Compact' : 'Medium'}
          </button>
          <button
            onClick={() => setMinimized(true)}
            className="btn-surface p-1.5 rounded cursor-pointer"
            title="Minimize to Strip"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Hardware Key Matrix */}
      <div className="flex-1 overflow-y-auto flex items-start justify-center pt-1">
        {activePads.length === 0 ? (
          <div className="text-center text-xs text-studio-muted py-10">
            Connect OBS in the main studio to control Scenes &amp; Audio here.
          </div>
        ) : (
          <div
            className={`w-full grid gap-2 ${
              size === 'compact'
                ? 'max-w-xl grid-cols-3 sm:grid-cols-5'
                : 'max-w-3xl grid-cols-3 sm:grid-cols-5'
            }`}
          >
            {activePads.map((pad) => {
              const Icon = pad.icon;
              return (
                <button
                  key={pad.id}
                  onClick={pad.onPress}
                  className={`${
                    size === 'compact' ? 'h-[74px] rounded-xl p-2 gap-1' : 'h-[104px] rounded-xl p-3 gap-1.5'
                  } flex flex-col items-center justify-center text-center border transition-all active:scale-95 cursor-pointer shadow-[0_6px_16px_rgba(0,0,0,0.45)] ${
                    pad.active && pad.danger
                      ? 'bg-[#e53935] border-red-300 text-white'
                      : pad.active
                        ? 'bg-[#2a1212] border-[#e53935] text-white'
                        : pad.danger
                          ? 'bg-[#1c1010] border-red-900/70 text-red-200 hover:border-red-600'
                          : 'bg-[#17171b] border-white/12 text-studio-ink hover:border-white/35'
                  }`}
                  style={
                    pad.accent && !pad.active
                      ? { borderColor: `${accent}88` }
                      : undefined
                  }
                >
                  <Icon
                    className={`${size === 'compact' ? 'w-4 h-4' : 'w-6 h-6'} ${
                      pad.active ? 'text-white' : pad.danger ? 'text-red-400' : 'text-studio-accent'
                    }`}
                  />
                  <div className={`${size === 'compact' ? 'text-[11px]' : 'text-xs'} font-semibold leading-tight truncate max-w-full`}>
                    {pad.label}
                  </div>
                  {pad.sub && (
                    <div className="text-[9px] opacity-70 truncate max-w-full leading-none">
                      {pad.sub}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
