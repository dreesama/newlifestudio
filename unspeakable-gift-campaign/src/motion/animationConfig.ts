/**
 * Motion Configuration — New Life Church Year-End Thanksgiving 2026
 * Campaign: "THE UNSPEAKABLE GIFT"
 *
 * Prepared for Stage 2 Remotion 60 FPS cinematic title sequence.
 *
 * Target Delivery:
 *   Master 4K: 3840 × 2160 @ 60 FPS
 *   Standard:  1920 × 1080 @ 60 FPS
 *
 * Three Connected Chapters + Final Poster Resolution:
 *   Chapter 1 (0.0s – 6.5s)  — THE GIFT WAS PROMISED (Isaiah 9:6)
 *   Chapter 2 (6.0s – 13.0s) — THE GIFT WAS MANIFESTED (John 1:14) — Emotional Centerpiece
 *   Chapter 3 (12.5s – 19.0s)— THE GIFT MUST BE RECEIVED WITH GRATITUDE (Colossians 2:6–7)
 *   Finale    (18.5s – 26.0s)— THE UNSPEAKABLE GIFT + 2 Corinthians 9:15 + Complete Event Identity
 */

export interface LayerMotionState {
  cameraScale: number;
  cameraX: number;
  cameraY: number;
  backgroundOpacity: number;
  atmosphereOpacity: number;
  atmosphereDriftX: number;
  lightIntensity: number;
  hairlineProgress: number;
  brandIdentityProgress: number;
  eventHeaderProgress: number;
  headlinePrefixProgress: number;
  headlineLine1Progress: number;
  headlineLine2Progress: number;
  taglineProgress: number;
  scriptureProgress: number;
  dateFooterProgress: number;
}

/** Resting static 16:9 poster state — every layer resolved cleanly for print & 4K TV display */
export const STATIC_POSTER_STATE: LayerMotionState = {
  cameraScale: 1,
  cameraX: 0,
  cameraY: 0,
  backgroundOpacity: 1,
  atmosphereOpacity: 1,
  atmosphereDriftX: 0,
  lightIntensity: 1,
  hairlineProgress: 1,
  brandIdentityProgress: 1,
  eventHeaderProgress: 1,
  headlinePrefixProgress: 1,
  headlineLine1Progress: 1,
  headlineLine2Progress: 1,
  taglineProgress: 1,
  scriptureProgress: 1,
  dateFooterProgress: 1,
};

export const MOTION_TIMELINE = {
  fps: 60,
  durationInSeconds: 26,
  durationInFrames: 26 * 60, // 1560 frames
  standard1080p: { width: 1920, height: 1080 },
  master4k: { width: 3840, height: 2160 },
  audioDirection: {
    mood: 'Reverent, emotionally meaningful piano-led worship or cinematic instrumental arrangement resolving naturally with the final frame',
    avoid: [
      'loud impacts',
      'excessive whooshes',
      'artificial trailer sounds',
      'distracting sound effects',
    ],
  },
  chapters: {
    promised: { startFrame: 0, endFrame: 390 },      // 0.0s – 6.5s
    manifested: { startFrame: 360, endFrame: 780 },  // 6.0s – 13.0s
    gratitude: { startFrame: 750, endFrame: 1140 },  // 12.5s – 19.0s
    finale: { startFrame: 1110, endFrame: 1560 },    // 18.5s – 26.0s
  },
} as const;
