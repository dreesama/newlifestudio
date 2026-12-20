import React from 'react';
import {
  CAMPAIGN_COPY,
  CANVAS,
  COLORS,
  CampaignChapterId,
  TYPOGRAPHY,
} from '../tokens/designTokens';
import { BackgroundImageryLayer } from './layers/BackgroundImageryLayer';
import { EnvironmentalDepthLayer } from './layers/EnvironmentalDepthLayer';
import { LightingOverlayLayer } from './layers/LightingOverlayLayer';
import { FilmGrainLayer } from './layers/FilmGrainLayer';
import { BrandIdentityLayer } from './layers/BrandIdentityLayer';

export interface ChapterMotionState {
  cameraScale: number;
  cameraX: number;
  cameraY: number;
  backgroundOpacity: number;
  lightIntensity: number;
  eyebrowProgress: number;
  titleProgress: number;
  scriptureProgress: number;
  messageProgress: number;
  footerProgress: number;
}

export const STATIC_CHAPTER_STATE: ChapterMotionState = {
  cameraScale: 1,
  cameraX: 0,
  cameraY: 0,
  backgroundOpacity: 1,
  lightIntensity: 1,
  eyebrowProgress: 1,
  titleProgress: 1,
  scriptureProgress: 1,
  messageProgress: 1,
  footerProgress: 1,
};

export interface ChapterFrameCanvasProps {
  chapterId: CampaignChapterId;
  showSafeZone?: boolean;
  motion?: Partial<ChapterMotionState>;
}

/**
 * ChapterFrameCanvas — Supporting 16:9 Editorial Presentation & Motion Chapter Frame
 * Incorporates the three central biblical messages (Isaiah 9:6, John 1:14,
 * Colossians 2:6–7) without overcrowding the primary opening poster.
 */
export const ChapterFrameCanvas: React.FC<ChapterFrameCanvasProps> = ({
  chapterId,
  showSafeZone = false,
  motion,
}) => {
  const chapter =
    CAMPAIGN_COPY.chapters.find((c) => c.id === chapterId) ??
    CAMPAIGN_COPY.chapters[0];
  const m: ChapterMotionState = { ...STATIC_CHAPTER_STATE, ...motion };

  return (
    <article
      className="poster-root"
      aria-label={`${chapter.number} — ${chapter.title} (${chapter.scriptureRef})`}
    >
      <BackgroundImageryLayer
        frameMode={chapterId}
        scale={m.cameraScale}
        translateX={m.cameraX}
        translateY={m.cameraY}
        opacity={m.backgroundOpacity}
      />

      <EnvironmentalDepthLayer frameMode={chapterId} opacity={1} />
      <LightingOverlayLayer frameMode={chapterId} intensity={m.lightIntensity} />
      <FilmGrainLayer opacity={0.028} />
      <BrandIdentityLayer progress={m.footerProgress} />

      <section
        className="poster-layer"
        data-layer={`chapter-${chapter.id}`}
      >
        <div
          style={{
            position: 'absolute',
            left: CANVAS.editorialLeft,
            top: 268,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            opacity: m.eyebrowProgress,
            transform: `translate3d(0, ${(1 - m.eyebrowProgress) * 12}px, 0)`,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 34,
              height: 2,
              backgroundColor: COLORS.newLifeGreen,
              opacity: 0.9,
            }}
          />
          <span
            style={{
              fontFamily: TYPOGRAPHY.sans,
              fontSize: 19,
              fontWeight: 600,
              letterSpacing: '0.26em',
              color: COLORS.softGold,
              textTransform: 'uppercase',
              textShadow: '0 2px 14px rgba(0, 0, 0, 0.78)',
            }}
          >
            {chapter.eyebrow}
          </span>
        </div>

        <h2
          style={{
            position: 'absolute',
            left: CANVAS.editorialLeft - 2,
            top: 326,
            maxWidth: 880,
            margin: 0,
            fontFamily: TYPOGRAPHY.editorialSerif,
            fontSize: chapter.id === 'gratitude' ? 86 : 98,
            fontWeight: 600,
            lineHeight: 0.98,
            letterSpacing: '0.025em',
            color: COLORS.warmIvory,
            opacity: m.titleProgress,
            transform: `translate3d(0, ${(1 - m.titleProgress) * 18}px, 0)`,
            textShadow: '0 6px 34px rgba(0, 0, 0, 0.68)',
          }}
        >
          {chapter.title}
        </h2>

        <div
          style={{
            position: 'absolute',
            left: CANVAS.editorialLeft,
            top: chapter.id === 'gratitude' ? 634 : 566,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            opacity: m.scriptureProgress,
            transform: `translate3d(0, ${(1 - m.scriptureProgress) * 10}px, 0)`,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 68,
              height: 1.5,
              backgroundColor: COLORS.antiqueGold,
              opacity: 0.85,
            }}
          />
          <span
            style={{
              fontFamily: TYPOGRAPHY.sans,
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: '0.26em',
              color: COLORS.antiqueGold,
              textTransform: 'uppercase',
              textShadow: '0 2px 14px rgba(0, 0, 0, 0.82)',
            }}
          >
            {chapter.scriptureRef}
          </span>
        </div>

        <p
          style={{
            position: 'absolute',
            left: CANVAS.editorialLeft,
            top: chapter.id === 'gratitude' ? 690 : 624,
            maxWidth: 620,
            fontFamily: TYPOGRAPHY.editorialSerif,
            fontStyle: 'italic',
            fontSize: 40,
            fontWeight: 500,
            lineHeight: 1.32,
            color: COLORS.softIvory,
            opacity: m.messageProgress,
            transform: `translate3d(0, ${(1 - m.messageProgress) * 14}px, 0)`,
            textShadow: '0 3px 22px rgba(0, 0, 0, 0.85)',
          }}
        >
          {chapter.message}
        </p>

        <footer
          style={{
            position: 'absolute',
            left: CANVAS.editorialLeft,
            top: 936,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            opacity: m.footerProgress * 0.9,
          }}
        >
          <span
            style={{
              fontFamily: TYPOGRAPHY.sans,
              fontSize: 17,
              fontWeight: 600,
              letterSpacing: '0.22em',
              color: COLORS.softGold,
              textTransform: 'uppercase',
            }}
          >
            {CAMPAIGN_COPY.themeTitleFull}
          </span>
          <span
            aria-hidden="true"
            style={{
              width: 1,
              height: 16,
              backgroundColor: 'rgba(207, 175, 120, 0.45)',
            }}
          />
          <span
            style={{
              fontFamily: TYPOGRAPHY.sans,
              fontSize: 17,
              fontWeight: 500,
              letterSpacing: '0.20em',
              color: COLORS.warmIvory,
              textTransform: 'uppercase',
            }}
          >
            {CAMPAIGN_COPY.eventDate}
          </span>
        </footer>
      </section>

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
