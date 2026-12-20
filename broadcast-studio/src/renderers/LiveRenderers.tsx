import React, { useEffect, useRef, useState } from 'react';
import { useBroadcastConnection } from '../lib/socket';
import { formatClock } from '../lib/api';
import { GraphicsCanvas } from '../components/GraphicsCanvas';
import { ThreeBackdrop } from '../components/ThreeBackdrop';
import { ThreeStingerOverlay } from '../components/ThreeStingerOverlay';
import { OfflineQrCard } from '../components/OfflineQrCard';
import { DoubleBufferedPdfLive } from '../components/DoubleBufferedPdfLive';
import { SlideTweakOverlay } from '../components/SlideTweakOverlay';
import { PptxSlideCanvas } from '../components/PptxSlideCanvas';
import { renderScriptureWithVerseNumbers } from '../lib/scriptureUtils';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { BackgroundMusicAudio, GraphicAudioPlayer } from '../components/BackgroundMusicAudio';

function useTransparentBody(enabled: boolean) {
  useEffect(() => {
    if (enabled) {
      document.documentElement.classList.add('renderer-transparent');
      document.body.classList.add('renderer-transparent');
    }
    return () => {
      document.documentElement.classList.remove('renderer-transparent');
      document.body.classList.remove('renderer-transparent');
    };
  }, [enabled]);
}

function useSafeGuideParam(): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.get('safe') === '1';
}

