import React from 'react';
import { ASSETS, COLORS } from '../../tokens/designTokens';

export type PosterLayoutMode = 'radiant' | 'editorial';
export type LandscapeSceneMode = 'sunrise' | 'forest';

export interface BackgroundLandscapeLayerProps {
  layout?: PosterLayoutMode;
  scene?: LandscapeSceneMode;
  scale?: number;
  translateX?: number;
  translateY?: number;
  opacity?: number;
}

export const BackgroundLandscapeLayer: React.FC<BackgroundLandscapeLayerProps> = ({
  scene = 'sunrise',
  scale = 1,
  translateX = 0,
  translateY = 0,
  opacity = 1,
}) => {
  const src = scene === 'forest' ? ASSETS.heroForest : ASSETS.heroSunrise4k;
  const photoFilter =
    scene === 'forest'
      ? 'contrast(1.08) saturate(1.22) brightness(1.06) sepia(0.14)'
      : 'contrast(1.04) saturate(1.06) brightness(1.01)';

  return (
    <div
      className="poster-layer"
      style={{ backgroundColor: COLORS.deepVelvet }}
      data-layer="background-landscape"
    >
      <img
        src={src}
        alt="Radiant golden morning sunrise breaking over misty mountain valleys and evergreen ridges"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: scene === 'forest' ? '50% 35%' : '50% 42%',
          opacity,
          transform: `scale(${scale}) translate3d(${translateX}px, ${translateY}px, 0)`,
          transformOrigin: '54% 28%',
          filter: photoFilter,
        }}
      />
    </div>
  );
};
