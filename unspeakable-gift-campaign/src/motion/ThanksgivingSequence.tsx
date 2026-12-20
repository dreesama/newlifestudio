import React from 'react';
import { PosterCanvas } from '../components/PosterCanvas';
import {
  ChapterFrameCanvas,
  ChapterMotionState,
} from '../components/ChapterFrameCanvas';
import { LayerMotionState, MOTION_TIMELINE } from './animationConfig';
import { EASINGS, interpolateRange } from './easing';

export interface ThanksgivingSequenceProps {
  /** Frame index (0 .. MOTION_TIMELINE.durationInFrames). Plug directly into Remotion's useCurrentFrame(). */
  frame: number;
  showSafeZone?: boolean;
}

function evaluateChapterMotion(
  localFrame: number,
  duration: number
): ChapterMotionState {
  const fadeOut = interpolateRange(
    localFrame,
    duration - 42,
    duration,
    1,
    0,
    EASINGS.atmosphericInOut
  );

  return {
    cameraScale: interpolateRange(
      localFrame,
      0,
      duration,
      1.05,
      1.0,
      EASINGS.atmosphericInOut
    ),
    cameraX: interpolateRange(
      localFrame,
      0,
      duration,
      -12,
      0,
      EASINGS.atmosphericInOut
    ),
    cameraY: interpolateRange(
      localFrame,
      0,
      duration,
      8,
      0,
      EASINGS.atmosphericInOut
    ),
    backgroundOpacity:
      interpolateRange(localFrame, 0, 48, 0, 1, EASINGS.atmosphericInOut) *
      fadeOut,
    lightIntensity:
      interpolateRange(localFrame, 18, 96, 0.4, 1, EASINGS.atmosphericInOut) *
      fadeOut,
    eyebrowProgress:
      interpolateRange(localFrame, 36, 92, 0, 1, EASINGS.editorialSettle) *
      fadeOut,
    titleProgress:
      interpolateRange(localFrame, 60, 132, 0, 1, EASINGS.cinematicOut) *
      fadeOut,
    scriptureProgress:
      interpolateRange(localFrame, 108, 168, 0, 1, EASINGS.editorialSettle) *
      fadeOut,
    messageProgress:
      interpolateRange(localFrame, 132, 198, 0, 1, EASINGS.editorialSettle) *
      fadeOut,
    footerProgress:
      interpolateRange(localFrame, 42, 104, 0, 1, EASINGS.editorialSettle) *
      fadeOut,
  };
}

export function evaluatePosterFinaleMotion(localFrame: number): LayerMotionState {
  const duration =
    MOTION_TIMELINE.chapters.finale.endFrame -
    MOTION_TIMELINE.chapters.finale.startFrame;

  return {
    cameraScale: interpolateRange(
      localFrame,
      0,
      duration,
      1.045,
      1.0,
      EASINGS.atmosphericInOut
    ),
    cameraX: interpolateRange(
      localFrame,
      0,
      duration,
      -10,
      0,
      EASINGS.atmosphericInOut
    ),
    cameraY: interpolateRange(
      localFrame,
      0,
      duration,
      6,
      0,
      EASINGS.atmosphericInOut
    ),
    backgroundOpacity: interpolateRange(
      localFrame,
      0,
      54,
      0,
      1,
      EASINGS.atmosphericInOut
    ),
    atmosphereOpacity: interpolateRange(
      localFrame,
      0,
      60,
      0.4,
      1,
      EASINGS.atmosphericInOut
    ),
    atmosphereDriftX: interpolateRange(
      localFrame,
      0,
      duration,
      -20,
      0,
      EASINGS.atmosphericInOut
    ),
    lightIntensity: interpolateRange(
      localFrame,
      18,
      110,
      0.35,
      1,
      EASINGS.atmosphericInOut
    ),
    brandIdentityProgress: interpolateRange(
      localFrame,
      36,
      96,
      0,
      1,
      EASINGS.editorialSettle
    ),
    eventHeaderProgress: interpolateRange(
      localFrame,
      54,
      114,
      0,
      1,
      EASINGS.editorialSettle
    ),
    headlinePrefixProgress: interpolateRange(
      localFrame,
      78,
      138,
      0,
      1,
      EASINGS.cinematicOut
    ),
    headlineLine1Progress: interpolateRange(
      localFrame,
      96,
      168,
      0,
      1,
      EASINGS.cinematicOut
    ),
    headlineLine2Progress: interpolateRange(
      localFrame,
      114,
      186,
      0,
      1,
      EASINGS.cinematicOut
    ),
    hairlineProgress: interpolateRange(
      localFrame,
      144,
      204,
      0,
      1,
      EASINGS.editorialSettle
    ),
    taglineProgress: interpolateRange(
      localFrame,
      162,
      228,
      0,
      1,
      EASINGS.editorialSettle
    ),
    scriptureProgress: interpolateRange(
      localFrame,
      198,
      264,
      0,
      1,
      EASINGS.editorialSettle
    ),
    dateFooterProgress: interpolateRange(
      localFrame,
      222,
      288,
      0,
      1,
      EASINGS.editorialSettle
    ),
  };
}

/**
 * Remotion-Ready 3-Chapter 16:9 Cinematic Sequence Component
 * Mount inside a Remotion <Composition width={1920} height={1080} fps={60} durationInFrames={1560} />
 * (or scale 2× for 3840×2160 4K UHD master) passing `frame={useCurrentFrame()}`.
 */
export const ThanksgivingSequence: React.FC<ThanksgivingSequenceProps> = ({
  frame,
  showSafeZone = false,
}) => {
  const { chapters } = MOTION_TIMELINE;

  const isPromised =
    frame >= chapters.promised.startFrame && frame <= chapters.promised.endFrame;
  const isManifested =
    frame >= chapters.manifested.startFrame &&
    frame <= chapters.manifested.endFrame;
  const isGratitude =
    frame >= chapters.gratitude.startFrame &&
    frame <= chapters.gratitude.endFrame;
  const isFinale = frame >= chapters.finale.startFrame;

  return (
    <div className="poster-root" style={{ backgroundColor: '#0D0B09' }}>
      {isPromised && (
        <div className="poster-layer">
          <ChapterFrameCanvas
            chapterId="promised"
            showSafeZone={showSafeZone}
            motion={evaluateChapterMotion(
              frame - chapters.promised.startFrame,
              chapters.promised.endFrame - chapters.promised.startFrame
            )}
          />
        </div>
      )}

      {isManifested && (
        <div className="poster-layer">
          <ChapterFrameCanvas
            chapterId="manifested"
            showSafeZone={showSafeZone}
            motion={evaluateChapterMotion(
              frame - chapters.manifested.startFrame,
              chapters.manifested.endFrame - chapters.manifested.startFrame
            )}
          />
        </div>
      )}

      {isGratitude && (
        <div className="poster-layer">
          <ChapterFrameCanvas
            chapterId="gratitude"
            showSafeZone={showSafeZone}
            motion={evaluateChapterMotion(
              frame - chapters.gratitude.startFrame,
              chapters.gratitude.endFrame - chapters.gratitude.startFrame
            )}
          />
        </div>
      )}

      {isFinale && (
        <div className="poster-layer">
          <PosterCanvas
            showSafeZone={showSafeZone}
            motion={evaluatePosterFinaleMotion(
              frame - chapters.finale.startFrame
            )}
          />
        </div>
      )}
    </div>
  );
};
