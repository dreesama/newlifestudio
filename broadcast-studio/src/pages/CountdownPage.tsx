import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  ExternalLink,
  Images,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { BroadcastState, GraphicTemplate, MediaAsset } from '../../shared/types';
import { apiJson, apiUpload, formatClock } from '../lib/api';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { ModularWorkspace } from '../components/ModularDock';
import { useToast } from '../components/ToastContext';

interface CountdownPageProps {
  state: BroadcastState;
  emit: (event: string, payload?: unknown) => void;
}

export const CountdownPage: React.FC<CountdownPageProps> = ({ state, emit }) => {
  const { pushToast } = useToast();
  const cd = state.countdown;
  const [customMinutes, setCustomMinutes] = useState('10');
  const [customSeconds, setCustomSeconds] = useState('00');
  const [heading, setHeading] = useState(cd.heading);
  const [subheading, setSubheading] = useState(cd.subheading);
  const [completionMessage, setCompletionMessage] = useState(cd.completionMessage);
  const [graphics, setGraphics] = useState<GraphicTemplate[]>([]);
  const [backgrounds, setBackgrounds] = useState<MediaAsset[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const photoUploadRef = useRef<HTMLInputElement | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);

  const slideshowUrls = cd.slideshowUrls || [];
  const imageAssets = backgrounds.filter((m) => m.category === 'image' || m.category === 'background');
  const audioAssets = backgrounds.filter((m) => m.category === 'audio');
  const bgm = state.bgMusic || {
    playing: false,
    title: '',
    fileUrl: null,
    volume: 65,
    loop: true,
    autoStartWithCountdown: true,
    fadeOutOnCountdownEnd: true,
    fadeOutSeq: 0,
  };

  const handleUploadInstrumental = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', 'audio');
      fd.append('folder', 'Instrumentals');
      const asset = await apiUpload<MediaAsset>('/api/media/upload', fd);
      setBackgrounds((prev) => [asset, ...prev]);
      emit('broadcast:bgMusic', {
        fileUrl: asset.fileUrl,
        title: asset.name,
        playing: false,
      });
      pushToast({ type: 'success', message: `Loaded instrumental "${asset.name}".` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Audio upload failed.' });
    } finally {
      setUploadingAudio(false);
      e.target.value = '';
    }
  };

  const toggleSlidePhoto = (url: string) => {
    const exists = slideshowUrls.includes(url);
    const next = exists ? slideshowUrls.filter((u) => u !== url) : [...slideshowUrls, url];
    emit('broadcast:countdownConfig', {
      slideshowUrls: next,
      slideshowEnabled: next.length > 0 ? cd.slideshowEnabled || !exists : false,
    });
  };

  const handleUploadSlideshowPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhotos(true);
    try {
      const addedUrls: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('category', 'image');
        fd.append('folder', 'Slideshow');
        const asset = await apiUpload<MediaAsset>('/api/media/upload', fd);
        setBackgrounds((prev) => [asset, ...prev]);
        addedUrls.push(asset.fileUrl);
      }
      const next = Array.from(new Set([...slideshowUrls, ...addedUrls]));
      emit('broadcast:countdownConfig', {
        slideshowUrls: next,
        slideshowEnabled: true,
      });
      pushToast({ type: 'success', message: `Added ${addedUrls.length} photo${addedUrls.length === 1 ? '' : 's'} to countdown slideshow.` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Photo upload failed.' });
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    apiJson<GraphicTemplate[]>('/api/graphics').then(setGraphics).catch(() => {});
    apiJson<MediaAsset[]>('/api/media').then(setBackgrounds).catch(() => {});
  }, []);

  const applyPreset = (minutes: number) => {
    const secs = minutes * 60;
    setCustomMinutes(String(minutes));
    setCustomSeconds('00');
    emit('broadcast:countdownReset', secs);
  };

  const applyCustom = () => {
    const m = Math.max(0, Number(customMinutes) || 0);
    const s = Math.max(0, Math.min(59, Number(customSeconds) || 0));
    const total = Math.max(3, m * 60 + s);
    emit('broadcast:countdownReset', total);
  };

  const saveLabels = () => {
    emit('broadcast:countdownConfig', {
      heading,
      subheading,
      completionMessage,
    });
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-studio bg-studio-panel shrink-0">
        <h1 className="text-base font-semibold text-studio-ink">Countdown</h1>

        <div className="flex items-center gap-2">
          <button
            onClick={() => emit('broadcast:countdownConfig', { visible: !cd.visible })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer ${
              cd.visible ? 'btn-primary' : 'btn-surface'
            }`}
          >
            {cd.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {cd.visible ? 'Visible' : 'Hidden'}
          </button>
          <a
            href="/countdown/live"
            target="_blank"
            rel="noreferrer"
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs"
          >
            /countdown/live <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {cd.lastAutoTriggeredName && (
        <div className="studio-rack rounded px-4 py-2.5 flex items-center justify-between gap-3 text-xs border-emerald-600/50">
          <div className="flex items-center gap-2 text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Auto-trigger fired at 00:00 — <strong>{cd.lastAutoTriggeredName}</strong> is now LIVE on both{' '}
              <code>/countdown/live</code> and <code>/graphics/live</code>.
            </span>
          </div>
          <button
            onClick={() => emit('broadcast:countdownReset')}
            className="btn-surface px-2.5 py-1 rounded text-xs cursor-pointer shrink-0"
          >
            Reset Timer
          </button>
        </div>
      )}

      <ModularWorkspace
        workspaceId="countdown"
        className="flex-1 min-h-0"
        panels={[
          {
            id: 'controls',
            title: 'Countdown Controls',
            defaultWeight: 48,
            minWeight: 30,
            content: (
              <div className="h-full overflow-y-auto p-4 space-y-5">
          <div className="studio-rack rounded p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-studio-ink">Timer Control</span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold uppercase bg-studio-surface text-studio-muted">
                {cd.status}
              </span>
            </div>

            <div className="text-center py-4 rounded bg-studio-app border border-studio">
              <div className="tabular-nums text-6xl font-bold text-studio-ink tracking-tight">
                {formatClock(cd.remainingSeconds)}
              </div>
              <div className="text-[11px] text-studio-muted mt-1">
                Set duration: {formatClock(cd.durationSeconds)}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 15, 30].map((min) => (
                <button
                  key={min}
                  onClick={() => applyPreset(min)}
                  className="btn-surface rounded py-2 text-xs font-semibold cursor-pointer"
                >
                  {min} min
                </button>
              ))}
            </div>

            <div className="flex items-end gap-2 text-xs">
              <label className="flex-1">
                <span className="text-[11px] text-studio-muted">Minutes</span>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  className="studio-input mt-1 w-full px-3 py-2 rounded"
                />
              </label>
              <label className="flex-1">
                <span className="text-[11px] text-studio-muted">Seconds</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={customSeconds}
                  onChange={(e) => setCustomSeconds(e.target.value)}
                  className="studio-input mt-1 w-full px-3 py-2 rounded"
                />
              </label>
              <button
                onClick={applyCustom}
                className="btn-surface px-4 py-2 rounded font-medium cursor-pointer"
              >
                Set Time
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-1">
              {cd.status === 'running' ? (
                <button
                  onClick={() => emit('broadcast:countdownPause')}
                  className="col-span-2 inline-flex items-center justify-center gap-2 py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Pause className="w-4 h-4" /> Pause
                </button>
              ) : cd.status === 'paused' ? (
                <button
                  onClick={() => emit('broadcast:countdownResume')}
                  className="btn-primary col-span-2 inline-flex items-center justify-center gap-2 py-2.5 rounded text-xs cursor-pointer"
                >
                  <Play className="w-4 h-4" /> Resume
                </button>
              ) : (
                <button
                  onClick={() => emit('broadcast:countdownStart')}
                  className="btn-primary col-span-2 inline-flex items-center justify-center gap-2 py-2.5 rounded text-xs cursor-pointer"
                >
                  <Play className="w-4 h-4" /> Start Countdown
                </button>
              )}

              <button
                onClick={() => emit('broadcast:countdownReset')}
                className="btn-surface inline-flex items-center justify-center gap-1.5 py-2.5 rounded text-xs font-medium cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
            </div>
          </div>

          {/* Labels & Auto-Trigger */}
          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <h2 className="font-semibold text-studio-ink border-b border-studio pb-2">
              Appearance &amp; 00:00 Behavior
            </h2>

            <label className="block">
              <span className="text-[11px] text-studio-muted">Heading</span>
              <input
                value={heading}
                onChange={(e) => setHeading(e.target.value)}
                onBlur={saveLabels}
                className="studio-input mt-1 w-full px-3 py-2 rounded"
              />
            </label>

            <label className="block">
              <span className="text-[11px] text-studio-muted">Subheading</span>
              <input
                value={subheading}
                onChange={(e) => setSubheading(e.target.value)}
                onBlur={saveLabels}
                className="studio-input mt-1 w-full px-3 py-2 rounded"
              />
            </label>

            <label className="block">
              <span className="text-[11px] text-studio-muted">Completion Message (if no graphic auto-triggered)</span>
              <input
                value={completionMessage}
                onChange={(e) => setCompletionMessage(e.target.value)}
                onBlur={saveLabels}
                className="studio-input mt-1 w-full px-3 py-2 rounded"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] text-studio-muted">Background</span>
                <select
                  value={cd.backgroundUrl || ''}
                  onChange={(e) =>
                    emit('broadcast:countdownConfig', { backgroundUrl: e.target.value || null })
                  }
                  className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                >
                  <option value="">Ambient 3D Backdrop</option>
                  {backgrounds
                    .filter((m) => ['image', 'background', 'video'].includes(m.category))
                    .map((m) => (
                      <option key={m.id} value={m.fileUrl}>
                        {m.category === 'video' ? `[Video Loop] ${m.name}` : m.name}
                      </option>
                    ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] text-studio-muted">Auto-Trigger Graphic at 00:00</span>
                <select
                  value={cd.autoTransitionGraphicId || ''}
                  onChange={(e) =>
                    emit('broadcast:countdownConfig', {
                      autoTransitionGraphicId: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                >
                  <option value="">None (Show Completion Message)</option>
                  {graphics.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex items-center gap-2 text-studio-muted cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={Boolean(cd.autoHideOnComplete)}
                onChange={(e) =>
                  emit('broadcast:countdownConfig', { autoHideOnComplete: e.target.checked })
                }
              />
              <span>
                Hide <code>/countdown/live</code> at 00:00 (useful when layered above <code>/graphics/live</code> in OBS)
              </span>
            </label>

            <button onClick={saveLabels} className="btn-primary px-4 py-2 rounded text-xs cursor-pointer">
              Update Live Output
            </button>
          </div>

          {/* Pre-Service Photo Slideshow Behind Countdown */}
          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-studio pb-2">
              <div className="flex items-center gap-2">
                <Images className="w-4 h-4 text-studio-accent" />
                <h2 className="font-semibold text-studio-ink">Pre-Service Photo Slideshow</h2>
                {slideshowUrls.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-studio-surface text-[10px] font-mono text-studio-muted">
                    {slideshowUrls.length} selected
                  </span>
                )}
              </div>
              <button
                onClick={() =>
                  emit('broadcast:countdownConfig', {
                    slideshowEnabled: !cd.slideshowEnabled,
                  })
                }
                disabled={slideshowUrls.length === 0}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                  cd.slideshowEnabled && slideshowUrls.length > 0 ? 'btn-primary' : 'btn-surface'
                }`}
              >
                {cd.slideshowEnabled && slideshowUrls.length > 0 ? 'Slideshow ON' : 'Slideshow OFF'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-studio-muted">Crossfade every:</span>
                {[5, 8, 12].map((sec) => (
                  <button
                    key={sec}
                    onClick={() => emit('broadcast:countdownConfig', { slideshowIntervalSec: sec })}
                    className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer ${
                      (cd.slideshowIntervalSec || 8) === sec ? 'btn-primary' : 'btn-surface'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => photoUploadRef.current?.click()}
                  disabled={uploadingPhotos}
                  className="btn-primary inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  {uploadingPhotos ? 'Uploading...' : 'Upload Photos'}
                </button>
                <input
                  ref={photoUploadRef}
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={handleUploadSlideshowPhotos}
                />
                {slideshowUrls.length > 0 && (
                  <button
                    onClick={() =>
                      emit('broadcast:countdownConfig', { slideshowEnabled: false, slideshowUrls: [] })
                    }
                    className="btn-surface inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-red-300 cursor-pointer"
                    title="Clear slideshow selection"
                  >
                    <Trash2 className="w-3 h-3" /> Clear
                  </button>
                )}
              </div>
            </div>

            {imageAssets.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pt-1">
                {imageAssets.map((img) => {
                  const selected = slideshowUrls.includes(img.fileUrl);
                  return (
                    <button
                      key={img.id}
                      onClick={() => toggleSlidePhoto(img.fileUrl)}
                      className={`relative aspect-video rounded overflow-hidden border transition-all cursor-pointer group ${
                        selected ? 'ring-2 ring-[var(--studio-accent)] border-transparent' : 'border-studio opacity-70 hover:opacity-100'
                      }`}
                      title={img.name}
                    >
                      <img src={img.fileUrl} alt={img.name} className="w-full h-full object-cover" />
                      {selected && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 px-1.5 py-0.5 text-[9px] truncate bg-black/70 text-white text-left">
                        {img.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="py-4 text-center text-[11px] text-studio-muted border border-dashed border-studio rounded">
                Upload church fellowship or worship photos to play a smooth Ken Burns slideshow behind the timer.
              </div>
            )}
          </div>

          {/* Pre-Service & Intro Background Instrumental Music */}
          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-studio pb-2">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-studio-accent" />
                <h2 className="font-semibold text-studio-ink">Pre-Service &amp; Intro Background Music</h2>
                {bgm.playing && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-700/40 text-emerald-300 text-[10px] font-semibold">
                    PLAYING
                  </span>
                )}
              </div>
              <button
                onClick={() => audioUploadRef.current?.click()}
                disabled={uploadingAudio}
                className="btn-surface inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                {uploadingAudio ? 'Uploading...' : 'Upload MP3 / WAV'}
              </button>
              <input
                ref={audioUploadRef}
                type="file"
                accept=".mp3,.wav,.ogg,.m4a,audio/*"
                className="hidden"
                onChange={handleUploadInstrumental}
              />
            </div>

            <div className="space-y-2.5">
              <label className="block">
                <span className="text-[11px] text-studio-muted">Instrumental Track (plays cleanly into OBS)</span>
                <select
                  value={bgm.fileUrl || ''}
                  onChange={(e) => {
                    const url = e.target.value || null;
                    const found = audioAssets.find((a) => a.fileUrl === url);
                    emit('broadcast:bgMusic', {
                      fileUrl: url,
                      title: found?.name || '',
                      playing: url ? bgm.playing : false,
                    });
                  }}
                  className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                >
                  <option value="">None (Silent Countdown)</option>
                  {audioAssets.map((a) => (
                    <option key={a.id} value={a.fileUrl}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  disabled={!bgm.fileUrl}
                  onClick={() => emit('broadcast:bgMusic', { playing: !bgm.playing })}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                    bgm.playing ? 'bg-amber-600 hover:bg-amber-500 text-white' : 'btn-primary'
                  }`}
                >
                  {bgm.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {bgm.playing ? 'Stop Music' : 'Play Instrumental'}
                </button>
                <button
                  disabled={!bgm.playing}
                  onClick={() => {
                    emit('broadcast:bgMusicFadeOut');
                    pushToast({ type: 'info', message: 'Fading instrumental music out smoothly (3s)...' });
                  }}
                  className="btn-surface px-3 py-2 rounded text-xs font-medium cursor-pointer disabled:opacity-40"
                >
                  Smooth Fade Out (3s)
                </button>
                <div className="flex-1 min-w-[140px] flex items-center gap-2 pl-1">
                  <Volume2 className="w-3.5 h-3.5 text-studio-muted shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={bgm.volume}
                    onChange={(e) => emit('broadcast:bgMusic', { volume: Number(e.target.value) })}
                    className="flex-1"
                  />
                  <span className="font-mono text-[11px] text-studio-muted w-8 text-right">
                    {bgm.volume}%
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-studio-muted">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bgm.loop}
                    onChange={(e) => emit('broadcast:bgMusic', { loop: e.target.checked })}
                  />
                  Loop track
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bgm.autoStartWithCountdown}
                    onChange={(e) =>
                      emit('broadcast:bgMusic', { autoStartWithCountdown: e.target.checked })
                    }
                  />
                  Auto-start with Countdown
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bgm.fadeOutOnCountdownEnd}
                    onChange={(e) =>
                      emit('broadcast:bgMusic', { fadeOutOnCountdownEnd: e.target.checked })
                    }
                  />
                  Smooth fade-out at 00:00
                </label>
              </div>
            </div>
          </div>
              </div>
            ),
          },
          {
            id: 'monitor',
            title: '1920×1080 Live Monitor',
            defaultWeight: 52,
            minWeight: 30,
            content: (
              <div className="h-full overflow-y-auto p-4 space-y-2.5 bg-studio-panel">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-studio-ink">
              <Radio className={`w-3.5 h-3.5 ${cd.visible ? 'text-[#e53935]' : 'text-studio-muted'}`} />
              Exact Live Output (/countdown/live)
            </span>
            <span className="text-studio-muted inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> 1920×1080 1:1 Mirror
            </span>
          </div>

          <ScaledStageFrame className="rounded border border-studio">
            <iframe
              src="/countdown/live?mute=1"
              title="Countdown Live Mirror"
              className="w-[1920px] h-[1080px] border-0"
            />
          </ScaledStageFrame>

          <p className="text-[11px] text-studio-muted">
            When an Auto-Trigger Graphic is selected, reaching 00:00 immediately displays that graphic on both{' '}
            <code>/countdown/live</code> and <code>/graphics/live</code> (unless “Hide at 00:00” is checked).
          </p>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
