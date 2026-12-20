import React from 'react';
import { CAMPAIGN_COPY, CANVAS, COLORS, TYPOGRAPHY } from '../../tokens/designTokens';

export interface ScriptureReferenceLayerProps {
  progress?: number;
}

/**
 * Layer 6 — Authoritative Main Scripture Reference
 * 2 Corinthians 9:15 (KJV) — set on two poised, sanctuary-readable italic lines
 * with generous clearance before the illuminated manger focal point.
 */
export const ScriptureReferenceLayer: React.FC<ScriptureReferenceLayerProps> = ({
  progress = 1,
}) => {
  const translateY = (1 - progress) * 12;

  return (
    <blockquote
      className="poster-layer"
      data-layer="scripture-reference"
      style={{
        margin: 0,
        opacity: progress,
        transform: `translate3d(0, ${translateY}px, 0)`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: CANVAS.editorialLeft,
          top: 686,
          paddingLeft: 24,
          borderLeft: '2px solid rgba(207, 175, 120, 0.62)',
          maxWidth: 530,
        }}
      >
        <p
          style={{
            fontFamily: TYPOGRAPHY.editorialSerif,
            fontStyle: 'italic',
            fontSize: 40,
            fontWeight: 600,
            lineHeight: 1.18,
            letterSpacing: '0.006em',
            color: COLORS.warmIvory,
            textShadow: '0 3px 24px rgba(0, 0, 0, 0.88)',
          }}
        >
          “Thanks be unto God
          <br />
          for his unspeakable gift.”
        </p>

        <cite
          style={{
            display: 'block',
            marginTop: 14,
            fontFamily: TYPOGRAPHY.sans,
            fontStyle: 'normal',
            fontSize: 19,
            fontWeight: 600,
            letterSpacing: '0.24em',
            color: COLORS.softGold,
            textTransform: 'uppercase',
            textShadow: '0 2px 16px rgba(0, 0, 0, 0.88)',
          }}
        >
          {CAMPAIGN_COPY.scriptureRef}
        </cite>
      </div>
    </blockquote>
  );
};
