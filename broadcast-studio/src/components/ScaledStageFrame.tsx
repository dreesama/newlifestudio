import React, { useEffect, useRef, useState } from 'react';

interface ScaledStageFrameProps {
  children: React.ReactNode;
  className?: string;
  checkerboard?: boolean;
}

/**
 * Pixel-accurate 16:9 (1920×1080) live monitor viewport.
 * Automatically computes exact scale = containerWidth / 1920 via ResizeObserver
 * so operator previews match OBS Browser Sources 1:1 with zero text clipping or distortion.
 */
export const ScaledStageFrame: React.FC<ScaledStageFrameProps> = ({
  children,
  className = '',
  checkerboard = false,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.25);
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden'
  );

  useEffect(() => {
    const onVis = () => setPageVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / 1920);
    };
    update();

    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      className={`relative aspect-video w-full overflow-hidden bg-black ${className}`}
      style={
        checkerboard
          ? {
              backgroundColor: '#0c0c0e',
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.07) 1px, transparent 0)',
              backgroundSize: '14px 14px',
            }
          : undefined
      }
    >
      {pageVisible ? (
        <div
          className="w-[1920px] h-[1080px] origin-top-left pointer-events-none"
          style={{ transform: `scale(${scale})` }}
        >
          {children}
        </div>
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[11px] text-zinc-600">
          Preview paused in background
        </div>
      )}
    </div>
  );
};
