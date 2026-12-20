import React from 'react';
import { PosterLayoutMode, LandscapeSceneMode } from './BackgroundLandscapeLayer';

export interface AtmosphericDepthLayerProps {
  layout?: PosterLayoutMode;
  scene?: LandscapeSceneMode;
  opacity?: number;
  driftX?: number;
}

/**
 * Layer 2 — Warm Radiant Sky Enrichment & Deep Royal Burgundy-Velvet Grounding
 * Harmonizes the golden sunrise sky with the Imperial Burgundy & 24K Gold title palette.
 */
export const AtmosphericDepthLayer: React.FC<AtmosphericDepthLayerProps> = ({
  layout = 'radiant',
  scene = 'sunrise',
  opacity = 1,
  driftX = 0,
}) => {
  const bottomDepth = layout === 'editorial' ? 0.96 : 0.93;

  return (
    <div className="poster-layer" style={{ opacity }} data-layer="atmospheric-depth">
      {/* Rich golden-amber upper framing warmth */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            scene === 'forest'
              ? 'radial-gradient(ellipse 84% 52% at 52% 16%, rgba(255, 224, 130, 0.36) 0%, rgba(224, 142, 30, 0.22) 55%, rgba(28, 12, 16, 0) 85%)'
              : 'radial-gradient(ellipse 96% 52% at 0% 0%, rgba(218, 132, 22, 0.36) 0%, rgba(218, 132, 22, 0) 58%), radial-gradient(ellipse 96% 52% at 100% 0%, rgba(218, 132, 22, 0.32) 0%, rgba(218, 132, 22, 0) 56%)',
        }}
      />

      {/* Deep royal burgundy-velvet shadow rising gracefully across the lower half */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(180deg,
            rgba(26, 9, 14, 0.0) 0%,
            rgba(26, 9, 14, 0.0) 41%,
            rgba(34, 12, 18, 0.30) 50%,
            rgba(30, 10, 16, 0.68) 61%,
            rgba(24, 8, 13, 0.86) 75%,
            rgba(18, 6, 10, ${bottomDepth}) 100%
          )`,
        }}
      />

      {/* Subtle warm ruby-velvet focal depth pocket behind Theme, Scripture & Date/Venue */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 78% 46% at 50% 76%, rgba(22, 6, 11, 0.56) 0%, rgba(22, 6, 11, 0) 76%)',
        }}
      />

      {/* Living sunlit valley mist drifting smoothly in seamless loop */}
      <div
        style={{
          position: 'absolute',
          left: -140,
          right: -140,
          top: 310,
          height: 340,
          transform: `translate3d(${driftX}px, 0, 0)`,
          background:
            'radial-gradient(ellipse 54% 50% at 50% 50%, rgba(255, 234, 172, 0.17) 0%, rgba(255, 218, 125, 0) 72%)',
        }}
      />
    </div>
  );
};
