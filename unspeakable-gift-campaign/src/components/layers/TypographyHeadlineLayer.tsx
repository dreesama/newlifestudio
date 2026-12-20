import React from 'react';
import { CAMPAIGN_COPY, CANVAS, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export interface TypographyHeadlineLayerProps {
  eventHeaderProgress?: number;
  prefixProgress?: number;
  line1Progress?: number;
  line2Progress?: number;
  hairlineProgress?: number;
  taglineProgress?: number;
}

/**
 * Layer 5 — Primary Editorial Typography
 * Features the event eyebrow, the monumental editorial serif hero title
 * ("THE UNSPEAKABLE GIFT"), and the official celebratory tagline.
 * Designed specifically for asymmetrical 16:9 widescreen television legibility.
 */
export const TypographyHeadlineLayer: React.FC<TypographyHeadlineLayerProps> = ({
  eventHeaderProgress = 1,
  prefixProgress = 1,
  line1Progress = 1,
  line2Progress = 1,
  hairlineProgress = 1,
  taglineProgress = 1,
}) => {
  return (
    <section
      className="poster-layer"
      data-layer="typography-headline"
      aria-label="Theme Title and Tagline"
    >
      {/* Event Title Eyebrow */}
      <div
        style={{
          position: 'absolute',
          left: CANVAS.editorialLeft,
          top: 186,
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          opacity: eventHeaderProgress,
          transform: `translate3d(0, ${(1 - eventHeaderProgress) * 12}px, 0)`,
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 36,
            height: 2,
            backgroundColor: COLORS.newLifeGreen,
            opacity: 0.9,
          }}
        />
        <span
          style={{
            fontFamily: TYPOGRAPHY.sans,
            fontSize: 20,
            fontWeight: 600,
            letterSpacing: '0.28em',
            color: COLORS.softGold,
            textTransform: 'uppercase',
            textShadow: '0 2px 14px rgba(0, 0, 0, 0.72)',
          }}
        >
          {CAMPAIGN_COPY.eventTitle}
        </span>
      </div>

      {/* Monumental Editorial Serif Theme Title: THE UNSPEAKABLE GIFT */}
      <h1
        style={{
          position: 'absolute',
          left: CANVAS.editorialLeft - 3,
          top: 236,
          margin: 0,
          fontWeight: 600,
          textShadow: '0 6px 38px rgba(0, 0, 0, 0.64)',
        }}
      >
        <span
          style={{
            display: 'block',
            fontFamily: TYPOGRAPHY.editorialSerif,
            fontSize: 40,
            fontWeight: 500,
            letterSpacing: '0.44em',
            lineHeight: 1.0,
            color: COLORS.softGold,
            marginLeft: 4,
            marginBottom: 10,
            opacity: prefixProgress,
            transform: `translate3d(0, ${(1 - prefixProgress) * 14}px, 0)`,
          }}
        >
          {CAMPAIGN_COPY.themePrefix}
        </span>

        <span
          style={{
            display: 'block',
            fontFamily: TYPOGRAPHY.editorialSerif,
            fontSize: 122,
            fontWeight: 600,
            letterSpacing: '0.014em',
            lineHeight: 0.91,
            color: COLORS.warmIvory,
            opacity: line1Progress,
            transform: `translate3d(0, ${(1 - line1Progress) * 18}px, 0)`,
          }}
        >
          {CAMPAIGN_COPY.themeMainLine1}
        </span>

        <span
          style={{
            display: 'block',
            fontFamily: TYPOGRAPHY.editorialSerif,
            fontSize: 122,
            fontWeight: 600,
            letterSpacing: '0.055em',
            lineHeight: 0.93,
            color: COLORS.warmIvory,
            opacity: line2Progress,
            transform: `translate3d(0, ${(1 - line2Progress) * 18}px, 0)`,
          }}
        >
          {CAMPAIGN_COPY.themeMainLine2}
        </span>
      </h1>

      {/* Fine Editorial Antique Gold Rule */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: CANVAS.editorialLeft,
          top: 538,
          width: 92,
          height: 1.5,
          backgroundColor: COLORS.antiqueGold,
          opacity: 0.82 * hairlineProgress,
          transform: `scaleX(${hairlineProgress})`,
          transformOrigin: 'left center',
        }}
      />

      {/* Official Theme Tagline — two balanced upright editorial serif lines */}
      <p
        style={{
          position: 'absolute',
          left: CANVAS.editorialLeft,
          top: 560,
          maxWidth: 740,
          fontFamily: TYPOGRAPHY.editorialSerif,
          fontStyle: 'normal',
          fontSize: 29,
          fontWeight: 500,
          lineHeight: 1.38,
          letterSpacing: '0.01em',
          color: COLORS.softIvory,
          opacity: taglineProgress,
          transform: `translate3d(0, ${(1 - taglineProgress) * 12}px, 0)`,
          textShadow: '0 3px 22px rgba(0, 0, 0, 0.82)',
        }}
      >
        <span style={{ display: 'block', whiteSpace: 'nowrap' }}>
          {CAMPAIGN_COPY.taglineLine1}
        </span>
        <span style={{ display: 'block', whiteSpace: 'nowrap' }}>
          {CAMPAIGN_COPY.taglineLine2}
        </span>
      </p>
    </section>
  );
};
