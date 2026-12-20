import React from 'react';
import type { RenderQuality, TransitionType } from '../../shared/types';

interface ThreeStingerOverlayProps {
  active: boolean;
  type: TransitionType;
  title: string;
  subtitle: string;
  eyebrow?: string;
  artworkUrl?: string | null;
  accentColor?: string;
  durationMs?: number;
  quality?: RenderQuality;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(207, 175, 120, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Silky Cinema Church Broadcast Stingers — Monumental 1920×1080 TV & Livestream Scale.
 * Uses container-relative `cqh`/`cqw` broadcast typography so the church crest, eyebrow,
 * headline (~156px on 1080p), and subtitle fill sanctuary TVs & OBS livestreams boldly.
 */
export const ThreeStingerOverlay: React.FC<ThreeStingerOverlayProps> = ({
  active,
  type,
  title,
  subtitle,
  eyebrow = '',
  artworkUrl = null,
  accentColor = '#CFAF78',
  durationMs = 4200,
}) => {
  if (!active || type === 'none') return null;

  const silkEase = 'cubic-bezier(0.37, 0, 0.63, 1)';
  const softEase = 'cubic-bezier(0.25, 0.1, 0.25, 1)';
  const accentSoft = hexToRgba(accentColor, 0.18);
  const accentWhisper = hexToRgba(accentColor, 0.42);

  // Dynamically fit super-long titles while keeping standard titles huge (~156px on 1080p!)
  const titleLen = (title || '').trim().length;
  const mainTitleCqh = titleLen > 34 ? '10.2cqh' : titleLen > 22 ? '12.4cqh' : '14.8cqh';
  const leftTitleCqh = titleLen > 34 ? '9.8cqh' : titleLen > 22 ? '11.8cqh' : '13.8cqh';

  // 1. Clean Fade / Smooth Velvet Dissolve
  if (type === 'fade' || type === 'dissolve') {
    return (
      <div
        className="absolute inset-0 z-50 pointer-events-none"
        style={{
          background:
            type === 'dissolve'
              ? `radial-gradient(ellipse at 50% 45%, #171512 0%, #0b0a09 75%)`
              : '#000000',
          animation: `stingerCinemaEnvelope ${durationMs}ms ${silkEase} both`,
        }}
      />
    );
  }

  // 2. Sanctuary Letterbox — Gentle cinema curtains embracing & opening smoothly
  if (type === 'split-shutter') {
    return (
      <div
        className="absolute inset-0 z-50 pointer-events-none overflow-hidden"
        style={{ containerType: 'size' }}
      >
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${accentSoft} 0%, rgba(11,10,10,0.96) 62%, #09090b 100%)`,
            animation: `stingerCinemaEnvelope ${durationMs}ms ${silkEase} both`,
          }}
        />
        <div
          className="absolute top-0 inset-x-0 h-[52%]"
          style={{
            background: 'linear-gradient(180deg, #0b0b0d 0%, #0e0d0c 86%, rgba(14,13,12,0) 100%)',
            animation: `stingerLetterboxTop ${durationMs}ms ${silkEase} both`,
          }}
        />
        <div
          className="absolute bottom-0 inset-x-0 h-[52%]"
          style={{
            background: 'linear-gradient(0deg, #0b0b0d 0%, #0e0d0c 86%, rgba(14,13,12,0) 100%)',
            animation: `stingerLetterboxBottom ${durationMs}ms ${silkEase} both`,
          }}
        />
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center"
          style={{ padding: '0 6cqw' }}
        >
          {eyebrow && (
            <div
              className="font-semibold uppercase"
              style={{
                color: accentColor,
                fontSize: '3.7cqh',
                letterSpacing: '0.32em',
                marginBottom: '2.6cqh',
                animation: `stingerSubBreath ${durationMs}ms ${softEase} both`,
              }}
            >
              {eyebrow}
            </div>
          )}
          <div
            className="font-serif-broadcast font-semibold text-[#FAF7F0] tracking-tight leading-[1.0]"
            style={{
              fontSize: mainTitleCqh,
              maxWidth: '88cqw',
              textWrap: 'balance',
              animation: `stingerTypeBreath ${durationMs}ms ${softEase} both`,
            }}
          >
            {title}
          </div>
          <div
            style={{
              width: '28cqw',
              height: '0.3cqh',
              margin: '4cqh 0',
              background: `linear-gradient(90deg, transparent 0%, ${accentColor} 50%, transparent 100%)`,
              animation: `stingerHairlineDraw ${durationMs}ms ${silkEase} both`,
            }}
          />
          {subtitle && (
            <div
              className="uppercase text-zinc-200 font-normal"
              style={{
                fontSize: '4.1cqh',
                letterSpacing: '0.24em',
                maxWidth: '82cqw',
                animation: `stingerSubBreath ${durationMs}ms ${softEase} both`,
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3. Cinema Chapter Plate — Documentary Slow Dissolve & Monumental Editorial Pillar
  if (type === 'chapter-matte') {
    return (
      <div
        className="absolute inset-0 z-50 pointer-events-none overflow-hidden bg-[#0b0a09]"
        style={{
          containerType: 'size',
          animation: `stingerCinemaEnvelope ${durationMs}ms ${silkEase} both`,
        }}
      >
        {artworkUrl ? (
          <img
            src={artworkUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-48"
            style={{ animation: `stingerKenBurns ${durationMs}ms linear both` }}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at 72% 45%, ${accentSoft} 0%, #11100e 52%, #09090a 100%)`,
              animation: `stingerAmbientBreath ${durationMs}ms ${silkEase} both`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090a]/92 via-[#0b0a09]/68 to-[#09090a]/25" />

        <div className="relative z-10 h-full flex items-center" style={{ padding: '0 7.5cqw' }}>
          <div className="flex items-stretch" style={{ gap: '3.2cqw', maxWidth: '85cqw' }}>
            <div
              className="shrink-0 origin-top"
              style={{
                width: '0.32cqw',
                background: `linear-gradient(180deg, transparent 0%, ${accentColor} 16%, ${accentColor} 84%, transparent 100%)`,
                animation: `stingerPillarDraw ${durationMs}ms ${silkEase} both`,
              }}
            />
            <div style={{ padding: '1.4cqh 0' }}>
              {eyebrow && (
                <div
                  className="font-semibold uppercase"
                  style={{
                    color: accentColor,
                    fontSize: '3.6cqh',
                    letterSpacing: '0.3em',
                    marginBottom: '2.2cqh',
                    animation: `stingerSubBreath ${durationMs}ms ${softEase} both`,
                  }}
                >
                  {eyebrow}
                </div>
              )}
              <div
                className="font-serif-broadcast font-semibold text-[#FAF7F0] leading-[1.02] tracking-tight"
                style={{
                  fontSize: leftTitleCqh,
                  textWrap: 'balance',
                  animation: `stingerTypeBreath ${durationMs}ms ${softEase} both`,
                }}
              >
                {title}
              </div>
              {subtitle && (
                <div
                  className="text-zinc-200 font-normal tracking-wide"
                  style={{
                    fontSize: '4.4cqh',
                    marginTop: '3.2cqh',
                    animation: `stingerSubBreath ${durationMs}ms ${softEase} both`,
                  }}
                >
                  {subtitle}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. Mist Horizon Sweep — Soft feathered diagonal silk wash + Large Church Crest
  if (type === 'ribbon-sweep') {
    return (
      <div
        className="absolute inset-0 z-50 pointer-events-none overflow-hidden"
        style={{ containerType: 'size' }}
      >
        <div
          className="absolute -inset-y-12 -left-[35%] w-[170%]"
          style={{
            background: `linear-gradient(90deg, transparent 0%, rgba(12,11,11,0.75) 14%, #0c0b0b 26%, #141210 50%, #0c0b0b 74%, rgba(12,11,11,0.75) 86%, transparent 100%)`,
            animation: `stingerMistSweep ${durationMs}ms ${silkEase} both`,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 50% 52%, ${accentSoft} 0%, transparent 58%)`,
            animation: `stingerAmbientBreath ${durationMs}ms ${silkEase} both`,
          }}
        />
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center"
          style={{ padding: '0 6cqw' }}
        >
          <img
            src="/brand/new-life-logo.png"
            alt="New Life"
            className="rounded-full object-cover"
            style={{
              width: '17.5cqh',
              height: '17.5cqh',
              marginBottom: '3.4cqh',
              border: `2px solid ${accentWhisper}`,
              boxShadow: '0 1.4cqh 4cqh rgba(0,0,0,0.55)',
              animation: `stingerCrestBreath ${durationMs}ms ${softEase} both`,
            }}
          />
          {eyebrow && (
            <div
              className="font-semibold uppercase"
              style={{
                color: accentColor,
                fontSize: '3.6cqh',
                letterSpacing: '0.32em',
                marginBottom: '1.8cqh',
                animation: `stingerSubBreath ${durationMs}ms ${softEase} both`,
              }}
            >
              {eyebrow}
            </div>
          )}
          <div
            className="font-serif-broadcast font-semibold text-[#FAF7F0] leading-[1.0] tracking-tight"
            style={{
              fontSize: mainTitleCqh,
              maxWidth: '88cqw',
              textWrap: 'balance',
              animation: `stingerTypeBreath ${durationMs}ms ${softEase} both`,
            }}
          >
            {title}
          </div>
          {subtitle && (
            <div
              className="uppercase text-zinc-200 font-normal"
              style={{
                fontSize: '4.1cqh',
                letterSpacing: '0.24em',
                marginTop: '3.2cqh',
                maxWidth: '82cqw',
                animation: `stingerSubBreath ${durationMs}ms ${softEase} both`,
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 5. Default: Silk Veil — Feathered Velvet Sweep + Bold Monumental TV Lockup
  return (
    <div
      className="absolute inset-0 z-50 pointer-events-none overflow-hidden"
      style={{ containerType: 'size' }}
    >
      <div
        className="absolute inset-y-0 -left-[30%] w-[160%]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(11,11,13,0.78) 12%, #0c0c0e 24%, #111012 50%, #0c0c0e 76%, rgba(11,11,13,0.78) 88%, transparent 100%)',
          animation: `stingerSilkVeil ${durationMs}ms ${silkEase} both`,
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at 50% 48%, ${accentSoft} 0%, transparent 55%)`,
          animation: `stingerAmbientBreath ${durationMs}ms ${silkEase} both`,
        }}
      />
      <div
        className="absolute inset-0 flex flex-col items-center justify-center text-center"
        style={{ padding: '0 6cqw' }}
      >
        <img
          src="/brand/new-life-logo.png"
          alt="New Life Church"
          className="rounded-full object-cover"
          style={{
            width: '18.5cqh',
            height: '18.5cqh',
            marginBottom: '3.6cqh',
            border: `2px solid ${accentWhisper}`,
            boxShadow: '0 1.4cqh 4cqh rgba(0,0,0,0.55)',
            animation: `stingerCrestBreath ${durationMs}ms ${softEase} both`,
          }}
        />
        {eyebrow && (
          <div
            className="font-semibold uppercase"
            style={{
              color: accentColor,
              fontSize: '3.6cqh',
              letterSpacing: '0.32em',
              marginBottom: '1.8cqh',
              animation: `stingerSubBreath ${durationMs}ms ${softEase} both`,
            }}
          >
            {eyebrow}
          </div>
        )}
        <div
          className="font-serif-broadcast font-semibold text-[#FAF7F0] tracking-tight leading-[1.0]"
          style={{
            fontSize: mainTitleCqh,
            maxWidth: '88cqw',
            textWrap: 'balance',
            animation: `stingerTypeBreath ${durationMs}ms ${softEase} both`,
          }}
        >
          {title}
        </div>
        <div
          style={{
            width: '28cqw',
            height: '0.3cqh',
            margin: '3.8cqh 0',
            background: `linear-gradient(90deg, transparent 0%, ${accentColor} 50%, transparent 100%)`,
            animation: `stingerHairlineDraw ${durationMs}ms ${silkEase} both`,
          }}
        />
        {subtitle && (
          <div
            className="uppercase text-zinc-200 font-normal"
            style={{
              fontSize: '4.1cqh',
              letterSpacing: '0.24em',
              maxWidth: '82cqw',
              animation: `stingerSubBreath ${durationMs}ms ${softEase} both`,
            }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
