import React from 'react';
import type {
  GraphicType,
  LowerThirdStyle,
  MoodTheme,
  RenderQuality,
  TransitionType,
} from '../../shared/types';
import {
  extractGraphicDesign,
  getFontCssFamily,
  isLightHex,
} from '../lib/graphicStyle';
import { ThreeBackdrop } from './ThreeBackdrop';

interface GraphicsCanvasProps {
  type: GraphicType;
  fields: Record<string, string>;
  backgroundUrl?: string | null;
  transition?: TransitionType;
  mood?: MoodTheme;
  quality?: RenderQuality;
  sparkleBurstSeq?: number;
  lowerThirdStyle?: LowerThirdStyle;
  previewMode?: boolean;
  thumbnailMode?: boolean;
}

const DEFAULT_LT_STYLE: LowerThirdStyle = {
  variant: 'editorial',
  accentColor: '#D4B074',
  backgroundColor: '#111113',
  backgroundOpacity: 92,
  textColor: '#F7F5F2',
  borderRadius: 4,
  showLogo: true,
  position: 'left',
  fontFamily: 'sans',
};

function hexToRgba(hex: string, opacityPct: number): string {
  const clean = (hex || '#111113').replace('#', '');
  const a = Math.max(0, Math.min(1, opacityPct / 100));
  if (clean.length !== 6) return `rgba(17, 17, 19, ${a})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

const isVideoAsset = (url?: string | null) =>
  Boolean(url && /\.(mp4|webm|mov)(\?.*)?$/i.test(url));

/**
 * Maps each graphic type's fields into clean, non-repeating broadcast slots.
 * Every piece of text appears AT MOST ONCE — zero duplicated headers/footers.
 */
function resolveContentSlots(type: GraphicType, fields: Record<string, string>) {
  const trim = (k: string) => String(fields[k] || '').trim();

  if (type === 'announcement' || type === 'offering' || type === 'message') {
    const headline = trim('announcementTitle') || trim('sermonTitle') || 'Announcement';
    const kicker = trim('eventName') !== headline ? trim('eventName') : '';
    const body = trim('announcementDescription') || trim('tagline');
    const metaItems = [trim('eventDate'), trim('scriptureReference')].filter(Boolean);
    return { kicker, headline, body, metaItems };
  }

  if (type === 'sermon-title') {
    const headline = trim('sermonTitle') || 'Sermon Title';
    const kicker = trim('eventName') !== headline ? trim('eventName') : '';
    const body = trim('tagline');
    const metaItems = [trim('scriptureReference'), trim('speakerName'), trim('eventDate')].filter(Boolean);
    return { kicker, headline, body, metaItems };
  }

  if (type === 'award-recognition') {
    const headline = trim('speakerName') || 'Honoree Name';
    const kicker = trim('sermonTitle') || trim('eventName') || 'Recognition';
    const body = trim('speakerTitle') || trim('tagline');
    const metaItems = [
      trim('eventName') && trim('eventName') !== kicker ? trim('eventName') : '',
      trim('scriptureReference'),
    ].filter(Boolean);
    return { kicker, headline, body, metaItems };
  }

  if (type === 'closing') {
    const headline = trim('eventName') || trim('sermonTitle') || 'Thank You for Worshipping With Us';
    const kicker = trim('churchName') !== headline ? trim('churchName') : '';
    const body = trim('tagline');
    const metaItems = [trim('scriptureReference'), trim('eventDate')].filter(Boolean);
    return { kicker, headline, body, metaItems };
  }

  // welcome / opening
  const headline = trim('sermonTitle') || trim('eventName') || 'Welcome to Worship';
  const kicker =
    trim('eventName') && trim('eventName') !== headline
      ? trim('eventName')
      : trim('churchName') && trim('churchName') !== headline
        ? trim('churchName')
        : '';
  const body = trim('tagline');
  const metaItems = [trim('scriptureReference'), trim('eventDate')].filter(Boolean);
  return { kicker, headline, body, metaItems };
}

export const GraphicsCanvas: React.FC<GraphicsCanvasProps> = ({
  type,
  fields,
  backgroundUrl,
  transition = 'fade',
  mood = 'thanksgiving-gold',
  quality = 'balanced',
  sparkleBurstSeq = 0,
  lowerThirdStyle = DEFAULT_LT_STYLE,
  previewMode = false,
  thumbnailMode = false,
}) => {
  const animClass =
    thumbnailMode || transition === 'none'
      ? ''
      : transition === 'dissolve'
        ? 'anim-dissolve'
        : 'anim-fade';

  const isLowerThird = type === 'lower-third' || type === 'speaker';

  // =========================================================================
  // 1. BROADCAST LOWER THIRDS (True 1920x1080 cqh scale, crisp zero-glow)
  // =========================================================================
  if (isLowerThird) {
    const lt = { ...DEFAULT_LT_STYLE, ...lowerThirdStyle };
    const justifyClass =
      lt.position === 'center'
        ? 'justify-center'
        : lt.position === 'right'
          ? 'justify-end'
          : 'justify-start';
    const fontFamily =
      lt.fontFamily === 'serif'
        ? '"Cormorant Garamond", "Playfair Display", Georgia, serif'
        : '"Montserrat", "Inter", sans-serif';
    const bgRgba = hexToRgba(lt.backgroundColor, lt.backgroundOpacity);
    const accentInk = isLightHex(lt.accentColor) ? '#111113' : '#FFFFFF';
    const primaryLine = fields.speakerName || fields.eventName || 'Speaker Name';
    const secondaryLine = fields.speakerTitle || fields.tagline || '';
    const eyebrowLine = type === 'speaker' ? fields.sermonTitle || '' : '';

    return (
      <div
        className={`relative w-full h-full flex items-end ${justifyClass} overflow-hidden ${
          previewMode || thumbnailMode ? 'bg-[#121216]' : 'bg-transparent'
        }`}
        style={{
          containerType: 'size',
          backgroundImage:
            previewMode || thumbnailMode
              ? 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.06) 1px, transparent 0)'
              : undefined,
          backgroundSize: previewMode || thumbnailMode ? '16px 16px' : undefined,
        }}
      >
        <div
          className={thumbnailMode ? '' : 'anim-lower-third'}
          style={{
            padding: '0 4.8cqw 5.5cqh 4.8cqw',
            maxWidth: '86cqw',
          }}
        >
          {lt.variant === 'clean-line' ? (
            <div
              className="flex items-center"
              style={{
                gap: '2cqw',
                textShadow: '0 0.4cqh 1.8cqh rgba(0,0,0,0.88)',
              }}
            >
              {lt.showLogo && (
                <img
                  src="/brand/new-life-logo.png"
                  alt=""
                  className="rounded-full object-cover shrink-0 border border-white/25"
                  style={{ width: '7.4cqh', height: '7.4cqh' }}
                />
              )}
              <div>
                {eyebrowLine && (
                  <div
                    className="uppercase font-semibold"
                    style={{
                      color: lt.accentColor,
                      fontSize: '2.1cqh',
                      letterSpacing: '0.2em',
                      marginBottom: '0.4cqh',
                    }}
                  >
                    {eyebrowLine}
                  </div>
                )}
                <div
                  className="font-bold leading-none"
                  style={{
                    fontFamily,
                    color: lt.textColor,
                    fontSize: '5.4cqh',
                    letterSpacing: '-0.015em',
                  }}
                >
                  {primaryLine}
                </div>
                <div
                  style={{
                    backgroundColor: lt.accentColor,
                    height: '0.35cqh',
                    width: '8cqw',
                    margin: '1.1cqh 0',
                  }}
                />
                {secondaryLine && (
                  <div
                    className="font-medium leading-tight"
                    style={{
                      color: lt.textColor,
                      opacity: 0.9,
                      fontSize: '2.8cqh',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {secondaryLine}
                  </div>
                )}
              </div>
            </div>
          ) : lt.variant === 'pill' ? (
            /* Network Split-Tag Lower Third */
            <div
              className="inline-flex flex-col items-start overflow-hidden"
              style={{
                borderRadius: `${Math.max(4, lt.borderRadius)}px`,
                boxShadow: '0 1.4cqh 3.8cqh rgba(0,0,0,0.52)',
              }}
            >
              {eyebrowLine && (
                <div
                  className="font-bold uppercase"
                  style={{
                    backgroundColor: lt.accentColor,
                    color: accentInk,
                    fontSize: '2cqh',
                    letterSpacing: '0.18em',
                    padding: '0.8cqh 1.6cqw',
                  }}
                >
                  {eyebrowLine}
                </div>
              )}
              <div
                className="flex items-center"
                style={{
                  backgroundColor: bgRgba,
                  padding: '2.1cqh 2.4cqw',
                  gap: '1.8cqw',
                  borderLeft: `0.55cqw solid ${lt.accentColor}`,
                }}
              >
                {lt.showLogo && (
                  <img
                    src="/brand/new-life-logo.png"
                    alt=""
                    className="rounded-full object-cover shrink-0 border border-white/20"
                    style={{ width: '7.4cqh', height: '7.4cqh' }}
                  />
                )}
                <div>
                  <div
                    className="font-bold leading-tight"
                    style={{
                      fontFamily,
                      color: lt.textColor,
                      fontSize: '5.2cqh',
                      letterSpacing: '-0.015em',
                    }}
                  >
                    {primaryLine}
                  </div>
                  {secondaryLine && (
                    <div
                      className="font-medium leading-tight"
                      style={{
                        color: lt.textColor,
                        opacity: 0.8,
                        fontSize: '2.7cqh',
                        marginTop: '0.4cqh',
                      }}
                    >
                      {secondaryLine}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Architectural Matte Bar / Frosted Broadcast */
            <div
              className={`inline-flex items-stretch overflow-hidden ${
                lt.variant === 'frosted' ? 'backdrop-blur-2xl' : ''
              }`}
              style={{
                backgroundColor: bgRgba,
                borderRadius: `${lt.borderRadius}px`,
                border: `1px solid rgba(255,255,255,${lt.variant === 'frosted' ? 0.16 : 0.08})`,
                boxShadow: '0 1.4cqh 3.8cqh rgba(0, 0, 0, 0.52)',
              }}
            >
              <div
                className="shrink-0"
                style={{
                  width: '0.55cqw',
                  backgroundColor: lt.accentColor,
                }}
              />
              <div
                className="flex items-center"
                style={{
                  padding: '2.2cqh 2.6cqw',
                  gap: '1.8cqw',
                }}
              >
                {lt.showLogo && (
                  <img
                    src="/brand/new-life-logo.png"
                    alt=""
                    className="rounded-full object-cover shrink-0 border border-white/20"
                    style={{ width: '7.6cqh', height: '7.6cqh' }}
                  />
                )}
                <div className="min-w-0">
                  {eyebrowLine && (
                    <div
                      className="font-semibold uppercase"
                      style={{
                        color: lt.accentColor,
                        fontSize: '2cqh',
                        letterSpacing: '0.2em',
                        marginBottom: '0.45cqh',
                      }}
                    >
                      {eyebrowLine}
                    </div>
                  )}
                  <div
                    className="font-bold leading-tight"
                    style={{
                      fontFamily,
                      color: lt.textColor,
                      fontSize: '5.3cqh',
                      letterSpacing: '-0.015em',
                    }}
                  >
                    {primaryLine}
                  </div>
                  {secondaryLine && (
                    <div
                      className="font-medium leading-tight"
                      style={{
                        color: lt.textColor,
                        opacity: 0.78,
                        fontSize: '2.8cqh',
                        marginTop: '0.45cqh',
                      }}
                    >
                      {secondaryLine}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. FULL-FRAME & BAND BROADCAST GRAPHICS (5 Production Art-Direction Layouts)
  // =========================================================================
  const hasBg = Boolean(backgroundUrl);
  const useVideo = isVideoAsset(backgroundUrl);
  const design = extractGraphicDesign(
    fields,
    type,
    hasBg,
    lowerThirdStyle?.accentColor || '#D4B074'
  );
  const { kicker, headline, body, metaItems } = resolveContentSlots(type, fields);
  const fontCss = getFontCssFamily(design.font);
  const accentInk = isLightHex(design.accentColor) ? '#11100E' : '#FFFFFF';
  const titleCqh = `${(design.titleSize / 10.8).toFixed(2)}cqh`;
  const bodyCqh = `${(design.bodySize / 10.8).toFixed(2)}cqh`;
  const scrimAlpha = design.scrimOpacity / 100;
  const blurFilter = design.bgBlur > 0 ? `blur(${design.bgBlur}px) scale(1.06)` : undefined;

  const renderMediaBackdrop = () => {
    if (useVideo && backgroundUrl && !thumbnailMode) {
      return (
        <video
          src={backgroundUrl}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
          style={{ filter: blurFilter }}
        />
      );
    }
    if (backgroundUrl && !useVideo) {
      return (
        <img
          src={backgroundUrl}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
          style={{ filter: blurFilter }}
        />
      );
    }
    if (!thumbnailMode && !isLightHex(design.bgColor) && design.layout !== 'split-feature') {
      return (
        <div className="absolute inset-0 opacity-75">
          <ThreeBackdrop
            mood={mood}
            quality={previewMode ? 'lite' : quality}
            sparkleBurstSeq={sparkleBurstSeq}
          />
        </div>
      );
    }
    return (
      <div
        className="absolute inset-0"
        style={{
          background: isLightHex(design.bgColor)
            ? `radial-gradient(circle at 85% 18%, ${hexToRgba(design.accentColor, 18)}, transparent 58%), ${design.bgColor}`
            : `radial-gradient(circle at 82% 24%, ${hexToRgba(design.accentColor, 20)}, transparent 55%), linear-gradient(135deg, ${design.bgColor} 0%, #09090B 100%)`,
        }}
      />
    );
  };

  // --- LAYOUT A: LOWER BROADCAST BAND (Transparent Top 65% over Live Camera) ---
  if (design.layout === 'lower-banner') {
    return (
      <div
        className={`relative w-full h-full flex items-end overflow-hidden ${animClass} ${
          previewMode || thumbnailMode ? 'bg-[#121216]' : 'bg-transparent'
        }`}
        style={{
          containerType: 'size',
          backgroundImage:
            previewMode || thumbnailMode
              ? 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.06) 1px, transparent 0)'
              : undefined,
          backgroundSize: previewMode || thumbnailMode ? '16px 16px' : undefined,
        }}
      >
        <div className="w-full" style={{ padding: '0 4.8cqw 5cqh 4.8cqw' }}>
          <div
            className="w-full flex items-stretch overflow-hidden"
            style={{
              backgroundColor: hexToRgba(design.bgColor, Math.max(82, design.scrimOpacity + 30)),
              borderRadius: '0.6cqh',
              boxShadow: '0 1.8cqh 4.5cqh rgba(0,0,0,0.58)',
            }}
          >
            <div style={{ width: '0.65cqw', backgroundColor: design.accentColor }} className="shrink-0" />
            <div
              className="flex-1 flex items-center justify-between"
              style={{ padding: '3.2cqh 3.4cqw', gap: '3cqw' }}
            >
              <div className="min-w-0 flex-1">
                {kicker && (
                  <div
                    className="font-semibold uppercase"
                    style={{
                      color: design.accentColor,
                      fontSize: '2.2cqh',
                      letterSpacing: '0.2em',
                      marginBottom: '0.7cqh',
                    }}
                  >
                    {kicker}
                  </div>
                )}
                <div
                  className="font-bold leading-[1.05]"
                  style={{
                    fontFamily: fontCss,
                    color: design.textColor,
                    fontSize: `${Math.min(7.4, (design.titleSize / 10.8) * 0.62).toFixed(2)}cqh`,
                    textTransform: design.uppercaseTitle ? 'uppercase' : 'none',
                    letterSpacing: '-0.02em',
                  }}
                >
                  {headline}
                </div>
                {body && (
                  <div
                    className="leading-snug"
                    style={{
                      color: design.textColor,
                      opacity: 0.84,
                      fontSize: `${Math.min(3.6, (design.bodySize / 10.8) * 0.85).toFixed(2)}cqh`,
                      marginTop: '1cqh',
                    }}
                  >
                    {body}
                  </div>
                )}
              </div>

              {(metaItems.length > 0 || design.showLogo) && (
                <div className="shrink-0 flex items-center" style={{ gap: '2cqw' }}>
                  {metaItems.length > 0 && (
                    <div
                      className="text-right font-semibold"
                      style={{
                        color: design.accentColor,
                        fontSize: '2.5cqh',
                        letterSpacing: '0.06em',
                      }}
                    >
                      {metaItems.map((m, idx) => (
                        <div key={idx}>{m}</div>
                      ))}
                    </div>
                  )}
                  {design.showLogo && (
                    <img
                      src="/brand/new-life-logo.png"
                      alt=""
                      className="rounded-full object-cover shrink-0 border border-white/20"
                      style={{ width: '8.5cqh', height: '8.5cqh' }}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- LAYOUT B: STUDIO SPLIT (58% Crisp Architectural Matte + 42% Unobstructed Photo/Video) ---
  if (design.layout === 'split-feature') {
    return (
      <div
        className={`relative w-full h-full overflow-hidden flex ${animClass}`}
        style={{ containerType: 'size', backgroundColor: design.bgColor, color: design.textColor }}
      >
        {/* Left 58% Editorial Typography Column — Razor Sharp Contrast */}
        <div
          className="relative z-10 h-full flex flex-col justify-between"
          style={{
            width: '58%',
            padding: '7.5cqh 5.5cqw 7.5cqh 6.5cqw',
            backgroundColor: design.bgColor,
          }}
        >
          <div className="flex items-center" style={{ gap: '1.4cqw', minHeight: '4cqh' }}>
            {design.showLogo && (
              <img
                src="/brand/new-life-logo.png"
                alt=""
                className="rounded-full object-cover shrink-0"
                style={{ width: '5.5cqh', height: '5.5cqh' }}
              />
            )}
            {kicker && (
              <span
                className="font-bold uppercase"
                style={{
                  color: design.accentColor,
                  fontSize: '2.35cqh',
                  letterSpacing: '0.2em',
                }}
              >
                {kicker}
              </span>
            )}
          </div>

          <div className="my-auto" style={{ paddingRight: '1.5cqw' }}>
            <h1
              className="font-bold leading-[1.0]"
              style={{
                fontFamily: fontCss,
                fontSize: `${Math.min(11.4, (design.titleSize / 10.8) * 0.88).toFixed(2)}cqh`,
                textTransform: design.uppercaseTitle ? 'uppercase' : 'none',
                letterSpacing: '-0.025em',
                color: design.textColor,
              }}
            >
              {headline}
            </h1>
            {design.showAccentRule && (
              <div
                style={{
                  backgroundColor: design.accentColor,
                  width: '6.5cqw',
                  height: '0.55cqh',
                  marginTop: '3.2cqh',
                  marginBottom: '3.2cqh',
                }}
              />
            )}
            {body && (
              <p
                className="leading-[1.42]"
                style={{
                  fontSize: bodyCqh,
                  color: design.textColor,
                  opacity: 0.85,
                  marginTop: design.showAccentRule ? 0 : '2.8cqh',
                }}
              >
                {body}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center" style={{ gap: '2.2cqw', minHeight: '3.6cqh' }}>
            {metaItems.map((m, idx) => (
              <div
                key={idx}
                className="font-semibold uppercase flex items-center"
                style={{
                  fontSize: '2.45cqh',
                  letterSpacing: '0.1em',
                  color: idx === 0 ? design.accentColor : design.textColor,
                  opacity: idx === 0 ? 1 : 0.72,
                  gap: '2.2cqw',
                }}
              >
                {idx > 0 && <span style={{ opacity: 0.35 }}>/</span>}
                <span>{m}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Crisp Architectural Seam */}
        <div style={{ width: '0.35cqw', backgroundColor: design.accentColor }} className="h-full shrink-0" />

        {/* Right 42% Unobstructed Visual Showcase */}
        <div className="relative flex-1 h-full overflow-hidden">
          {hasBg ? (
            <>
              {renderMediaBackdrop()}
              {scrimAlpha > 0 && (
                <div
                  className="absolute inset-0"
                  style={{ backgroundColor: hexToRgba(design.bgColor, Math.min(45, design.scrimOpacity * 0.55)) }}
                />
              )}
            </>
          ) : (
            <div
              className="w-full h-full relative flex items-center justify-center"
              style={{
                background: `linear-gradient(155deg, ${hexToRgba(design.accentColor, 26)} 0%, ${design.bgColor} 78%)`,
              }}
            >
              <div
                className="font-bold select-none"
                style={{
                  fontFamily: fontCss,
                  fontSize: '32cqh',
                  lineHeight: 0.85,
                  color: design.accentColor,
                  opacity: 0.14,
                  letterSpacing: '-0.05em',
                }}
              >
                NL
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- LAYOUT C: STAGE IMPACT (Bold High-Contrast LED Wall Typography) ---
  if (design.layout === 'bold-impact') {
    return (
      <div
        className={`relative w-full h-full overflow-hidden ${animClass}`}
        style={{ containerType: 'size', backgroundColor: design.bgColor, color: design.textColor }}
      >
        {renderMediaBackdrop()}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, ${hexToRgba(design.bgColor, Math.max(25, design.scrimOpacity * 0.72))} 0%, ${hexToRgba(design.bgColor, Math.min(94, design.scrimOpacity + 16))} 100%)`,
          }}
        />

        <div
          className="relative z-10 w-full h-full flex flex-col justify-center"
          style={{ padding: '7cqh 7.5cqw' }}
        >
          {design.showLogo && (
            <img
              src="/brand/new-life-logo.png"
              alt=""
              className="rounded-full object-cover absolute"
              style={{ width: '6.2cqh', height: '6.2cqh', top: '6cqh', right: '6.5cqw' }}
            />
          )}

          {kicker && (
            <div className="mb-[2.8cqh]">
              <span
                className="inline-block font-extrabold uppercase"
                style={{
                  backgroundColor: design.accentColor,
                  color: accentInk,
                  fontSize: '2.5cqh',
                  letterSpacing: '0.18em',
                  padding: '1.1cqh 1.8cqw',
                }}
              >
                {kicker}
              </span>
            </div>
          )}

          <h1
            className="font-black leading-[0.94]"
            style={{
              fontFamily: fontCss,
              fontSize: `${Math.min(15.5, (design.titleSize / 10.8) * 1.12).toFixed(2)}cqh`,
              textTransform: design.uppercaseTitle ? 'uppercase' : 'none',
              letterSpacing: '-0.03em',
              color: design.textColor,
              maxWidth: '86cqw',
            }}
          >
            {headline}
          </h1>

          {body && (
            <p
              className="font-medium leading-[1.35]"
              style={{
                fontSize: bodyCqh,
                color: design.textColor,
                opacity: 0.88,
                maxWidth: '68cqw',
                marginTop: '3.2cqh',
              }}
            >
              {body}
            </p>
          )}

          {metaItems.length > 0 && (
            <div
              className="flex flex-wrap items-center font-bold uppercase"
              style={{
                marginTop: '4.4cqh',
                gap: '2.4cqw',
                fontSize: '2.7cqh',
                letterSpacing: '0.12em',
                color: design.accentColor,
              }}
            >
              {metaItems.map((m, idx) => (
                <span key={idx} className="flex items-center" style={{ gap: '2.4cqw' }}>
                  {idx > 0 && <span style={{ color: design.textColor, opacity: 0.35 }}>•</span>}
                  <span>{m}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- LAYOUT D: CINEMA CENTER (Unboxed Full-Frame Editorial Center — Zero Card Box, Zero Frame) ---
  if (design.layout === 'cinema-center') {
    return (
      <div
        className={`relative w-full h-full overflow-hidden ${animClass}`}
        style={{ containerType: 'size', backgroundColor: design.bgColor, color: design.textColor }}
      >
        {renderMediaBackdrop()}
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${hexToRgba(design.bgColor, Math.min(92, design.scrimOpacity + 8))} 0%, ${hexToRgba(design.bgColor, Math.min(96, design.scrimOpacity + 22))} 100%)`,
          }}
        />

        <div
          className="relative z-10 w-full h-full flex flex-col items-center justify-center text-center"
          style={{ padding: '7cqh 8cqw' }}
        >
          {design.showLogo && (
            <img
              src="/brand/new-life-logo.png"
              alt=""
              className="rounded-full object-cover"
              style={{ width: '8.5cqh', height: '8.5cqh', marginBottom: '3.2cqh' }}
            />
          )}

          {kicker && (
            <div
              className="font-semibold uppercase"
              style={{
                color: design.accentColor,
                fontSize: '2.5cqh',
                letterSpacing: '0.28em',
                marginBottom: '2.4cqh',
              }}
            >
              {kicker}
            </div>
          )}

          <h1
            className="font-bold leading-[1.0]"
            style={{
              fontFamily: fontCss,
              fontSize: titleCqh,
              textTransform: design.uppercaseTitle ? 'uppercase' : 'none',
              letterSpacing: design.font === 'serif' ? '-0.01em' : '-0.025em',
              color: design.textColor,
              maxWidth: '84cqw',
              textShadow: isLightHex(design.bgColor) ? undefined : '0 0.8cqh 3cqh rgba(0,0,0,0.45)',
            }}
          >
            {headline}
          </h1>

          {design.showAccentRule && (
            <div
              style={{
                backgroundColor: design.accentColor,
                width: '7cqw',
                height: '0.35cqh',
                marginTop: '3.6cqh',
                marginBottom: '3.4cqh',
              }}
            />
          )}

          {body && (
            <p
              className="leading-[1.42]"
              style={{
                fontFamily: design.font === 'serif' ? fontCss : undefined,
                fontStyle: design.font === 'serif' ? 'italic' : 'normal',
                fontSize: bodyCqh,
                color: design.textColor,
                opacity: 0.88,
                maxWidth: '68cqw',
                marginTop: design.showAccentRule ? 0 : '2.8cqh',
              }}
            >
              {body}
            </p>
          )}

          {metaItems.length > 0 && (
            <div
              className="flex flex-wrap items-center justify-center font-medium uppercase"
              style={{
                marginTop: '4.2cqh',
                gap: '2.2cqw',
                fontSize: '2.6cqh',
                letterSpacing: '0.16em',
                color: design.accentColor,
              }}
            >
              {metaItems.map((m, idx) => (
                <span key={idx} className="flex items-center" style={{ gap: '2.2cqw' }}>
                  {idx > 0 && <span style={{ color: design.textColor, opacity: 0.35 }}>|</span>}
                  <span>{m}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- LAYOUT E: EDITORIAL LEFT (Default Broadcast Standard — Asymmetric Left Anchor) ---
  return (
    <div
      className={`relative w-full h-full overflow-hidden ${animClass}`}
      style={{ containerType: 'size', backgroundColor: design.bgColor, color: design.textColor }}
    >
      {renderMediaBackdrop()}
      {/* Smooth directional scrim: rich contrast behind left typography while right side breathes */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(95deg, ${hexToRgba(design.bgColor, Math.min(96, design.scrimOpacity + 26))} 0%, ${hexToRgba(design.bgColor, Math.min(90, design.scrimOpacity + 8))} 54%, ${hexToRgba(design.bgColor, Math.max(12, design.scrimOpacity * 0.45))} 100%)`,
        }}
      />

      <div
        className="relative z-10 w-full h-full flex flex-col justify-center"
        style={{ padding: '7cqh 7.5cqw' }}
      >
        {design.showLogo && (
          <img
            src="/brand/new-life-logo.png"
            alt=""
            className="rounded-full object-cover absolute"
            style={{ width: '6.2cqh', height: '6.2cqh', top: '6cqh', left: '7.5cqw' }}
          />
        )}

        <div style={{ maxWidth: '72cqw' }}>
          {kicker && (
            <div className="flex items-center" style={{ gap: '1.4cqw', marginBottom: '2.4cqh' }}>
              {design.showAccentRule && (
                <span
                  style={{
                    backgroundColor: design.accentColor,
                    width: '3.6cqw',
                    height: '0.35cqh',
                    display: 'inline-block',
                  }}
                />
              )}
              <span
                className="font-semibold uppercase"
                style={{
                  color: design.accentColor,
                  fontSize: '2.45cqh',
                  letterSpacing: '0.22em',
                }}
              >
                {kicker}
              </span>
            </div>
          )}

          <h1
            className="font-bold leading-[1.0]"
            style={{
              fontFamily: fontCss,
              fontSize: titleCqh,
              textTransform: design.uppercaseTitle ? 'uppercase' : 'none',
              letterSpacing: '-0.025em',
              color: design.textColor,
            }}
          >
            {headline}
          </h1>

          {body && (
            <p
              className="leading-[1.42]"
              style={{
                fontSize: bodyCqh,
                color: design.textColor,
                opacity: 0.86,
                maxWidth: '58cqw',
                marginTop: '3.2cqh',
              }}
            >
              {body}
            </p>
          )}

          {metaItems.length > 0 && (
            <div
              className="flex flex-wrap items-center font-semibold uppercase"
              style={{
                marginTop: '4.4cqh',
                gap: '2.2cqw',
                fontSize: '2.55cqh',
                letterSpacing: '0.12em',
                color: design.accentColor,
              }}
            >
              {metaItems.map((m, idx) => (
                <span key={idx} className="flex items-center" style={{ gap: '2.2cqw' }}>
                  {idx > 0 && <span style={{ color: design.textColor, opacity: 0.35 }}>/</span>}
                  <span>{m}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
