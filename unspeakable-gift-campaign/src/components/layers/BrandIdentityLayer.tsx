import React from 'react';
import { ASSETS, CAMPAIGN_COPY, CANVAS, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export interface BrandIdentityLayerProps {
  progress?: number;
}

/**
 * Layer 4 — Official Church Logo & Organization Identity
 * Preserves the exact supplied New Life Church circular logo without altering
 * its original design, colors, or proportions. Paired with a restrained
 * New Life green architectural accent and clean tracked uppercase sans-serif.
 */
export const BrandIdentityLayer: React.FC<BrandIdentityLayerProps> = ({
  progress = 1,
}) => {
  const translateY = (1 - progress) * 10;

  return (
    <header
      className="poster-layer"
      data-layer="brand-identity"
      style={{
        opacity: progress,
        transform: `translate3d(0, ${translateY}px, 0)`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: CANVAS.editorialLeft,
          top: 64,
          display: 'flex',
          alignItems: 'center',
          gap: 18,
        }}
      >
        {/* Official untouched New Life Church logo */}
        <img
          src={ASSETS.logo}
          alt="New Life Church of Jesus Christ Official Logo"
          style={{
            width: 60,
            height: 60,
            objectFit: 'contain',
            flexShrink: 0,
            filter: 'drop-shadow(0 4px 14px rgba(0, 0, 0, 0.45))',
          }}
        />

        {/* Restrained official New Life green vertical accent hairline */}
        <span
          aria-hidden="true"
          style={{
            width: 2,
            height: 32,
            backgroundColor: COLORS.newLifeGreen,
            opacity: 0.88,
            flexShrink: 0,
          }}
        />

        {/* Organization Name */}
        <div
          style={{
            fontFamily: TYPOGRAPHY.sans,
            fontSize: 19,
            fontWeight: 600,
            letterSpacing: '0.22em',
            lineHeight: 1.25,
            color: COLORS.warmIvory,
            textTransform: 'uppercase',
            textShadow: '0 2px 14px rgba(0, 0, 0, 0.65)',
          }}
        >
          {CAMPAIGN_COPY.organizationFull}
        </div>
      </div>
    </header>
  );
};
