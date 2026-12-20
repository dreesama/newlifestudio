import React from 'react';
import { PosterCanvas } from '../components/PosterCanvas';
import {
  LandscapeSceneMode,
  PosterLayoutMode,
} from '../components/layers/BackgroundLandscapeLayer';
import { ScriptFontOption } from '../components/layers/HeadlineLayer';
import { LayerMotionState, MOTION_TIMELINE } from './animationConfig';
import { EASINGS, interpolateRange } from './easing';

export interface ThanksgivingSequenceProps {
  frame: number;
  layout?: PosterLayoutMode;
  scene?: LandscapeSceneMode;
  scriptFont?: ScriptFontOption;
  showSafeZone?: boolean;
}

export function evaluateThanksgivingMotion(frame: number): LayerMotionState {
  const { scenes } = MOTION_TIMELINE;

  return {
    cameraScale: interpolateRange(frame, 0, 1080, 1.07, 1.0, EASINGS.atmosphericInOut),
    cameraX: interpolateRange(frame, 0, 1080, -14, 0, EASINGS.atmosphericInOut),
    cameraY: interpolateRange(frame, 0, 1080, 14, 0, EASINGS.atmosphericInOut),
    backgroundOpacity: interpolateRange(frame, scenes.journey.startFrame, 140, 0.16, 1, EASINGS.atmosphericInOut),
    atmosphereOpacity: interpolateRange(frame, 0, 180, 0.72, 1, EASINGS.atmosphericInOut),
    atmosphereDriftX: interpolateRange(frame, 0, 1080, -44, 18, EASINGS.atmosphericInOut),

    lightIntensity: interpolateRange(frame, scenes.light.startFrame - 60, 440, 0.15, 1, EASINGS.atmosphericInOut),
    frameDrawProgress: interpolateRange(frame, 480, 640, 0, 1, EASINGS.editorialSettle),
    headlineLine1Progress: interpolateRange(frame, 260, 430, 0, 1, EASINGS.cinematicOut),
    headlineLine2Progress: interpolateRange(frame, 360, 540, 0, 1, EASINGS.cinematicOut),

    statementProgress: interpolateRange(frame, scenes.thanksgiving.startFrame, 760, 0, 1, EASINGS.editorialSettle),
    eventDetailsProgress: interpolateRange(frame, 680, 840, 0, 1, EASINGS.editorialSettle),
    brandIdentityProgress: interpolateRange(frame, 720, 890, 0, 1, EASINGS.editorialSettle),
  };
}

export const ThanksgivingSequence: React.FC<ThanksgivingSequenceProps> = ({
  frame,
  layout = 'radiant',
  scene = 'sunrise',
  scriptFont = 'alex',
  showSafeZone = false,
}) => {
  const motionState = evaluateThanksgivingMotion(frame);
  return (
    <PosterCanvas
      layout={layout}
      scene={scene}
      scriptFont={scriptFont}
      shaderTime={frame / MOTION_TIMELINE.fps}
      showSafeZone={showSafeZone}
      motion={motionState}
    />
  );
};
