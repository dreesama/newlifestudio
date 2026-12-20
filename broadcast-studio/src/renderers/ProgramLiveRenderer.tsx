import React from 'react';
import type { AppSettings, BroadcastState, ProgramLayoutMode } from '../../shared/types';
import { useBroadcastConnection } from '../lib/socket';
import { DoubleBufferedPdfLive } from '../components/DoubleBufferedPdfLive';
import { SlideTweakOverlay } from '../components/SlideTweakOverlay';
import { PptxSlideCanvas } from '../components/PptxSlideCanvas';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { WebRtcCameraView } from '../components/WebRtcCameraView';
import { GraphicsCanvas } from '../components/GraphicsCanvas';
import { ThreeStingerOverlay } from '../components/ThreeStingerOverlay';
import { OfflineQrCard } from '../components/OfflineQrCard';
import { BackgroundMusicAudio, GraphicAudioPlayer } from '../components/BackgroundMusicAudio';
import { DEFAULT_PROGRAM_BACKDROP, ProgramBackdropLayer } from '../components/ProgramBackdropLayer';
import { buildCameraTransform } from '../lib/cameraTransform';
import {
  CountdownLiveRenderer,
  LyricsLiveRenderer,
  ScriptureLiveRenderer,
} from './LiveRenderers';

const GPU_MORPH_TRANSITION =
  'transform 720ms cubic-bezier(0.16, 1, 0.3, 1), clip-path 720ms cubic-bezier(0.16, 1, 0.3, 1), opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)';

const CameraBox: React.FC<{
  streamUrl: string;
  name: string;
  zoom: number;
  panX: number;
  panY: number;
  glideMs: number;
  mirror: boolean;
  rotation?: 0 | 90 | 180 | 270;
  autoTrack?: boolean;
  cropXPercent?: number;
}> = ({ streamUrl, name, zoom, panX, panY, glideMs, mirror, rotation = 0, autoTrack = false, cropXPercent = 0 }) => {
  if (!streamUrl.trim()) {
    return (
      <div className="w-full h-full bg-[#101014] flex flex-col items-center justify-center text-zinc-500 text-center p-4">
        <div className="text-lg font-semibold text-zinc-300">{name}</div>
        <div className="text-xs mt-1">Connect phone in Cameras menu</div>
      </div>
    );
  }
  const camCfg = { zoom, panX, panY, mirror, rotation, autoTrack };
  const transform = buildCameraTransform(camCfg);
  const transition = glideMs > 0 ? `transform ${glideMs}ms cubic-bezier(0.25, 0.8, 0.25, 1)` : 'none';
  if (streamUrl.startsWith('webrtc://cam/')) {
    const slotNum = streamUrl.replace('webrtc://cam/', '');
    const validSlot: '1' | '2' | '3' = slotNum === '2' || slotNum === '3' ? slotNum : '1';
    return (
      <WebRtcCameraView
        slot={validSlot}
        name={name}
        transform={transform}
        transition={transition}
        cam={camCfg}
        fit="cover"
        cropXPercent={cropXPercent}
      />
    );
  }
  const style: React.CSSProperties = { transform, transition };
  const isVideo = /\.(mp4|webm|mov|m3u8)(\?.*)?$/i.test(streamUrl);
  return (
    <div className="w-full h-full bg-black overflow-hidden flex items-center justify-center">
      {isVideo ? (
        <video src={streamUrl} autoPlay loop muted playsInline className="w-full h-full object-cover" style={style} />
      ) : (
        <img src={streamUrl} alt={name} className="w-full h-full object-cover" style={style} />
      )}
    </div>
  );
};

