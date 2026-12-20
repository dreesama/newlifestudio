import React from 'react';
import { ASSETS } from '../../tokens/designTokens';

export interface FilmGrainLayerProps {
  opacity?: number;
}

/**
 * Layer 4 — Fine-Art 35mm Organic Film Grain
 * Uses a seamless 256×256 monochrome raster grain tile for lightweight 4K/PDF output
 * and smooth 60 FPS Remotion rendering without SVG filter overhead.
 */
export const FilmGrainLayer: React.FC<FilmGrainLayerProps> = ({
  opacity = 0.032,
}) => {
  return (
    <div
      className="poster-layer"
      style={{
        opacity,
        mixBlendMode: 'overlay',
        backgroundImage: `url(${ASSETS.filmGrain})`,
        backgroundRepeat: 'repeat',
        backgroundSize: '256px 256px',
      }}
      aria-hidden="true"
      data-layer="film-grain"
    />
  );
};
