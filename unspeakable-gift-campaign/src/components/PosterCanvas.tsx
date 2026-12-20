import React from 'react';
import { CANVAS } from '../tokens/designTokens';
import {
  LayerMotionState,
  STATIC_POSTER_STATE,
} from '../motion/animationConfig';
import { BackgroundImageryLayer } from './layers/BackgroundImageryLayer';
import { EnvironmentalDepthLayer } from './layers/EnvironmentalDepthLayer';
import { LightingOverlayLayer } from './layers/LightingOverlayLayer';
import { FilmGrainLayer } from './layers/FilmGrainLayer';
import { BrandIdentityLayer } from './layers/BrandIdentityLayer';
import { TypographyHeadlineLayer } from './layers/TypographyHeadlineLayer';
import { ScriptureReferenceLayer } from './layers/ScriptureReferenceLayer';
import { EventInfoLayer } from './layers/EventInfoLayer';

export interface PosterCanvasProps {
  /** Preview-only 5% TV overscan safe-zone guide (never enabled in headless exports) */
  showSafeZone?: boolean;
  /** Per-layer motion state for deterministic Stage 2 Remotion rendering */
  motion?: Partial<LayerMotionState>;
}

/**
 * PosterCanvas — Primary 16:9 Widescreen Television Master
 * Logical coordinate space: 1920 × 1080 (Master 4K UHD @ 2×: 3840 × 2160)
 */
export const PosterCanvas: React.FC<PosterCanvasProps> = ({
  showSafeZone = false,
  motion,
}) => {
  const m: LayerMotionState = { ...STATIC_POSTER_STATE, ...motion };

  return (
    <article
      className="poster-root"
      aria-label="New Life Church of Jesus Christ — Year-End Thanksgiving 2026: The Unspeakable Gift"
    >
      <BackgroundImageryLayer
        frameMode="poster"
        scale={m.cameraScale}
        translateX={m.cameraX}
        translateY={m.cameraY}
        opacity={m.backgroundOpacity}
      />

      <EnvironmentalDepthLayer
        frameMode="poster"
        opacity={m.atmosphereOpacity}
        driftX={m.atmosphereDriftX}
      />

      <LightingOverlayLayer frameMode="poster" intensity={m.lightIntensity} />

      <FilmGrainLayer opacity={0.028} />

      <BrandIdentityLayer progress={m.brandIdentityProgress} />

      <TypographyHeadlineLayer
        eventHeaderProgress={m.eventHeaderProgress}
        prefixProgress={m.headlinePrefixProgress}
        line1Progress={m.headlineLine1Progress}
        line2Progress={m.headlineLine2Progress}
        hairlineProgress={m.hairlineProgress}
        taglineProgress={m.taglineProgress}
      />

      <ScriptureReferenceLayer progress={m.scriptureProgress} />

      <EventInfoLayer
        progress={m.dateFooterProgress}
        hairlineProgress={m.hairlineProgress}
      />

      {showSafeZone && (
        <div className="poster-layer" style={{ zIndex: 50 }}>
          <div
            style={{
              position: 'absolute',
              left: CANVAS.safeMarginX,
              top: CANVAS.safeMarginY,
              width: CANVAS.width - CANVAS.safeMarginX * 2,
              height: CANVAS.height - CANVAS.safeMarginY * 2,
              border: '1.5px dashed rgba(96, 188, 103, 0.78)',
              boxSizing: 'border-box',
            }}
          />
        </div>
      )}
    </article>
  );
};
