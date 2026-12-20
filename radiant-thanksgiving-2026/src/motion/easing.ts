/**
 * Deterministic easing and interpolation utilities for motion-ready layers.
 * Compatible with Remotion frame-driven rendering (no wall-clock timers).
 */

export const clamp = (v: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, v));

/**
 * Standard cubic-bezier solver (De Casteljau / Newton-Raphson).
 * Default cinematic curves avoid mechanical linear motion.
 */
export function cubicBezier(p1x: number, p1y: number, p2x: number, p2y: number) {
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDerivX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  return (x: number): number => {
    const clamped = clamp(x, 0, 1);
    let t = clamped;
    for (let i = 0; i < 6; i++) {
      const dx = sampleX(t) - clamped;
      const d = sampleDerivX(t);
      if (Math.abs(dx) < 1e-6 || Math.abs(d) < 1e-6) break;
      t -= dx / d;
    }
    return sampleY(clamp(t, 0, 1));
  };
}

export const EASINGS = {
  /** Slow, expensive Apple-like deceleration for camera & hero typography */
  cinematicOut: cubicBezier(0.16, 1, 0.3, 1),
  /** Breathable, emotional entrance for light and atmospheric mist */
  atmosphericInOut: cubicBezier(0.37, 0, 0.22, 1),
  /** Quiet precision ease for hairlines, dates, and brand identity */
  editorialSettle: cubicBezier(0.22, 1, 0.36, 1),
} as const;

export function interpolateRange(
  frame: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
  easing: (t: number) => number = EASINGS.cinematicOut
): number {
  if (inEnd === inStart) return outEnd;
  const t = clamp((frame - inStart) / (inEnd - inStart), 0, 1);
  return outStart + (outEnd - outStart) * easing(t);
}
