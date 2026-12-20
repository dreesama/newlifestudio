import React from 'react';
import { CAMPAIGN_COPY, CANVAS, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export interface EventInfoLayerProps {
  progress?: number;
  hairlineProgress?: number;
}

/**
 * Layer 7 — Event Date Anchor
 * Displays the exact authoritative date (SUNDAY, DECEMBER 20, 2026) with
 * high sanctuary-distance readability. Intentionally omits venue & service time.
 */
export const EventInfoLayer: React.FC<EventInfoLayerProps> = ({
  progress = 1,
  hairlineProgress = 1,
}) => {
  const translateY = (1 - progress) * 10;

  return (
    <footer
      className="poster-layer"
      data-layer="event-information"
      style={{
        opacity: progress,
        transform: `translate3d(0, ${translateY}px, 0)`,
      }}
    >
      {/* Architectural Hairline Accent: Restrained New Life Green -> Antique Gold */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: CANVAS.editorialLeft,
          top: 904,
          width: 520,
          height: 2,
          display: 'flex',
          alignItems: 'center',
          transform: `scaleX(${hairlineProgress})`,
          transformOrigin: 'left center',
        }}
      >
        <span
          style={{
            width: 48,
            height: 2,
            backgroundColor: COLORS.newLifeGreen,
            opacity: 0.9,
            flexShrink: 0,
          }}
        />
        <span
          style={{
            flex: 1,
            height: 1,
            background:
              'linear-gradient(90deg, rgba(207, 175, 120, 0.65) 0%, rgba(207, 175, 120, 0.24) 75%, rgba(207, 175, 120, 0.0) 100%)',
          }}
        />
      </div>

      {/* Authoritative Event Date */}
      <div
        style={{
          position: 'absolute',
          left: CANVAS.editorialLeft,
          top: 932,
          fontFamily: TYPOGRAPHY.sans,
          fontSize: 28,
          fontWeight: 600,
          letterSpacing: '0.20em',
          lineHeight: 1.2,
          color: COLORS.warmIvory,
          textTransform: 'uppercase',
          textShadow: '0 3px 20px rgba(0, 0, 0, 0.88)',
        }}
      >
        {CAMPAIGN_COPY.eventDate}
      </div>
    </footer>
  );
};
