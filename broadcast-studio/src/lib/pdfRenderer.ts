import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const docCache = new Map<string, Promise<pdfjsLib.PDFDocumentProxy>>();

export function loadPdfDocument(url: string): Promise<pdfjsLib.PDFDocumentProxy> {
  let cached = docCache.get(url);
  if (!cached) {
    const task = pdfjsLib.getDocument({
      url,
      cMapPacked: true,
    });
    cached = task.promise.catch((err) => {
      docCache.delete(url);
      throw err;
    });
    docCache.set(url, cached);
  }
  return cached;
}

export async function getPdfPageCountFromFile(file: File): Promise<number> {
  const buf = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buf }).promise;
  const count = doc.numPages;
  await doc.destroy();
  return count;
}

export async function renderPdfPageToCanvas(
  url: string,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  targetWidth: number
): Promise<{ width: number; height: number; totalPages: number }> {
  const doc = await loadPdfDocument(url);
  const safePage = Math.max(1, Math.min(doc.numPages, pageNumber));
  const page = await doc.getPage(safePage);
  const baseViewport = page.getViewport({ scale: 1 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const scale = (targetWidth / baseViewport.width) * dpr;
  const viewport = page.getViewport({ scale });

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: ctx,
    viewport,
  }).promise;

  return {
    width: baseViewport.width,
    height: baseViewport.height,
    totalPages: doc.numPages,
  };
}
