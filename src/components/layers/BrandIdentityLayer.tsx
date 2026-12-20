import React from 'react';
import { ASSETS, CAMPAIGN_COPY, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export interface BrandIdentityLayerProps {
  progress?: number;
}

/**
 * Layer 9 — Unified Centered Official New Life Church Logo & Organization Header
 *
 * Places the untouched official circular New Life emblem (78×78 px) inline beside
 * "NEW LIFE CHURCH OF JESUS CHRIST" as one symmetrical, balanced institutional lockup
 * cleanly centered at the top inside the 5% TV overscan safe margin (y ≥ 54).
 */
export const BrandIdentityLayer: React.FC<BrandIdentityLayerProps> = ({
  progress = 1,
}) => {
  const p = Math.max(0, Math.min(1, progress));

  return (
    <div className="poster-layer" data-layer="brand-identity">
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 66,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 22,
          opacity: p,
          transform: `translate3d(0, ${(1 - p) * 14}px, 0)`,
        }}
      >
        {/* Official untouched circular New Life Church emblem */}
        <img
          src={ASSETS.logo}
          alt="New Life Church of Jesus Christ official emblem"
          width={78}
          height={78}
          style={{
            width: 78,
            height: 78,
            objectFit: 'contain',
            display: 'block',
            flexShrink: 0,
          }}
        />

        {/* Crisp white organization title with sleek deep-emerald rim separation */}
        <svg
          width={920}
          height={64}
          viewBox="0 0 920 64"
          style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}
          role="img"
          aria-label={CAMPAIGN_COPY.organizationFull}
        >
          <defs>
            <filter id="orgHeaderShadow" x="-6%" y="-30%" width="112%" height="175%">
              <feDropShadow
                dx="0"
                dy="3"
                stdDeviation="5"
                floodColor="#0E3317"
                floodOpacity="0.48"
              />
            </filter>
          </defs>
          <text
            x="0"
            y="45"
            textAnchor="start"
            fontFamily={TYPOGRAPHY.sans}
            fontWeight="800"
            fontSize="36"
            letterSpacing="3.2"
            fill={COLORS.warmWhite}
            stroke={COLORS.emeraldDeep}
            strokeWidth="5.5"
            strokeLinejoin="round"
            paintOrder="stroke fill"
            filter="url(#orgHeaderShadow)"
          >
            {CAMPAIGN_COPY.organizationFull}
          </text>
        </svg>
      </div>
    </div>
  );
};
