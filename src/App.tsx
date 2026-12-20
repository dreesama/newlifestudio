import React, { useMemo, useState } from 'react';
import { PosterCanvas } from './components/PosterCanvas';
import {
  LandscapeSceneMode,
  PosterLayoutMode,
} from './components/layers/BackgroundLandscapeLayer';
import { ScriptFontOption } from './components/layers/HeadlineLayer';
import { CANVAS } from './tokens/designTokens';
import { MOTION_TIMELINE } from './motion/animationConfig';
import { ThanksgivingSequence } from './motion/ThanksgivingSequence';

export const App: React.FC = () => {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const isRenderMode = params.get('render') === 'true';
  const initialLayout = (params.get('layout') as PosterLayoutMode) || 'radiant';
  const initialScene = (params.get('scene') as LandscapeSceneMode) || 'sunrise';
  const initialScript = (params.get('script') as ScriptFontOption) || 'alex';
  const frameParam = params.get('frame');

  const [layout, setLayout] = useState<PosterLayoutMode>(initialLayout);
  const [scene, setScene] = useState<LandscapeSceneMode>(initialScene);
  const [scriptFont, setScriptFont] = useState<ScriptFontOption>(initialScript);
  const [scaleMode, setScaleMode] = useState<'distance' | 'fit' | 'full'>('fit');
  const [showSafeZone, setShowSafeZone] = useState<boolean>(false);
  const [motionFrame, setMotionFrame] = useState<number | null>(
    frameParam !== null ? Number(frameParam) : null
  );

  if (isRenderMode) {
    return (
      <main className="render-stage">
        {motionFrame !== null ? (
          <ThanksgivingSequence
            frame={motionFrame}
            layout={layout}
            scene={scene}
            scriptFont={scriptFont}
          />
        ) : (
          <PosterCanvas layout={layout} scene={scene} scriptFont={scriptFont} />
        )}
      </main>
    );
  }

  const previewScale = scaleMode === 'full' ? 1 : scaleMode === 'distance' ? 0.5 : 0.7;

  return (
    <div className="studio-shell">
      <header className="studio-toolbar">
        <div className="studio-title">
          <span className="studio-dot" />
          <span>New Life Church — The Unspeakable Gift (16:9 4K TV Master)</span>
        </div>

        <div className="studio-controls">
          {(['alex', 'greatvibes', 'kaushan'] as ScriptFontOption[]).map((sf) => (
            <button
              key={sf}
              className={`studio-btn ${scriptFont === sf ? 'active' : ''}`}
              onClick={() => setScriptFont(sf)}
            >
              {sf === 'alex' ? 'Alex Brush' : sf === 'greatvibes' ? 'Great Vibes' : 'Kaushan'}
            </button>
          ))}

          <span className="studio-divider" />

          {(['sunrise', 'forest'] as LandscapeSceneMode[]).map((s) => (
            <button
              key={s}
              className={`studio-btn ${scene === s ? 'active' : ''}`}
              onClick={() => setScene(s)}
            >
              {s === 'sunrise' ? 'Golden Sunrise 4K' : 'Golden Forest'}
            </button>
          ))}

          <span className="studio-divider" />

          {(['radiant', 'editorial'] as PosterLayoutMode[]).map((mode) => (
            <button
              key={mode}
              className={`studio-btn ${layout === mode ? 'active' : ''}`}
              onClick={() => setLayout(mode)}
            >
              {mode === 'radiant' ? 'Radiant' : 'Deep'}
            </button>
          ))}

          <span className="studio-divider" />

          {(['distance', 'fit', 'full'] as const).map((s) => (
            <button
              key={s}
              className={`studio-btn ${scaleMode === s ? 'active' : ''}`}
              onClick={() => setScaleMode(s)}
            >
              {s === 'distance' ? '960×540 TV' : s === 'fit' ? '70%' : '100%'}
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
              setMotionFrame((cur) => (cur === null ? MOTION_TIMELINE.durationInFrames : null))
            }
          >
            {motionFrame === null ? 'Motion Scrub' : 'Static TV'}
          </button>
        </div>
      </header>

      {motionFrame !== null && (
        <div
          className="studio-toolbar"
          style={{ maxWidth: 1440, justifyContent: 'flex-start', gap: 16 }}
        >
          <span style={{ fontSize: 11, letterSpacing: '0.14em', color: '#FFE08A', minWidth: 175 }}>
            FRAME {motionFrame} / {MOTION_TIMELINE.durationInFrames} ({(motionFrame / 60).toFixed(1)}s)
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
                layout={layout}
                scene={scene}
                scriptFont={scriptFont}
                showSafeZone={showSafeZone}
              />
            ) : (
              <PosterCanvas
                layout={layout}
                scene={scene}
                scriptFont={scriptFont}
                showSafeZone={showSafeZone}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
