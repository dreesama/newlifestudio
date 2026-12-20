import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  FileText,
  Layers,
  MonitorOff,
  Music,
  Palette,
  Play,
  ScanFace,
  SkipForward,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppSettings,
  BroadcastState,
  MediaAsset,
  ObsStatus,
  ProgramBackdropMotif,
  ProgramBackdropStyle,
  ProgramBackdropType,
  ProgramLayoutMode,
  ServiceRundown,
  TransitionType,
} from '../../shared/types';
import { apiJson, apiUpload, formatClock } from '../lib/api';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { ModularWorkspace } from '../components/ModularDock';
import { ProgramCanvas } from '../renderers/ProgramLiveRenderer';
import { DEFAULT_PROGRAM_BACKDROP } from '../components/ProgramBackdropLayer';
import { StageDisplayCanvas } from '../renderers/StageConfidenceRenderer';
import { useToast } from '../components/ToastContext';

interface DashboardPageProps {
  state: BroadcastState;
  settings: AppSettings | null;
  obsStatus: ObsStatus | null;
  emit: (event: string, payload?: unknown) => void;
  onNavigate: (tab: string) => void;
}

const SCREEN_STYLES: Array<{ id: ProgramLayoutMode; label: string; desc: string }> = [
  { id: 'full-cam', label: 'Camera Only', desc: 'Full screen camera' },
  { id: 'full-slides', label: 'Slides Only', desc: 'Full screen slides' },
  { id: 'split-70-30', label: 'Slides + Speaker', desc: 'Big slides, tall speaker' },
  { id: 'split-50-50', label: 'Side by Side', desc: 'Half camera, half slides' },
  { id: 'pip-cam-br', label: 'Slides + Corner Cam', desc: 'Small speaker in corner' },
  { id: 'pip-slides-tr', label: 'Cam + Corner Slide', desc: 'Small slide in corner' },
  { id: 'cam-split-worship', label: 'Pulpit + Band', desc: '1st & 2nd floor split' },
  { id: 'cam-pip-band', label: 'Pulpit + Band Box', desc: 'Band in corner' },
];

const GO_LIVE_STINGERS: Array<{
  id: string;
  label: string;
  type: TransitionType;
  title: string;
  subtitle: string;
  eyebrow: string;
  durationMs: number;
}> = [
  {
    id: 'clean-crest',
    label: 'Clean Crest Wipe',
    type: 'curtain-wipe',
    title: 'NEW LIFE CHURCH',
    subtitle: '',
    eyebrow: '',
    durationMs: 1800,
  },
  {
    id: 'to-message',
    label: 'To Message',
    type: 'split-shutter',
    title: 'THE WORD OF GOD',
    subtitle: 'MESSAGE',
    eyebrow: 'NEW LIFE CHURCH',
    durationMs: 2400,
  },
  {
    id: 'welcome-sweep',
    label: 'Welcome Sweep',
    type: 'ribbon-sweep',
    title: 'WELCOME HOME',
    subtitle: 'NEW LIFE CHURCH',
    eyebrow: '',
    durationMs: 2300,
  },
  {
    id: 'chapter-plate',
    label: 'Chapter Wipe',
    type: 'chapter-matte',
    title: 'NEW LIFE CHURCH',
    subtitle: 'WORSHIP & WORD',
    eyebrow: '',
    durationMs: 2300,
  },
];

/**
 * Simple, Plain-English Broadcast Control Room (OBS-style Preview + Live Studio Mode).
 * Check everything safely on the left PREVIEW screen, then press GO LIVE -> to push to viewers!
 */
