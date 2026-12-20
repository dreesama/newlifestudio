import React, { useEffect, useRef, useState } from 'react';
import { renderPdfPageToCanvas } from '../lib/pdfRenderer';

interface PdfPageCanvasProps {
  url: string;
  page: number;
  targetWidth?: number;
  className?: string;
  onLoaded?: (totalPages: number) => void;
}

export const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  url,
  page,
  targetWidth = 1280,
  className = '',
  onLoaded,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    async function draw() {
      if (!canvasRef.current || !url) return;
      try {
        const res = await renderPdfPageToCanvas(url, page, canvasRef.current, targetWidth);
        if (!cancelled && onLoaded) {
          onLoaded(res.totalPages);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to render PDF slide');
        }
      }
    }

    void draw();
    return () => {
      cancelled = true;
    };
  }, [url, page, targetWidth]);

  if (error) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-black text-zinc-400 text-xs p-4 text-center gap-1">
        <span className="font-medium text-zinc-200">PDF slide unavailable</span>
        <span className="text-[11px] text-zinc-500">Select or re-import a PDF presentation</span>
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      className={`max-w-full max-h-full object-contain block ${className}`}
    />
  );
};
