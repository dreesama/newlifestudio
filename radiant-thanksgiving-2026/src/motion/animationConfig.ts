/**
 * Motion & Seamless Loop Configuration — Year-End Thanksgiving 2026 (16:9 @ 60 FPS)
 *
 * Supports two deterministic modes:
 *   1. 'loop' (Live Church TV Loop — 12 seconds / 720 frames @ 60 FPS):
 *      Mathematically exact periodic motion (frame 720 === frame 0) with living
 *      metallic sheen sweeps, swaying volumetric god-rays, floating golden dust motes,
 *      drifting valley mist, and gentle camera breath.
 *   2. 'intro' (18-second reveal sequence for Stage 2 full title opener).
 */

export interface LayerMotionState {
  cameraScale: number;
  cameraX: number;
  cameraY: number;
  backgroundOpacity: number;
  atmosphereOpacity: number;
  atmosphereDriftX: number;
  lightIntensity: number;
  frameDrawProgress: number;
  headlineLine1Progress: number;
  headlineLine2Progress: number;
  statementProgress: number;
  eventDetailsProgress: number;
  brandIdentityProgress: number;
  /** 0..1 periodic phase driving exact seamless looping god-rays, motes & shimmer */
  loopProgress: number;
  /** -0.35..1.35 normalized horizontal shimmer sweep across YEAR-END Thanksgiving (null = static off) */
  heroShinePos: number | null;
  /** -0.35..1.35 normalized horizontal shimmer sweep across THE UNSPEAKABLE GIFT (null = static off) */
  themeShinePos: number | null;
  /** Dynamic X coordinate for living overhead specular light glint */
  specularLightX: number;
  /** 0..1 gentle pulse for horizon divider & anamorphic glow */
  glowPulse: number;
}

export const STATIC_POSTER_STATE: LayerMotionState = {
  cameraScale: 1,
  cameraX: 0,
  cameraY: 0,
  backgroundOpacity: 1,
  atmosphereOpacity: 1,
  atmosphereDriftX: 0,
  lightIntensity: 1,
  frameDrawProgress: 1,
  headlineLine1Progress: 1,
  headlineLine2Progress: 1,
  statementProgress: 1,
  eventDetailsProgress: 1,
  brandIdentityProgress: 1,
  loopProgress: 0.25,
  heroShinePos: null,
  themeShinePos: null,
  specularLightX: 960,
  glowPulse: 0.5,
};

export const MOTION_TIMELINE = {
  fps: 60,
  /** Seamless live church TV loop duration (exact periodic wrap) */
  loopDurationInSeconds: 12,
  loopDurationInFrames: 12 * 60, // 720 frames @ 60 FPS
  durationInSeconds: 12,
  durationInFrames: 12 * 60,
  standard1080p: { width: 1920, height: 1080 },
  master4k: { width: 3840, height: 2160 },
  scenes: {
    journey: { startFrame: 0, endFrame: 270 },
    light: { startFrame: 228, endFrame: 588 },
    thanksgiving: { startFrame: 540, endFrame: 930 },
    hold: { startFrame: 930, endFrame: 1080 },
  },
} as const;
