import React from 'react';
import { CANVAS } from '../tokens/designTokens';
import { LayerMotionState, STATIC_POSTER_STATE } from '../motion/animationConfig';
import {
  BackgroundLandscapeLayer,
  LandscapeSceneMode,
  PosterLayoutMode,
} from './layers/BackgroundLandscapeLayer';
import { AtmosphericDepthLayer } from './layers/AtmosphericDepthLayer';
import { VolumetricShaderLayer } from './layers/VolumetricShaderLayer';
import { GraphicFrameLayer } from './layers/GraphicFrameLayer';
import { HeadlineLayer, ScriptFontOption } from './layers/HeadlineLayer';
import { SupportingStatementLayer } from './layers/SupportingStatementLayer';
import { EventDetailsLayer } from './layers/EventDetailsLayer';
import { BrandIdentityLayer } from './layers/BrandIdentityLayer';
import { FilmGrainLayer } from './layers/FilmGrainLayer';

export interface PosterCanvasProps {
  layout?: PosterLayoutMode;
  scene?: LandscapeSceneMode;
  scriptFont?: ScriptFontOption;
  shaderDpr?: number;
  showSafeZone?: boolean;
  motion?: Partial<LayerMotionState>;
}

export const PosterCanvas: React.FC<PosterCanvasProps> = ({
  layout = 'radiant',
  scene = 'sunrise',
  scriptFont = 'alex',
  shaderDpr = 2,
  showSafeZone = false,
  motion,
}) => {
  const m: LayerMotionState = { ...STATIC_POSTER_STATE, ...motion };

  return (
    <article
      className="poster-root"
      aria-label="New Life Church of Jesus Christ — Year-End Thanksgiving 2026: The Unspeakable Gift"
    >
      <BackgroundLandscapeLayer
        layout={layout}
        scene={scene}
        scale={m.cameraScale}
        translateX={m.cameraX}
        translateY={m.cameraY}
        opacity={m.backgroundOpacity}
      />
      <AtmosphericDepthLayer
        layout={layout}
        scene={scene}
        opacity={m.atmosphereOpacity}
        driftX={m.atmosphereDriftX}
      />
      <VolumetricShaderLayer
        intensity={m.lightIntensity}
        loopProgress={m.loopProgress}
        glowPulse={m.glowPulse}
        dpr={shaderDpr}
      />
      <FilmGrainLayer opacity={0.022} />
      <GraphicFrameLayer drawProgress={m.frameDrawProgress} glowPulse={m.glowPulse} />
      <HeadlineLayer
        scriptFont={scriptFont}
        line1Progress={m.headlineLine1Progress}
        line2Progress={m.headlineLine2Progress}
        shinePos={m.heroShinePos}
        specularLightX={m.specularLightX}
      />
      <SupportingStatementLayer
        progress={m.statementProgress}
        shinePos={m.themeShinePos}
        specularLightX={m.specularLightX}
      />
      <EventDetailsLayer progress={m.eventDetailsProgress} />
      <BrandIdentityLayer progress={m.brandIdentityProgress} />

      {showSafeZone && (
        <div className="poster-layer" style={{ border: 'none', zIndex: 50 }}>
          <div
            style={{
              position: 'absolute',
              left: CANVAS.safeMarginX,
              top: CANVAS.safeMarginY,
              width: CANVAS.width - CANVAS.safeMarginX * 2,
              height: CANVAS.height - CANVAS.safeMarginY * 2,
              border: '2px dashed rgba(96, 188, 103, 0.88)',
              boxSizing: 'border-box',
            }}
          />
        </div>
      )}
    </article>
  );
};
