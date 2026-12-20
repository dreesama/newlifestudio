import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Megaphone,
  MonitorOff,
  Sparkles,
  Tv,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppSettings,
  BroadcastState,
  MediaAsset,
  MoodTheme,
  StageBackgroundType,
  StageDisplayMode,
  StageDisplayStyle,
} from '../../shared/types';
import { apiJson, apiUpload } from '../lib/api';
import { useLibrarySync } from '../lib/socket';
import { DEFAULT_STAGE_STYLE, StageDisplayCanvas } from '../renderers/StageConfidenceRenderer';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { useToast } from '../components/ToastContext';

interface StageDisplayPageProps {
  state: BroadcastState;
  settings: AppSettings | null;
  emit: (event: string, payload?: unknown) => void;
}

export const StageDisplayPage: React.FC<StageDisplayPageProps> = ({
  state,
  settings,
  emit,
}) => {
  const { pushToast } = useToast();
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadingLoop, setUploadingLoop] = useState(false);
  const [stageMsg, setStageMsg] = useState(state.stageAlert.message || '');
  const [stageUrgent, setStageUrgent] = useState(state.stageAlert.urgent || false);
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const loopUploadRef = useRef<HTMLInputElement | null>(null);

  const stageStyle: StageDisplayStyle = {
    ...DEFAULT_STAGE_STYLE,
    ...(settings?.stageDisplayStyle || {}),
  };

  const [headerDraft, setHeaderDraft] = useState(stageStyle.headerTitle);
  const headerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setHeaderDraft(stageStyle.headerTitle);
  }, [stageStyle.headerTitle]);

  const loadMedia = () => {
    apiJson<MediaAsset[]>('/api/media')
      .then((rows) => {
        if (Array.isArray(rows)) {
          setMedia(rows.filter((m) => ['video', 'image', 'background'].includes(m.category)));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadMedia();
    return () => {
      if (headerTimerRef.current) window.clearTimeout(headerTimerRef.current);
    };
  }, []);

  useLibrarySync(['media'], () => {
    loadMedia();
  });

  const videoAssets = media.filter(
    (m) => m.category === 'video' || /\.(mp4|webm|mov)(\?.*)?$/i.test(m.fileUrl)
  );

  const handleUploadLoopVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLoop(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'video');
      fd.append('folder', 'TV Loop Videos');
      const asset = await apiUpload<MediaAsset>('/api/media/upload', fd);
      setMedia((prev) => [asset, ...prev]);
      await updateStageStyle({
        mode: 'video-loop',
        loopVideoUrl: asset.fileUrl,
      });
      pushToast({ type: 'success', message: `Now looping "${asset.name}" full-screen on Church TV.` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Video upload failed.' });
    } finally {
      setUploadingLoop(false);
      e.target.value = '';
    }
  };

  const updateStageStyle = async (patch: Partial<StageDisplayStyle>) => {
    await apiJson('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        stageDisplayStyle: { ...stageStyle, ...patch },
      }),
    });
  };

  const handleHeaderChange = (val: string) => {
    setHeaderDraft(val);
    if (headerTimerRef.current) window.clearTimeout(headerTimerRef.current);
    headerTimerRef.current = window.setTimeout(() => {
      void updateStageStyle({ headerTitle: val });
    }, 350);
  };

  const handleUploadBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', file.type.startsWith('video/') ? 'video' : 'background');
      fd.append('folder', 'Stage Backgrounds');
      const asset = await apiUpload<MediaAsset>('/api/media/upload', fd);
      setMedia((prev) => [asset, ...prev]);
      await updateStageStyle({
        backgroundType: 'media',
        backgroundMediaUrl: asset.fileUrl,
      });
      pushToast({ type: 'success', message: `Applied live background "${asset.name}" to Stage & TV.` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploadingBg(false);
      e.target.value = '';
    }
  };

  return (
    <div className="p-5 space-y-5 max-w-[1440px] mx-auto">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio pb-3.5">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold text-studio-ink flex items-center gap-2">
            <Tv className="w-4 h-4 text-studio-accent" /> Stage, TV &amp; Projector Display
          </h1>
          <span className="text-xs text-studio-muted hidden sm:inline">
            Controls the live output shown on church TV &amp; projector (/stage/live)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => emit('broadcast:emergencyBlank', !state.emergencyBlank)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              state.emergencyBlank ? 'bg-[#e53935] text-white' : 'btn-surface'
            }`}
          >
            <MonitorOff className="w-3.5 h-3.5" />
            {state.emergencyBlank ? 'Unblank Display' : 'Blank TV / Projector'}
          </button>
          <a
            href="/stage/live"
            target="_blank"
            rel="noreferrer"
            className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs"
          >
            Open /stage/live <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Controls (Mode, Header, Typography, Live Transparent Background) */}
        <div className="lg:col-span-6 space-y-4 text-xs">
          {/* 1. Display Mode (Moved cleanly off the TV screen into this control menu!) */}
          <div className="studio-rack rounded-lg p-4 space-y-3">
            <div className="font-semibold text-studio-ink flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-studio-accent" /> 1. Display Mode
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'stanza-4', label: '4-Line Stanza', desc: 'Synced full 4-line lyrics' },
                  { id: 'flow-2x2', label: '2+2 Flow', desc: 'Smooth morph 2+2 lyrics' },
                  { id: 'scripture', label: 'Scripture Full', desc: 'Project Bible verses fullscreen' },
                  { id: 'slides', label: 'PPT Slides', desc: 'Synced preaching slides' },
                  { id: 'video-loop', label: 'Loop Video', desc: 'Clean full-screen video loop' },
                  { id: 'speaker', label: 'Pastor Mode', desc: 'Scripture, timer & slide focus' },
                ] as Array<{ id: StageDisplayMode; label: string; desc: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => void updateStageStyle({ mode: m.id })}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-colors ${
                    stageStyle.mode === m.id
                      ? 'btn-primary border-transparent'
                      : 'bg-studio-app border-studio text-studio-ink hover:border-white/25'
                  }`}
                >
                  <div className="font-semibold">{m.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      stageStyle.mode === m.id ? 'opacity-80' : 'text-studio-muted'
                    }`}
                  >
                    {m.desc}
                  </div>
                </button>
              ))}
            </div>

            {stageStyle.mode === 'video-loop' && (
              <div className="mt-2 pt-3 border-t border-studio space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-studio-ink">
                    <Film className="w-3.5 h-3.5 text-studio-accent" /> Full-Screen TV Loop Video
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => loopUploadRef.current?.click()}
                      disabled={uploadingLoop}
                      className="btn-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <Upload className="w-3 h-3" />
                      {uploadingLoop ? 'Uploading...' : 'Upload Video'}
                    </button>
                    <input
                      ref={loopUploadRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      className="hidden"
                      onChange={handleUploadLoopVideo}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={
                      stageStyle.loopVideoUrl ||
                      state.videoLoop?.fileUrl ||
                      '/media/files/thanksgiving-live-loop-1080p60.mp4'
                    }
                    onChange={(e) => void updateStageStyle({ loopVideoUrl: e.target.value })}
                    className="studio-input flex-1 min-w-[180px] px-2.5 py-1.5 rounded text-xs"
                  >
                    <option value="/media/files/thanksgiving-live-loop-1080p60.mp4">
                      Thanksgiving 2026 Live Loop (1080p60)
                    </option>
                    {videoAssets
                      .filter((v) => v.fileUrl !== '/media/files/thanksgiving-live-loop-1080p60.mp4')
                      .map((v) => (
                        <option key={v.id} value={v.fileUrl}>
                          {v.name}
                        </option>
                      ))}
                  </select>

                  <button
                    onClick={() =>
                      void updateStageStyle({
                        loopVideoFit: stageStyle.loopVideoFit === 'contain' ? 'cover' : 'contain',
                      })
                    }
                    className="btn-surface px-2.5 py-1.5 rounded text-[11px] cursor-pointer"
                    title="Toggle between Fill Screen and Fit Whole Video"
                  >
                    {stageStyle.loopVideoFit === 'contain' ? 'Fit Whole' : 'Fill Screen'}
                  </button>

                  <button
                    onClick={() =>
                      void updateStageStyle({
                        loopVideoMuted: stageStyle.loopVideoMuted === false ? true : false,
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-[11px] font-semibold cursor-pointer ${
                      stageStyle.loopVideoMuted === false
                        ? 'bg-emerald-700/80 text-white'
                        : 'btn-surface'
                    }`}
                  >
                    {stageStyle.loopVideoMuted === false ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5" /> Sound ON
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5" /> Muted
                      </>
                    )}
                  </button>
                </div>

                {state.videoLoop?.fileUrl &&
                  state.videoLoop.fileUrl !== stageStyle.loopVideoUrl && (
                    <button
                      onClick={() =>
                        void updateStageStyle({ loopVideoUrl: state.videoLoop.fileUrl })
                      }
                      className="text-[11px] text-studio-accent hover:underline cursor-pointer"
                    >
                      Use current Media &amp; Video loop ({state.videoLoop.title || 'Active Video'})
                    </button>
                  )}
              </div>
            )}

            {stageStyle.mode === 'slides' && (
              <div className="mt-2 pt-3 border-t border-studio flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-studio-accent shrink-0" />
                  <span className="text-[11px] text-studio-ink truncate">
                    {state.presentation.title
                      ? `${state.presentation.title} — Slide ${state.presentation.currentPage} / ${state.presentation.totalPages}`
                      : 'No presentation loaded yet — open Presentations to load slides'}
                  </span>
                </div>
                {(state.presentation.fileUrl || state.presentation.pptxSlide) && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() =>
                        emit('broadcast:presentation', {
                          visible: true,
                          blackScreen: false,
                          currentPage: Math.max(1, state.presentation.currentPage - 1),
                        })
                      }
                      className="btn-surface px-2 py-1 rounded text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> Prev
                    </button>
                    <button
                      onClick={() =>
                        emit('broadcast:presentation', {
                          visible: true,
                          blackScreen: false,
                          currentPage: Math.min(
                            state.presentation.totalPages || 1,
                            state.presentation.currentPage + 1
                          ),
                        })
                      }
                      className="btn-primary px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      Next <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() =>
                        emit('broadcast:presentation', {
                          visible: !(state.presentation.visible && !state.presentation.blackScreen),
                          blackScreen: false,
                        })
                      }
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        state.presentation.visible && !state.presentation.blackScreen
                          ? 'bg-[#e53935] text-white'
                          : 'btn-surface'
                      }`}
                    >
                      {state.presentation.visible && !state.presentation.blackScreen ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Clean Header Controls (Editable Title, Logo, Song Title, Optional Clock) */}
          <div className="studio-rack rounded-lg p-4 space-y-3">
            <div className="font-semibold text-studio-ink flex items-center gap-1.5">
              <Tv className="w-4 h-4 text-studio-accent" /> 2. Header &amp; Display Cleanliness
            </div>

            <label className="block">
              <span className="text-[11px] text-studio-muted">
                Header Label (editable — leave blank to hide)
              </span>
              <input
                type="text"
                value={headerDraft}
                onChange={(e) => handleHeaderChange(e.target.value)}
                onBlur={() => void updateStageStyle({ headerTitle: headerDraft })}
                placeholder="e.g. New Life Church"
                className="studio-input mt-1 w-full px-3 py-2 rounded"
              />
            </label>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={stageStyle.showLogo}
                  onChange={(e) => void updateStageStyle({ showLogo: e.target.checked })}
                />
                Church Logo
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={stageStyle.showSongTitle}
                  onChange={(e) => void updateStageStyle({ showSongTitle: e.target.checked })}
                />
                Song Title
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={stageStyle.showClock}
                  onChange={(e) => void updateStageStyle({ showClock: e.target.checked })}
                />
                Show Clock
              </label>
            </div>
          </div>

          {/* 3. Extra-Big TV Lyrics Typography */}
          <div className="studio-rack rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-studio-ink flex items-center gap-1.5">
                <Type className="w-4 h-4 text-studio-accent" /> 3. TV &amp; Projector Typography
              </div>
              <button
                onClick={() =>
                  void updateStageStyle({
                    fontFamily: 'Montserrat',
                    fontSize: 102,
                    lineHeight: 1.18,
                    textColor: '#FFFFFF',
                    uppercase: false,
                    textShadow: true,
                  })
                }
                className="text-[11px] text-studio-muted hover:text-studio-ink cursor-pointer"
              >
                Reset Defaults
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="block sm:col-span-2">
                <span className="text-[11px] text-studio-muted">Font Family</span>
                <select
                  value={stageStyle.fontFamily}
                  onChange={(e) =>
                    void updateStageStyle({
                      fontFamily: e.target.value as StageDisplayStyle['fontFamily'],
                    })
                  }
                  className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                >
                  <option value="Montserrat">Montserrat (Bold TV Sans)</option>
                  <option value="Inter">Inter (Clean Sans)</option>
                  <option value="Cormorant Garamond">Cormorant Garamond (Serif)</option>
                  <option value="Playfair Display">Playfair Display (Serif)</option>
                  <option value="Georgia">Georgia (Classic Serif)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] text-studio-muted">Lyric Color</span>
                <input
                  type="color"
                  value={stageStyle.textColor}
                  onChange={(e) => void updateStageStyle({ textColor: e.target.value })}
                  className="mt-1 w-full h-9 rounded bg-transparent border border-studio cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] text-studio-muted flex justify-between">
                  <span>Lyrics Size (TV Scale)</span>
                  <span className="font-mono">{stageStyle.fontSize}px</span>
                </span>
                <input
                  type="range"
                  min={64}
                  max={148}
                  step={2}
                  value={stageStyle.fontSize}
                  onChange={(e) => void updateStageStyle({ fontSize: Number(e.target.value) })}
                  className="w-full mt-1"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-studio-muted flex justify-between">
                  <span>Line Spacing</span>
                  <span className="font-mono">{stageStyle.lineHeight.toFixed(2)}</span>
                </span>
                <input
                  type="range"
                  min={1.05}
                  max={1.45}
                  step={0.03}
                  value={stageStyle.lineHeight}
                  onChange={(e) => void updateStageStyle({ lineHeight: Number(e.target.value) })}
                  className="w-full mt-1"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={stageStyle.textShadow}
                  onChange={(e) => void updateStageStyle({ textShadow: e.target.checked })}
                />
                Crisp Drop Shadow
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={stageStyle.uppercase}
                  onChange={(e) => void updateStageStyle({ uppercase: e.target.checked })}
                />
                ALL CAPS Lyrics
              </label>
            </div>
          </div>

          {/* 4. Live Transparent Background (Motion / Video / Photo / Live Camera / Solid) */}
          <div className="studio-rack rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-studio-ink flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-studio-accent" /> 4. Live Transparent Background
              </div>
              <button
                onClick={() => uploadRef.current?.click()}
                disabled={uploadingBg}
                className="btn-surface inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                {uploadingBg ? 'Uploading...' : 'Upload Video / Photo'}
              </button>
              <input
                ref={uploadRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,image/*"
                className="hidden"
                onChange={handleUploadBackground}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'ambient', label: 'Live Motion', icon: Sparkles },
                  { id: 'media', label: 'Video / Photo', icon: Film },
                  { id: 'live-cam', label: 'Live Camera', icon: Camera },
                  { id: 'solid', label: 'Live Matte', icon: ImageIcon },
                ] as Array<{ id: StageBackgroundType; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((bg) => {
                const Icon = bg.icon;
                return (
                  <button
                    key={bg.id}
                    onClick={() => void updateStageStyle({ backgroundType: bg.id })}
                    className={`py-2 px-2.5 rounded border inline-flex items-center justify-center gap-1.5 font-medium cursor-pointer ${
                      stageStyle.backgroundType === bg.id
                        ? 'btn-primary border-transparent'
                        : 'bg-studio-app border-studio text-studio-ink hover:border-white/25'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {bg.label}
                  </button>
                );
              })}
            </div>

            {stageStyle.backgroundType === 'ambient' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(
                  [
                    ['thanksgiving-gold', 'Warm Gold'],
                    ['sanctuary-emerald', 'Sanctuary Green'],
                    ['prayer-amber', 'Candlelight'],
                    ['celebration-party', 'Celebration'],
                    ['minimal-clean', 'Minimal Dark'],
                  ] as Array<[MoodTheme, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => emit('broadcast:mood', id)}
                    className={`px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                      state.moodTheme === id ? 'btn-primary' : 'btn-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {stageStyle.backgroundType === 'media' && (
              <label className="block">
                <span className="text-[11px] text-studio-muted">Select Looping Video or Image</span>
                <select
                  value={stageStyle.backgroundMediaUrl || ''}
                  onChange={(e) =>
                    void updateStageStyle({ backgroundMediaUrl: e.target.value || null })
                  }
                  className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                >
                  <option value="">-- Choose from Media Library or Upload above --</option>
                  {media.map((m) => (
                    <option key={m.id} value={m.fileUrl}>
                      {m.category === 'video' ? `[Looping Video] ${m.name}` : m.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {stageStyle.backgroundType === 'live-cam' && (
              <div className="grid grid-cols-3 gap-2">
                {(['1', '2', '3'] as const).map((slot) => (
                  <button
                    key={slot}
                    onClick={() => void updateStageStyle({ backgroundCamSlot: slot })}
                    className={`py-2 px-2 rounded border text-center cursor-pointer ${
                      stageStyle.backgroundCamSlot === slot
                        ? 'btn-primary border-transparent'
                        : 'bg-studio-app border-studio text-studio-ink'
                    }`}
                  >
                    {state.cameras?.channels?.[slot]?.name || `Camera ${slot}`}
                  </button>
                ))}
              </div>
            )}

            {stageStyle.backgroundType === 'solid' && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {(
                  [
                    ['#070709', 'Obsidian Matte'],
                    ['#111115', 'Deep Charcoal'],
                    ['#120E0B', 'Warm Umber'],
                    ['#090E18', 'Midnight Navy'],
                    ['#0A1410', 'Sanctuary Dark'],
                  ] as const
                ).map(([hex, label]) => (
                  <button
                    key={hex}
                    onClick={() => void updateStageStyle({ backgroundColor: hex })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] cursor-pointer ${
                      stageStyle.backgroundColor.toLowerCase() === hex.toLowerCase()
                        ? 'btn-primary'
                        : 'btn-surface'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/25"
                      style={{ backgroundColor: hex }}
                    />
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <label className="block">
                <span className="text-[11px] text-studio-muted flex justify-between">
                  <span>{stageStyle.backgroundType === 'solid' ? 'Live Matte Sheen' : 'BG Visibility'}</span>
                  <span className="font-mono">{stageStyle.backgroundOpacity}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={stageStyle.backgroundOpacity}
                  onChange={(e) =>
                    void updateStageStyle({ backgroundOpacity: Number(e.target.value) })
                  }
                  className="w-full mt-1"
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-studio-muted flex justify-between">
                  <span>Soft Blur</span>
                  <span className="font-mono">{stageStyle.backgroundBlur}px</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={2}
                  disabled={stageStyle.backgroundType === 'solid'}
                  value={stageStyle.backgroundBlur}
                  onChange={(e) =>
                    void updateStageStyle({ backgroundBlur: Number(e.target.value) })
                  }
                  className="w-full mt-1 disabled:opacity-40"
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-studio-muted">Base Color</span>
                <input
                  type="color"
                  value={stageStyle.backgroundColor}
                  onChange={(e) => void updateStageStyle({ backgroundColor: e.target.value })}
                  className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Right: Exact Live 1920x1080 Sanctuary TV / Projector Preview + Optional Stage Alert */}
        <div className="lg:col-span-6 space-y-4">
          <div className="studio-rack rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-studio-ink">Live TV / Projector Preview (1920×1080)</span>
              <span className="text-[11px] text-studio-muted">
                {stageStyle.mode === 'scripture' ||
                (state.scripture.visible && state.scripture.displayMode === 'fullscreen')
                  ? state.scripture.visible
                    ? `Projecting Scripture: ${state.scripture.reference}`
                    : 'Scripture Standby'
                  : state.lyrics.visible && !state.lyrics.blank
                    ? `Showing Lyrics: ${state.lyrics.songTitle}`
                    : state.scripture.visible
                      ? `Showing Scripture: ${state.scripture.reference}`
                      : 'Standby'}
              </span>
            </div>

            <ScaledStageFrame className="rounded-lg border border-studio overflow-hidden">
              <StageDisplayCanvas
                state={state}
                style={stageStyle}
                scriptureStyle={settings?.scriptureStyle}
                previewMode
              />
            </ScaledStageFrame>
          </div>

          {/* Optional Stage Message Alert */}
          <div className="studio-rack rounded-lg p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-studio-ink inline-flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-studio-accent" /> Quick Stage Alert Banner (Optional)
              </span>
              <label className="inline-flex items-center gap-1.5 text-studio-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={stageUrgent}
                  onChange={(e) => setStageUrgent(e.target.checked)}
                />
                Urgent Red
              </label>
            </div>
            <div className="flex gap-2">
              <input
                value={stageMsg}
                onChange={(e) => setStageMsg(e.target.value)}
                placeholder="Optional alert message on /stage/live..."
                className="studio-input flex-1 px-3 py-2 rounded"
              />
              <button
                onClick={() =>
                  emit('broadcast:stageAlert', {
                    visible: true,
                    message: stageMsg.trim(),
                    urgent: stageUrgent,
                  })
                }
                disabled={!stageMsg.trim()}
                className="btn-primary px-3.5 py-2 rounded cursor-pointer disabled:opacity-40"
              >
                Send
              </button>
              {state.stageAlert.visible && (
                <button
                  onClick={() => emit('broadcast:stageAlert', { visible: false, message: '' })}
                  className="btn-surface px-3 py-2 rounded cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
