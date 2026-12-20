import React from 'react';
import { CampaignFrameMode } from '../../tokens/designTokens';

export interface EnvironmentalDepthLayerProps {
  frameMode?: CampaignFrameMode;
  opacity?: number;
  driftX?: number;
}

/**
 * Layer 2 — Environmental & Chiaroscuro Depth Layer
 * Sculpted, physically believable midnight-brown and muted earthy-forest shadow
 * falloff that protects left-column editorial legibility without artificial
 * hard boxes, cards, or muddy dimming of the illuminated biblical subject.
 */
export const EnvironmentalDepthLayer: React.FC<EnvironmentalDepthLayerProps> = ({
  frameMode = 'poster',
  opacity = 1,
  driftX = 0,
}) => {
  const leftGradient =
    frameMode === 'gratitude'
      ? 'linear-gradient(90deg, rgba(13, 11, 8, 0.90) 0%, rgba(18, 16, 12, 0.78) 28%, rgba(22, 24, 17, 0.44) 50%, rgba(16, 14, 10, 0.08) 72%, rgba(16, 14, 10, 0.0) 100%)'
      : frameMode === 'promised'
      ? 'linear-gradient(90deg, rgba(11, 10, 9, 0.86) 0%, rgba(15, 13, 11, 0.68) 30%, rgba(18, 16, 14, 0.30) 54%, rgba(14, 12, 10, 0.0) 76%)'
      : 'linear-gradient(90deg, rgba(11, 9, 7, 0.84) 0%, rgba(15, 12, 9, 0.68) 26%, rgba(18, 14, 10, 0.34) 44%, rgba(15, 12, 9, 0.06) 60%, rgba(15, 12, 9, 0.0) 74%)';

  return (
    <div
      className="poster-layer"
      data-layer="environmental-depth"
      style={{ opacity }}
    >
      {/* Seamless asymmetrical left negative-space shadow falloff */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: leftGradient,
        }}
      />

      {/* Quiet bottom-left & peripheral cinema vignette grounding */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(11, 9, 7, 0.36) 0%, rgba(11, 9, 7, 0.0) 20%, rgba(11, 9, 7, 0.0) 74%, rgba(10, 8, 6, 0.64) 100%)',
        }}
      />

      {/* Restrained muted forest-earth atmospheric haze band for depth */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate3d(${driftX}px, 0, 0)`,
          background:
            'radial-gradient(ellipse 68% 58% at 18% 82%, rgba(25, 34, 26, 0.28) 0%, rgba(25, 34, 26, 0.0) 70%)',
        }}
      />
    </div>
  );
};