const SlidesBox: React.FC<{
  fileUrl: string | null;
  format?: 'pdf' | 'pptx';
  pptxSlide?: BroadcastState['presentation']['pptxSlide'];
  page: number;
  blackScreen: boolean;
  tweak: BroadcastState['presentation']['tweak'];
}> = ({ fileUrl, format, pptxSlide, page, blackScreen, tweak }) => {
  if (blackScreen || (!fileUrl && !pptxSlide)) {
    return (
      <div className="w-full h-full bg-[#0d0d10] flex items-center justify-center text-zinc-500 text-sm">
        No slide selected yet
      </div>
    );
  }
  return (
    <div className="relative w-full h-full bg-black overflow-hidden">
      <div
        className="w-full h-full"
        style={{
          transform: tweak?.zoom && tweak.zoom > 1 ? `scale(${tweak.zoom})` : undefined,
          transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {format === 'pptx' && pptxSlide ? (
          <div key={`pptx-${page}`} className="w-full h-full anim-stage-in">
            <ScaledStageFrame className="w-full h-full">
              <PptxSlideCanvas slide={pptxSlide} />
            </ScaledStageFrame>
          </div>
        ) : (
          fileUrl && <DoubleBufferedPdfLive url={fileUrl} page={page} />
        )}
      </div>
      <SlideTweakOverlay tweak={tweak} />
    </div>
  );
};

interface GpuBoxSpec {
  /** Pure GPU compositor transform (translate3d + uniform scale — zero aspect distortion, zero layout reflow!) */
  transform: string;
  /** Pure GPU inset crop so portrait speaker boxes smoothly reveal/hide sides without squishing video */
  clipPath: string;
  opacity: number;
  zIndex: number;
  /** Horizontal crop margin (%) passed to WebRtcCameraView so Auto-Track pans smoothly inside portrait boxes */
  cropXPercent: number;
  /** Optional framed card border rect (lightweight empty overlay, fades in cleanly) */
  frameRect?: {
    left: string;
    top: string;
    width: string;
    height: string;
    borderRadius: string;
    border: string;
    boxShadow?: string;
    zIndex: number;
  };
}

function makeGpuBox(
  xPct: number,
  yPct: number,
  wPct: number,
  hPct: number,
  radiusPx: number,
  zIndex: number,
  border?: string,
  boxShadow?: string
): GpuBoxSpec {
  // Exact resolution-independent object-cover uniform scale (works identically at 720p, 1080p, 4K & ScaledStageFrame)
  const scale = Math.max(wPct / 100, hPct / 100);
  const rwPct = scale * 100;
  const rhPct = scale * 100;
  const txPct = xPct + wPct / 2 - rwPct / 2;
  const tyPct = yPct + hPct / 2 - rhPct / 2;
  const cropX = Math.max(0, ((1 - wPct / rwPct) / 2) * 100);
  const cropY = Math.max(0, ((1 - hPct / rhPct) / 2) * 100);
  const localR = scale > 0.01 ? radiusPx / scale : 0;

  return {
    transform: `translate3d(${txPct.toFixed(3)}%, ${tyPct.toFixed(3)}%, 0) scale(${scale.toFixed(4)})`,
    clipPath: `inset(${cropY.toFixed(2)}% ${cropX.toFixed(2)}% ${cropY.toFixed(2)}% ${cropX.toFixed(2)}% round ${localR.toFixed(1)}px)`,
    opacity: 1,
    zIndex,
    cropXPercent: cropX,
    frameRect:
      border && radiusPx > 0
        ? {
            left: `${xPct}%`,
            top: `${yPct}%`,
            width: `${wPct}%`,
            height: `${hPct}%`,
            borderRadius: `${radiusPx}px`,
            border,
            boxShadow,
            zIndex: zIndex + 1,
          }
        : undefined,
  };
}

function makeHiddenGpuBox(zIndex = 1): GpuBoxSpec {
  return {
    transform: 'translate3d(0%, 0%, 0) scale(1)',
    clipPath: 'inset(0% 0% 0% 0% round 0px)',
    opacity: 0,
    zIndex,
    cropXPercent: 0,
  };
}

function getLayoutGeometry(
  layout: ProgramLayoutMode,
  accent: string,
  accentBorders = true
): { camBox: GpuBoxSpec; slidesBox: GpuBoxSpec; bandBox: GpuBoxSpec; showBand: boolean } {
  const cardBorder = accentBorders ? `2px solid ${accent}80` : '1.5px solid rgba(255,255,255,0.16)';
  const pipBorder = `2.5px solid ${accent}`;
  const cardShadow = '0 22px 54px rgba(0,0,0,0.62)';
  const pipShadow = '0 18px 48px rgba(0,0,0,0.82)';

  switch (layout) {
    case 'full-slides':
      return {
        camBox: makeHiddenGpuBox(1),
        slidesBox: makeGpuBox(0, 0, 100, 100, 0, 4),
        bandBox: makeHiddenGpuBox(1),
        showBand: false,
      };
    case 'split-70-30':
      return {
        // Exact 16:9 slide box (67.4% x 67.4%) + tall portrait speaker box (26.2% x 82%)
        slidesBox: makeGpuBox(2.3, 16.3, 67.4, 67.4, 12, 3, cardBorder, cardShadow),
        camBox: makeGpuBox(71.5, 9, 26.2, 82, 14, 4, cardBorder, cardShadow),
        bandBox: makeHiddenGpuBox(1),
        showBand: false,
      };
    case 'split-50-50':
      return {
        camBox: makeGpuBox(2.5, 26.75, 46.5, 46.5, 12, 3, cardBorder, cardShadow),
        slidesBox: makeGpuBox(51, 26.75, 46.5, 46.5, 12, 3, cardBorder, cardShadow),
        bandBox: makeHiddenGpuBox(1),
        showBand: false,
      };
    case 'pip-cam-br':
      return {
        slidesBox: makeGpuBox(0, 0, 100, 100, 0, 2),
        camBox: makeGpuBox(69.5, 68, 27, 27, 14, 6, pipBorder, pipShadow),
        bandBox: makeHiddenGpuBox(1),
        showBand: false,
      };
    case 'pip-cam-bl':
      return {
        slidesBox: makeGpuBox(0, 0, 100, 100, 0, 2),
        camBox: makeGpuBox(3.5, 68, 27, 27, 14, 6, pipBorder, pipShadow),
        bandBox: makeHiddenGpuBox(1),
        showBand: false,
      };
    case 'pip-slides-tr':
      return {
        camBox: makeGpuBox(0, 0, 100, 100, 0, 2),
        slidesBox: makeGpuBox(64.5, 5, 32, 32, 14, 6, pipBorder, pipShadow),
        bandBox: makeHiddenGpuBox(1),
        showBand: false,
      };
    case 'cam-split-worship':
      return {
        camBox: makeGpuBox(2.4, 9, 46.7, 82, 14, 3, cardBorder, cardShadow),
        slidesBox: makeHiddenGpuBox(1),
        bandBox: makeGpuBox(50.9, 9, 46.7, 82, 14, 4, cardBorder, cardShadow),
        showBand: true,
      };
    case 'cam-pip-band':
      return {
        camBox: makeGpuBox(0, 0, 100, 100, 0, 2),
        slidesBox: makeHiddenGpuBox(1),
        bandBox: makeGpuBox(68.5, 67, 28, 28, 14, 6, pipBorder, pipShadow),
        showBand: true,
      };
    case 'full-cam':
    default:
      return {
        camBox: makeGpuBox(0, 0, 100, 100, 0, 4),
        slidesBox: makeHiddenGpuBox(1),
        bandBox: makeHiddenGpuBox(1),
        showBand: false,
      };
  }
}

export interface ProgramCanvasProps {
  state: BroadcastState;
  settings: AppSettings | null;
  /** Optional local overrides for Studio Mode PREVIEW (Next) before clicking GO LIVE */
  previewOverrides?: {
    layout?: ProgramLayoutMode;
    activeCamId?: '1' | '2' | '3';
    autoTrack?: boolean;
    hideCountdown?: boolean;
    showGraphics?: boolean;
    showLyrics?: boolean;
    showScripture?: boolean;
  };
  muteAudio?: boolean;
}

/**
 * Shared 1920x1080 Broadcast Program Compositor with Persistent 60fps Animated Morphing & Smooth Dissolves.
 * Camera & Slides stay continuously mounted while gliding smoothly between Full, Split, and Corner PiP
 * layouts — zero WebRTC reconnect flash and smooth fade-in / fade-out on every layer!
 */
export const ProgramCanvas: React.FC<ProgramCanvasProps> = ({
  state,
  settings,
  previewOverrides,
  muteAudio = false,
}) => {
  const backdropCfg = { ...DEFAULT_PROGRAM_BACKDROP, ...(settings?.programBackdropStyle || {}) };
  const layout = previewOverrides?.layout ?? state.programLayout ?? 'full-cam';
  const activeCamId = previewOverrides?.activeCamId ?? state.cameras.activeId;
  const accent = backdropCfg.accentColor || settings?.lowerThirdStyle?.accentColor || '#CFAF78';

  const isDualBand = layout === 'cam-split-worship' || layout === 'cam-pip-band';
  const primaryCamId: '1' | '2' | '3' = isDualBand
    ? activeCamId === '2'
      ? '2'
      : '1'
    : activeCamId;
  // Keep every configured camera slot mounted & hot-warmed in the shared WebRTC pool so cutting Cam 1 <-> Cam 2 <-> Cam 3 is 0ms instant with zero blurry ramp-up!
  const hotCamSlots = (['1', '2', '3'] as const).filter(
    (slotId) => slotId === primaryCamId || Boolean(state.cameras.channels[slotId]?.streamUrl?.trim())
  );
  const bandCam = state.cameras.channels['3'];
  const pres = state.presentation;

  const slidesActive =
    previewOverrides?.layout &&
    ['full-slides', 'split-70-30', 'split-50-50', 'pip-cam-br', 'pip-cam-bl', 'pip-slides-tr'].includes(
      previewOverrides.layout
    )
      ? !pres.blackScreen && Boolean(pres.fileUrl || pres.pptxSlide)
      : pres.visible && !pres.blackScreen;

  const showVideoLoop = Boolean(state.videoLoop.visible && state.videoLoop.fileUrl && !previewOverrides?.layout);
  const showCountdown = previewOverrides?.hideCountdown ? false : state.countdown.visible;
  const showGraphics =
    previewOverrides?.showGraphics !== undefined
      ? previewOverrides.showGraphics && state.graphics.visible
      : !state.graphicsHidden && state.graphics.visible;
  const showLyrics =
    previewOverrides?.showLyrics !== undefined
      ? previewOverrides.showLyrics &&
        state.lyrics.visible &&
        !state.lyrics.blank &&
        state.lyrics.livestreamLines.length > 0
      : !state.graphicsHidden &&
        state.lyrics.visible &&
        !state.lyrics.blank &&
        state.lyrics.livestreamLines.length > 0;
  const showScripture =
    previewOverrides?.showScripture !== undefined
      ? previewOverrides.showScripture && state.scripture.visible
      : !state.graphicsHidden && state.scripture.visible;
  const isBlanked = Boolean(state.emergencyBlank && !previewOverrides);
  const useInstantCut = !previewOverrides && state.programTransitionMode === 'cut';
  const stageTransition = useInstantCut ? 'none' : GPU_MORPH_TRANSITION;

  const geo = getLayoutGeometry(layout, accent, backdropCfg.accentBorders);
  const frameList = [geo.camBox.frameRect, geo.slidesBox.frameRect, geo.bandBox.frameRect].filter(
    (f): f is NonNullable<GpuBoxSpec['frameRect']> => Boolean(f)
  );
  const hasGraphicPayload = Boolean(state.graphics.name || state.graphics.templateId);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{ backgroundColor: backdropCfg.baseColor || '#0d0b09' }}
    >
      {/* === LAYER 0: EDITABLE LAYOUT BACKGROUND & EVENT MOTIF === */}
      <ProgramBackdropLayer style={backdropCfg} previewMode={Boolean(previewOverrides)} />
      {/* === AUDIO LAYER (Live only; muted in Preview) === */}
      {!muteAudio && (
        <>
          <BackgroundMusicAudio bgMusic={state.bgMusic} emergencyBlank={state.emergencyBlank} />
          <GraphicAudioPlayer
            visible={state.graphics.visible}
            graphicsHidden={state.graphicsHidden}
            emergencyBlank={state.emergencyBlank}
            fields={state.graphics.fields}
          />
        </>
      )}

      {/* === LAYER 1: 100% GPU-COMPOSITED 60FPS MORPHING CAMERA + SLIDES STAGE === */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          opacity: showVideoLoop ? 0 : 1,
          transition: 'opacity 500ms ease',
        }}
      >
        {/* Primary Camera Box — Fixed 1920x1080 layer animated purely on GPU (transform + clip-path, zero reflow!) */}
        <div
          className="absolute inset-0 w-full h-full overflow-hidden bg-black"
          style={{
            transformOrigin: '0 0',
            transform: geo.camBox.transform,
            clipPath: geo.camBox.clipPath,
            opacity: geo.camBox.opacity,
            zIndex: geo.camBox.zIndex,
            transition: stageTransition,
            willChange: 'transform, clip-path, opacity',
            backfaceVisibility: 'hidden',
            pointerEvents: geo.camBox.opacity > 0 ? 'auto' : 'none',
          }}
        >
          {hotCamSlots.map((slotId) => {
            const ch = state.cameras.channels[slotId];
            const isActiveSlot = slotId === primaryCamId;
            return (
              <div
                key={`hot-cam-${slotId}`}
                className="absolute inset-0 w-full h-full"
                style={{
                  opacity: isActiveSlot ? 1 : 0,
                  zIndex: isActiveSlot ? 2 : 1,
                  transition: useInstantCut ? 'none' : 'opacity 120ms ease-out',
                  pointerEvents: isActiveSlot ? 'auto' : 'none',
                }}
              >
                <CameraBox
                  streamUrl={ch?.streamUrl || ''}
                  name={ch?.name || `Camera ${slotId}`}
                  zoom={ch?.zoom || 1}
                  panX={ch?.panX || 0}
                  panY={ch?.panY || 0}
                  glideMs={ch?.glideMs ?? 850}
                  mirror={Boolean(ch?.mirror)}
                  rotation={ch?.rotation ?? 0}
                  cropXPercent={geo.camBox.cropXPercent}
                  autoTrack={
                    isActiveSlot
                      ? previewOverrides?.autoTrack !== undefined
                        ? previewOverrides.autoTrack
                        : Boolean(ch?.autoTrack)
                      : false
                  }
                />
              </div>
            );
          })}
        </div>

        {/* Slides Box — Fixed 1920x1080 layer animated purely on GPU (zero ResizeObserver or PDF redraw stutter!) */}
        <div
          className="absolute inset-0 w-full h-full overflow-hidden bg-black"
          style={{
            transformOrigin: '0 0',
            transform: geo.slidesBox.transform,
            clipPath: geo.slidesBox.clipPath,
            opacity: geo.slidesBox.opacity,
            zIndex: geo.slidesBox.zIndex,
            transition: stageTransition,
            willChange: 'transform, clip-path, opacity',
            backfaceVisibility: 'hidden',
            pointerEvents: geo.slidesBox.opacity > 0 ? 'auto' : 'none',
          }}
        >
          <SlidesBox
            fileUrl={pres.fileUrl}
            format={pres.format}
            pptxSlide={pres.pptxSlide}
            page={pres.currentPage}
            blackScreen={!slidesActive}
            tweak={pres.tweak}
          />
        </div>

        {/* 2F Band Camera Box — Fixed 1920x1080 layer animated purely on GPU */}
        <div
          className="absolute inset-0 w-full h-full overflow-hidden bg-black"
          style={{
            transformOrigin: '0 0',
            transform: geo.bandBox.transform,
            clipPath: geo.bandBox.clipPath,
            opacity: geo.bandBox.opacity,
            zIndex: geo.bandBox.zIndex,
            transition: stageTransition,
            willChange: 'transform, clip-path, opacity',
            backfaceVisibility: 'hidden',
            pointerEvents: 'none',
          }}
        >
          {geo.showBand && (
            <CameraBox
              streamUrl={bandCam?.streamUrl || ''}
              name={bandCam?.name || '2F Musicians'}
              zoom={bandCam?.zoom || 1}
              panX={bandCam?.panX || 0}
              panY={bandCam?.panY || 0}
              glideMs={bandCam?.glideMs ?? 850}
              mirror={Boolean(bandCam?.mirror)}
              rotation={bandCam?.rotation ?? 0}
              cropXPercent={geo.bandBox.cropXPercent}
              autoTrack={Boolean(bandCam?.autoTrack)}
            />
          )}
        </div>

        {/* Clean Accent Frame Borders (lightweight overlays so rounded borders stay razor sharp during GPU morph) */}
        {frameList.map((f, idx) => (
          <div
            key={`${layout}-frame-${idx}`}
            className="absolute pointer-events-none"
            style={{
              left: f.left,
              top: f.top,
              width: f.width,
              height: f.height,
              borderRadius: f.borderRadius,
              border: f.border,
              boxShadow: f.boxShadow,
              zIndex: f.zIndex,
              animation: useInstantCut ? undefined : 'nlFadeIn 420ms ease-out 220ms both',
            }}
          />
        ))}
      </div>

      {/* === LAYER 1A: VIDEO LOOP (SMOOTH FADE IN/OUT) === */}
      <div
        className="absolute inset-0 bg-black z-[12] pointer-events-none"
        style={{
          opacity: showVideoLoop ? 1 : 0,
          transition: 'opacity 550ms ease',
        }}
      >
        {state.videoLoop.fileUrl && (
          <video
            key={state.videoLoop.fileUrl}
            src={state.videoLoop.fileUrl}
            autoPlay={state.videoLoop.playing}
            loop={state.videoLoop.loop}
            muted={muteAudio || state.videoLoop.muted}
            playsInline
            className={`w-full h-full ${state.videoLoop.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
          />
        )}
      </div>

      {/* === LAYER 1B: PRE-SERVICE COUNTDOWN (SMOOTH FADE IN/OUT) === */}
      <div
        className="absolute inset-0 z-[15] pointer-events-none"
        style={{
          opacity: showCountdown ? 1 : 0,
          transition: 'opacity 580ms ease',
        }}
      >
        {showCountdown && <CountdownLiveRenderer embedded />}
      </div>

      {/* === LAYER 2: GRAPHICS & LOWER THIRDS (PERSISTENT MOUNT SO PREVIOUS LOWER THIRD FADES OUT SMOOTHLY!) === */}
      <div
        className="absolute inset-0 z-[20] pointer-events-none"
        style={{
          opacity: showGraphics ? 1 : 0,
          transform: showGraphics ? 'translate3d(0, 0, 0)' : 'translate3d(0, 12px, 0)',
          transition: 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1), transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {hasGraphicPayload && (
          <div key={state.graphics.transitionSeq} className="w-full h-full">
            <GraphicsCanvas
              type={state.graphics.type}
              fields={state.graphics.fields}
              backgroundUrl={state.graphics.backgroundUrl}
              transition={state.graphics.transition}
              mood={state.moodTheme}
              quality={state.renderQuality}
              lowerThirdStyle={settings?.lowerThirdStyle}
            />
          </div>
        )}
      </div>

      {/* === LAYER 3: LIVE LYRICS (PERSISTENT MOUNT FOR SMOOTH FADE IN/OUT) === */}
      <div
        className="absolute inset-0 z-[25] pointer-events-none"
        style={{
          opacity: showLyrics ? 1 : 0,
          transition: 'opacity 450ms ease',
        }}
      >
        <LyricsLiveRenderer embedded />
      </div>

      {/* === LAYER 4: LIVE SCRIPTURE (PERSISTENT MOUNT FOR SMOOTH LOWER 3RD <-> FULL SCREEN CROSSFADE) === */}
      <div
        className="absolute inset-0 z-[28] pointer-events-none"
        style={{
          opacity: showScripture ? 1 : 0,
          transition: 'opacity 480ms ease',
        }}
      >
        <ScriptureLiveRenderer embedded />
      </div>

      {/* === LAYER 5: CHANNEL BUG & QR === */}
      <div
        className={`fixed top-[4%] ${
          state.channelBug.position === 'top-left' ? 'left-[4%]' : 'right-[4%]'
        } z-[30] pointer-events-none`}
        style={{
          opacity: !state.graphicsHidden && state.channelBug.visible ? 1 : 0,
          transition: 'opacity 400ms ease',
        }}
      >
        {!state.graphicsHidden && state.channelBug.visible && (
          <div className="inline-flex items-center gap-2 bg-[#101012]/85 border border-white/12 px-3 py-1.5 rounded backdrop-blur-md">
            <img src="/brand/new-life-logo.png" alt="" className="w-5 h-5 rounded-full" />
            {state.channelBug.showLiveDot && (
              <span className="px-1.5 py-0.5 bg-[#e53935] text-[10px] font-bold uppercase text-white rounded-xs">
                LIVE
              </span>
            )}
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white">
              {state.channelBug.label || 'NEW LIFE'}
            </span>
          </div>
        )}
      </div>

      {!state.graphicsHidden && (
        <OfflineQrCard
          visible={state.qrOverlay.visible}
          title={state.qrOverlay.title}
          subtitle={state.qrOverlay.subtitle}
          url={state.qrOverlay.url}
          position={state.qrOverlay.position}
        />
      )}

      {/* === LAYER 6: CINEMA TRANSITIONS & GO-LIVE STINGERS === */}
      {!previewOverrides && (
        <ThreeStingerOverlay
          key={state.transitionOverlay.triggeredAt}
          active={state.transitionOverlay.active}
          type={state.transitionOverlay.type}
          title={state.transitionOverlay.title}
          subtitle={state.transitionOverlay.subtitle}
          eyebrow={state.transitionOverlay.eyebrow}
          artworkUrl={state.transitionOverlay.artworkUrl}
          accentColor={state.transitionOverlay.accentColor || accent}
          durationMs={state.transitionOverlay.durationMs}
          quality={state.renderQuality}
        />
      )}

      {/* === EMERGENCY BLACK SCREEN SMOOTH FADE === */}
      <div
        className="absolute inset-0 bg-black z-[60] pointer-events-none"
        style={{
          opacity: isBlanked ? 1 : 0,
          transition: 'opacity 450ms ease',
        }}
      />
    </div>
  );
};

export const ProgramLiveRenderer: React.FC = () => {
  const { state, settings } = useBroadcastConnection('renderer');
  if (!state) return <div className="w-screen h-screen bg-black" />;
  return (
    <div className="w-screen h-screen bg-black overflow-hidden">
      <ProgramCanvas state={state} settings={settings} />
    </div>
  );
};