function hexToRgba(hex: string, opacityPct: number): string {
  const clean = (hex || '#0e0e10').replace('#', '');
  const a = Math.max(0, Math.min(1, opacityPct / 100));
  if (clean.length !== 6) return `rgba(14, 14, 16, ${a})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

const TvSafeGuide: React.FC<{ show: boolean }> = ({ show }) => {
  if (!show) return null;
  return (
    <div className="fixed inset-0 z-[100] pointer-events-none">
      <div className="absolute inset-x-[5%] inset-y-[5%] border border-dashed border-amber-300/75">
        <span className="absolute top-1 left-2 text-[10px] font-mono uppercase bg-black/70 text-amber-200 px-1.5 py-0.5">
          5% TV Safe Area
        </span>
      </div>
    </div>
  );
};

/**
 * /lyrics/live — Fully Customizable Transparent Livestream Lyrics Output
 */
export const LyricsLiveRenderer: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  useTransparentBody(!embedded);
  const showSafe = useSafeGuideParam();
  const { state, settings } = useBroadcastConnection('renderer');

  const isVisible = Boolean(
    state &&
      !state.emergencyBlank &&
      !state.graphicsHidden &&
      !state.lyrics.blank &&
      state.lyrics.visible &&
      state.lyrics.livestreamLines.length > 0
  );
  const currentKey = isVisible
    ? `${state!.lyrics.songId}-${state!.lyrics.livestreamSlideIndex}-${state!.lyrics.livestreamLines.join('|')}`
    : 'empty';
  const currentLines = isVisible ? state!.lyrics.livestreamLines : [];

  const [exiting, setExiting] = useState<{ key: string; lines: string[] } | null>(null);
  const prevRef = useRef<{ key: string; lines: string[] }>({ key: currentKey, lines: currentLines });
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (prevRef.current.key !== currentKey) {
      const old = prevRef.current;
      prevRef.current = { key: currentKey, lines: currentLines };
      if (old.lines.length > 0) {
        setExiting(old);
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => setExiting(null), 540);
      }
    }
  }, [currentKey, currentLines]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!state) return null;

  const s = settings?.livestreamLyricsStyle ?? {
    fontFamily: 'Inter' as const,
    fontSize: 44,
    fontWeight: 700 as const,
    textColor: '#FFFFFF',
    backgroundColor: '#0E0E10',
    backgroundOpacity: 78,
    borderRadius: 12,
    paddingX: 36,
    paddingY: 18,
    bottomMargin: 60,
    align: 'center' as const,
    backgroundStyle: 'pill' as const,
    textShadow: true,
    borderOpacity: 16,
    maxLines: 2,
    uppercase: false,
  };

  const alignClass =
    s.align === 'left'
      ? 'items-start text-left'
      : s.align === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';

  const bgVisible = s.backgroundStyle === 'pill' || s.backgroundStyle === 'bar';
  const boxStyle: React.CSSProperties = {
    backgroundColor: bgVisible ? hexToRgba(s.backgroundColor, s.backgroundOpacity) : 'transparent',
    borderRadius: s.backgroundStyle === 'bar' ? '0px' : `${s.borderRadius}px`,
    paddingLeft: `${s.paddingX}px`,
    paddingRight: `${s.paddingX}px`,
    paddingTop: `${s.paddingY}px`,
    paddingBottom: `${s.paddingY}px`,
    border:
      bgVisible && s.borderOpacity > 0
        ? `1px solid rgba(255, 255, 255, ${s.borderOpacity / 100})`
        : 'none',
    backdropFilter: bgVisible && s.backgroundOpacity > 5 && s.backgroundOpacity < 98 ? 'blur(12px)' : undefined,
    width: s.backgroundStyle === 'bar' ? '100%' : undefined,
    maxWidth: s.backgroundStyle === 'bar' ? '100%' : '88%',
  };

  const renderLines = (ls: string[]) =>
    ls.map((line, idx) => (
      <div
        key={idx}
        className={`leading-[1.3] ${s.uppercase ? 'uppercase tracking-wider' : 'tracking-tight'}`}
        style={{
          fontFamily: `"${s.fontFamily}", sans-serif`,
          fontSize: `${s.fontSize}px`,
          fontWeight: s.fontWeight || 700,
          color: s.textColor || '#FFFFFF',
          textShadow: s.textShadow
            ? '0 2px 14px rgba(0, 0, 0, 0.92), 0 1px 4px rgba(0, 0, 0, 0.9)'
            : 'none',
        }}
      >
        {line}
      </div>
    ));

  return (
    <div
      className={`relative ${embedded ? 'w-full h-full' : 'w-screen h-screen'} bg-transparent overflow-hidden`}
    >
      <TvSafeGuide show={showSafe} />
      {exiting && exiting.lines.length > 0 && (
        <div
          key={`out-${exiting.key}`}
          className={`absolute inset-0 flex flex-col justify-end ${alignClass} px-[5%] pointer-events-none`}
          style={{ paddingBottom: `${s.bottomMargin}px` }}
        >
          <div style={boxStyle} className="anim-stage-out">
            {renderLines(exiting.lines)}
          </div>
        </div>
      )}
      {isVisible && (
        <div
          key={`in-${currentKey}`}
          className={`absolute inset-0 flex flex-col justify-end ${alignClass} px-[5%]`}
          style={{ paddingBottom: `${s.bottomMargin}px` }}
        >
          <div style={boxStyle} className="anim-stage-in">
            {renderLines(currentLines)}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * /lyrics/sanctuary — Independent Sanctuary Display Output (4–6 Lines)
 */
export const LyricsSanctuaryRenderer: React.FC = () => {
  const showSafe = useSafeGuideParam();
  const { state, settings } = useBroadcastConnection('renderer');

  const style = settings?.sanctuaryLyricsStyle ?? {
    fontFamily: 'Inter' as const,
    fontSize: 60,
    textColor: '#FFFFFF',
    align: 'center' as const,
    backgroundColor: '#0A0A0C',
    maxLines: 4,
    uppercase: false,
  };

  if (!state || state.emergencyBlank || state.lyrics.blank || !state.lyrics.visible) {
    return (
      <div
        className="w-screen h-screen"
        style={{ backgroundColor: style.backgroundColor || '#0A0A0C' }}
      >
        <TvSafeGuide show={showSafe} />
      </div>
    );
  }

  const lines = state.lyrics.sanctuaryLines;
  const alignClass =
    style.align === 'left'
      ? 'items-start text-left'
      : style.align === 'right'
        ? 'items-end text-right'
        : 'items-center text-center';

  return (
    <div
      className={`w-screen h-screen relative overflow-hidden flex flex-col justify-center ${alignClass} px-[7%] py-[6%]`}
      style={{ backgroundColor: style.backgroundColor || '#0A0A0C' }}
    >
      <TvSafeGuide show={showSafe} />
      <div
        key={`sanctuary-${state.lyrics.songId}-${state.lyrics.sanctuarySlideIndex}`}
        className="relative z-10 max-w-[92%] anim-fade"
      >
        {lines.map((line, idx) => (
          <div
            key={idx}
            className={`font-bold leading-[1.36] ${
              style.uppercase ? 'uppercase tracking-wide' : ''
            }`}
            style={{
              fontFamily: `"${style.fontFamily || 'Inter'}", sans-serif`,
              fontSize: `${style.fontSize}px`,
              color: style.textColor || '#FFFFFF',
              textShadow: '0 4px 20px rgba(0,0,0,0.65)',
            }}
          >
            {line}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * /presentation/live — Zero-Flash Double-Buffered Canva PDF Output
 */
export const PresentationLiveRenderer: React.FC = () => {
  const showSafe = useSafeGuideParam();
  const { state } = useBroadcastConnection('renderer');

  if (
    !state ||
    state.emergencyBlank ||
    state.presentation.blackScreen ||
    !state.presentation.visible ||
    !state.presentation.fileUrl
  ) {
    return (
      <div className="w-screen h-screen bg-black">
        <TvSafeGuide show={showSafe} />
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-black relative overflow-hidden">
      <div
        className="w-full h-full"
        style={{
          transform:
            state.presentation.tweak?.zoom && state.presentation.tweak.zoom > 1
              ? `scale(${state.presentation.tweak.zoom})`
              : undefined,
          transition: 'transform 220ms ease-out',
        }}
      >
        {state.presentation.format === 'pptx' && state.presentation.pptxSlide ? (
          <ScaledStageFrame className="w-full h-full">
            <PptxSlideCanvas slide={state.presentation.pptxSlide} />
          </ScaledStageFrame>
        ) : (
          <DoubleBufferedPdfLive
            url={state.presentation.fileUrl}
            page={state.presentation.currentPage}
          />
        )}
      </div>
      <SlideTweakOverlay tweak={state.presentation.tweak} />
      <TvSafeGuide show={showSafe} />
    </div>
  );
};

/**
 * /video/live — Dedicated Looping Video Player Output for OBS Browser Source
 */
export const VideoLoopLiveRenderer: React.FC = () => {
  const showSafe = useSafeGuideParam();
  const { state } = useBroadcastConnection('renderer');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const vl = state?.videoLoop;

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !vl) return;
    v.loop = vl.loop;
    v.muted = vl.muted;
    v.volume = Math.max(0, Math.min(1, vl.volume ?? 1));
    if (vl.playing && vl.visible && !state?.emergencyBlank) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [vl?.fileUrl, vl?.loop, vl?.muted, vl?.volume, vl?.playing, vl?.visible, state?.emergencyBlank]);

  if (!state || state.emergencyBlank || !vl?.visible || !vl.fileUrl) {
    return (
      <div className="w-screen h-screen bg-black">
        <TvSafeGuide show={showSafe} />
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-black relative overflow-hidden anim-fade">
      <video
        ref={videoRef}
        key={vl.fileUrl}
        src={vl.fileUrl}
        autoPlay={vl.playing}
        loop={vl.loop}
        muted={vl.muted}
        playsInline
        className={`w-full h-full ${vl.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
      />
      <TvSafeGuide show={showSafe} />
    </div>
  );
};

