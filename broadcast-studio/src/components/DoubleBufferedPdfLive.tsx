import React, { useEffect, useRef, useState } from 'react';
import { renderPdfPageToCanvas } from '../lib/pdfRenderer';

interface DoubleBufferedPdfLiveProps {
  url: string;
  page: number;
}

/**
 * Zero-Flash Double-Buffered Live PDF Renderer for OBS /presentation/live.
 * Renders the upcoming Canva PDF page onto an inactive offscreen canvas first,
 * then crossfades smoothly so live slides never blink black.
 */
export const DoubleBufferedPdfLive: React.FC<DoubleBufferedPdfLiveProps> = ({ url, page }) => {
  const canvasARef = useRef<HTMLCanvasElement | null>(null);
  const canvasBRef = useRef<HTMLCanvasElement | null>(null);
  const [activeSlot, setActiveSlot] = useState<'A' | 'B'>('A');
  const activeSlotRef = useRef<'A' | 'B'>('A');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    async function renderNext() {
      const nextSlot = activeSlotRef.current === 'A' ? 'B' : 'A';
      const targetCanvas = nextSlot === 'A' ? canvasARef.current : canvasBRef.current;
      if (!targetCanvas || !url) return;

      try {
        await renderPdfPageToCanvas(url, page, targetCanvas, 1920);
        if (!cancelled) {
          activeSlotRef.current = nextSlot;
          setActiveSlot(nextSlot);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'PDF render error');
        }
      }
    }

    void renderNext();
    return () => {
      cancelled = true;
    };
  }, [url, page]);

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-black text-red-400 text-sm p-6">
        Canva PDF Render Error: {error}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
      <canvas
        ref={canvasARef}
        className={`absolute max-w-full max-h-full object-contain transition-opacity duration-300 ease-out ${
          activeSlot === 'A' ? 'opacity-100 z-10' : 'opacity-0 z-0'
        }`}
      />
      <canvas
        ref={canvasBRef}
        className={`absolute max-w-full max-h-full object-contain transition-opacity duration-300 ease-out ${
          activeSlot === 'B' ? 'opacity-100 z-10' : 'opacity-0 z-0'
        }`}
      />
    </div>
  );
};
