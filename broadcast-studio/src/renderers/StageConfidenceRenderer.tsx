import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { BroadcastState, ScriptureStyle, StageDisplayStyle } from '../../shared/types';
import { useBroadcastConnection } from '../lib/socket';
import { formatClock } from '../lib/api';
import { renderScriptureWithVerseNumbers } from '../lib/scriptureUtils';
import { ThreeBackdrop } from '../components/ThreeBackdrop';
import { WebRtcCameraView } from '../components/WebRtcCameraView';
import { DoubleBufferedPdfLive } from '../components/DoubleBufferedPdfLive';
import { PptxSlideCanvas } from '../components/PptxSlideCanvas';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { SlideTweakOverlay } from '../components/SlideTweakOverlay';

export const DEFAULT_STAGE_STYLE: StageDisplayStyle = {
  mode: 'stanza-4',
  headerTitle: 'New Life Church',
  showLogo: true,
  showSongTitle: true,
  showClock: false,
  fontFamily: 'Montserrat',
  fontSize: 102,
  lineHeight: 1.18,
  textColor: '#FFFFFF',
  nextTextColor: '#A1A1AA',
  uppercase: false,
  textShadow: true,
  backgroundType: 'media',
  backgroundColor: '#070709',
  backgroundMediaUrl: '/media/files/thanksgiving-sunrise.jpg',
  backgroundCamSlot: '1',
  backgroundOpacity: 38,
  backgroundBlur: 3,
};

const isVideoAsset = (url?: string | null) =>
  Boolean(url && /\.(mp4|webm|mov)(\?.*)?$/i.test(url));

function resolveFontCss(family: StageDisplayStyle['fontFamily']): string {
  switch (family) {
    case 'Montserrat':
      return '"Montserrat", "Inter", sans-serif';
    case 'Cormorant Garamond':
      return '"Cormorant Garamond", "Playfair Display", Georgia, serif';
    case 'Playfair Display':
      return '"Playfair Display", Georgia, serif';
    case 'Georgia':
      return 'Georgia, serif';
    case 'Inter':
    default:
      return '"Inter", system-ui, sans-serif';
  }
}

interface StageContentSnapshot {
  key: string;
  kind: 'lyrics' | 'scripture' | 'speaker' | 'standby';
  lines: string[];
  nextLines: string[];
  scriptureRef: string;
  scriptureRange: string;
  scriptureTranslation: string;
  scriptureText: string;
  scriptureBilingual?: boolean;
  scriptureSecondaryTranslation?: string;
  scriptureSecondaryText?: string;
  presentationTitle: string;
}

interface StageDisplayCanvasProps {
  state: BroadcastState;
  style?: Partial<StageDisplayStyle>;
  scriptureStyle?: Partial<ScriptureStyle>;
  previewMode?: boolean;
}

/**
 * Shared 1920x1080-proportioned Sanctuary TV / Projector / Stage Canvas.
 * Features the church banner background with subtle breathing motion and
 * silky dual-layer crossfade transitions between every slide, song, and standby state.
 */
