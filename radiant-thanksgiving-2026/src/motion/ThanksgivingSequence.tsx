import React from 'react';
import { PosterCanvas } from '../components/PosterCanvas';
import {
  LandscapeSceneMode,
  PosterLayoutMode,
} from '../components/layers/BackgroundLandscapeLayer';
import { ScriptFontOption } from '../components/layers/HeadlineLayer';
import { LayerMotionState, MOTION_TIMELINE } from './animationConfig';

export interface ThanksgivingSequenceProps {
  /** Frame index (0 .. MOTION_TIMELINE.loopDurationInFrames - 1) at 60 FPS */
  frame: number;
  layout?: PosterLayoutMode;
  scene?: LandscapeSceneMode;
  scriptFont?: ScriptFontOption;
  shaderDpr?: number;
  showSafeZone?: boolean;
}

/** Smooth cubic ease-in-out for gliding metallic shimmer waves */
function smoothWindow(t: number, start: number, end: number): number | null {
  if (t < start || t > end) return null;
  const u = (t - start) / (end - start);
  const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  return -0.28 + eased * 1.56; // glides smoothly from -0.28 -> +1.28 across the full width
}

/**
 * Evaluates a mathematically exact 12-second (720-frame @ 60 FPS) SEAMLESS LIVE LOOP.
 *
 * Every single parameter is strictly periodic over [0, 1) so frame 720 === frame 0:
 *   • Smooth breathing camera zoom & gentle parallax pan
 *   • Drifting sunlit valley mist
 *   • Swaying volumetric god-rays & orbiting/twinkling golden dust motes + diamond glints
 *   • Traveling metallic champagne-gold shimmer sweep across "YEAR-END Thanksgiving" (0.06–0.44)
 *   • Traveling liquid-gold shimmer sweep across "THE UNSPEAKABLE GIFT" (0.46–0.84)
 *   • Living overhead specular point-light gliding smoothly across beveled 3D letter edges
 */
export function evaluateSeamlessLiveLoop(frame: number): LayerMotionState {
  const total = MOTION_TIMELINE.loopDurationInFrames;
  const p = (((frame % total) + total) % total) / total;
  const TAU = Math.PI * 2;
  const angle = TAU * p;

  // Breathing light energy wave (peaks gently twice per 12s loop)
  const glowPulse = 0.5 + 0.5 * Math.sin(angle * 2 - Math.PI / 2);

  return {
    cameraScale: 1.022 + 0.015 * Math.sin(angle),
    cameraX: 11 * Math.sin(angle),
    cameraY: 5.5 * Math.cos(angle) - 5.5,
    backgroundOpacity: 1,
    atmosphereOpacity: 1,
    atmosphereDriftX: 46 * Math.sin(angle),
    lightIntensity: 0.94 + 0.14 * glowPulse,
    frameDrawProgress: 1,
    headlineLine1Progress: 1,
    headlineLine2Progress: 1,
    statementProgress: 1,
    eventDetailsProgress: 1,
    brandIdentityProgress: 1,
    loopProgress: p,
    heroShinePos: smoothWindow(p, 0.06, 0.44),
    themeShinePos: smoothWindow(p, 0.48, 0.86),
    specularLightX: 960 + 440 * Math.sin(angle),
    glowPulse,
  };
}

export const ThanksgivingSequence: React.FC<ThanksgivingSequenceProps> = ({
  frame,
  layout = 'radiant',
  scene = 'sunrise',
  scriptFont = 'alex',
  shaderDpr = 1,
  showSafeZone = false,
}) => {
  const motionState = evaluateSeamlessLiveLoop(frame);
  return (
    <PosterCanvas
      layout={layout}
      scene={scene}
      scriptFont={scriptFont}
      shaderDpr={shaderDpr}
      showSafeZone={showSafeZone}
      motion={motionState}
    />
  );
};
