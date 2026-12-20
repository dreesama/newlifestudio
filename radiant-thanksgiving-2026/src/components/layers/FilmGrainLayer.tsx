import React from 'react';
import { ASSETS } from '../../tokens/designTokens';

export interface FilmGrainLayerProps {
  opacity?: number;
}

export const FilmGrainLayer: React.FC<FilmGrainLayerProps> = ({ opacity = 0.022 }) => {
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