export const StageDisplayCanvas: React.FC<StageDisplayCanvasProps> = ({
  state,
  style,
  scriptureStyle,
  previewMode = false,
}) => {
  const cfg: StageDisplayStyle = { ...DEFAULT_STAGE_STYLE, ...(style || {}) };
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    if (!cfg.showClock && cfg.mode !== 'speaker') return;
    const t = setInterval(() => {
      setClockText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 1000);
    return () => clearInterval(t);
  }, [cfg.showClock, cfg.mode]);

  const hasLyricsLive = state.lyrics.visible && !state.lyrics.blank;
  const displayLines =
    cfg.mode === 'stanza-4' && state.lyrics.sanctuaryLines.length > 0
      ? state.lyrics.sanctuaryLines
      : state.lyrics.livestreamLines;
  const nextLines =
    cfg.mode === 'flow-2x2' ? state.lyrics.nextLivestreamLines || [] : [];

  const hasLiveSlide = Boolean(
    state.presentation.visible &&
      !state.presentation.blackScreen &&
      (state.presentation.pptxSlide || state.presentation.fileUrl)
  );
  const showingSlidesNow = cfg.mode === 'slides' && hasLiveSlide;

  const currentSnapshot: StageContentSnapshot = useMemo(() => {
    if (cfg.mode === 'slides') {
      return {
        key: 'standby-slides',
        kind: 'standby',
        lines: [],
        nextLines: [],
        scriptureRef: '',
        scriptureRange: '',
        scriptureTranslation: '',
        scriptureText: '',
        presentationTitle: state.presentation.title || '',
      };
    }
    if (cfg.mode === 'speaker') {
      return {
        key: `speaker|${state.scripture.visible ? state.scripture.reference : ''}|${state.presentation.visible ? state.presentation.title : ''}|${state.countdown.status}`,
        kind: 'speaker',
        lines: [],
        nextLines: [],
        scriptureRef: state.scripture.visible ? state.scripture.reference : '',
        scriptureRange: state.scripture.visible ? state.scripture.verseRange : '',
        scriptureTranslation: state.scripture.translation || '',
        scriptureText: state.scripture.visible ? state.scripture.text : '',
        presentationTitle: state.presentation.visible ? state.presentation.title : '',
      };
    }
    if (cfg.mode === 'scripture') {
      if (state.scripture.visible && state.scripture.text) {
        return {
          key: `scripture|${state.scripture.reference}|${state.scripture.translation}|${state.scripture.text}|${state.scripture.bilingual ? state.scripture.secondaryText : ''}`,
          kind: 'scripture',
          lines: [],
          nextLines: [],
          scriptureRef: state.scripture.reference,
          scriptureRange: state.scripture.verseRange,
          scriptureTranslation: state.scripture.translation,
          scriptureText: state.scripture.text,
          scriptureBilingual: Boolean(state.scripture.bilingual && state.scripture.secondaryText),
          scriptureSecondaryTranslation: state.scripture.secondaryTranslation || '',
          scriptureSecondaryText: state.scripture.secondaryText || '',
          presentationTitle: '',
        };
      }
      return {
        key: 'standby-scripture',
        kind: 'standby',
        lines: [],
        nextLines: [],
        scriptureRef: '',
        scriptureRange: '',
        scriptureTranslation: '',
        scriptureText: '',
        presentationTitle: '',
      };
    }
    // If Full-Screen Scripture is taken live, automatically project it on TV & Projector even over lingering lyrics
    if (state.scripture.visible && state.scripture.text && state.scripture.displayMode === 'fullscreen') {
      return {
        key: `scripture|${state.scripture.reference}|${state.scripture.translation}|${state.scripture.text}|${state.scripture.bilingual ? state.scripture.secondaryText : ''}`,
        kind: 'scripture',
        lines: [],
        nextLines: [],
        scriptureRef: state.scripture.reference,
        scriptureRange: state.scripture.verseRange,
        scriptureTranslation: state.scripture.translation,
        scriptureText: state.scripture.text,
        scriptureBilingual: Boolean(state.scripture.bilingual && state.scripture.secondaryText),
        scriptureSecondaryTranslation: state.scripture.secondaryTranslation || '',
        scriptureSecondaryText: state.scripture.secondaryText || '',
        presentationTitle: '',
      };
    }
    if (hasLyricsLive && displayLines.length > 0) {
      return {
        key: `lyrics|${cfg.mode}|${state.lyrics.songId}|${displayLines.join('\n')}|${nextLines.join('\n')}`,
        kind: 'lyrics',
        lines: displayLines,
        nextLines,
        scriptureRef: '',
        scriptureRange: '',
        scriptureTranslation: '',
        scriptureText: '',
        presentationTitle: '',
      };
    }
    if (state.scripture.visible && state.scripture.text) {
      return {
        key: `scripture|${state.scripture.reference}|${state.scripture.translation}|${state.scripture.text}|${state.scripture.bilingual ? state.scripture.secondaryText : ''}`,
        kind: 'scripture',
        lines: [],
        nextLines: [],
        scriptureRef: state.scripture.reference,
        scriptureRange: state.scripture.verseRange,
        scriptureTranslation: state.scripture.translation,
        scriptureText: state.scripture.text,
        scriptureBilingual: Boolean(state.scripture.bilingual && state.scripture.secondaryText),
        scriptureSecondaryTranslation: state.scripture.secondaryTranslation || '',
        scriptureSecondaryText: state.scripture.secondaryText || '',
        presentationTitle: '',
      };
    }
    return {
      key: 'standby',
      kind: 'standby',
      lines: [],
      nextLines: [],
      scriptureRef: '',
      scriptureRange: '',
      scriptureTranslation: '',
      scriptureText: '',
      presentationTitle: '',
    };
  }, [
    cfg.mode,
    hasLyricsLive,
    state.lyrics.songId,
    displayLines.join('\n'),
    nextLines.join('\n'),
    state.scripture.visible,
    state.scripture.displayMode,
    state.scripture.reference,
    state.scripture.translation,
    state.scripture.text,
    state.scripture.bilingual,
    state.scripture.secondaryText,
    state.presentation.visible,
    state.presentation.title,
    state.countdown.status,
  ]);

  // True dual-layer crossfade state (outgoing fades 1->0 while incoming fades 0->1 simultaneously)
  const [exitingSnapshot, setExitingSnapshot] = useState<StageContentSnapshot | null>(null);
  const lastSnapshotRef = useRef<StageContentSnapshot>(currentSnapshot);
  const fadeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (lastSnapshotRef.current.key !== currentSnapshot.key) {
      const prev = lastSnapshotRef.current;
      lastSnapshotRef.current = currentSnapshot;
      setExitingSnapshot(prev);
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = window.setTimeout(() => {
        setExitingSnapshot(null);
      }, 620);
    }
  }, [currentSnapshot]);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    };
  }, []);

  const fontCss = resolveFontCss(cfg.fontFamily);
  const bgOpacity = Math.max(0, Math.min(1, cfg.backgroundOpacity / 100));
  const bgFilter = cfg.backgroundBlur > 0 ? `blur(${cfg.backgroundBlur}px)` : undefined;
  const textShadowCss = cfg.textShadow
    ? '0 0.45cqh 2.6cqh rgba(0, 0, 0, 0.94), 0 0.15cqh 0.7cqh rgba(0, 0, 0, 0.96)'
    : undefined;

  const activeHeaderTitle = (cfg.headerTitle || '').trim();
  const showingScriptureNow = currentSnapshot.kind === 'scripture';
  const activeSongTitle =
    showingScriptureNow || showingSlidesNow
      ? ''
      : cfg.showSongTitle && state.lyrics.visible && state.lyrics.songTitle
        ? state.lyrics.songTitle
        : cfg.showSongTitle && state.presentation.visible && state.presentation.title
          ? state.presentation.title
          : '';
  const showHeader =
    !showingScriptureNow &&
    !showingSlidesNow &&
    (cfg.showLogo || Boolean(activeHeaderTitle) || Boolean(activeSongTitle) || cfg.showClock);

  const camChannel = state.cameras?.channels?.[cfg.backgroundCamSlot || '1'];

  const renderSnapshotBody = (snap: StageContentSnapshot) => {
    if (snap.kind === 'speaker') {
      return (
        <div className="w-full flex flex-col items-center justify-center" style={{ gap: '3.6cqh', maxWidth: '90cqw' }}>
          {state.countdown.status === 'running' ? (
            <div
              className="tabular-nums font-bold tracking-tight"
              style={{ fontSize: '18cqh', lineHeight: 1, textShadow: textShadowCss }}
            >
              {formatClock(state.countdown.remainingSeconds)}
            </div>
          ) : snap.scriptureText ? (
            <div className="w-full">
              <div
                className="font-semibold uppercase"
                style={{
                  fontSize: '3.4cqh',
                  letterSpacing: '0.18em',
                  color: '#D4B074',
                  marginBottom: '2.4cqh',
                  textShadow: textShadowCss,
                }}
              >
                {snap.scriptureRef} ({snap.scriptureTranslation})
              </div>
              <div
                className="leading-snug"
                style={{
                  fontFamily: scriptureStyle?.fontFamily
                    ? `"${scriptureStyle.fontFamily}", Georgia, serif`
                    : '"Cormorant Garamond", Georgia, serif',
                  fontSize: `${(((scriptureStyle?.fontSize || 34) * 1.95) / 10.8).toFixed(2)}cqh`,
                  fontWeight: scriptureStyle?.fontWeight || 600,
                  fontStyle: scriptureStyle?.fontStyle || 'normal',
                  textAlign: scriptureStyle?.align === 'justify' ? 'justify' : 'center',
                  color: scriptureStyle?.textColor || cfg.textColor,
                  textShadow: textShadowCss,
                  textWrap: scriptureStyle?.align === 'justify' ? undefined : 'balance',
                }}
              >
                {renderScriptureWithVerseNumbers(
                  snap.scriptureText,
                  scriptureStyle?.referenceColor || '#D4B074',
                  scriptureStyle?.showVerseNumbers !== false,
                  snap.scriptureRange
                )}
              </div>
            </div>
          ) : snap.presentationTitle ? (
            <div
              className="font-semibold"
              style={{ fontSize: '5.5cqh', color: cfg.textColor, textShadow: textShadowCss }}
            >
              {snap.presentationTitle}
            </div>
          ) : (
            <div
              className="tabular-nums font-bold tracking-tight"
              style={{ fontSize: '15cqh', lineHeight: 1, opacity: 0.9, textShadow: textShadowCss }}
            >
              {clockText}
            </div>
          )}
        </div>
      );
    }

    if (snap.kind === 'lyrics') {
      const lineCount = Math.max(1, snap.lines.length);
      const autoScale =
        cfg.mode === 'stanza-4'
          ? lineCount >= 6
            ? 0.68
            : lineCount === 5
              ? 0.78
              : lineCount === 4
                ? 0.9
                : 1.04
          : cfg.mode === 'flow-2x2' && snap.nextLines.length > 0
            ? 0.94
            : 1.08;
      const lyricCqh = `${((cfg.fontSize * autoScale) / 10.8).toFixed(2)}cqh`;
      const nextLyricCqh = `${((cfg.fontSize * autoScale * 0.68) / 10.8).toFixed(2)}cqh`;

      return (
        <div className="w-full flex flex-col items-center justify-center" style={{ maxWidth: '94cqw' }}>
          <div className="w-full flex flex-col items-center" style={{ gap: '1.1cqh' }}>
            {snap.lines.map((line, i) => (
              <div
                key={i}
                className="font-bold tracking-tight w-full"
                style={{
                  fontFamily: fontCss,
                  fontSize: lyricCqh,
                  lineHeight: cfg.lineHeight,
                  color: cfg.textColor,
                  textTransform: cfg.uppercase ? 'uppercase' : 'none',
                  textShadow: textShadowCss,
                  textWrap: 'balance',
                }}
              >
                {line}
              </div>
            ))}
          </div>

          {cfg.mode === 'flow-2x2' && snap.nextLines.length > 0 && (
            <div
              className="w-full flex flex-col items-center"
              style={{
                marginTop: '4.4cqh',
                paddingTop: '3.2cqh',
                borderTop: '1px solid rgba(255,255,255,0.16)',
                maxWidth: '86cqw',
                gap: '0.8cqh',
              }}
            >
              {snap.nextLines.map((line, i) => (
                <div
                  key={i}
                  className="font-medium w-full"
                  style={{
                    fontFamily: fontCss,
                    fontSize: nextLyricCqh,
                    lineHeight: cfg.lineHeight,
                    color: cfg.nextTextColor || '#A1A1AA',
                    opacity: 0.78,
                    textTransform: cfg.uppercase ? 'uppercase' : 'none',
                    textShadow: textShadowCss,
                    textWrap: 'balance',
                  }}
                >
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (snap.kind === 'scripture') {
      const scAccent = scriptureStyle?.referenceColor || '#D4B074';
      const scFontFamily = scriptureStyle?.fontFamily
        ? `"${scriptureStyle.fontFamily}", Georgia, serif`
        : '"Cormorant Garamond", Georgia, serif';
      const hasBi = Boolean(snap.scriptureBilingual && snap.scriptureSecondaryText);
      const scCqh = `${(((scriptureStyle?.fontSize || 34) * (hasBi ? 1.5 : 1.95)) / 10.8).toFixed(2)}cqh`;
      const scSubCqh = `${(((scriptureStyle?.fontSize || 34) * 1.32) / 10.8).toFixed(2)}cqh`;
      return (
        <div className="w-full flex flex-col items-center" style={{ maxWidth: '90cqw' }}>
          <div
            className="font-semibold uppercase"
            style={{
              fontSize: '3.2cqh',
              letterSpacing: '0.18em',
              color: scAccent,
              marginBottom: '2.2cqh',
              textShadow: textShadowCss,
            }}
          >
            {snap.scriptureRef} ({snap.scriptureTranslation}
            {hasBi && snap.scriptureSecondaryTranslation ? ` • ${snap.scriptureSecondaryTranslation}` : ''})
          </div>
          <div
            className="leading-snug w-full"
            style={{
              fontFamily: scFontFamily,
              fontSize: scCqh,
              fontWeight: scriptureStyle?.fontWeight || 600,
              fontStyle: scriptureStyle?.fontStyle || 'normal',
              textAlign: scriptureStyle?.align === 'justify' ? 'justify' : 'center',
              color: scriptureStyle?.textColor || cfg.textColor,
              textShadow: textShadowCss,
              textWrap: scriptureStyle?.align === 'justify' ? undefined : 'balance',
            }}
          >
            {renderScriptureWithVerseNumbers(
              snap.scriptureText,
              scAccent,
              scriptureStyle?.showVerseNumbers !== false,
              snap.scriptureRange
            )}
          </div>
          {hasBi && snap.scriptureSecondaryText && (
            <div
              className="leading-snug w-full opacity-90"
              style={{
                marginTop: '3.2cqh',
                paddingTop: '2.8cqh',
                borderTop: '1px solid rgba(255,255,255,0.2)',
                fontFamily: scFontFamily,
                fontSize: scSubCqh,
                fontWeight: scriptureStyle?.fontWeight || 500,
                fontStyle: 'italic',
                textAlign: scriptureStyle?.align === 'justify' ? 'justify' : 'center',
                color: scriptureStyle?.textColor || cfg.textColor,
                textShadow: textShadowCss,
                textWrap: scriptureStyle?.align === 'justify' ? undefined : 'balance',
              }}
            >
              {renderScriptureWithVerseNumbers(
                snap.scriptureSecondaryText,
                scAccent,
                scriptureStyle?.showVerseNumbers !== false,
                snap.scriptureRange
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center opacity-55" style={{ gap: '2cqh' }}>
        {cfg.showLogo && (
          <img
            src="/brand/new-life-logo.png"
            alt=""
            className="rounded-full object-cover border border-white/20"
            style={{ width: '13cqh', height: '13cqh' }}
          />
        )}
        {activeHeaderTitle && (
          <div
            className="font-semibold uppercase"
            style={{ fontSize: '2.8cqh', letterSpacing: '0.26em', textShadow: textShadowCss }}
          >
            {activeHeaderTitle}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="relative w-full h-full select-none overflow-hidden flex flex-col"
      style={{
        containerType: 'size',
        backgroundColor: cfg.backgroundColor || '#070709',
        color: cfg.textColor || '#FFFFFF',
      }}
    >
      {/* === LAYER 0: CHURCH BANNER / LIVE MATTE / LIVE TRANSPARENT BACKGROUND === */}
      {cfg.backgroundType === 'solid' && bgOpacity > 0 && (
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-700"
          style={{ opacity: bgOpacity }}
        >
          {/* Living Velvet Stage Matte: slow drifting warm/neutral atmospheric sheen over Base Color */}
          <div
            className="absolute -inset-[22%] anim-live-matte-a"
            style={{
              background:
                'radial-gradient(ellipse 56% 48% at 32% 38%, rgba(212, 176, 116, 0.22) 0%, rgba(255, 255, 255, 0.06) 44%, transparent 74%)',
            }}
          />
          <div
            className="absolute -inset-[22%] anim-live-matte-b"
            style={{
              background:
                'radial-gradient(ellipse 52% 46% at 72% 66%, rgba(148, 163, 184, 0.16) 0%, rgba(212, 176, 116, 0.08) 42%, transparent 74%)',
            }}
          />
          <div className="absolute inset-0 film-grain-overlay opacity-25" />
        </div>
      )}

      {cfg.backgroundType === 'ambient' && bgOpacity > 0 && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-700"
          style={{ opacity: bgOpacity, filter: bgFilter }}
        >
          <ThreeBackdrop
            mood={state.moodTheme}
            quality={previewMode ? 'lite' : state.renderQuality}
            sparkleBurstSeq={state.sparkleBurstSeq}
          />
        </div>
      )}

      {cfg.backgroundType === 'media' && cfg.backgroundMediaUrl && bgOpacity > 0 && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {isVideoAsset(cfg.backgroundMediaUrl) ? (
            <video
              key={cfg.backgroundMediaUrl}
              src={cfg.backgroundMediaUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover transition-opacity duration-700"
              style={{
                opacity: bgOpacity,
                filter: bgFilter,
                transform: cfg.backgroundBlur > 0 ? 'scale(1.06)' : undefined,
              }}
            />
          ) : (
            <img
              key={cfg.backgroundMediaUrl}
              src={cfg.backgroundMediaUrl}
              alt=""
              className={`w-full h-full object-cover transition-opacity duration-700 ${
                previewMode ? '' : 'anim-banner-drift'
              }`}
              style={{
                opacity: bgOpacity,
                filter: bgFilter,
                transform: previewMode ? 'scale(1.06)' : undefined,
              }}
            />
          )}
        </div>
      )}

      {cfg.backgroundType === 'live-cam' && bgOpacity > 0 && (
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-700"
          style={{
            opacity: bgOpacity,
            filter: bgFilter,
            transform: cfg.backgroundBlur > 0 ? 'scale(1.06)' : undefined,
          }}
        >
          {camChannel?.streamUrl?.startsWith('webrtc:') ? (
            <WebRtcCameraView
              slot={cfg.backgroundCamSlot || '1'}
              name={camChannel.name || `Camera ${cfg.backgroundCamSlot || '1'}`}
              transform={`scale(${camChannel.mirror ? -camChannel.zoom : camChannel.zoom}, ${camChannel.zoom}) translate(${camChannel.panX}%, ${camChannel.panY}%)`}
              transition={`transform ${camChannel.glideMs || 500}ms cubic-bezier(0.22, 1, 0.36, 1)`}
              cam={camChannel}
            />
          ) : camChannel?.streamUrl ? (
            <img src={camChannel.streamUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <ThreeBackdrop mood={state.moodTheme} quality="lite" sparkleBurstSeq={0} />
          )}
        </div>
      )}

      {/* Smooth dark atmospheric vignette so giant white lyrics pop effortlessly over the golden banner */}
      {cfg.backgroundType !== 'solid' && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at 50% 52%, rgba(8,7,6,0.34) 0%, rgba(7,6,6,0.74) 100%)',
          }}
        />
      )}

      {/* === LAYER 1: MINIMAL CLEAN HEADER === */}
      {showHeader && (
        <div
          className="relative z-10 flex items-center justify-between shrink-0"
          style={{ padding: '2.8cqh 3.6cqw 0 3.6cqw' }}
        >
          <div className="flex items-center min-w-0" style={{ gap: '1.3cqw' }}>
            {cfg.showLogo && (
              <img
                src="/brand/new-life-logo.png"
                alt=""
                className="rounded-full object-cover shrink-0 border border-white/25"
                style={{ width: '5.2cqh', height: '5.2cqh' }}
              />
            )}
            <div className="min-w-0">
              {activeHeaderTitle && (
                <div
                  className="font-semibold uppercase truncate"
                  style={{
                    fontSize: '1.85cqh',
                    letterSpacing: '0.2em',
                    color: 'rgba(255,255,255,0.68)',
                    textShadow: textShadowCss,
                  }}
                >
                  {activeHeaderTitle}
                </div>
              )}
              {activeSongTitle && (
                <div
                  className="font-semibold truncate leading-tight transition-opacity duration-500"
                  style={{
                    fontSize: '2.6cqh',
                    color: 'rgba(255,255,255,0.95)',
                    textShadow: textShadowCss,
                    marginTop: activeHeaderTitle ? '0.2cqh' : 0,
                  }}
                >
                  {activeSongTitle}
                </div>
              )}
            </div>
          </div>

          {cfg.showClock && (
            <div
              className="tabular-nums font-semibold shrink-0"
              style={{
                fontSize: '3.4cqh',
                color: 'rgba(255,255,255,0.88)',
                textShadow: textShadowCss,
              }}
            >
              {clockText}
            </div>
          )}
        </div>
      )}

      {/* === OPTIONAL STAGE ALERT BANNER === */}
      {state.stageAlert.visible && state.stageAlert.message && (
        <div
          className="relative z-20 mx-auto text-center font-bold uppercase rounded-lg anim-stage-in"
          style={{
            marginTop: '1.6cqh',
            padding: '1.4cqh 3cqw',
            fontSize: '3.2cqh',
            maxWidth: '88cqw',
            backgroundColor: state.stageAlert.urgent ? 'rgba(220,38,38,0.84)' : 'rgba(180,83,9,0.78)',
            border: `2px solid ${state.stageAlert.urgent ? '#ef4444' : '#f59e0b'}`,
            color: '#FFFFFF',
          }}
        >
          {state.stageAlert.message}
        </div>
      )}

      {/* === LAYER 2: SILKY DUAL-LAYER CROSSFADE LYRICS CANVAS === */}
      <div
        className="relative z-10 flex-1 w-full"
        style={{
          padding: showHeader ? '1.8cqh 3.4cqw 3.8cqh 3.4cqw' : '3.2cqh 3.4cqw',
        }}
      >
        {/* Outgoing Slide dissolving softly out (glides gently up in 2+2 Flow mode!) */}
        {exitingSnapshot && (
          <div
            key={`out-${exitingSnapshot.key}`}
            className={`absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none ${
              cfg.mode === 'flow-2x2' && exitingSnapshot.kind === 'lyrics'
                ? 'anim-flow-out'
                : 'anim-stage-out'
            }`}
            style={{
              padding: showHeader ? '1.8cqh 3.4cqw 3.8cqh 3.4cqw' : '3.2cqh 3.4cqw',
            }}
          >
            {renderSnapshotBody(exitingSnapshot)}
          </div>
        )}

        {/* Incoming Active Slide dissolving smoothly in */}
        <div
          key={`in-${currentSnapshot.key}`}
          className={`absolute inset-0 flex flex-col items-center justify-center text-center ${
            cfg.mode === 'flow-2x2' && currentSnapshot.kind === 'lyrics'
              ? 'anim-flow-in'
              : 'anim-stage-in'
          }`}
          style={{
            padding: showHeader ? '1.8cqh 3.4cqw 3.8cqh 3.4cqw' : '3.2cqh 3.4cqw',
          }}
        >
          {renderSnapshotBody(currentSnapshot)}
        </div>
      </div>

      {/* === LAYER 2B: SYNCED FULLSCREEN PPT / PDF SLIDES (SMOOTH FADE IN/OUT) === */}
      <div
        className="absolute inset-0 z-[25] bg-black overflow-hidden pointer-events-none"
        style={{
          opacity: showingSlidesNow ? 1 : 0,
          transition: 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {hasLiveSlide && (
          <div
            className="relative w-full h-full"
            style={{
              transform:
                state.presentation.tweak?.zoom && state.presentation.tweak.zoom > 1
                  ? `scale(${state.presentation.tweak.zoom})`
                  : undefined,
              transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {state.presentation.format === 'pptx' && state.presentation.pptxSlide ? (
              <div key={`stage-pptx-${state.presentation.currentPage}`} className="w-full h-full anim-stage-in">
                <ScaledStageFrame className="w-full h-full">
                  <PptxSlideCanvas slide={state.presentation.pptxSlide} />
                </ScaledStageFrame>
              </div>
            ) : (
              state.presentation.fileUrl && (
                <DoubleBufferedPdfLive
                  url={state.presentation.fileUrl}
                  page={state.presentation.currentPage}
                />
              )
            )}
            <SlideTweakOverlay tweak={state.presentation.tweak} />
          </div>
        )}
      </div>

      {/* === LAYER 3: SMOOTH BLACKOUT VEIL FOR EMERGENCY BLANK === */}
      <div
        className={`absolute inset-0 z-40 bg-black pointer-events-none transition-opacity duration-500 ease-in-out ${
          state.emergencyBlank ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};

/**
 * /stage/live — Fullscreen Sanctuary TV, Projector & Stage Display Endpoint.
 */
export const StageConfidenceRenderer: React.FC = () => {
  const { state, settings } = useBroadcastConnection('renderer');

  if (!state) {
    return <div className="w-screen h-screen bg-[#070709]" />;
  }

  return (
    <div className="w-screen h-screen overflow-hidden bg-black">
      <StageDisplayCanvas
        state={state}
        style={settings?.stageDisplayStyle}
        scriptureStyle={settings?.scriptureStyle}
      />
    </div>
  );
};
