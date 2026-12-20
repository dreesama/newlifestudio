import React from 'react';
import type { SlideTweak } from '../../shared/types';

function hexToRgba(hex: string, opacityPct: number): string {
  const clean = (hex || '#0d0d10').replace('#', '');
  const a = Math.max(0, Math.min(1, opacityPct / 100));
  if (clean.length !== 6) return `rgba(13, 13, 16, ${a})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export const SlideTweakOverlay: React.FC<{ tweak: SlideTweak | null | undefined }> = ({ tweak }) => {
  if (!tweak) return null;
  const hasText = Boolean(tweak.overlayText.trim() || tweak.overlaySubtext.trim());
  if (!hasText) return null;

  if (tweak.replaceMode) {
    return (
      <div
        className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center px-[8%] py-[6%]"
        style={{ backgroundColor: tweak.backgroundColor || '#0d0d10' }}
      >
        {tweak.overlayText && (
          <div
            className="font-bold leading-snug whitespace-pre-wrap max-w-5xl"
            style={{ color: tweak.textColor || '#FFFFFF', fontSize: `${tweak.fontSize || 42}px` }}
          >
            {tweak.overlayText}
          </div>
        )}
        {tweak.overlaySubtext && (
          <div
            className="mt-4 text-2xl opacity-80 font-medium"
            style={{ color: tweak.textColor || '#FFFFFF' }}
          >
            {tweak.overlaySubtext}
          </div>
        )}
      </div>
    );
  }

  const posClass =
    tweak.position === 'top'
      ? 'justify-start pt-[5%]'
      : tweak.position === 'center'
        ? 'justify-center'
        : 'justify-end pb-[5%]';

  return (
    <div className={`absolute inset-0 z-20 pointer-events-none flex flex-col items-center px-[6%] ${posClass}`}>
      <div
        className="max-w-[88%] px-8 py-4 rounded-lg backdrop-blur-md text-center shadow-2xl border border-white/15"
        style={{ backgroundColor: hexToRgba(tweak.backgroundColor, tweak.backgroundOpacity) }}
      >
        {tweak.overlayText && (
          <div
            className="font-bold leading-snug whitespace-pre-wrap"
            style={{ color: tweak.textColor || '#FFFFFF', fontSize: `${tweak.fontSize || 38}px` }}
          >
            {tweak.overlayText}
          </div>
        )}
        {tweak.overlaySubtext && (
          <div
            className="mt-1.5 text-lg opacity-80"
            style={{ color: tweak.textColor || '#FFFFFF' }}
          >
            {tweak.overlaySubtext}
          </div>
        )}
      </div>
    </div>
  );
};
