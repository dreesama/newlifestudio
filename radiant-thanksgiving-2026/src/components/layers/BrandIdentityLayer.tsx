import React from 'react';
import { ASSETS, CAMPAIGN_COPY, CANVAS, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export interface BrandIdentityLayerProps {
  progress?: number;
}

/**
 * Layer 9 — Unified Royal Crest Brand Lockup Connected Directly to "YEAR-END Thanksgiving"
 *
 * Instead of floating detached in empty sky:
 *   • Official circular New Life emblem (76×76 px) crowns dead-center at y = 62, flanked
 *     by delicate golden-burgundy crest wings & diamond finials.
 *   • "NEW LIFE CHURCH OF JESUS CHRIST PHILIPPINES" sits tightly underneath (y = 178 baseline),
 *     coupling directly onto the top roof of "YEAR-END" (y ≈ 224) as one cohesive monument.
 */
export const BrandIdentityLayer: React.FC<BrandIdentityLayerProps> = ({
  progress = 1,
}) => {
  const p = Math.max(0, Math.min(1, progress));

  return (
    <div className="poster-layer" data-layer="brand-identity">
      {/* Apex Royal Crest Row: Left Golden Wing — Official Circular Logo — Right Golden Wing */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 62,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 20,
          opacity: p,
          transform: `translate3d(0, ${(1 - p) * 12}px, 0)`,
        }}
      >
        {/* Left tapered golden-burgundy crest wing */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 240,
              height: 2,
              background: `linear-gradient(90deg, rgba(120,13,35,0) 0%, rgba(120,13,35,0.65) 48%, ${COLORS.crimsonMid} 85%, ${COLORS.sunlightCream} 100%)`,
              boxShadow: '0 1px 8px rgba(255, 246, 216, 0.55)',
            }}
          />
          <span
            style={{
              width: 7,
              height: 7,
              backgroundColor: COLORS.crimsonBright,
              border: `1.5px solid ${COLORS.sunlightCream}`,
              transform: 'rotate(45deg)',
              boxShadow: '0 1px 6px rgba(36, 4, 10, 0.45)',
            }}
          />
        </div>

        {/* Untouched official circular New Life Church emblem */}
        <img
          src={ASSETS.logo}
          alt="New Life Church of Jesus Christ Philippines official emblem"
          width={76}
          height={76}
          style={{
            width: 76,
            height: 76,
            objectFit: 'contain',
            display: 'block',
            flexShrink: 0,
          }}
        />

        {/* Right tapered golden-burgundy crest wing */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 7,
              height: 7,
              backgroundColor: COLORS.crimsonBright,
              border: `1.5px solid ${COLORS.sunlightCream}`,
              transform: 'rotate(45deg)',
              boxShadow: '0 1px 6px rgba(36, 4, 10, 0.45)',
            }}
          />
          <span
            style={{
              width: 240,
              height: 2,
              background: `linear-gradient(270deg, rgba(120,13,35,0) 0%, rgba(120,13,35,0.65) 48%, ${COLORS.crimsonMid} 85%, ${COLORS.sunlightCream} 100%)`,
              boxShadow: '0 1px 8px rgba(255, 246, 216, 0.55)',
            }}
          />
        </div>
      </div>

      {/* Directly Connected Organization Title resting cleanly atop YEAR-END */}
      <svg
        width={CANVAS.width}
        height={220}
        viewBox={`0 0 ${CANVAS.width} 220`}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          display: 'block',
          overflow: 'visible',
          opacity: p,
          transform: `translate3d(0, ${(1 - p) * 12}px, 0)`,
        }}
        role="img"
        aria-label={CAMPAIGN_COPY.organizationFull}
      >
        <defs>
          <filter id="orgHeaderShadow" x="-6%" y="-30%" width="112%" height="180%">
            <feDropShadow
              dx="0"
              dy="3"
              stdDeviation="5"
              floodColor="#2B040C"
              floodOpacity="0.52"
            />
          </filter>
        </defs>
        <text
          x="960"
          y="184"
          textAnchor="middle"
          fontFamily={TYPOGRAPHY.sans}
          fontWeight="800"
          fontSize="31"
          letterSpacing="2.4"
          fill={COLORS.warmWhite}
          stroke={COLORS.crimsonDeep}
          strokeWidth="5"
          strokeLinejoin="round"
          paintOrder="stroke fill"
          filter="url(#orgHeaderShadow)"
        >
          {CAMPAIGN_COPY.organizationFull}
        </text>
      </svg>
    </div>
  );
};
