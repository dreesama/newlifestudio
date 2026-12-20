import React from 'react';
import { COLORS } from '../../tokens/designTokens';

export interface GraphicFrameLayerProps {
  drawProgress?: number;
  glowPulse?: number;
}

export const GraphicFrameLayer: React.FC<GraphicFrameLayerProps> = ({
  drawProgress = 1,
  glowPulse = 0.5,
}) => {
  const p = Math.max(0, Math.min(1, drawProgress));
  const glow = 14 + glowPulse * 14;
  const alpha = 0.78 + glowPulse * 0.22;

  return (
    <div className="poster-layer" data-layer="graphic-frame">
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 544,
          width: 960,
          height: 2,
          marginLeft: -480,
          background: `linear-gradient(90deg, rgba(255,224,138,0) 0%, ${COLORS.warmGold} 22%, ${COLORS.sunlightCream} 50%, ${COLORS.warmGold} 78%, rgba(255,224,138,0) 100%)`,
          boxShadow: `0 0 ${glow}px rgba(255, 224, 138, ${0.42 + glowPulse * 0.35})`,
          transformOrigin: 'center center',
          transform: `scaleX(${p})`,
          opacity: alpha * p,
        }}
      />

      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 892,
          width: 780,
          height: 1.5,
          marginLeft: -390,
          background: `linear-gradient(90deg, rgba(255,224,138,0) 0%, rgba(244,185,63,0.65) 26%, rgba(255,246,216,0.85) 50%, rgba(244,185,63,0.65) 74%, rgba(255,224,138,0) 100%)`,
          boxShadow: `0 0 ${glow * 0.7}px rgba(255, 224, 138, ${0.28 + glowPulse * 0.28})`,
          transformOrigin: 'center center',
          transform: `scaleX(${p})`,
          opacity: (0.68 + glowPulse * 0.24) * p,
        }}
      />
    </div>
  );
};
