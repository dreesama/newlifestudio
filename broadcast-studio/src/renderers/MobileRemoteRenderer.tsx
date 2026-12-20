import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  FileText,
  Film,
  LayoutGrid,
  MonitorOff,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { Presentation, ProgramLayoutMode, Song } from '../../shared/types';
import { buildSlidesFromSections, findMatchingSanctuarySlideIndex } from '../../shared/lyricsParser';
import { useBroadcastConnection } from '../lib/socket';
import { apiJson, formatClock } from '../lib/api';
import { applyStudioTheme } from '../lib/theme';

type RemoteTab = 'live' | 'lyrics' | 'slides' | 'studio';

const LAYOUT_SCENARIOS: Array<{ id: ProgramLayoutMode; label: string; desc: string }> = [
  { id: 'full-cam', label: 'Full Camera', desc: 'Live camera only' },
  { id: 'full-slides', label: 'Full Slides', desc: 'Presentation only' },
  { id: 'split-70-30', label: '70/30 Split', desc: 'Slides + 1F Pulpit' },
  { id: 'split-50-50', label: '50/50 Split', desc: 'Equal Side-by-Side' },
  { id: 'pip-cam-br', label: 'Slides + Cam BR', desc: 'Cam Bottom-Right' },
  { id: 'pip-cam-bl', label: 'Slides + Cam BL', desc: 'Cam Bottom-Left' },
  { id: 'pip-slides-tr', label: 'Cam + Slide TR', desc: 'Slide Top-Right' },
  { id: 'cam-split-worship', label: '1F + 2F Band Split', desc: 'Pulpit & Musicians' },
  { id: 'cam-pip-band', label: '1F + 2F Band PiP', desc: 'Pulpit + 2F Inset' },
];

const PTZ_SHOTS = [
  { label: 'Wide', zoom: 1.0, panX: 0, panY: 0 },
  { label: 'Medium', zoom: 1.35, panX: 0, panY: -4 },
  { label: 'Pulpit', zoom: 1.75, panX: 0, panY: -8 },
  { label: 'Stage L', zoom: 1.5, panX: -22, panY: -4 },
  { label: 'Stage R', zoom: 1.5, panX: 22, panY: -4 },
];

/**
 * /remote — Dedicated Mobile Remote Control App (PWA & Android APK target)
 * Thumb-friendly wireless controller for church TV/projector & livestream over LAN.
 */
