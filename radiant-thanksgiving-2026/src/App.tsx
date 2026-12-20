import React, { useEffect, useMemo, useState } from 'react';
import { PosterCanvas } from './components/PosterCanvas';
import {
  LandscapeSceneMode,
  PosterLayoutMode,
} from './components/layers/BackgroundLandscapeLayer';
import { ScriptFontOption } from './components/layers/HeadlineLayer';
import { CANVAS } from './tokens/designTokens';
import { MOTION_TIMELINE } from './motion/animationConfig';
import { ThanksgivingSequence } from './motion/ThanksgivingSequence';

declare global {
  interface Window {
    __SET_LOOP_FRAME__?: (frame: number) => void;
  }
}

export const App: React.FC = () => {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const isRenderMode = params.get('render') === 'true';
  const isVideoMode = params.get('video') === 'true';
  const initialLayout = (params.get('layout') as PosterLayoutMode) || 'radiant';
  const initialScene = (params.get('scene') as LandscapeSceneMode) || 'sunrise';
  const initialScript = (params.get('script') as ScriptFontOption) || 'alex';
  const frameParam = params.get('frame');

  const [layout] = useState<PosterLayoutMode>(initialLayout);
  const [scene, setScene] = useState<LandscapeSceneMode>(initialScene);
  const [scriptFont, setScriptFont] = useState<ScriptFontOption>(initialScript);
  const [scaleMode, setScaleMode] = useState<'distance' | 'fit' | 'full'>('fit');
  const [showSafeZone, setShowSafeZone] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(!isRenderMode && !isVideoMode);
  const [motionFrame, setMotionFrame] = useState<number>(
    frameParam !== null ? Number(frameParam) : 0
  );
  const [showStatic, setShowStatic] = useState<boolean>(
    isRenderMode && !isVideoMode && frameParam === null
  );

  // Fast deterministic frame stepping hook for headless 60 FPS video capture
  useEffect(() => {
    window.__SET_LOOP_FRAME__ = (f: number) => {
      setShowStatic(false);
      setMotionFrame(f);
    };
    return () => {
      delete window.__SET_LOOP_FRAME__;
    };
  }, []);

  // Live 60 FPS preview playback in interactive Studio Review mode
  useEffect(() => {
    if (isRenderMode || isVideoMode || showStatic || !isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();
    let acc = 0;
    const frameMs = 1000 / MOTION_TIMELINE.fps;

    const tick = (now: number) => {
      acc += now - lastTime;
      lastTime = now;
      if (acc >= frameMs) {
        const advance = Math.floor(acc / frameMs);
        acc -= advance * frameMs;
        setMotionFrame((f) => (f + advance) % MOTION_TIMELINE.loopDurationInFrames);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRenderMode, isVideoMode, showStatic, isPlaying]);

  if (isRenderMode || isVideoMode) {
    return (
      <main className="render-stage">
        {!showStatic ? (
          <ThanksgivingSequence
            frame={motionFrame}
            layout={layout}
            scene={scene}
            scriptFont={scriptFont}
            shaderDpr={isVideoMode ? 1 : 2}
          />
        ) : (
          <PosterCanvas
            layout={layout}
            scene={scene}
            scriptFont={scriptFont}
            shaderDpr={2}
          />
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
          <span>New Life Church — Royal Burgundy & Gold Live 60 FPS Loop</span>
        </div>
        <div className="studio-controls">
          <button
            className={`studio-btn ${!showStatic && isPlaying ? 'active' : ''}`}
            onClick={() => {
              setShowStatic(false);
              setIsPlaying((p) => !p);
            }}
          >
            {!showStatic && isPlaying ? 'Pause Loop' : 'Play Live Loop'}
          </button>
          <button
            className={`studio-btn ${showStatic ? 'active' : ''}`}
            onClick={() => {
              setIsPlaying(false);
              setShowStatic((s) => !s);
            }}
          >
            {showStatic ? 'Static Poster' : 'View Static'}
          </button>
          <span className="studio-divider" />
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
              {s === 'sunrise' ? 'Golden Sunrise' : 'Golden Forest'}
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
        </div>
      </header>

      {!showStatic && (
        <div className="studio-toolbar" style={{ maxWidth: 1440, justifyContent: 'flex-start', gap: 16 }}>
          <span style={{ fontSize: 11, letterSpacing: '0.14em', color: '#FFE08A', minWidth: 190 }}>
            LOOP FRAME {motionFrame} / {MOTION_TIMELINE.loopDurationInFrames} ({(motionFrame / 60).toFixed(2)}s / 12.0s)
          </span>
          <input
            type="range"
            min={0}
            max={MOTION_TIMELINE.loopDurationInFrames - 1}
            value={motionFrame}
            onChange={(e) => {
              setIsPlaying(false);
              setMotionFrame(Number(e.target.value));
            }}
            style={{ flex: 1, accentColor: '#AD1C36' }}
          />
        </div>
      )}

      <main className="studio-stage">
        <div
          className="poster-frame-wrapper"
          style={{ width: CANVAS.width * previewScale, height: CANVAS.height * previewScale }}
        >
          <div
            style={{
              width: CANVAS.width,
              height: CANVAS.height,
              transform: `scale(${previewScale})`,
              transformOrigin: 'top left',
            }}
          >
            {!showStatic ? (
              <ThanksgivingSequence
                frame={motionFrame}
                layout={layout}
                scene={scene}
                scriptFont={scriptFont}
                shaderDpr={1}
                showSafeZone={showSafeZone}
              />
            ) : (
              <PosterCanvas
                layout={layout}
                scene={scene}
                scriptFont={scriptFont}
                shaderDpr={2}
                showSafeZone={showSafeZone}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
