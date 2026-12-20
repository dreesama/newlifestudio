import React from 'react';
import { ASSETS, CampaignFrameMode } from '../../tokens/designTokens';

export interface BackgroundImageryLayerProps {
  /** Which campaign visual plate to display */
  frameMode?: CampaignFrameMode;
  /** Optional direct image override */
  src?: string;
  scale?: number;
  translateX?: number;
  translateY?: number;
  opacity?: number;
}

const FRAME_IMAGE_MAP: Record<CampaignFrameMode, string> = {
  poster: ASSETS.heroKeyArt,
  promised: ASSETS.chapterPromised,
  manifested: ASSETS.chapterManifested,
  gratitude: ASSETS.chapterGratitude,
};

/**
 * Layer 1 — Background Imagery
 * Full-bleed 16:9 widescreen biblical fine-art photography with deterministic
 * camera transform controls for Stage 2 Remotion animation.
 */
export const BackgroundImageryLayer: React.FC<BackgroundImageryLayerProps> = ({
  frameMode = 'poster',
  src,
  scale = 1,
  translateX = 0,
  translateY = 0,
  opacity = 1,
}) => {
  const imageSrc = src ?? FRAME_IMAGE_MAP[frameMode];

  return (
    <div
      className="poster-layer"
      data-layer="background-imagery"
      style={{
        overflow: 'hidden',
        opacity,
      }}
    >
      <img
        src={imageSrc}
        alt=""
        aria-hidden="true"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center center',
          transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`,
          transformOrigin: '62% 52%',
          filter:
            frameMode === 'gratitude'
              ? 'contrast(1.04) saturate(0.94) brightness(0.96)'
              : 'contrast(1.03) saturate(0.96) brightness(0.98)',
        }}
      />
    </div>
  );
};
