import React from 'react';
import { CAMPAIGN_COPY, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export interface EventDetailsLayerProps {
  progress?: number;
}

export const EventDetailsLayer: React.FC<EventDetailsLayerProps> = ({
  progress = 1,
}) => {
  const p = Math.max(0, Math.min(1, progress));

  return (
    <div className="poster-layer" data-layer="event-details">
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 916,
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'center',
          gap: 20,
          opacity: p,
          transform: `translate3d(0, ${(1 - p) * 18}px, 0)`,
        }}
      >
        <span
          style={{
            fontFamily: TYPOGRAPHY.sans,
            fontWeight: 900,
            fontSize: 50,
            lineHeight: 1,
            letterSpacing: '0.04em',
            color: COLORS.warmWhite,
            whiteSpace: 'nowrap',
            textShadow:
              '0 4px 24px rgba(6, 16, 9, 0.96), 0 2px 6px rgba(6, 16, 9, 0.98)',
          }}
        >
          {CAMPAIGN_COPY.eventDate}
        </span>

        <span
          style={{
            fontFamily: TYPOGRAPHY.serifItalic,
            fontStyle: 'italic',
            fontWeight: 700,
            fontSize: 44,
            lineHeight: 1,
            color: COLORS.sunlightGold,
            textShadow: '0 3px 16px rgba(6, 16, 9, 0.96)',
          }}
        >
          {CAMPAIGN_COPY.eventConnector}
        </span>

        <span
          style={{
            fontFamily: TYPOGRAPHY.sans,
            fontWeight: 800,
            fontSize: 48,
            lineHeight: 1,
            letterSpacing: '0.055em',
            color: COLORS.sunlightGold,
            whiteSpace: 'nowrap',
            textShadow:
              '0 4px 22px rgba(6, 16, 9, 0.96), 0 2px 6px rgba(6, 16, 9, 0.98)',
          }}
        >
          {CAMPAIGN_COPY.eventVenue}
        </span>
      </div>
    </div>
  );
};