export const DashboardPage: React.FC<DashboardPageProps> = ({
  state,
  settings,
  obsStatus,
  emit,
  onNavigate,
}) => {
  const { pushToast } = useToast();
  const [services, setServices] = useState<ServiceRundown[]>([]);
  const [studioMode, setStudioMode] = useState<boolean>(true);
  const [liveScreenView, setLiveScreenView] = useState<'livestream' | 'church-tv'>('livestream');

  // Safe Preview ("Next") staging before clicking GO LIVE ->
  const [previewLayout, setPreviewLayout] = useState<ProgramLayoutMode>(state.programLayout || 'full-cam');
  const [previewCamId, setPreviewCamId] = useState<'1' | '2' | '3'>(state.cameras.activeId || '1');
  const [previewAutoTrack, setPreviewAutoTrack] = useState<boolean>(
    Boolean(state.cameras.channels[state.cameras.activeId || '1']?.autoTrack)
  );
  const [previewHideCountdown, setPreviewHideCountdown] = useState<boolean>(false);
  const [goLiveTransition, setGoLiveTransition] = useState<'morph' | 'fade' | 'stinger'>('morph');
  const [goLiveStingerId, setGoLiveStingerId] = useState<string>('clean-crest');

  // Quick Bible Verse jump bar
  const [quickRef, setQuickRef] = useState('');
  const [quickBilingual, setQuickBilingual] = useState(false);
  const [quickMode, setQuickMode] = useState<'lower-third' | 'fullscreen'>('lower-third');

  // Layout Background & Event Motif Maintenance
  const [showBgEditor, setShowBgEditor] = useState(false);
  const [bgMedia, setBgMedia] = useState<MediaAsset[]>([]);
  const [uploadingBg, setUploadingBg] = useState(false);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);

  const backdropCfg: ProgramBackdropStyle = {
    ...DEFAULT_PROGRAM_BACKDROP,
    ...(settings?.programBackdropStyle || {}),
  };

  const updateBackdrop = async (patch: Partial<ProgramBackdropStyle>) => {
    try {
      await apiJson('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          programBackdropStyle: { ...backdropCfg, ...patch },
        }),
      });
    } catch {
      // handled
    }
  };

  const handleUploadLayoutBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBg(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', file.type.startsWith('video/') ? 'video' : 'background');
      fd.append('folder', 'Layout Backgrounds');
      const asset = await apiUpload<MediaAsset>('/api/media/upload', fd);
      setBgMedia((prev) => [asset, ...prev]);
      await updateBackdrop({ type: 'media', mediaUrl: asset.fileUrl });
      pushToast({ type: 'success', message: `Applied layout background "${asset.name}".` });
    } catch (err: unknown) {
      pushToast({ type: 'error', message: err instanceof Error ? err.message : 'Upload failed' });
    } finally {
      setUploadingBg(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    apiJson<ServiceRundown[]>('/api/services').then(setServices).catch(() => {});
    apiJson<MediaAsset[]>('/api/media').then(setBgMedia).catch(() => {});
  }, []);

  // Keep Preview synced when NOT in Studio Mode
  useEffect(() => {
    if (!studioMode) {
      setPreviewLayout(state.programLayout || 'full-cam');
      setPreviewCamId(state.cameras.activeId || '1');
      setPreviewAutoTrack(Boolean(state.cameras.channels[state.cameras.activeId || '1']?.autoTrack));
      setPreviewHideCountdown(false);
    }
  }, [studioMode, state.programLayout, state.cameras.activeId]);

  const activeService =
    services.find((s) => s.id === state.rundown.activeServiceId) || services[0] || null;
  const segments = activeService?.segments || [];
  const activeSegIndex = segments.findIndex((s) => s.id === state.rundown.activeSegmentId);
  const currentSegment = activeSegIndex >= 0 ? segments[activeSegIndex] : segments[0] || null;
  const nextSegment =
    activeSegIndex >= 0 && activeSegIndex + 1 < segments.length
      ? segments[activeSegIndex + 1]
      : null;

  const accentColor = settings?.lowerThirdStyle?.accentColor || '#CFAF78';

  const hasStagedChanges =
    studioMode &&
    (previewLayout !== state.programLayout ||
      previewCamId !== state.cameras.activeId ||
      previewAutoTrack !== Boolean(state.cameras.channels[previewCamId]?.autoTrack) ||
      (previewHideCountdown && state.countdown.visible));

  const selectedStinger =
    GO_LIVE_STINGERS.find((s) => s.id === goLiveStingerId) || GO_LIVE_STINGERS[0];

  const fireProgramTake = (
    targetLayout: ProgramLayoutMode,
    targetCamId: '1' | '2' | '3',
    targetAutoTrack?: boolean
  ) => {
    emit('broadcast:programTake', {
      layout: targetLayout,
      camId: targetCamId,
      autoTrack: targetAutoTrack,
      transition: goLiveTransition,
      stingerType: selectedStinger.type,
      stingerTitle: selectedStinger.title,
      stingerSubtitle: selectedStinger.subtitle,
      stingerEyebrow: selectedStinger.eyebrow,
      accentColor,
      durationMs: selectedStinger.durationMs,
    });
  };

  const chooseLayout = (id: ProgramLayoutMode) => {
    if (studioMode) {
      setPreviewLayout(id);
      setPreviewHideCountdown(true);
    } else {
      fireProgramTake(id, state.cameras.activeId);
      pushToast({
        type: 'info',
        message: `${goLiveTransition === 'stinger' ? `Stinger (${selectedStinger.label})` : goLiveTransition === 'fade' ? 'Fade' : 'Smooth'} → ${SCREEN_STYLES.find((s) => s.id === id)?.label || id}`,
      });
    }
  };

  const chooseCamera = (id: '1' | '2' | '3') => {
    if (studioMode) {
      setPreviewCamId(id);
      setPreviewAutoTrack(Boolean(state.cameras.channels[id]?.autoTrack));
    } else if (goLiveTransition === 'stinger' || goLiveTransition === 'fade') {
      fireProgramTake(state.programLayout || 'full-cam', id);
    } else {
      emit('broadcast:cameraActive', id);
    }
  };

  const toggleFollowPastor = () => {
    const targetCam = studioMode ? previewCamId : state.cameras.activeId;
    const next = studioMode
      ? !previewAutoTrack
      : !Boolean(state.cameras.channels[targetCam]?.autoTrack);
    if (studioMode) {
      setPreviewAutoTrack(next);
    } else {
      emit('broadcast:cameraUpdate', { id: targetCam, patch: { autoTrack: next } });
      pushToast({
        type: 'info',
        message: next ? 'Follow Pastor ON — camera tracks speaker automatically.' : 'Follow Pastor OFF.',
      });
    }
  };

  const pushPreviewToLive = () => {
    fireProgramTake(previewLayout, previewCamId, previewAutoTrack);
    setPreviewHideCountdown(false);
    pushToast({
      type: 'success',
      message: `${
        goLiveTransition === 'stinger'
          ? `Stinger (${selectedStinger.label})`
          : goLiveTransition === 'fade'
            ? 'Fade'
            : 'Smooth'
      } → ${SCREEN_STYLES.find((s) => s.id === previewLayout)?.label || 'Updated'}`,
    });
  };

  const handleQuickBible = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickRef.trim()) return;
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
        `/api/scripture/quick?ref=${encodeURIComponent(quickRef.trim())}&translation=KJV&bilingual=${quickBilingual ? '1' : '0'}`
      );
      emit('broadcast:scripture', {
        visible: true,
        reference: res.reference,
        book: res.book,
        chapter: res.chapter,
        verseRange: res.verseRange,
        translation: res.translation,
        text: res.text,
        displayMode: quickMode,
        bilingual: res.bilingual,
        secondaryTranslation: res.secondaryTranslation || '',
        secondaryReference: res.secondaryReference || '',
        secondaryText: res.secondaryText || '',
      });
      pushToast({
        type: 'success',
        message: `Showing ${res.reference}${res.bilingual ? ' (EN + Bisaya)' : ''}`,
      });
      setQuickRef('');
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Verse not found',
      });
    }
  };

  const triggerTransition = (
    type: BroadcastState['transitionOverlay']['type'],
    title: string,
    subtitle: string,
    eyebrow = ''
  ) => {
    emit('broadcast:transition', {
      type,
      title,
      subtitle,
      eyebrow,
      accentColor,
      durationMs: 4200,
    });
    pushToast({ type: 'info', message: `Played transition: ${title}` });
  };

  const stepSlide = (delta: number) => {
    if (!state.presentation.fileUrl && !state.presentation.pptxSlide) return;
    const next = Math.max(
      1,
      Math.min(state.presentation.totalPages || 1, state.presentation.currentPage + delta)
    );
    emit('broadcast:presentation', { visible: true, blackScreen: false, currentPage: next });
  };

  const lyricsOn = state.lyrics.visible && !state.lyrics.blank;
  const slidesOn = state.presentation.visible && !state.presentation.blackScreen;
  const scriptureOn = state.scripture.visible;
  const graphicsOn = state.graphics.visible;
  const countdownOn = state.countdown.visible;
  const autoCamOn = Boolean(state.cameras.autoDirector?.enabled);
  const currentFollowOn = studioMode
    ? previewAutoTrack
    : Boolean(state.cameras.channels[state.cameras.activeId]?.autoTrack);

  // LEFT DOCK: Service Order (Simple Flow List)
  const rundownDock = (
    <section className="h-full bg-studio-panel flex flex-col min-h-0">
      <div className="px-4 py-3.5 border-b border-studio flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-studio-ink truncate">
            {activeService?.title || 'Order of Service'}
          </h2>
          <p className="text-[11px] text-studio-muted mt-0.5">{segments.length} parts</p>
        </div>
        {nextSegment && (
          <button
            onClick={() =>
              activeService &&
              emit('broadcast:rundownActive', {
                serviceId: activeService.id,
                segmentId: nextSegment.id,
              })
            }
            className="btn-primary inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs cursor-pointer shrink-0"
          >
            Next <SkipForward className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {segments.map((seg) => {
          const isCurrent = currentSegment?.id === seg.id;
          const isNext = nextSegment?.id === seg.id;
          return (
            <button
              key={seg.id}
              onClick={() =>
                activeService &&
                emit('broadcast:rundownActive', {
                  serviceId: activeService.id,
                  segmentId: seg.id,
                })
              }
              className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                isCurrent ? 'bg-studio-surface' : 'hover:bg-white/3'
              }`}
              style={isCurrent ? { boxShadow: 'inset 2px 0 0 var(--studio-accent)' } : undefined}
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-studio-ink truncate">{seg.title}</div>
                {isNext && <span className="text-[10px] text-studio-muted">Up next</span>}
              </div>
              <span className="text-[11px] font-mono text-studio-muted shrink-0">
                {seg.durationMinutes}m
              </span>
            </button>
          );
        })}
      </div>

      {/* Emergency Buttons Always Within Reach */}
      <div className="p-3 border-t border-studio grid grid-cols-2 gap-2">
        <button
          onClick={() => emit('broadcast:graphicsHidden', !state.graphicsHidden)}
          className="btn-surface rounded py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <EyeOff className="w-3.5 h-3.5" />
          {state.graphicsHidden ? 'Show Text' : 'Hide Text'}
        </button>
        <button
          onClick={() => emit('broadcast:emergencyBlank', !state.emergencyBlank)}
          className={`rounded py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer ${
            state.emergencyBlank
              ? 'bg-[#e53935] border-red-400 text-white'
              : 'bg-red-950/40 hover:bg-red-900/50 border-red-800/60 text-red-200'
          }`}
        >
          <MonitorOff className="w-3.5 h-3.5" />
          {state.emergencyBlank ? 'Unblank' : 'Black Screen'}
        </button>
      </div>
    </section>
  );

  // MAIN WORKSPACE: OBS-Style PREVIEW + LIVE Studio Mode & Plain-English Controls
  const mainControlDesk = (
    <section className="h-full bg-studio-app flex flex-col p-5 gap-5 overflow-y-auto">
      {/* === 1. DUAL STUDIO MONITORS (PREVIEW -> GO LIVE -> LIVE ON SCREEN) === */}
      <div className="studio-rack rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-studio-ink">Live Screens</span>
            <div className="flex items-center gap-1 bg-studio-app p-0.5 rounded border border-studio text-[11px]">
              <button
                onClick={() => setStudioMode(true)}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  studioMode ? 'btn-primary font-semibold' : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                Preview First (Safe)
              </button>
              <button
                onClick={() => setStudioMode(false)}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  !studioMode ? 'btn-primary font-semibold' : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                Instant Switch
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!studioMode && (
              <div className="flex items-center gap-1 bg-studio-app p-0.5 rounded border border-studio text-[11px]">
                <span className="px-1.5 text-[10px] text-studio-muted">Transition:</span>
                {(
                  [
                    ['morph', 'Smooth'],
                    ['fade', 'Fade'],
                    ['stinger', 'Stinger'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => setGoLiveTransition(mode)}
                    className={`px-2 py-1 rounded cursor-pointer ${
                      goLiveTransition === mode
                        ? 'btn-primary font-semibold'
                        : 'text-studio-muted hover:text-studio-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                {goLiveTransition === 'stinger' && (
                  <select
                    value={goLiveStingerId}
                    onChange={(e) => setGoLiveStingerId(e.target.value)}
                    className="studio-input px-1.5 py-0.5 rounded text-[11px] ml-0.5"
                  >
                    {GO_LIVE_STINGERS.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div className="flex items-center gap-1 bg-studio-app p-0.5 rounded border border-studio text-[11px]">
              <button
                onClick={() => setLiveScreenView('livestream')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  liveScreenView === 'livestream'
                    ? 'btn-primary font-semibold'
                    : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                Livestream View
              </button>
              <button
                onClick={() => setLiveScreenView('church-tv')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  liveScreenView === 'church-tv'
                    ? 'btn-primary font-semibold'
                    : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                Church TV View
              </button>
            </div>
          </div>
        </div>

        <div
          className={`grid gap-3 items-center ${
            studioMode ? 'grid-cols-1 xl:grid-cols-11' : 'grid-cols-1'
          }`}
        >
          {/* LEFT MONITOR: PREVIEW (NEXT) */}
          {studioMode && (
            <div className="xl:col-span-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  PREVIEW (Only You See This)
                </span>
                <span className="text-[11px] text-studio-muted">
                  {SCREEN_STYLES.find((s) => s.id === previewLayout)?.label}
                </span>
              </div>
              <ScaledStageFrame className="rounded-lg border-2 border-emerald-500/60 overflow-hidden">
                <div className="w-[1920px] h-[1080px]">
                  <ProgramCanvas
                    state={state}
                    settings={settings}
                    muteAudio
                    previewOverrides={{
                      layout: previewLayout,
                      activeCamId: previewCamId,
                      autoTrack: previewAutoTrack,
                      hideCountdown: previewHideCountdown,
                    }}
                  />
                </div>
              </ScaledStageFrame>
            </div>
          )}

          {/* CENTER: BIG GO LIVE BUTTON + TRANSITION STYLE PICKER (SMOOTH / FADE / STINGER) */}
          {studioMode && (
            <div className="xl:col-span-1 flex xl:flex-col items-center justify-center gap-2 py-1">
              <button
                onClick={pushPreviewToLive}
                className={`w-full px-3 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-lg ${
                  hasStagedChanges
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-black animate-pulse'
                    : 'btn-primary'
                }`}
                title="Send the Preview screen to the Live broadcast using the selected transition"
              >
                <span>GO LIVE</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              {/* Transition Mode Picker */}
              <div className="w-full bg-studio-app border border-studio rounded-lg p-1 flex xl:flex-col gap-1 text-[10px]">
                {(
                  [
                    ['morph', 'Smooth'],
                    ['fade', 'Fade'],
                    ['stinger', 'Stinger'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => setGoLiveTransition(mode)}
                    className={`flex-1 xl:flex-none w-full py-1 px-1.5 rounded text-center cursor-pointer transition-colors ${
                      goLiveTransition === mode
                        ? 'btn-primary font-semibold'
                        : 'text-studio-muted hover:text-studio-ink'
                    }`}
                    title={
                      mode === 'morph'
                        ? 'Smooth 60fps glide between layouts'
                        : mode === 'fade'
                          ? 'Clean fade transition to the new layout'
                          : 'Sweep a branded stinger across the screen while switching'
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              {goLiveTransition === 'stinger' && (
                <select
                  value={goLiveStingerId}
                  onChange={(e) => setGoLiveStingerId(e.target.value)}
                  className="studio-input w-full px-1.5 py-1 rounded text-[10px]"
                  title="Pick which stinger plays when you click GO LIVE"
                >
                  {GO_LIVE_STINGERS.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              )}

              {hasStagedChanges && (
                <span className="text-[10px] text-emerald-300 font-medium text-center leading-tight">
                  Ready to send
                </span>
              )}
            </div>
          )}

          {/* RIGHT MONITOR: LIVE (ON SCREEN NOW) */}
          <div className={`${studioMode ? 'xl:col-span-5' : 'max-w-3xl mx-auto w-full'} space-y-1.5`}>
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-red-400">
                <span className="w-2 h-2 rounded-full bg-[#e53935]" />
                {liveScreenView === 'livestream' ? 'LIVE' : 'LIVE ON CHURCH TV'}
              </span>
              <span className="text-[11px] text-studio-muted">
                {state.emergencyBlank
                  ? 'Black Screen'
                  : liveScreenView === 'church-tv'
                    ? 'Sanctuary Display'
                    : SCREEN_STYLES.find((s) => s.id === state.programLayout)?.label}
              </span>
            </div>
            <ScaledStageFrame className="rounded-lg border-2 border-[#e53935]/75 overflow-hidden">
              {state.emergencyBlank ? (
                <div className="w-[1920px] h-[1080px] bg-black flex items-center justify-center">
                  <span className="text-4xl font-bold uppercase tracking-widest text-red-400">
                    Black Screen
                  </span>
                </div>
              ) : liveScreenView === 'church-tv' ? (
                <div className="w-[1920px] h-[1080px]">
                  <StageDisplayCanvas
                    state={state}
                    style={settings?.stageDisplayStyle}
                    scriptureStyle={settings?.scriptureStyle}
                    previewMode
                  />
                </div>
              ) : (
                <div className="w-[1920px] h-[1080px]">
                  <ProgramCanvas state={state} settings={settings} muteAudio />
                </div>
              )}
            </ScaledStageFrame>
          </div>
        </div>
      </div>

      {/* === 2. CHOOSE SCREEN STYLE & CAMERA (PLAIN ENGLISH) === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Screen Style Picker */}
        <div className="lg:col-span-8 studio-rack rounded-xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-studio-ink">
              1. Pick Screen Layout {studioMode ? '(Updates Preview First)' : '(Switches Live)'}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setShowBgEditor((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                  showBgEditor ? 'btn-primary' : 'btn-surface'
                }`}
                title="Customize background color, banner, video & event motifs behind Split / Side-by-Side layouts"
              >
                <Palette className="w-3.5 h-3.5" />
                Background &amp; Motif
              </button>
              <button
                onClick={toggleFollowPastor}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                  currentFollowOn ? 'btn-primary' : 'btn-surface'
                }`}
                title="Automatically centers & follows the pastor as they move left or right"
              >
                <ScanFace className="w-3.5 h-3.5" />
                Follow Pastor: {currentFollowOn ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {showBgEditor && (
            <div className="p-3.5 rounded-lg bg-studio-app border border-studio space-y-3 text-xs">
              {/* Event Motif Quick Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-studio-ink">Event Color Motifs</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { name: 'Warm Gold', baseColor: '#0d0b09', accentColor: '#CFAF78' },
                    { name: 'New Life Green', baseColor: '#08100c', accentColor: '#34d399' },
                    { name: 'Royal Blue', baseColor: '#090e18', accentColor: '#7aa2f7' },
                    { name: 'Thanksgiving', baseColor: '#140a0c', accentColor: '#e0a96d' },
                    { name: 'Clean Dark', baseColor: '#09090b', accentColor: '#e4e4e7' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        void updateBackdrop({
                          baseColor: preset.baseColor,
                          accentColor: preset.accentColor,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-studio-panel border border-studio hover:border-white/30 text-[11px] cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/25"
                        style={{ backgroundColor: preset.accentColor }}
                      />
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-[10px] text-studio-muted">Background Style</span>
                  <select
                    value={backdropCfg.type}
                    onChange={(e) =>
                      void updateBackdrop({ type: e.target.value as ProgramBackdropType })
                    }
                    className="studio-input mt-1 w-full px-2.5 py-1.5 rounded text-xs"
                  >
                    <option value="live-matte">Soft Moving Light</option>
                    <option value="media">Church Banner / Photo / Video</option>
                    <option value="solid">Plain Solid Color</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] text-studio-muted">Decorative Motif</span>
                  <select
                    value={backdropCfg.motif}
                    onChange={(e) =>
                      void updateBackdrop({ motif: e.target.value as ProgramBackdropMotif })
                    }
                    className="studio-input mt-1 w-full px-2.5 py-1.5 rounded text-xs"
                  >
                    <option value="silk-waves">Silk Waves</option>
                    <option value="horizon-rays">Soft Light Rays</option>
                    <option value="studio-grid">Modern Lines</option>
                    <option value="starlight">Starlight Sparkles</option>
                    <option value="none">None (Clean)</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-studio-muted">Base Color</span>
                    <input
                      type="color"
                      value={backdropCfg.baseColor}
                      onChange={(e) => void updateBackdrop({ baseColor: e.target.value })}
                      className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-studio-muted">Motif Color</span>
                    <input
                      type="color"
                      value={backdropCfg.accentColor}
                      onChange={(e) => void updateBackdrop({ accentColor: e.target.value })}
                      className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {backdropCfg.type === 'media' && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={backdropCfg.mediaUrl || ''}
                    onChange={(e) => void updateBackdrop({ mediaUrl: e.target.value || null })}
                    className="studio-input flex-1 px-2.5 py-1.5 rounded text-xs min-w-[200px]"
                  >
                    <option value="/media/files/thanksgiving-sunrise.jpg">Church Banner (Default)</option>
                    {bgMedia
                      .filter((m) => ['image', 'background', 'video'].includes(m.category))
                      .map((m) => (
                        <option key={m.id} value={m.fileUrl}>
                          {m.category === 'video' ? `[Video] ${m.name}` : m.name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => bgUploadRef.current?.click()}
                    disabled={uploadingBg}
                    className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingBg ? 'Uploading...' : 'Upload Photo / Video'}
                  </button>
                  <input
                    ref={bgUploadRef}
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={handleUploadLayoutBg}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center pt-1 border-t border-studio">
                <label className="block">
                  <span className="text-[10px] text-studio-muted flex justify-between">
                    <span>BG Brightness</span>
                    <span className="font-mono">{backdropCfg.mediaOpacity}%</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={backdropCfg.mediaOpacity}
                    onChange={(e) => void updateBackdrop({ mediaOpacity: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-studio-muted flex justify-between">
                    <span>Soft Blur</span>
                    <span className="font-mono">{backdropCfg.mediaBlur}px</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={backdropCfg.mediaBlur}
                    onChange={(e) => void updateBackdrop({ mediaBlur: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] text-studio-muted flex justify-between">
                    <span>Motif Strength</span>
                    <span className="font-mono">{backdropCfg.motifOpacity}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={4}
                    value={backdropCfg.motifOpacity}
                    onChange={(e) => void updateBackdrop({ motifOpacity: Number(e.target.value) })}
                    className="w-full mt-1"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-studio-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={backdropCfg.accentBorders}
                    onChange={(e) => void updateBackdrop({ accentBorders: e.target.checked })}
                  />
                  Motif Card Borders
                </label>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SCREEN_STYLES.map((item) => {
              const isSelected = studioMode
                ? previewLayout === item.id
                : state.programLayout === item.id;
              const isCurrentlyLive = state.programLayout === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => chooseLayout(item.id)}
                  className={`rounded-lg p-2.5 text-left border cursor-pointer transition-colors ${
                    isSelected
                      ? 'btn-primary border-transparent'
                      : 'bg-studio-app border-studio text-studio-ink hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold truncate">{item.label}</span>
                    {studioMode && isCurrentlyLive && (
                      <span className="w-2 h-2 rounded-full bg-[#e53935] shrink-0" title="Currently Live" />
                    )}
                  </div>
                  <div className={`text-[10px] mt-0.5 truncate ${isSelected ? 'opacity-80' : 'text-studio-muted'}`}>
                    {item.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Camera Picker */}
        <div className="lg:col-span-4 studio-rack rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-studio-ink flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-studio-accent" /> 2. Pick Camera
            </h3>
            <button
              onClick={() => emit('broadcast:cameraAutoDirector', { enabled: !autoCamOn })}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                autoCamOn ? 'bg-[#e53935] text-white' : 'btn-surface'
              }`}
            >
              {autoCamOn ? 'Auto-Switch: ON' : 'Auto-Switch'}
            </button>
          </div>

          <div className="space-y-1.5">
            {(['1', '2', '3'] as const).map((id) => {
              const ch = state.cameras.channels[id];
              const isSelected = studioMode ? previewCamId === id : state.cameras.activeId === id;
              const isLive = state.cameras.activeId === id;
              return (
                <button
                  key={id}
                  onClick={() => chooseCamera(id)}
                  className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 text-xs cursor-pointer ${
                    isSelected
                      ? 'btn-primary border-transparent font-semibold'
                      : 'bg-studio-app border-studio text-studio-ink hover:border-white/25'
                  }`}
                >
                  <span className="truncate">{ch?.name || `Camera ${id}`}</span>
                  {isLive && (
                    <span className="px-1.5 py-0.5 rounded bg-[#e53935] text-white text-[9px] font-bold">
                      LIVE
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* === 3. WHAT'S SHOWING ON SCREEN (REAL ON / OFF TOGGLE CARDS — ZERO CONFUSION) === */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold text-studio-ink">
          3. Control What Appears On Screen (Toggle ON / OFF Anytime)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
          {/* Card 1: Worship Lyrics */}
          <div className="studio-rack rounded-xl p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-studio-accent" /> Worship Lyrics
                </div>
                <div className="text-[11px] text-studio-muted truncate mt-0.5">
                  {state.lyrics.songTitle
                    ? `${state.lyrics.songTitle} (Line ${state.lyrics.livestreamSlideIndex + 1}/${state.lyrics.livestreamTotalSlides || 1})`
                    : 'No song loaded yet'}
                </div>
              </div>
              <button
                onClick={() => {
                  if (lyricsOn) {
                    emit('broadcast:lyricsClear');
                  } else if (state.lyrics.livestreamLines.length > 0) {
                    emit('broadcast:lyrics', { visible: true, blank: false });
                  } else {
                    onNavigate('lyrics');
                    pushToast({ type: 'info', message: 'Pick a song first to show lyrics.' });
                  }
                }}
                className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer shrink-0 transition-colors ${
                  lyricsOn
                    ? 'bg-[#e53935] hover:bg-red-500 text-white'
                    : 'bg-studio-surface hover:bg-emerald-600/80 text-studio-muted hover:text-white border border-studio'
                }`}
                title={lyricsOn ? 'Turn Worship Lyrics OFF' : 'Turn Worship Lyrics ON'}
              >
                {lyricsOn ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigate('lyrics')}
                className="btn-surface flex-1 py-1.5 rounded text-xs font-medium cursor-pointer"
              >
                Open Songs
              </button>
              <button
                onClick={() => {
                  if (lyricsOn) {
                    emit('broadcast:lyricsClear');
                  } else if (state.lyrics.livestreamLines.length > 0) {
                    emit('broadcast:lyrics', { visible: true, blank: false });
                  } else {
                    onNavigate('lyrics');
                  }
                }}
                className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                  lyricsOn ? 'btn-surface text-red-300' : 'btn-primary'
                }`}
              >
                {lyricsOn ? 'Turn Off' : 'Turn On'}
              </button>
            </div>
          </div>

          {/* Card 2: Preaching Slides */}
          <div className="studio-rack rounded-xl p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-studio-accent" /> Preaching Slides
                </div>
                <div className="text-[11px] text-studio-muted truncate mt-0.5">
                  {state.presentation.title
                    ? `${state.presentation.title} (Slide ${state.presentation.currentPage}/${state.presentation.totalPages})`
                    : 'No slides loaded yet'}
                </div>
              </div>
              <button
                onClick={() => {
                  if (slidesOn) {
                    emit('broadcast:presentation', { visible: false });
                  } else if (state.presentation.presentationId || state.presentation.fileUrl) {
                    emit('broadcast:presentation', { visible: true, blackScreen: false });
                  } else {
                    onNavigate('presentations');
                    pushToast({ type: 'info', message: 'Pick a presentation first.' });
                  }
                }}
                className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer shrink-0 transition-colors ${
                  slidesOn
                    ? 'bg-[#e53935] hover:bg-red-500 text-white'
                    : 'bg-studio-surface hover:bg-emerald-600/80 text-studio-muted hover:text-white border border-studio'
                }`}
                title={slidesOn ? 'Turn Preaching Slides OFF' : 'Turn Preaching Slides ON'}
              >
                {slidesOn ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {slidesOn ? (
                <>
                  <button
                    onClick={() => stepSlide(-1)}
                    className="btn-surface p-1.5 rounded cursor-pointer"
                    title="Previous slide"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => stepSlide(1)}
                    className="btn-primary flex-1 py-1.5 rounded text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Next Slide <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => emit('broadcast:presentation', { visible: false })}
                    className="btn-surface px-2.5 py-1.5 rounded text-xs text-red-300 cursor-pointer"
                  >
                    Off
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => onNavigate('presentations')}
                    className="btn-surface flex-1 py-1.5 rounded text-xs font-medium cursor-pointer"
                  >
                    Open Slides
                  </button>
                  {(state.presentation.presentationId || state.presentation.fileUrl) && (
                    <button
                      onClick={() => emit('broadcast:presentation', { visible: true, blackScreen: false })}
                      className="btn-primary px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                    >
                      Turn On
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Card 3: Quick Bible Verse */}
          <form
            onSubmit={(e) => void handleQuickBible(e)}
            className="studio-rack rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-studio-accent" /> Bible Verse
                </div>
                {state.scripture.reference && (
                  <div className="text-[10px] text-studio-muted truncate">
                    {state.scripture.reference} ({state.scripture.translation})
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 text-[10px] shrink-0">
                <button
                  type="button"
                  onClick={() => setQuickBilingual((v) => !v)}
                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                    quickBilingual ? 'btn-primary font-semibold' : 'btn-surface'
                  }`}
                >
                  EN+Bisaya
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextMode =
                      (scriptureOn ? state.scripture.displayMode : quickMode) === 'lower-third'
                        ? 'fullscreen'
                        : 'lower-third';
                    setQuickMode(nextMode);
                    if (scriptureOn) {
                      emit('broadcast:scripture', { displayMode: nextMode });
                    }
                  }}
                  className="btn-surface px-1.5 py-0.5 rounded cursor-pointer"
                  title="Switch smoothly between Bottom Bar and Full Screen"
                >
                  {(scriptureOn ? state.scripture.displayMode : quickMode) === 'lower-third'
                    ? 'Bottom Bar'
                    : 'Full Screen'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (scriptureOn) {
                      emit('broadcast:scripture', { visible: false });
                    } else if (state.scripture.text) {
                      emit('broadcast:scripture', { visible: true, displayMode: quickMode });
                    } else {
                      onNavigate('scripture');
                    }
                  }}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                    scriptureOn
                      ? 'bg-[#e53935] hover:bg-red-500 text-white'
                      : 'bg-studio-surface hover:bg-emerald-600/80 text-studio-muted hover:text-white border border-studio'
                  }`}
                >
                  {scriptureOn ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
            <div className="flex gap-1.5">
              <input
                value={quickRef}
                onChange={(e) => setQuickRef(e.target.value)}
                placeholder='Type e.g. "jn 3:16" + Enter'
                className="studio-input flex-1 px-2.5 py-1.5 rounded text-xs min-w-0"
              />
              <button
                type="submit"
                className="btn-primary px-3 py-1.5 rounded text-xs font-semibold cursor-pointer shrink-0"
              >
                Show
              </button>
            </div>
          </form>

          {/* Card 4: Graphics & Speaker Titles */}
          <div className="studio-rack rounded-xl p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-studio-accent" /> Titles &amp; Graphics
                </div>
                <div className="text-[11px] text-studio-muted truncate mt-0.5">
                  {state.graphics.name || 'No graphic loaded yet'}
                </div>
              </div>
              <button
                onClick={() => {
                  if (graphicsOn) {
                    emit('broadcast:graphicHide');
                  } else if (state.graphics.name || state.graphics.templateId) {
                    emit('broadcast:graphicLive', {
                      id: state.graphics.templateId,
                      name: state.graphics.name,
                      type: state.graphics.type,
                      fields: state.graphics.fields,
                      backgroundUrl: state.graphics.backgroundUrl,
                      transition: state.graphics.transition || 'fade',
                    });
                  } else {
                    onNavigate('graphics');
                    pushToast({ type: 'info', message: 'Pick a graphic first.' });
                  }
                }}
                className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer shrink-0 transition-colors ${
                  graphicsOn
                    ? 'bg-[#e53935] hover:bg-red-500 text-white'
                    : 'bg-studio-surface hover:bg-emerald-600/80 text-studio-muted hover:text-white border border-studio'
                }`}
                title={graphicsOn ? 'Turn Graphic OFF' : 'Turn Last Graphic ON'}
              >
                {graphicsOn ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onNavigate('graphics')}
                className="btn-surface flex-1 py-1.5 rounded text-xs font-medium cursor-pointer"
              >
                Open Graphics
              </button>
              <button
                onClick={() => {
                  if (graphicsOn) {
                    emit('broadcast:graphicHide');
                  } else if (state.graphics.name || state.graphics.templateId) {
                    emit('broadcast:graphicLive', {
                      id: state.graphics.templateId,
                      name: state.graphics.name,
                      type: state.graphics.type,
                      fields: state.graphics.fields,
                      backgroundUrl: state.graphics.backgroundUrl,
                      transition: state.graphics.transition || 'fade',
                    });
                  } else {
                    onNavigate('graphics');
                  }
                }}
                className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                  graphicsOn ? 'btn-surface text-red-300' : 'btn-primary'
                }`}
              >
                {graphicsOn ? 'Turn Off' : 'Turn On'}
              </button>
            </div>
          </div>

          {/* Card 5: Countdown & Intro Music */}
          <div className="studio-rack rounded-xl p-3.5 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-studio-ink flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-studio-accent" /> Countdown &amp; Music
                </div>
                <div className="text-[11px] text-studio-muted truncate mt-0.5">
                  {countdownOn
                    ? `Timer: ${formatClock(state.countdown.remainingSeconds)}`
                    : state.bgMusic?.playing
                      ? `Music playing: ${state.bgMusic.title || 'Instrumental'}`
                      : `Ready (${formatClock(state.countdown.remainingSeconds)})`}
                </div>
              </div>
              <button
                onClick={() => emit('broadcast:countdownConfig', { visible: !countdownOn })}
                className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer shrink-0 transition-colors ${
                  countdownOn
                    ? 'bg-[#e53935] hover:bg-red-500 text-white'
                    : 'bg-studio-surface hover:bg-emerald-600/80 text-studio-muted hover:text-white border border-studio'
                }`}
                title={countdownOn ? 'Turn Countdown OFF' : 'Show Countdown ON'}
              >
                {countdownOn ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {countdownOn ? (
                <button
                  onClick={() => emit('broadcast:countdownConfig', { visible: false })}
                  className="btn-surface flex-1 py-1.5 rounded text-xs text-red-300 cursor-pointer"
                >
                  Turn Off
                </button>
              ) : (
                <button
                  onClick={() => {
                    emit('broadcast:countdownStart', 600);
                    pushToast({ type: 'success', message: '10-minute countdown started.' });
                  }}
                  className="btn-primary flex-1 py-1.5 rounded text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3" /> Start 10m
                </button>
              )}
              {state.bgMusic?.fileUrl && (
                <button
                  onClick={() =>
                    state.bgMusic?.playing
                      ? emit('broadcast:bgMusicFadeOut')
                      : emit('broadcast:bgMusic', { playing: true })
                  }
                  className="btn-surface px-2.5 py-1.5 rounded text-xs cursor-pointer"
                >
                  {state.bgMusic.playing ? 'Fade Music' : 'Play Music'}
                </button>
              )}
            </div>
          </div>

          {/* Card 6: Smooth Transitions */}
          <div className="studio-rack rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
            <div className="font-semibold text-studio-ink flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-studio-accent" /> Quick Transitions
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() =>
                  triggerTransition('curtain-wipe', 'Sunday Worship', 'New Life Church of Jesus Christ', 'Welcome')
                }
                className="btn-surface py-1.5 rounded text-[11px] font-medium cursor-pointer"
              >
                Opening
              </button>
              <button
                onClick={() =>
                  triggerTransition('split-shutter', 'The Word of God', 'New Life Church', 'Message')
                }
                className="btn-surface py-1.5 rounded text-[11px] font-medium cursor-pointer"
              >
                To Message
              </button>
              <button
                onClick={() =>
                  triggerTransition('chapter-matte', 'Tithes & Offerings', 'Giving With Joy', 'New Life Church')
                }
                className="btn-surface py-1.5 rounded text-[11px] font-medium cursor-pointer"
              >
                Offering
              </button>
              <button
                onClick={() =>
                  triggerTransition('ribbon-sweep', 'God Bless You', 'New Life Church of Jesus Christ', 'Closing')
                }
                className="btn-surface py-1.5 rounded text-[11px] font-medium cursor-pointer"
              >
                Closing
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Mic Mute Bar (Only when OBS Audio is connected) */}
      {obsStatus?.connected && obsStatus.audioInputs.length > 0 && (
        <div className="studio-rack rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-studio-ink">Audio Mics</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {obsStatus.audioInputs.map((a) => (
              <button
                key={a.inputName}
                onClick={() =>
                  apiJson('/api/obs/audio-mute', {
                    method: 'POST',
                    body: JSON.stringify({ inputName: a.inputName, muted: !a.inputMuted }),
                  })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer ${
                  a.inputMuted
                    ? 'bg-red-950/50 border-red-700/60 text-red-200'
                    : 'btn-surface'
                }`}
              >
                {a.inputMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {a.inputName}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );

  return (
    <ModularWorkspace
      workspaceId="dashboard"
      panels={[
        { id: 'rundown', title: 'Order of Service', defaultWeight: 20, minWeight: 15, content: rundownDock },
        { id: 'studio', title: 'Studio Control (Preview & Live)', defaultWeight: 80, minWeight: 55, content: mainControlDesk },
      ]}
    />
  );
};
