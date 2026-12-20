import React from 'react';
import type { ProgramBackdropStyle } from '../../shared/types';

export const DEFAULT_PROGRAM_BACKDROP: ProgramBackdropStyle = {
  type: 'live-matte',
  baseColor: '#0d0b09',
  accentColor: '#CFAF78',
  mediaUrl: '/media/files/thanksgiving-sunrise.jpg',
  mediaOpacity: 42,
  mediaBlur: 8,
  motif: 'silk-waves',
  motifOpacity: 24,
  accentBorders: true,
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#CFAF78').replace('#', '').trim();
  const a = Math.max(0, Math.min(1, alpha));
  if (clean.length !== 6) return `rgba(207, 175, 120, ${a})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

const isVideoUrl = (url?: string | null) => Boolean(url && /\.(mp4|webm|mov)(\?.*)?$/i.test(url));

/**
 * Editable Studio Backdrop & Event Motif Layer behind Split / Side-by-Side / Dual-Cam layouts.
 */
export const ProgramBackdropLayer: React.FC<{
  style?: Partial<ProgramBackdropStyle>;
  previewMode?: boolean;
}> = ({ style, previewMode = false }) => {
  const cfg: ProgramBackdropStyle = { ...DEFAULT_PROGRAM_BACKDROP, ...(style || {}) };
  const mediaOp = Math.max(0, Math.min(1, cfg.mediaOpacity / 100));
  const motifOp = Math.max(0, Math.min(1, cfg.motifOpacity / 100));
  const blurCss = cfg.mediaBlur > 0 ? `blur(${cfg.mediaBlur}px)` : undefined;

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none"
      style={{ backgroundColor: cfg.baseColor || '#0d0b09' }}
    >
      {/* 1. Live Velvet Matte Drift */}
      {cfg.type === 'live-matte' && (
        <div
          className="absolute inset-0 overflow-hidden transition-opacity duration-700"
          style={{ opacity: Math.max(0.2, mediaOp) }}
        >
          <div
            className={`absolute -inset-[22%] ${previewMode ? '' : 'anim-live-matte-a'}`}
            style={{
              background: `radial-gradient(ellipse 58% 50% at 24% 32%, ${hexToRgba(cfg.accentColor, 0.28)} 0%, ${hexToRgba(cfg.accentColor, 0.08)} 46%, transparent 74%)`,
            }}
          />
          <div
            className={`absolute -inset-[22%] ${previewMode ? '' : 'anim-live-matte-b'}`}
            style={{
              background: `radial-gradient(ellipse 54% 48% at 78% 74%, ${hexToRgba(cfg.accentColor, 0.22)} 0%, rgba(255,255,255,0.05) 42%, transparent 74%)`,
            }}
          />
          <div className="absolute inset-0 film-grain-overlay opacity-25" />
        </div>
      )}

      {/* 2. Custom Photo / Church Banner / Looping Video */}
      {cfg.type === 'media' && cfg.mediaUrl && mediaOp > 0 && (
        <div className="absolute inset-0 overflow-hidden">
          {isVideoUrl(cfg.mediaUrl) ? (
            <video
              key={cfg.mediaUrl}
              src={cfg.mediaUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover transition-opacity duration-700"
              style={{
                opacity: mediaOp,
                filter: blurCss,
                transform: cfg.mediaBlur > 0 ? 'scale(1.06)' : undefined,
              }}
            />
          ) : (
            <img
              key={cfg.mediaUrl}
              src={cfg.mediaUrl}
              alt=""
              className={`w-full h-full object-cover transition-opacity duration-700 ${
                previewMode ? '' : 'anim-banner-drift'
              }`}
              style={{
                opacity: mediaOp,
                filter: blurCss,
                transform: previewMode && cfg.mediaBlur > 0 ? 'scale(1.06)' : undefined,
              }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at 50% 50%, ${hexToRgba(cfg.baseColor, 0.28)} 0%, ${hexToRgba(cfg.baseColor, 0.78)} 100%)`,
            }}
          />
        </div>
      )}

      {/* 3. Tasteful Architectural Event Motif Overlay */}
      {cfg.motif !== 'none' && motifOp > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{ opacity: motifOp }}
        >
          {cfg.motif === 'silk-waves' && (
            <svg viewBox="0 0 1920 1080" preserveAspectRatio="none" className="w-full h-full">
              <path
                d="M-60,820 C360,640 720,980 1240,760 C1560,625 1780,720 1980,640"
                fill="none"
                stroke={cfg.accentColor}
                strokeWidth="2.5"
                strokeOpacity="0.55"
              />
              <path
                d="M-60,880 C410,700 760,1040 1290,820 C1600,690 1810,770 1980,700"
                fill="none"
                stroke={cfg.accentColor}
                strokeWidth="1.5"
                strokeOpacity="0.35"
              />
              <path
                d="M-60,210 C420,90 880,320 1380,150 C1660,55 1820,140 1980,95"
                fill="none"
                stroke={cfg.accentColor}
                strokeWidth="2"
                strokeOpacity="0.42"
              />
              <path
                d="M-60,260 C460,145 920,365 1420,200 C1690,110 1840,190 1980,145"
                fill="none"
                stroke={cfg.accentColor}
                strokeWidth="1.2"
                strokeOpacity="0.25"
              />
            </svg>
          )}

          {cfg.motif === 'horizon-rays' && (
            <svg viewBox="0 0 1920 1080" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <linearGradient id="nlRayGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={cfg.accentColor} stopOpacity="0.55" />
                  <stop offset="100%" stopColor={cfg.accentColor} stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon points="960,-80 420,1080 620,1080" fill="url(#nlRayGrad)" opacity="0.35" />
              <polygon points="960,-80 860,1080 1060,1080" fill="url(#nlRayGrad)" opacity="0.45" />
              <polygon points="960,-80 1300,1080 1500,1080" fill="url(#nlRayGrad)" opacity="0.35" />
              <polygon points="960,-80 80,1080 260,1080" fill="url(#nlRayGrad)" opacity="0.22" />
              <polygon points="960,-80 1660,1080 1840,1080" fill="url(#nlRayGrad)" opacity="0.22" />
            </svg>
          )}

          {cfg.motif === 'studio-grid' && (
            <svg viewBox="0 0 1920 1080" preserveAspectRatio="none" className="w-full h-full">
              <defs>
                <pattern id="nlGrid" width="80" height="80" patternUnits="userSpaceOnUse">
                  <path
                    d="M 80 0 L 0 0 0 80"
                    fill="none"
                    stroke={cfg.accentColor}
                    strokeWidth="1"
                    strokeOpacity="0.32"
                  />
                </pattern>
              </defs>
              <rect width="1920" height="1080" fill="url(#nlGrid)" />
            </svg>
          )}

          {cfg.motif === 'starlight' && (
            <svg viewBox="0 0 1920 1080" preserveAspectRatio="none" className="w-full h-full">
              {[
                [140, 120, 6], [380, 240, 3], [620, 90, 4], [880, 160, 5], [1240, 110, 4],
                [1540, 210, 7], [1780, 130, 3], [210, 520, 4], [1710, 480, 5], [120, 890, 6],
                [460, 950, 4], [820, 920, 3], [1160, 960, 5], [1480, 890, 4], [1810, 940, 6],
                [990, 80, 3], [1390, 760, 3], [280, 780, 4],
              ].map(([cx, cy, r], i) => (
                <circle key={i} cx={cx} cy={cy} r={r} fill={cfg.accentColor} opacity={i % 2 === 0 ? 0.65 : 0.35} />
              ))}
            </svg>
          )}
        </div>
      )}
    </div>
  );
};
