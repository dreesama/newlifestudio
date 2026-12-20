import React, { useMemo, useState } from 'react';
import { PosterCanvas } from './components/PosterCanvas';
import { ChapterFrameCanvas } from './components/ChapterFrameCanvas';
import { CANVAS, CampaignFrameMode } from './tokens/designTokens';
import { MOTION_TIMELINE } from './motion/animationConfig';
import { ThanksgivingSequence } from './motion/ThanksgivingSequence';

const FRAME_MODES: { id: CampaignFrameMode; label: string }[] = [
  { id: 'poster', label: 'Master Poster' },
  { id: 'promised', label: '01 Promised' },
  { id: 'manifested', label: '02 Manifested' },
  { id: 'gratitude', label: '03 Gratitude' },
];

export const App: React.FC = () => {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const isRenderMode = params.get('render') === 'true';
  const initialMode =
    (params.get('mode') as CampaignFrameMode) || 'poster';
  const frameParam = params.get('frame');

  const [frameMode, setFrameMode] = useState<CampaignFrameMode>(initialMode);
  const [scaleMode, setScaleMode] = useState<'preview540' | 'fit' | 'full'>(
    'fit'
  );
  const [showSafeZone, setShowSafeZone] = useState<boolean>(false);
  const [motionFrame, setMotionFrame] = useState<number | null>(
    frameParam !== null ? Number(frameParam) : null
  );

  // Clean 1920×1080 (2× → 4K 3840×2160) surface for headless PNG & PDF export
  if (isRenderMode) {
    return (
      <main className="render-stage">
        {motionFrame !== null ? (
          <ThanksgivingSequence frame={motionFrame} />
        ) : frameMode === 'poster' ? (
          <PosterCanvas />
        ) : (
          <ChapterFrameCanvas chapterId={frameMode} />
        )}
      </main>
    );
  }

  const previewScale =
    scaleMode === 'full' ? 1 : scaleMode === 'preview540' ? 0.5 : 0.7;

  return (
    <div className="studio-shell">
      <header className="studio-toolbar">
        <div className="studio-title">
          <span className="studio-dot" />
          <span>New Life Church — The Unspeakable Gift (16:9 Master)</span>
        </div>

        <div className="studio-controls">
          {FRAME_MODES.map((item) => (
            <button
              key={item.id}
              className={`studio-btn ${
                motionFrame === null && frameMode === item.id ? 'active' : ''
              }`}
              onClick={() => {
                setMotionFrame(null);
                setFrameMode(item.id);
              }}
            >
              {item.label}
            </button>
          ))}

          <span className="studio-divider" />

          {(['preview540', 'fit', 'full'] as const).map((s) => (
            <button
              key={s}
              className={`studio-btn ${scaleMode === s ? 'active' : ''}`}
              onClick={() => setScaleMode(s)}
            >
              {s === 'preview540'
                ? '960×540'
                : s === 'fit'
                ? '70%'
                : '1920×1080'}
            </button>
          ))}

          <button
            className={`studio-btn ${showSafeZone ? 'active' : ''}`}
            onClick={() => setShowSafeZone((v) => !v)}
          >
            5% Safe
          </button>

          <button
            className={`studio-btn ${motionFrame !== null ? 'active' : ''}`}
            onClick={() =>
              setMotionFrame((cur) =>
                cur === null ? MOTION_TIMELINE.durationInFrames : null
              )
            }
          >
            {motionFrame === null ? 'Motion Scrub' : 'Static View'}
          </button>
        </div>
      </header>

      {motionFrame !== null && (
        <div
          className="studio-toolbar"
          style={{ maxWidth: 1440, justifyContent: 'flex-start', gap: 16 }}
        >
          <span
            style={{
              fontSize: 11,
              letterSpacing: '0.14em',
              color: '#DFC596',
              minWidth: 190,
            }}
          >
            FRAME {motionFrame} / {MOTION_TIMELINE.durationInFrames} (
            {(motionFrame / MOTION_TIMELINE.fps).toFixed(1)}s)
          </span>
          <input
            type="range"
            min={0}
            max={MOTION_TIMELINE.durationInFrames}
            value={motionFrame}
            onChange={(e) => setMotionFrame(Number(e.target.value))}
            style={{ flex: 1, accentColor: '#60BC67' }}
          />
        </div>
      )}

      <main className="studio-stage">
        <div
          className="poster-frame-wrapper"
          style={{
            width: CANVAS.width * previewScale,
            height: CANVAS.height * previewScale,
          }}
        >
          <div
            style={{
              width: CANVAS.width,
              height: CANVAS.height,
              transform: `scale(${previewScale})`,
              transformOrigin: 'top left',
            }}
          >
            {motionFrame !== null ? (
              <ThanksgivingSequence
                frame={motionFrame}
                showSafeZone={showSafeZone}
              />
            ) : frameMode === 'poster' ? (
              <PosterCanvas showSafeZone={showSafeZone} />
            ) : (
              <ChapterFrameCanvas
                chapterId={frameMode}
                showSafeZone={showSafeZone}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
