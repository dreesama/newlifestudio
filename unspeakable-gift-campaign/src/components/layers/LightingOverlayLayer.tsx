import React from 'react';
import { CampaignFrameMode } from '../../tokens/designTokens';

export interface LightingOverlayLayerProps {
  frameMode?: CampaignFrameMode;
  intensity?: number;
}

/**
 * Layer 3 — Physically Believable Lighting Overlay
 * Restrained ambient candlelight warmth and quiet celestial atmospheric falloff.
 * Strictly avoids artificial HDR, excessive lens flares, or synthetic bloom.
 */
export const LightingOverlayLayer: React.FC<LightingOverlayLayerProps> = ({
  frameMode = 'poster',
  intensity = 1,
}) => {
  const lightingGradient =
    frameMode === 'promised'
      ? 'radial-gradient(ellipse 46% 42% at 84% 42%, rgba(226, 188, 128, 0.14) 0%, rgba(207, 175, 120, 0.04) 48%, rgba(0, 0, 0, 0) 78%)'
      : frameMode === 'gratitude'
      ? 'radial-gradient(ellipse 56% 52% at 62% 36%, rgba(236, 190, 118, 0.16) 0%, rgba(207, 175, 120, 0.05) 52%, rgba(0, 0, 0, 0) 80%)'
      : 'radial-gradient(ellipse 44% 46% at 66% 68%, rgba(235, 184, 112, 0.12) 0%, rgba(207, 164, 102, 0.04) 46%, rgba(0, 0, 0, 0) 76%)';

  return (
    <div
      className="poster-layer"
      data-layer="lighting-overlay"
      style={{ opacity: intensity }}
    >
      {/* Primary warm natural ambient light reinforcement */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: lightingGradient,
          mixBlendMode: 'screen',
        }}
      />

      {/* Quiet celestial cool-ivory touch near the arched window on the hero plate */}
      {(frameMode === 'poster' || frameMode === 'manifested') && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse 24% 28% at 86% 24%, rgba(212, 224, 240, 0.07) 0%, rgba(0, 0, 0, 0) 72%)',
            mixBlendMode: 'screen',
          }}
        />
      )}
    </div>
  );
};