export const MobileRemoteRenderer: React.FC = () => {
  const { socketConnected, reconnecting, state, settings, obsStatus, emit } =
    useBroadcastConnection('operator');
  const [tab, setTab] = useState<RemoteTab>('live');
  const [songs, setSongs] = useState<Song[]>([]);
  const [selectedSongId, setSelectedSongId] = useState<number | null>(null);
  const [songSearch, setSongSearch] = useState('');
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [obsBusy, setObsBusy] = useState(false);
  const [markSaved, setMarkSaved] = useState(false);

  useEffect(() => {
    if (settings) {
      applyStudioTheme(settings.uiTheme || 'charcoal-neutral', settings.customAccentColor);
    }
  }, [settings?.uiTheme, settings?.customAccentColor]);

  useEffect(() => {
    apiJson<Song[]>('/api/songs')
      .then((rows) => {
        setSongs(rows);
        if (rows.length > 0 && selectedSongId === null) {
          setSelectedSongId(rows[0].id);
        }
      })
      .catch(() => {});
    apiJson<Presentation[]>('/api/presentations')
      .then((rows) => setPresentations(rows))
      .catch(() => {});
  }, []);

  // Keep selected song synced if another operator launches a song
  useEffect(() => {
    if (state?.lyrics.songId) {
      setSelectedSongId(state.lyrics.songId);
    }
  }, [state?.lyrics.songId]);

  const activeSong = useMemo(
    () => songs.find((s) => s.id === selectedSongId) || songs[0] || null,
    [songs, selectedSongId]
  );

  const liveSlides = useMemo(() => {
    if (!activeSong) return [];
    const linesPer = settings?.livestreamLyricsStyle.maxLines || 2;
    return buildSlidesFromSections(activeSong.sections, linesPer);
  }, [activeSong, settings?.livestreamLyricsStyle.maxLines]);

  const sanctuarySlides = useMemo(() => {
    if (!activeSong) return [];
    const linesPer = settings?.sanctuaryLyricsStyle.maxLines || 4;
    return buildSlidesFromSections(activeSong.sections, linesPer);
  }, [activeSong, settings?.sanctuaryLyricsStyle.maxLines]);

  const filteredSongs = useMemo(() => {
    const q = songSearch.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(
      (s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
    );
  }, [songs, songSearch]);

  const sendLyricSlide = (song: Song, index: number) => {
    const lsSlides = buildSlidesFromSections(
      song.sections,
      settings?.livestreamLyricsStyle.maxLines || 2
    );
    const sanSlides = buildSlidesFromSections(
      song.sections,
      settings?.sanctuaryLyricsStyle.maxLines || 4
    );
    if (lsSlides.length === 0) return;
    const safeIdx = Math.max(0, Math.min(lsSlides.length - 1, index));
    const slide = lsSlides[safeIdx];
    const nextSlide = lsSlides[safeIdx + 1];
    const sanIdx = findMatchingSanctuarySlideIndex(slide, sanSlides);
    emit('broadcast:lyrics', {
      visible: true,
      blank: false,
      songId: song.id,
      songTitle: song.title,
      artist: song.artist,
      sectionLabel: slide.sectionLabel,
      livestreamSlideIndex: safeIdx,
      livestreamLines: slide.lines,
      nextLivestreamLines: nextSlide ? nextSlide.lines : [],
      livestreamTotalSlides: lsSlides.length,
      sanctuarySlideIndex: sanIdx,
      sanctuaryLines: sanSlides[sanIdx]?.lines || slide.lines,
      sanctuaryTotalSlides: sanSlides.length,
    });
  };

  const stepLyric = (delta: number) => {
    if (!activeSong || liveSlides.length === 0) return;
    const isSameSong = state?.lyrics.songId === activeSong.id && state.lyrics.visible;
    const currentIdx = isSameSong ? state.lyrics.livestreamSlideIndex : -1;
    const nextIdx = Math.max(0, Math.min(liveSlides.length - 1, currentIdx + delta));
    sendLyricSlide(activeSong, nextIdx);
  };

  useEffect(() => {
    if (tab !== 'lyrics') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown' ||
        e.key === 'PageDown' ||
        e.key === ' '
      ) {
        e.preventDefault();
        stepLyric(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        stepLyric(-1);
      } else if (e.key.toLowerCase() === 'b' && state) {
        e.preventDefault();
        emit('broadcast:lyrics', { blank: !state.lyrics.blank });
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        emit('broadcast:lyricsClear');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const takePresentationPage = (pres: Presentation, page: number) => {
    const safePage = Math.max(1, Math.min(pres.pageCount || 1, page));
    emit('broadcast:presentation', {
      visible: true,
      blackScreen: false,
      presentationId: pres.id,
      title: pres.title,
      fileUrl: pres.fileUrl,
      currentPage: safePage,
      totalPages: pres.pageCount || 1,
    });
  };

  const stepPresentation = (delta: number) => {
    if (!state?.presentation.presentationId) return;
    const nextPage = Math.max(
      1,
      Math.min(state.presentation.totalPages || 1, state.presentation.currentPage + delta)
    );
    emit('broadcast:presentation', {
      visible: true,
      blackScreen: false,
      currentPage: nextPage,
    });
  };

  const switchObsScene = async (sceneName: string) => {
    setObsBusy(true);
    try {
      await apiJson('/api/obs/scene', {
        method: 'POST',
        body: JSON.stringify({ sceneName }),
      });
    } catch {
      // handled
    } finally {
      setObsBusy(false);
    }
  };

  const toggleObsMute = async (inputName: string, currentMuted: boolean) => {
    setObsBusy(true);
    try {
      await apiJson('/api/obs/audio-mute', {
        method: 'POST',
        body: JSON.stringify({ inputName, muted: !currentMuted }),
      });
    } catch {
      // handled
    } finally {
      setObsBusy(false);
    }
  };

  const activeCamId = state?.cameras.activeId || '1';

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-studio-app text-studio-ink overflow-hidden select-none">
      {/* Compact Sticky Top Bar */}
      <header className="shrink-0 bg-studio-sidebar border-b border-studio px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/brand/new-life-logo.png"
            alt="New Life"
            className="w-7 h-7 rounded-full object-cover shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-studio-ink truncate">New Life Remote</div>
            <div className="flex items-center gap-1.5 text-[10px]">
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  socketConnected ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {socketConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {socketConnected ? 'Synced' : reconnecting ? 'Reconnecting...' : 'Offline'}
              </span>
              {state?.countdown.status === 'running' && (
                <span className="font-mono text-studio-accent font-semibold">
                  • {formatClock(state.countdown.remainingSeconds)}
                </span>
              )}
              {obsStatus?.streaming && (
                <span className="inline-flex items-center gap-0.5 text-red-400 font-bold">
                  • <Radio className="w-2.5 h-2.5 animate-pulse" /> LIVE
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Always-accessible Mode & Safety Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!/; wv\)/i.test(navigator.userAgent) && (
            <>
              <a
                href="/deck"
                className="px-2 py-2 rounded-lg text-[11px] font-semibold bg-studio-surface border border-studio text-studio-accent"
              >
                Deck
              </a>
              <a
                href={`https://${window.location.hostname}:3443/cam/1`}
                className="px-2 py-2 rounded-lg text-[11px] font-semibold bg-studio-surface border border-studio text-studio-ink"
              >
                Cam
              </a>
            </>
          )}
          <button
            onClick={() => state && emit('broadcast:graphicsHidden', !state.graphicsHidden)}
            className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border active:scale-95 transition-transform ${
              state?.graphicsHidden
                ? 'bg-amber-600 border-amber-500 text-white'
                : 'bg-studio-surface border-studio text-studio-ink'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5 inline mr-1" />
            {state?.graphicsHidden ? 'Hidden' : 'Hide'}
          </button>

          <button
            onClick={() => state && emit('broadcast:emergencyBlank', !state.emergencyBlank)}
            className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border active:scale-95 transition-transform ${
              state?.emergencyBlank
                ? 'bg-[#e53935] border-red-400 text-white'
                : 'bg-red-950/50 border-red-800/60 text-red-200'
            }`}
          >
            <MonitorOff className="w-3.5 h-3.5 inline mr-1" />
            {state?.emergencyBlank ? 'UNBLANK' : 'BLANK'}
          </button>
        </div>
      </header>

      {/* Scrollable Main Area */}
      <main className="flex-1 overflow-y-auto p-3 space-y-3.5">
        {!state ? (
          <div className="h-full flex items-center justify-center text-sm text-studio-muted">
            Connecting to Studio Server...
          </div>
        ) : (
          <>
            {/* TAB 1: LIVE LAYOUTS & CAMERAS */}
            {tab === 'live' && (
              <div className="space-y-4">
                {/* Live Now Summary Card */}
                <div className="studio-rack rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-studio-muted">
                      On Air Status
                    </span>
                    <span className="font-mono text-[11px] text-studio-accent">
                      Layout: {state.programLayout}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-studio-ink truncate">
                    {state.lyrics.visible && !state.lyrics.blank
                      ? `Lyrics: ${state.lyrics.songTitle} (${state.lyrics.livestreamSlideIndex + 1}/${state.lyrics.livestreamTotalSlides})`
                      : state.presentation.visible && !state.presentation.blackScreen
                        ? `Slides: ${state.presentation.title} (${state.presentation.currentPage}/${state.presentation.totalPages})`
                        : state.scripture.visible
                          ? `Scripture: ${state.scripture.reference}`
                          : `Camera ${activeCamId} Active`}
                  </div>
                </div>

                {/* Composite Layout Scenarios */}
                <div className="studio-rack rounded-xl p-3 space-y-2.5">
                  <div className="text-xs font-semibold text-studio-ink flex items-center gap-1.5">
                    <LayoutGrid className="w-4 h-4 text-studio-accent" /> Live Program Layout (/program/live)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {LAYOUT_SCENARIOS.map((sc) => {
                      const active = state.programLayout === sc.id;
                      return (
                        <button
                          key={sc.id}
                          onClick={() => emit('broadcast:programLayout', sc.id)}
                          className={`p-3 rounded-lg text-left border active:scale-95 transition-all ${
                            active
                              ? 'btn-primary border-transparent'
                              : 'bg-studio-app border-studio text-studio-ink'
                          }`}
                        >
                          <div className="text-xs font-semibold">{sc.label}</div>
                          <div className={`text-[10px] mt-0.5 ${active ? 'opacity-80' : 'text-studio-muted'}`}>
                            {sc.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3-Phone Camera Switcher + Virtual PTZ */}
                <div className="studio-rack rounded-xl p-3 space-y-2.5">
                  <div className="text-xs font-semibold text-studio-ink flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-studio-accent" /> Phone Cameras &amp; Virtual Shots
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['1', '2', '3'] as const).map((camId) => {
                      const cam = state.cameras.channels[camId];
                      const active = activeCamId === camId;
                      return (
                        <button
                          key={camId}
                          onClick={() => emit('broadcast:cameraActive', camId)}
                          className={`py-3 px-2 rounded-lg border text-center active:scale-95 transition-all ${
                            active
                              ? 'bg-[#e53935] border-red-400 text-white font-bold'
                              : 'bg-studio-app border-studio text-studio-ink font-medium'
                          }`}
                        >
                          <div className="text-xs">
                            {camId === '3' ? '2F • CAM 3' : `1F • CAM ${camId}`}
                          </div>
                          <div className="text-[10px] opacity-80 truncate">{cam?.name || `Cam ${camId}`}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {PTZ_SHOTS.map((shot) => (
                      <button
                        key={shot.label}
                        onClick={() =>
                          emit('broadcast:cameraUpdate', {
                            id: activeCamId,
                            patch: { zoom: shot.zoom, panX: shot.panX, panY: shot.panY },
                          })
                        }
                        className="py-2.5 rounded-lg bg-studio-app border border-studio text-[11px] font-medium text-studio-ink active:scale-95"
                      >
                        {shot.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* One-Tap Reel Highlight Bookmark */}
                <button
                  onClick={() => {
                    apiJson('/api/reels/highlights', {
                      method: 'POST',
                      body: JSON.stringify({
                        label: 'Mobile Remote Highlight',
                        score: 94,
                      }),
                    })
                      .then(() => {
                        setMarkSaved(true);
                        setTimeout(() => setMarkSaved(false), 1800);
                      })
                      .catch(() => {});
                  }}
                  className="w-full py-3 rounded-xl btn-primary text-xs font-semibold flex items-center justify-center gap-2 active:scale-95"
                >
                  <Bookmark className="w-4 h-4" />
                  {markSaved ? 'Highlight Bookmarked for Reels!' : 'Mark Highlight for Church Reel'}
                </button>

                {/* Quick Output Clear */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => emit('broadcast:lyricsClear')}
                    className="py-3 rounded-xl bg-studio-surface border border-studio text-xs font-semibold text-studio-ink active:scale-95"
                  >
                    Clear Lyrics
                  </button>
                  <button
                    onClick={() => emit('broadcast:scripture', { visible: false })}
                    className="py-3 rounded-xl bg-studio-surface border border-studio text-xs font-semibold text-studio-ink active:scale-95"
                  >
                    Hide Scripture
                  </button>
                  <button
                    onClick={() => emit('broadcast:graphicHide')}
                    className="py-3 rounded-xl bg-studio-surface border border-studio text-xs font-semibold text-studio-ink active:scale-95"
                  >
                    Clear Graphic
                  </button>
                  <button
                    onClick={() =>
                      emit('broadcast:presentation', {
                        blackScreen: !state.presentation.blackScreen,
                      })
                    }
                    className={`py-3 rounded-xl border text-xs font-semibold active:scale-95 ${
                      state.presentation.blackScreen
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-studio-surface border-studio text-studio-ink'
                    }`}
                  >
                    {state.presentation.blackScreen ? 'Unblack Slides' : 'Black Slides'}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: LYRICS REMOTE */}
            {tab === 'lyrics' && (
              <div className="space-y-3">
                {/* Live Slide Display */}
                <div className="studio-rack rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-studio-muted">
                    <span className="font-semibold text-studio-accent uppercase">
                      {state.lyrics.visible && !state.lyrics.blank
                        ? `${state.lyrics.songTitle} • ${state.lyrics.sectionLabel}`
                        : 'Lyrics Standby'}
                    </span>
                    <span className="font-mono">
                      {state.lyrics.visible
                        ? `${state.lyrics.livestreamSlideIndex + 1} / ${state.lyrics.livestreamTotalSlides}`
                        : 'OFF'}
                    </span>
                  </div>
                  <div className="min-h-[68px] flex flex-col items-center justify-center text-center bg-black/50 rounded-lg p-3 border border-studio">
                    {state.lyrics.visible && !state.lyrics.blank ? (
                      state.lyrics.livestreamLines.map((line, i) => (
                        <div key={i} className="text-base font-bold text-white leading-snug">
                          {line}
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-studio-muted">Tap NEXT or any slide below to project</div>
                    )}
                  </div>
                  {state.lyrics.nextLivestreamLines.length > 0 && state.lyrics.visible && (
                    <div className="text-[11px] text-studio-muted text-center truncate">
                      Next: {state.lyrics.nextLivestreamLines.join(' / ')}
                    </div>
                  )}
                </div>

                {/* Giant Thumb Transport Controls */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => stepLyric(-1)}
                    className="py-5 rounded-xl bg-studio-surface border border-studio text-base font-bold text-studio-ink flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <ChevronLeft className="w-6 h-6" /> PREV
                  </button>
                  <button
                    onClick={() => stepLyric(1)}
                    className="py-5 rounded-xl btn-primary text-base font-bold flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    NEXT <ChevronRight className="w-6 h-6" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => emit('broadcast:lyrics', { blank: !state.lyrics.blank })}
                    className={`py-2.5 rounded-lg text-xs font-semibold border active:scale-95 ${
                      state.lyrics.blank
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-studio-surface border-studio text-studio-ink'
                    }`}
                  >
                    {state.lyrics.blank ? 'Unblank Lyrics' : 'Blank Lyrics'}
                  </button>
                  <button
                    onClick={() => emit('broadcast:lyricsClear')}
                    className="py-2.5 rounded-lg text-xs font-semibold bg-studio-surface border border-studio text-studio-ink active:scale-95"
                  >
                    Clear Output
                  </button>
                </div>

                {/* Song Picker */}
                <div className="studio-rack rounded-xl p-3 space-y-2">
                  <input
                    value={songSearch}
                    onChange={(e) => setSongSearch(e.target.value)}
                    placeholder="Search song library..."
                    className="studio-input w-full px-3 py-2 rounded-lg text-xs"
                  />
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {filteredSongs.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setSelectedSongId(s.id)}
                        className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                          activeSong?.id === s.id
                            ? 'btn-primary border-transparent'
                            : 'bg-studio-app border-studio text-studio-muted'
                        }`}
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>

                  {/* Slide Tap List */}
                  {activeSong && (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pt-1">
                      {liveSlides.map((sl) => {
                        const isLive =
                          state.lyrics.visible &&
                          !state.lyrics.blank &&
                          state.lyrics.songId === activeSong.id &&
                          state.lyrics.livestreamSlideIndex === sl.index;
                        return (
                          <button
                            key={sl.index}
                            onClick={() => sendLyricSlide(activeSong, sl.index)}
                            className={`w-full text-left p-2.5 rounded-lg border transition-all active:scale-[0.99] ${
                              isLive
                                ? 'bg-[#e53935]/20 border-[#e53935] text-white'
                                : 'bg-studio-app border-studio text-studio-ink'
                            }`}
                          >
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-studio-muted mb-0.5">
                              {sl.sectionLabel} • Slide {sl.index + 1}
                            </div>
                            <div className="text-xs leading-snug">{sl.lines.join(' / ')}</div>
                          </button>
                        );
                      })}
                      {sanctuarySlides.length === 0 && (
                        <div className="text-xs text-studio-muted text-center py-4">No slides in this song.</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: PRESENTATION SLIDES REMOTE */}
            {tab === 'slides' && (
              <div className="space-y-3">
                <div className="studio-rack rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-studio-ink truncate">
                      {state.presentation.title || 'No Presentation Live'}
                    </span>
                    <span className="font-mono text-studio-accent shrink-0">
                      {state.presentation.visible
                        ? `Slide ${state.presentation.currentPage} / ${state.presentation.totalPages}`
                        : 'OFF'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      onClick={() => stepPresentation(-1)}
                      disabled={!state.presentation.presentationId}
                      className="py-6 rounded-xl bg-studio-surface border border-studio text-base font-bold text-studio-ink flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-6 h-6" /> PREV
                    </button>
                    <button
                      onClick={() => stepPresentation(1)}
                      disabled={!state.presentation.presentationId}
                      className="py-6 rounded-xl btn-primary text-base font-bold flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-40"
                    >
                      NEXT <ChevronRight className="w-6 h-6" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() =>
                        emit('broadcast:presentation', {
                          blackScreen: !state.presentation.blackScreen,
                        })
                      }
                      className={`py-2.5 rounded-lg text-xs font-semibold border active:scale-95 ${
                        state.presentation.blackScreen
                          ? 'bg-amber-600 border-amber-500 text-white'
                          : 'bg-studio-surface border-studio text-studio-ink'
                      }`}
                    >
                      {state.presentation.blackScreen ? 'Resume Slide' : 'Black Screen'}
                    </button>
                    <button
                      onClick={() => emit('broadcast:presentation', { visible: false })}
                      className="py-2.5 rounded-lg text-xs font-semibold bg-studio-surface border border-studio text-studio-ink active:scale-95"
                    >
                      Stop Slides
                    </button>
                  </div>
                </div>

                {/* Direct Page Jump Grid */}
                {state.presentation.visible && state.presentation.totalPages > 1 && (
                  <div className="studio-rack rounded-xl p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-studio-muted uppercase">
                      Jump to Slide
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {Array.from({ length: state.presentation.totalPages }, (_, i) => i + 1).map(
                        (page) => (
                          <button
                            key={page}
                            onClick={() =>
                              emit('broadcast:presentation', {
                                visible: true,
                                blackScreen: false,
                                currentPage: page,
                              })
                            }
                            className={`py-2.5 rounded-lg text-xs font-mono font-semibold border active:scale-95 ${
                              state.presentation.currentPage === page
                                ? 'btn-primary border-transparent'
                                : 'bg-studio-app border-studio text-studio-ink'
                            }`}
                          >
                            {page}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}

                {/* Presentation Library Picker */}
                <div className="studio-rack rounded-xl p-3 space-y-2">
                  <div className="text-[11px] font-semibold text-studio-muted uppercase">
                    Imported Presentations ({presentations.length})
                  </div>
                  {presentations.length === 0 ? (
                    <div className="text-xs text-studio-muted py-3 text-center">
                      Import a PDF presentation on Laptop 1 or Laptop 2 first.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {presentations.map((pres) => {
                        const active =
                          state.presentation.visible &&
                          state.presentation.presentationId === pres.id;
                        return (
                          <button
                            key={pres.id}
                            onClick={() => takePresentationPage(pres, 1)}
                            className={`w-full text-left p-3 rounded-lg border flex items-center justify-between gap-2 active:scale-[0.99] ${
                              active
                                ? 'border-studio-accent bg-studio-surface'
                                : 'bg-studio-app border-studio'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-studio-ink truncate">
                                {pres.title}
                              </div>
                              <div className="text-[10px] text-studio-muted">
                                {pres.pageCount} slides
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-studio-accent shrink-0">
                              {active ? 'LIVE' : 'Go Live'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: STUDIO (COUNTDOWN, VIDEO LOOP, STAGE ALERT, OBS) */}
            {tab === 'studio' && (
              <div className="space-y-3.5">
                {/* Countdown Controls */}
                <div className="studio-rack rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-studio-ink flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-studio-accent" /> Countdown Timer
                    </span>
                    <span className="font-mono text-lg font-bold text-studio-ink tabular-nums">
                      {formatClock(state.countdown.remainingSeconds)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[5, 10, 15].map((mins) => (
                      <button
                        key={mins}
                        onClick={() => emit('broadcast:countdownStart', mins * 60)}
                        className="py-2 rounded-lg bg-studio-app border border-studio text-xs font-semibold text-studio-ink active:scale-95"
                      >
                        Start {mins}m
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() =>
                        state.countdown.status === 'running'
                          ? emit('broadcast:countdownPause')
                          : state.countdown.status === 'paused'
                            ? emit('broadcast:countdownResume')
                            : emit('broadcast:countdownStart')
                      }
                      className="py-2.5 rounded-lg btn-primary text-xs font-semibold flex items-center justify-center gap-1 active:scale-95"
                    >
                      {state.countdown.status === 'running' ? (
                        <>
                          <Pause className="w-3.5 h-3.5" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" /> Start
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => emit('broadcast:countdownReset')}
                      className="py-2.5 rounded-lg bg-studio-surface border border-studio text-xs font-semibold text-studio-ink flex items-center justify-center gap-1 active:scale-95"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset
                    </button>
                    <button
                      onClick={() =>
                        emit('broadcast:countdownConfig', { visible: !state.countdown.visible })
                      }
                      className="py-2.5 rounded-lg bg-studio-surface border border-studio text-xs font-semibold text-studio-ink active:scale-95"
                    >
                      {state.countdown.visible ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                {/* Video Loop Toggle */}
                <div className="studio-rack rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-studio-ink flex items-center gap-1.5">
                      <Film className="w-4 h-4 text-studio-accent" /> Video Loop (/video/live)
                    </span>
                    <span className="text-[11px] text-studio-muted truncate max-w-[140px]">
                      {state.videoLoop.title || 'None'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() =>
                        emit('broadcast:videoLoop', { playing: !state.videoLoop.playing })
                      }
                      disabled={!state.videoLoop.fileUrl}
                      className="py-2.5 rounded-lg bg-studio-surface border border-studio text-xs font-semibold text-studio-ink disabled:opacity-40 active:scale-95"
                    >
                      {state.videoLoop.playing ? 'Pause Loop' : 'Play Loop'}
                    </button>
                    <button
                      onClick={() =>
                        emit('broadcast:videoLoop', { visible: !state.videoLoop.visible })
                      }
                      disabled={!state.videoLoop.fileUrl}
                      className="py-2.5 rounded-lg bg-studio-surface border border-studio text-xs font-semibold text-studio-ink disabled:opacity-40 active:scale-95"
                    >
                      {state.videoLoop.visible ? 'Hide Video' : 'Show Video'}
                    </button>
                  </div>
                </div>

                {/* OBS Scene & Audio Controls (Real OBS Only) */}
                <div className="studio-rack rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-studio-ink flex items-center gap-1.5">
                      <Sliders className="w-4 h-4 text-studio-accent" /> OBS Studio
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        obsStatus?.connected ? 'text-emerald-400' : 'text-studio-muted'
                      }`}
                    >
                      {obsStatus?.connected ? 'Connected' : 'Not Connected'}
                    </span>
                  </div>

                  {obsStatus?.connected ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        {obsStatus.scenes.map((sceneName) => {
                          const active = obsStatus.currentScene === sceneName;
                          return (
                            <button
                              key={sceneName}
                              disabled={obsBusy}
                              onClick={() => switchObsScene(sceneName)}
                              className={`py-2.5 px-2.5 rounded-lg text-xs font-semibold border truncate active:scale-95 ${
                                active
                                  ? 'bg-[#e53935] border-red-400 text-white'
                                  : 'bg-studio-app border-studio text-studio-ink'
                              }`}
                            >
                              {sceneName}
                            </button>
                          );
                        })}
                      </div>

                      {obsStatus.audioInputs.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[10px] font-semibold uppercase text-studio-muted">
                            Audio Mutes
                          </div>
                          {obsStatus.audioInputs.map((audio) => (
                            <button
                              key={audio.inputName}
                              disabled={obsBusy}
                              onClick={() => toggleObsMute(audio.inputName, audio.inputMuted)}
                              className={`w-full py-2.5 px-3 rounded-lg border flex items-center justify-between text-xs font-medium active:scale-[0.99] ${
                                audio.inputMuted
                                  ? 'bg-red-950/40 border-red-800/60 text-red-200'
                                  : 'bg-studio-app border-studio text-studio-ink'
                              }`}
                            >
                              <span className="truncate">{audio.inputName}</span>
                              <span className="inline-flex items-center gap-1 shrink-0">
                                {audio.inputMuted ? (
                                  <>
                                    <VolumeX className="w-3.5 h-3.5" /> MUTED
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> LIVE
                                  </>
                                )}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-xs text-studio-muted">
                      Connect OBS WebSocket in Laptop 1 Studio to switch OBS scenes &amp; mute audio
                      remotely.
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Bottom Thumb Navigation Bar */}
      <nav className="shrink-0 bg-studio-sidebar border-t border-studio grid grid-cols-4 px-1 py-1.5">
        {(
          [
            { id: 'live', label: 'Live', icon: LayoutGrid },
            { id: 'lyrics', label: 'Lyrics', icon: Music },
            { id: 'slides', label: 'Slides', icon: FileText },
            { id: 'studio', label: 'Studio', icon: Sliders },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-semibold transition-colors ${
                active ? 'text-studio-ink bg-studio-surface' : 'text-studio-muted'
              }`}
              style={active ? { color: 'var(--studio-accent)' } : undefined}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
