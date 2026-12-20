import type { CameraChannelState } from '../../shared/types';

export function normalizeCameraRotation(rot?: number): 0 | 90 | 180 | 270 {
  const clean = ((Math.round(Number(rot || 0) / 90) * 90) % 360 + 360) % 360;
  if (clean === 90 || clean === 180 || clean === 270) return clean;
  return 0;
}

/**
 * Builds the GPU CSS transform for any phone camera feed.
 * Automatically compensates scale when a sideways (90°/270°) portrait-locked
 * phone feed is rotated into 16:9 landscape so it fills the broadcast frame cleanly!
 */
export function buildCameraTransform(
  cam: Pick<CameraChannelState, 'zoom' | 'panX' | 'panY' | 'mirror' | 'rotation'>,
  videoSize?: { w: number; h: number } | null
): string {
  const rot = normalizeCameraRotation(cam.rotation);
  const zoom = Math.max(1, Math.min(2.5, Number(cam.zoom || 1)));
  const panX = Number(cam.panX || 0);
  const panY = Number(cam.panY || 0);

  // If a portrait-locked phone (e.g. 1080x1920) is rotated 90°/270° inside a 16:9 container,
  // scale by aspect ratio (16/9 ≈ 1.778) so it fills the full 1920x1080 landscape canvas cleanly!
  let rotFillScale = 1;
  if (rot === 90 || rot === 270) {
    if (videoSize && videoSize.w > 0 && videoSize.h > 0) {
      rotFillScale = videoSize.h > videoSize.w ? videoSize.h / videoSize.w : 16 / 9;
    } else {
      rotFillScale = 16 / 9;
    }
  }

  const totalScale = zoom * rotFillScale;
  const scaleX = cam.mirror ? -totalScale : totalScale;
  const scaleY = totalScale;

  const parts: string[] = [];
  if (panX !== 0 || panY !== 0) {
    parts.push(`translate(${panX}%, ${panY}%)`);
  }
  parts.push(`scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`);
  if (rot !== 0) {
    parts.push(`rotate(${rot}deg)`);
  }
  return parts.join(' ');
}