/**
 * /scripture/live — Clean Broadcast Scripture Renderer (KJV / NKJV / Bisaya)
 */
export const ScriptureLiveRenderer: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const showSafe = useSafeGuideParam();
  const { state, settings } = useBroadcastConnection('renderer');
  const isVisible = Boolean(
    state && !state.emergencyBlank && !state.graphicsHidden && state.scripture.visible && state.scripture.text
  );
  const isLowerThird = !state || state.scripture.displayMode === 'lower-third';
  useTransparentBody(!embedded);

  if (!state) {
    return (
      <div className={`${embedded ? 'w-full h-full' : 'w-screen h-screen'} bg-transparent`}>
        <TvSafeGuide show={showSafe} />
      </div>
    );
  }

  const sc = settings?.scriptureStyle ?? {
    fontFamily: 'Cormorant Garamond' as const,
    fontSize: 34,
    fontWeight: 500 as const,
    fontStyle: 'normal' as const,
    textColor: '#FFFFFF',
    referenceColor: '#CFAF78',
    backgroundColor: '#101012',
    backgroundOpacity: 92,
    borderRadius: 10,
    paddingX: 36,
    paddingY: 22,
    bottomMargin: 52,
    borderOpacity: 16,
    align: 'left' as const,
    textShadow: false,
    showAccentBar: true,
    showTranslationBadge: true,
    showVerseNumbers: true,
  };

  const fontFallback =
    sc.fontFamily === 'Montserrat' || sc.fontFamily === 'Inter' || sc.fontFamily === 'system-ui'
      ? `"${sc.fontFamily}", sans-serif`
      : `"${sc.fontFamily}", Georgia, serif`;
  const showVerseNums = sc.showVerseNumbers !== false;
  const renderedText = renderScriptureWithVerseNumbers(
    state.scripture.text,
    sc.referenceColor,
    showVerseNums,
    state.scripture.verseRange
  );
  const hasBilingual = Boolean(state.scripture.bilingual && state.scripture.secondaryText);
  const renderedSecondaryText = hasBilingual
    ? renderScriptureWithVerseNumbers(
        state.scripture.secondaryText || '',
        sc.referenceColor,
        showVerseNums,
        state.scripture.verseRange
      )
    : null;
  const slideKey = `${state.scripture.reference}|${state.scripture.text.slice(0, 32)}|${hasBilingual ? state.scripture.secondaryText?.slice(0, 16) : ''}`;

  const textAlignClass =
    sc.align === 'center'
      ? 'text-center'
      : sc.align === 'right'
        ? 'text-right'
        : sc.align === 'justify'
          ? 'text-justify'
          : 'text-left';
  const refJustifyClass =
    sc.align === 'center' ? 'justify-center' : sc.align === 'right' ? 'justify-end' : 'justify-start';

  const stageBg = settings?.stageDisplayStyle;
  const fsBgType = stageBg?.backgroundType || 'solid';
  const fsBgColor = stageBg?.backgroundColor || sc.backgroundColor || '#0c0b0a';
  const fsBgOpacity = Math.max(0, Math.min(1, (stageBg?.backgroundOpacity ?? 38) / 100));
  const fsBgBlur = stageBg?.backgroundBlur ?? 3;
  const fsBgMediaUrl = stageBg?.backgroundMediaUrl || '/media/files/thanksgiving-sunrise.jpg';
  const fsIsVideo = /\.(mp4|webm|mov)(\?.*)?$/i.test(fsBgMediaUrl);

  const showLower = isVisible && isLowerThird;
  const showFull = isVisible && !isLowerThird;

  return (
    <div className={`relative ${embedded ? 'w-full h-full' : 'w-screen h-screen'} bg-transparent overflow-hidden`}>
      <TvSafeGuide show={showSafe} />

      {/* === FULL SCREEN SCRIPTURE LAYER (SILKY CROSSFADE IN/OUT) === */}
      <div
        className="absolute inset-0 text-white flex flex-col justify-center px-[7%] py-[5%] overflow-hidden pointer-events-none"
        style={{
          backgroundColor: fsBgColor,
          opacity: showFull ? 1 : 0,
          transform: showFull ? 'scale(1)' : 'scale(0.985)',
          transition: 'opacity 520ms cubic-bezier(0.22, 1, 0.36, 1), transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {fsBgType === 'solid' && fsBgOpacity > 0 && (
          <div
            className="absolute inset-0 pointer-events-none overflow-hidden"
            style={{ opacity: fsBgOpacity }}
          >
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
        {fsBgType === 'ambient' && showFull && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ opacity: fsBgOpacity, filter: fsBgBlur > 0 ? `blur(${fsBgBlur}px)` : undefined }}
          >
            <ThreeBackdrop mood={state.moodTheme} quality={state.renderQuality} />
          </div>
        )}
        {fsBgType === 'media' && fsBgMediaUrl && (
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {fsIsVideo ? (
              <video
                src={fsBgMediaUrl}
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-cover"
                style={{
                  opacity: fsBgOpacity,
                  filter: fsBgBlur > 0 ? `blur(${fsBgBlur}px)` : undefined,
                  transform: fsBgBlur > 0 ? 'scale(1.06)' : undefined,
                }}
              />
            ) : (
              <img
                src={fsBgMediaUrl}
                alt=""
                className="w-full h-full object-cover anim-banner-drift"
                style={{
                  opacity: fsBgOpacity,
                  filter: fsBgBlur > 0 ? `blur(${fsBgBlur}px)` : undefined,
                }}
              />
            )}
            <div
              className="absolute inset-0"
              style={{
                background: 'radial-gradient(ellipse at 50% 52%, rgba(8,7,6,0.34) 0%, rgba(7,6,6,0.74) 100%)',
              }}
            />
          </div>
        )}

        <div key={`fs-${slideKey}`} className="relative z-10 my-auto max-w-[90%] mx-auto text-center anim-stage-in">
          <p
            className={`leading-[1.32] ${
              sc.align === 'justify'
                ? 'text-justify'
                : sc.align === 'left'
                  ? 'text-left'
                  : sc.align === 'right'
                    ? 'text-right'
                    : 'text-center'
            }`}
            style={{
              fontFamily: fontFallback,
              fontSize: `${Math.round(sc.fontSize * (hasBilingual ? 1.32 : 1.65))}px`,
              fontWeight: sc.fontWeight || 500,
              fontStyle: sc.fontStyle || 'normal',
              color: sc.textColor,
              textShadow: sc.textShadow ? '0 3px 16px rgba(0,0,0,0.9)' : 'none',
              textWrap: sc.align === 'justify' ? undefined : 'balance',
            }}
          >
            {renderedText}
          </p>
          {hasBilingual && renderedSecondaryText && (
            <div className="mt-7 pt-6 border-t border-white/20">
              <p
                className={`leading-[1.32] opacity-90 ${
                  sc.align === 'justify'
                    ? 'text-justify'
                    : sc.align === 'left'
                      ? 'text-left'
                      : sc.align === 'right'
                        ? 'text-right'
                        : 'text-center'
                }`}
                style={{
                  fontFamily: fontFallback,
                  fontSize: `${Math.round(sc.fontSize * 1.18)}px`,
                  fontWeight: sc.fontWeight || 500,
                  fontStyle: 'italic',
                  color: sc.textColor,
                  textShadow: sc.textShadow ? '0 3px 16px rgba(0,0,0,0.9)' : 'none',
                  textWrap: sc.align === 'justify' ? undefined : 'balance',
                }}
              >
                {renderedSecondaryText}
              </p>
            </div>
          )}
          {sc.showAccentBar && (
            <div className="w-28 h-[2px] mx-auto my-7" style={{ backgroundColor: sc.referenceColor }} />
          )}
          <div
            className="text-3xl font-bold uppercase tracking-[0.2em]"
            style={{ color: sc.referenceColor }}
          >
            {state.scripture.reference}
            {sc.showTranslationBadge
              ? hasBilingual && state.scripture.secondaryTranslation
                ? ` (${state.scripture.translation} • ${state.scripture.secondaryTranslation})`
                : ` (${state.scripture.translation})`
              : ''}
          </div>
        </div>
      </div>

      {/* === LOWER THIRD SCRIPTURE LAYER (SILKY GLIDE & FADE IN/OUT) === */}
      <div
        className="absolute inset-0 bg-transparent flex items-end justify-center px-[5%] pointer-events-none"
        style={{
          paddingBottom: `${sc.bottomMargin}px`,
          opacity: showLower ? 1 : 0,
          transform: showLower ? 'translateY(0px)' : 'translateY(22px)',
          transition: 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          key={`lt-${slideKey}`}
          className="w-full max-w-[88%] shadow-[0_18px_48px_rgba(0,0,0,0.65)] anim-stage-in overflow-hidden"
          style={{
            backgroundColor: hexToRgba(sc.backgroundColor, sc.backgroundOpacity),
            borderRadius: `${sc.borderRadius}px`,
            border:
              sc.borderOpacity > 0
                ? `1px solid rgba(255,255,255,${sc.borderOpacity / 100})`
                : 'none',
            backdropFilter: sc.backgroundOpacity > 5 && sc.backgroundOpacity < 98 ? 'blur(14px)' : undefined,
          }}
        >
          {sc.showAccentBar && (
            <div className="h-[3px] w-full" style={{ backgroundColor: sc.referenceColor }} />
          )}
          <div
            className={textAlignClass}
            style={{
              paddingLeft: `${sc.paddingX}px`,
              paddingRight: `${sc.paddingX}px`,
              paddingTop: `${Math.max(20, sc.paddingY)}px`,
              paddingBottom: `${Math.max(20, sc.paddingY)}px`,
            }}
          >
            <div className={`flex items-center gap-3 mb-2.5 ${refJustifyClass}`}>
              <span
                className="text-lg font-bold uppercase tracking-[0.18em] leading-none"
                style={{ color: sc.referenceColor }}
              >
                {state.scripture.reference}
              </span>
              {sc.showTranslationBadge && (
                <span className="px-2 py-0.5 text-xs font-semibold uppercase tracking-widest bg-white/10 text-zinc-200 rounded-xs leading-none">
                  {state.scripture.translation}
                </span>
              )}
            </div>
            <p
              className="leading-[1.36]"
              style={{
                fontFamily: fontFallback,
                fontSize: `${hasBilingual ? Math.round(sc.fontSize * 0.86) : sc.fontSize}px`,
                fontWeight: sc.fontWeight || 500,
                fontStyle: sc.fontStyle || 'normal',
                color: sc.textColor,
                textShadow: sc.textShadow ? '0 2px 12px rgba(0,0,0,0.9)' : 'none',
              }}
            >
              {renderedText}
            </p>
            {hasBilingual && renderedSecondaryText && (
              <div className="mt-3 pt-2.5 border-t border-white/15">
                <p
                  className="leading-[1.34] opacity-90"
                  style={{
                    fontFamily: fontFallback,
                    fontSize: `${Math.round(sc.fontSize * 0.78)}px`,
                    fontWeight: sc.fontWeight || 500,
                    fontStyle: 'italic',
                    color: sc.textColor,
                    textShadow: sc.textShadow ? '0 2px 12px rgba(0,0,0,0.9)' : 'none',
                  }}
                >
                  {renderedSecondaryText}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * /countdown/live — Server-Synced Pre-Service Countdown
 */
export const CountdownLiveRenderer: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const showSafe = useSafeGuideParam();
  const { state, settings } = useBroadcastConnection('renderer');
  const slideshowUrls = state?.countdown.slideshowUrls || [];
  const slideshowActive = Boolean(state?.countdown.slideshowEnabled && slideshowUrls.length > 0);
  const intervalMs = Math.max(3, state?.countdown.slideshowIntervalSec || 8) * 1000;
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (!slideshowActive || slideshowUrls.length <= 1) {
      setSlideIdx(0);
      return;
    }
    const t = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slideshowUrls.length);
    }, intervalMs);
    return () => window.clearInterval(t);
  }, [slideshowActive, slideshowUrls.length, intervalMs]);

  if (!state || state.emergencyBlank || !state.countdown.visible) {
    return (
      <div className={`${embedded ? 'w-full h-full' : 'w-screen h-screen'} bg-transparent`}>
        <TvSafeGuide show={showSafe} />
      </div>
    );
  }

  const cd = state.countdown;

  // When countdown completes and auto-triggered a graphic, seamlessly crossfade into that graphic
  // right here on /countdown/live as well as on /graphics/live so the operator sees it immediately!
  if (cd.status === 'completed' && cd.lastAutoTriggeredName && state.graphics.visible && !state.graphicsHidden) {
    return (
      <div className={`${embedded ? 'w-full h-full' : 'w-screen h-screen'} bg-[#0c0b0a] relative overflow-hidden anim-dissolve`}>
        <TvSafeGuide show={showSafe} />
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
    );
  }

  const accent = settings?.lowerThirdStyle?.accentColor || '#CFAF78';
  const isVideo = Boolean(cd.backgroundUrl && /\.(mp4|webm|mov)(\?.*)?$/i.test(cd.backgroundUrl));
  const safeSlideIdx = slideshowUrls.length > 0 ? slideIdx % slideshowUrls.length : 0;

  return (
    <div className={`relative ${embedded ? 'w-full h-full' : 'w-screen h-screen'} overflow-hidden bg-[#0c0b0a] text-white flex flex-col justify-between px-[7%] py-[6%]`}>
      {!embedded && <BackgroundMusicAudio bgMusic={state.bgMusic} emergencyBlank={state.emergencyBlank} />}
      {slideshowActive ? (
        <>
          <div className="absolute inset-0 overflow-hidden">
            {slideshowUrls.map((url, idx) => (
              <img
                key={`${url}-${idx}`}
                src={url}
                alt=""
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[1400ms] ease-in-out ${
                  idx === safeSlideIdx ? 'opacity-58 anim-banner-drift' : 'opacity-0'
                }`}
              />
            ))}
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0a09]/92 via-[#0e0c0a]/58 to-[#0b0a09]/84" />
        </>
      ) : isVideo && cd.backgroundUrl ? (
        <>
          <video
            src={cd.backgroundUrl}
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover opacity-52"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0a09]/92 via-[#0e0c0a]/62 to-[#0b0a09]/85" />
        </>
      ) : cd.backgroundUrl ? (
        <>
          <img
            src={cd.backgroundUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-44"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0a09]/92 via-[#0e0c0a]/66 to-[#0b0a09]/85" />
        </>
      ) : (
        <ThreeBackdrop mood={state.moodTheme} quality={state.renderQuality} />
      )}

      <TvSafeGuide show={showSafe} />

      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <img
            src="/brand/new-life-logo.png"
            alt="New Life"
            className="w-12 h-12 rounded-full object-cover border border-white/25"
          />
          <div>
            <div className="text-sm font-semibold uppercase tracking-[0.26em]" style={{ color: accent }}>
              {cd.heading}
            </div>
            <div className="text-xs text-zinc-300 uppercase tracking-[0.18em] mt-0.5">
              {cd.subheading}
            </div>
          </div>
        </div>
        <div
          className="px-3.5 py-1 bg-black/50 text-xs font-semibold uppercase tracking-[0.22em]"
          style={{ border: `1px solid ${accent}66`, color: accent }}
        >
          {cd.status === 'completed' ? 'STARTING NOW' : 'STARTING SOON'}
        </div>
      </div>

      <div className="relative z-10 my-auto flex flex-col items-center text-center">
        {cd.status === 'completed' ? (
          <div className="font-serif-broadcast text-5xl md:text-7xl font-bold text-white anim-dissolve">
            {cd.completionMessage || 'WELCOME TO WORSHIP'}
          </div>
        ) : (
          <>
            <div
              className="text-sm font-semibold uppercase tracking-[0.34em] mb-3"
              style={{ color: accent }}
            >
              {cd.status === 'paused' ? 'PAUSED' : 'SERVICE BEGINS IN'}
            </div>
            <div className="tabular-nums font-bold tracking-tight text-[130px] md:text-[184px] leading-none text-white">
              {formatClock(cd.remainingSeconds)}
            </div>
          </>
        )}
      </div>

      <div className="relative z-10 h-6" />
    </div>
  );
};

/**
 * /graphics/live — Persistent Broadcast Graphics, Cinema Stingers, Channel Bug, Ticker & QR
 */
export const GraphicsLiveRenderer: React.FC = () => {
  const showSafe = useSafeGuideParam();
  const { state, settings } = useBroadcastConnection('renderer');
  const isOverlay =
    !state ||
    !state.graphics.visible ||
    state.graphics.type === 'lower-third' ||
    state.graphics.type === 'speaker' ||
    state.graphics.fields?._layout === 'lower-banner';
  useTransparentBody(isOverlay);

  if (!state) return <div className="w-screen h-screen bg-transparent" />;

  if (state.emergencyBlank) {
    return (
      <div className="w-screen h-screen bg-black">
        <TvSafeGuide show={showSafe} />
      </div>
    );
  }

  const showTransition = state.transitionOverlay.active;
  const bug = state.channelBug;
  const ticker = state.ticker;
  const qr = state.qrOverlay;
  const accent = settings?.lowerThirdStyle?.accentColor || '#CFAF78';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-transparent">
      <GraphicAudioPlayer
        visible={state.graphics.visible}
        graphicsHidden={state.graphicsHidden}
        emergencyBlank={state.emergencyBlank}
        fields={state.graphics.fields}
      />
      <TvSafeGuide show={showSafe} />

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: !state.graphicsHidden && state.graphics.visible ? 1 : 0,
          transform: !state.graphicsHidden && state.graphics.visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 12px, 0)',
          transition: 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1), transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {(state.graphics.name || state.graphics.templateId) && (
          <div key={state.graphics.transitionSeq} className="w-full h-full">
            <GraphicsCanvas
              type={state.graphics.type}
              fields={state.graphics.fields}
              backgroundUrl={state.graphics.backgroundUrl}
              transition={state.graphics.transition}
              mood={state.moodTheme}
              quality={state.renderQuality}
              sparkleBurstSeq={state.sparkleBurstSeq}
              lowerThirdStyle={settings?.lowerThirdStyle}
            />
          </div>
        )}
      </div>

      {/* Subtle Corner Channel Bug */}
      {!state.graphicsHidden && bug.visible && (
        <div
          className={`fixed top-[4.5%] ${
            bug.position === 'top-left' ? 'left-[4.5%]' : 'right-[4.5%]'
          } z-30 pointer-events-none anim-fade`}
          style={{ opacity: bug.opacity ?? 0.9 }}
        >
          <div className="inline-flex items-center gap-2.5 bg-[#101012]/85 border border-white/12 px-3 py-1.5 rounded backdrop-blur-md">
            <img
              src="/brand/new-life-logo.png"
              alt="New Life"
              className="w-6 h-6 rounded-full object-cover"
            />
            {bug.showLiveDot && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#e53935] text-[10px] font-bold uppercase text-white rounded-xs">
                LIVE
              </span>
            )}
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
              {bug.label || 'NEW LIFE'}
            </span>
          </div>
        </div>
      )}

      {/* Offline Broadcast QR Card */}
      {!state.graphicsHidden && (
        <OfflineQrCard
          visible={qr.visible}
          title={qr.title}
          subtitle={qr.subtitle}
          url={qr.url}
          position={qr.position}
        />
      )}

      {/* Smooth Bottom Ticker */}
      {!state.graphicsHidden && ticker.visible && ticker.items.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-35 pointer-events-none anim-fade">
          <div className="h-10 bg-[#101012]/94 border-t border-white/12 flex items-center overflow-hidden backdrop-blur-md">
            <div
              className="shrink-0 h-full px-4 flex items-center text-[11px] font-bold uppercase tracking-[0.18em]"
              style={{ backgroundColor: accent, color: '#0d0d0f' }}
            >
              {ticker.label || 'ANNOUNCEMENTS'}
            </div>
            <div className="flex-1 overflow-hidden">
              <div
                className={`inline-flex whitespace-nowrap items-center gap-10 text-sm text-white ${
                  ticker.speed === 'slow'
                    ? 'ticker-track-slow'
                    : ticker.speed === 'fast'
                      ? 'ticker-track-fast'
                      : 'ticker-track-normal'
                }`}
              >
                {[...ticker.items, ...ticker.items].map((msg, i) => (
                  <span key={i} className="inline-flex items-center gap-10">
                    <span>{msg}</span>
                    <span style={{ color: accent }}>•</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cinema Architectural Stinger Overlay */}
      <ThreeStingerOverlay
        key={state.transitionOverlay.triggeredAt}
        active={showTransition}
        type={state.transitionOverlay.type}
        title={state.transitionOverlay.title}
        subtitle={state.transitionOverlay.subtitle}
        eyebrow={state.transitionOverlay.eyebrow}
        artworkUrl={state.transitionOverlay.artworkUrl}
        accentColor={state.transitionOverlay.accentColor || accent}
        durationMs={state.transitionOverlay.durationMs}
        quality={state.renderQuality}
      />
    </div>
  );
};
