import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  FileText,
  FileUp,
  MonitorOff,
  Plus,
  Radio,
  RotateCcw,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type {
  BroadcastState,
  PptxElement,
  PptxSlideData,
  Presentation,
  SlideTweak,
} from '../../shared/types';
import { apiJson, apiUpload, formatBytes } from '../lib/api';
import { useLibrarySync } from '../lib/socket';
import { getPdfPageCountFromFile } from '../lib/pdfRenderer';
import { PdfPageCanvas } from '../components/PdfPageCanvas';
import { PptxSlideCanvas } from '../components/PptxSlideCanvas';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { SlideTweakOverlay } from '../components/SlideTweakOverlay';
import { ModularWorkspace } from '../components/ModularDock';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface PresentationsPageProps {
  state: BroadcastState;
  emit: (event: string, payload?: unknown) => void;
}

export const PresentationsPage: React.FC<PresentationsPageProps> = ({ state, emit }) => {
  const [presentations, setPresentations] = useState<Presentation[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [previewPage, setPreviewPage] = useState(1);
  const [detectedPages, setDetectedPages] = useState<number>(1);
  const [uploading, setUploading] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Presentation | null>(null);

  // PDF slide overlay tweaks
  const [tweaksMap, setTweaksMap] = useState<Record<number, SlideTweak>>({});
  const [showEditor, setShowEditor] = useState(false);
  const [tweakDraft, setTweakDraft] = useState<SlideTweak | null>(null);

  // Native Editable PPTX slides state
  const [pptxSlides, setPptxSlides] = useState<PptxSlideData[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [pptxSaveState, setPptxSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const pptxSaveTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadPresentations = async () => {
    try {
      const list = await apiJson<Presentation[]>('/api/presentations');
      setPresentations(list);
      if (list.length > 0 && selectedId === null) {
        const livePres = list.find((p) => p.id === state.presentation.presentationId);
        setSelectedId(livePres ? livePres.id : list[0].id);
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadPresentations();
  }, []);

  const selected = presentations.find((p) => p.id === selectedId) || null;

  useLibrarySync(['presentations'], () => {
    void loadPresentations();
    if (selected?.id) {
      if (selected.format === 'pptx') {
        apiJson<PptxSlideData[]>(`/api/presentations/${selected.id}/slides`)
          .then(setPptxSlides)
          .catch(() => {});
      } else {
        apiJson<Record<number, SlideTweak>>(`/api/presentations/${selected.id}/tweaks`)
          .then(setTweaksMap)
          .catch(() => {});
      }
    }
  });
  const isPptx = selected?.format === 'pptx';
  const totalPages = isPptx
    ? Math.max(1, pptxSlides.length || selected?.pageCount || 1)
    : Math.max(selected?.pageCount || 1, detectedPages);
  const currentPptxSlide = isPptx
    ? pptxSlides.find((s) => s.pageNumber === previewPage) || pptxSlides[0] || null
    : null;
  const selectedElement =
    currentPptxSlide?.elements.find((el) => el.id === selectedElementId) || null;

  useEffect(() => {
    setPreviewPage(1);
    setSelectedElementId(null);
    setDetectedPages(selected?.pageCount || 1);
    if (!selected?.id) {
      setTweaksMap({});
      setPptxSlides([]);
      return;
    }
    if (selected.format === 'pptx') {
      setTweaksMap({});
      apiJson<PptxSlideData[]>(`/api/presentations/${selected.id}/slides`)
        .then((slides) => {
          setPptxSlides(slides);
          const firstText = slides[0]?.elements.find((e) => e.type === 'text');
          setSelectedElementId(firstText?.id || null);
        })
        .catch(() => setPptxSlides([]));
    } else {
      setPptxSlides([]);
      apiJson<Record<number, SlideTweak>>(`/api/presentations/${selected.id}/tweaks`)
        .then(setTweaksMap)
        .catch(() => setTweaksMap({}));
    }
  }, [selected?.id, selected?.format]);

  useEffect(() => {
    if (isPptx && currentPptxSlide) {
      if (!currentPptxSlide.elements.some((e) => e.id === selectedElementId)) {
        const firstText = currentPptxSlide.elements.find((e) => e.type === 'text');
        setSelectedElementId(firstText?.id || null);
      }
    }
  }, [previewPage, isPptx]);

  useEffect(() => {
    if (!selected || isPptx) {
      setTweakDraft(null);
      return;
    }
    const existing = tweaksMap[previewPage];
    setTweakDraft(
      existing
        ? structuredClone(existing)
        : {
            presentationId: selected.id,
            pageNumber: previewPage,
            overlayText: '',
            overlaySubtext: '',
            position: 'bottom',
            textColor: '#FFFFFF',
            backgroundColor: '#0D0D10',
            backgroundOpacity: 88,
            fontSize: 36,
            zoom: 1,
            replaceMode: false,
          }
    );
  }, [selected?.id, previewPage, tweaksMap, isPptx]);

  const schedulePptxSave = (presId: number, updatedSlide: PptxSlideData) => {
    setPptxSaveState('saving');
    if (pptxSaveTimerRef.current) window.clearTimeout(pptxSaveTimerRef.current);
    pptxSaveTimerRef.current = window.setTimeout(async () => {
      try {
        await apiJson(`/api/presentations/${presId}/slides/${updatedSlide.pageNumber}`, {
          method: 'PUT',
          body: JSON.stringify(updatedSlide),
        });
        setPptxSaveState('saved');
      } catch {
        setPptxSaveState('idle');
      }
    }, 350);
  };

  const mutateCurrentPptxSlide = (updater: (slide: PptxSlideData) => PptxSlideData) => {
    if (!selected || !currentPptxSlide) return;
    const nextSlide = updater(currentPptxSlide);
    setPptxSlides((prev) =>
      prev.map((s) => (s.pageNumber === nextSlide.pageNumber ? nextSlide : s))
    );
    schedulePptxSave(selected.id, nextSlide);
  };

  const updateSelectedElement = (patch: Partial<PptxElement>) => {
    if (!selectedElementId) return;
    mutateCurrentPptxSlide((s) => ({
      ...s,
      elements: s.elements.map((el) => (el.id === selectedElementId ? { ...el, ...patch } : el)),
    }));
  };

  const addTextBoxToSlide = () => {
    if (!currentPptxSlide) return;
    const newEl: PptxElement = {
      id: `el-${Date.now()}`,
      type: 'text',
      x: 12,
      y: 38,
      w: 76,
      h: 22,
      text: 'New Text Block',
      fontSize: 56,
      fontWeight: 'bold',
      fontStyle: 'normal',
      color: '#FFFFFF',
      align: 'center',
    };
    mutateCurrentPptxSlide((s) => ({ ...s, elements: [...s.elements, newEl] }));
    setSelectedElementId(newEl.id);
    setShowEditor(true);
  };

  const deleteSelectedElement = () => {
    if (!selectedElementId) return;
    mutateCurrentPptxSlide((s) => ({
      ...s,
      elements: s.elements.filter((el) => el.id !== selectedElementId),
    }));
    setSelectedElementId(null);
  };

  const addNewPptxSlide = async () => {
    if (!selected || !isPptx) return;
    const res = await apiJson<{ slide: PptxSlideData; slides: PptxSlideData[] }>(
      `/api/presentations/${selected.id}/slides`,
      {
        method: 'POST',
        body: JSON.stringify({
          backgroundColor: currentPptxSlide?.backgroundColor || '#111114',
          backgroundImageUrl: currentPptxSlide?.backgroundImageUrl || null,
        }),
      }
    );
    setPptxSlides(res.slides);
    setPreviewPage(res.slide.pageNumber);
    setShowEditor(true);
    await loadPresentations();
  };

  const deleteCurrentPptxSlide = async () => {
    if (!selected || !isPptx || pptxSlides.length <= 1) return;
    const res = await apiJson<{ slides: PptxSlideData[] }>(
      `/api/presentations/${selected.id}/slides/${previewPage}`,
      { method: 'DELETE' }
    );
    setPptxSlides(res.slides);
    setPreviewPage((p) => Math.max(1, Math.min(res.slides.length, p)));
    await loadPresentations();
  };

  const saveCurrentTweak = async (next: SlideTweak) => {
    if (!selected) return;
    setTweakDraft(next);
    const saved = await apiJson<SlideTweak>(
      `/api/presentations/${selected.id}/tweaks/${next.pageNumber}`,
      { method: 'PUT', body: JSON.stringify(next) }
    );
    setTweaksMap((prev) => ({ ...prev, [saved.pageNumber]: saved }));
  };

  const clearCurrentTweak = async () => {
    if (!selected) return;
    await apiJson(`/api/presentations/${selected.id}/tweaks/${previewPage}`, { method: 'DELETE' });
    setTweaksMap((prev) => {
      const next = { ...prev };
      delete next[previewPage];
      return next;
    });
  };

  const processPresentationFile = async (file: File) => {
    const lower = file.name.toLowerCase();
    const isPptxFile = lower.endsWith('.pptx');
    const isPdfFile = lower.endsWith('.pdf') || file.type === 'application/pdf';
    if (lower.endsWith('.ppt')) {
      setErrorMsg('Legacy .ppt files are binary PowerPoint 97-2003 files. Export as .pptx from Canva or PowerPoint first.');
      return;
    }
    if (!isPptxFile && !isPdfFile) {
      setErrorMsg('Please upload a PowerPoint (.pptx) or PDF (.pdf) presentation file.');
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', file.name.replace(/\.(pptx|pdf)$/i, ''));
      if (isPdfFile) {
        let count = 1;
        try {
          count = await getPdfPageCountFromFile(file);
        } catch {
          count = 1;
        }
        fd.append('pageCount', String(count));
      }
      const created = await apiUpload<Presentation & { slides?: PptxSlideData[] }>(
        '/api/presentations/upload',
        fd
      );
      await loadPresentations();
      setSelectedId(created.id);
      setPreviewPage(1);
      if (created.slides) {
        setPptxSlides(created.slides);
        setShowEditor(true);
      }
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : 'Presentation import failed';
      setErrorMsg(
        rawMsg === 'Failed to fetch'
          ? 'Upload connection was interrupted. Restart start-studio.bat so the latest PPTX server is running, then try again.'
          : rawMsg
      );
    } finally {
      setUploading(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processPresentationFile(file);
    e.target.value = '';
  };

  const handleRenameSave = async (id: number) => {
    if (!renameText.trim()) return;
    await apiJson(`/api/presentations/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ title: renameText.trim() }),
    });
    setRenamingId(null);
    await loadPresentations();
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await apiJson(`/api/presentations/${id}`, { method: 'DELETE' });
    if (selectedId === id) setSelectedId(null);
    await loadPresentations();
  };

  const takeLive = (pres: Presentation, page: number) => {
    const safePage = Math.max(1, Math.min(totalPages, page));
    const slideObj =
      pres.format === 'pptx' ? pptxSlides.find((s) => s.pageNumber === safePage) || null : null;
    emit('broadcast:presentation', {
      visible: true,
      blackScreen: false,
      presentationId: pres.id,
      title: pres.title,
      fileUrl: pres.fileUrl,
      format: pres.format,
      currentPage: safePage,
      totalPages,
      tweak: tweaksMap[safePage] || null,
      pptxSlide: slideObj,
    });
  };

  const stepLivePage = (delta: number) => {
    if (!state.presentation.visible || !state.presentation.fileUrl) return;
    const next = Math.max(
      1,
      Math.min(state.presentation.totalPages || 1, state.presentation.currentPage + delta)
    );
    emit('broadcast:presentation', { currentPage: next, blackScreen: false });
    if (selected && selected.id === state.presentation.presentationId) {
      setPreviewPage(next);
    }
  };

  const handlePdfLoaded = (actualPages: number) => {
    setDetectedPages(actualPages);
    if (selected && selected.format === 'pdf' && selected.pageCount !== actualPages) {
      apiJson(`/api/presentations/${selected.id}`, {
        method: 'PUT',
        body: JSON.stringify({ pageCount: actualPages }),
      })
        .then(() => loadPresentations())
        .catch(() => {});
    }
  };

  return (
    <div
      className="h-full flex flex-col relative"
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingFile(true);
      }}
      onDragLeave={() => setDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void processPresentationFile(file);
      }}
    >
      {draggingFile && (
        <div className="fixed inset-0 z-40 bg-[#0b0a09]/85 border-2 border-dashed border-[#f3d29a] flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <FileUp className="w-12 h-12 text-[#f3d29a] mx-auto mb-2" />
            <div className="font-serif-broadcast text-3xl font-bold text-[#FAF5EB]">
              Drop PPTX or PDF Presentation to Import
            </div>
            <div className="text-xs text-[#CFC2AC] mt-1">
              PPTX slides unpack with fully editable text &amp; HD artwork
            </div>
          </div>
        </div>
      )}

      {/* Clean Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-studio bg-studio-panel">
        <div className="flex items-center gap-2.5">
          <h1 className="text-base font-semibold text-studio-ink">Presentations</h1>
          {isPptx && (
            <span className="px-2 py-0.5 rounded bg-studio-surface border border-studio text-[10px] font-semibold uppercase text-studio-accent">
              Editable PPTX
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs cursor-pointer disabled:opacity-50"
          >
            <FileUp className="w-3.5 h-3.5" />
            {uploading ? 'Importing...' : 'Import PPTX / PDF'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pptx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            className="hidden"
            onChange={handleUploadFile}
          />
          <a
            href="/presentation/live"
            target="_blank"
            rel="noreferrer"
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs"
          >
            /presentation/live <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {errorMsg && (
        <div className="mx-5 mt-3 bg-red-950/50 border border-red-700 px-3.5 py-2 text-xs text-red-200 rounded">
          {errorMsg}
        </div>
      )}

      <ModularWorkspace
        workspaceId="presentations"
        className="flex-1 min-h-0"
        panels={[
          {
            id: 'library',
            title: 'Presentations',
            defaultWeight: 22,
            minWeight: 16,
            content: (
              <div className="h-full bg-studio-panel flex flex-col min-h-0">
                <div className="px-4 py-2.5 border-b border-studio text-xs font-medium text-studio-muted">
                  Library ({presentations.length})
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-white/6">
                  {presentations.map((pres) => {
                    const isSel = pres.id === selectedId;
                    const isLive =
                      state.presentation.visible && state.presentation.presentationId === pres.id;
                    return (
                      <div
                        key={pres.id}
                        onClick={() => setSelectedId(pres.id)}
                        className={`p-3 cursor-pointer transition-colors ${
                          isSel ? 'bg-studio-surface' : 'hover:bg-white/3'
                        }`}
                        style={isSel ? { boxShadow: 'inset 2px 0 0 var(--studio-accent)' } : undefined}
                      >
                        {renamingId === pres.id ? (
                          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={renameText}
                              onChange={(e) => setRenameText(e.target.value)}
                              className="studio-input flex-1 px-2 py-1 text-xs rounded"
                              autoFocus
                            />
                            <button
                              onClick={() => handleRenameSave(pres.id)}
                              className="p-1 btn-primary rounded cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setRenamingId(null)}
                              className="p-1 btn-surface rounded cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="w-4 h-4 text-studio-accent shrink-0" />
                                <span className="text-xs font-semibold text-studio-ink truncate">
                                  {pres.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="px-1.5 py-0.5 rounded bg-studio-app border border-studio text-[9px] font-semibold uppercase text-studio-muted">
                                  {pres.format === 'pptx' ? 'PPTX' : 'PDF'}
                                </span>
                                {isLive && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-[#e53935] text-white">
                                    LIVE
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center justify-between mt-1.5 text-[11px] text-studio-muted">
                              <span>
                                {pres.pageCount} slide{pres.pageCount === 1 ? '' : 's'} •{' '}
                                {formatBytes(pres.fileSize)}
                              </span>
                              <div
                                className="flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  onClick={() => {
                                    setRenamingId(pres.id);
                                    setRenameText(pres.title);
                                  }}
                                  className="p-1 text-studio-muted hover:text-studio-ink cursor-pointer"
                                  title="Rename"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => setDeleteTarget(pres)}
                                  className="p-1 text-studio-muted hover:text-red-400 cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                  {presentations.length === 0 && (
                    <div className="p-5 text-xs text-studio-muted text-center">
                      Import a PowerPoint (.pptx) for direct slide text editing, or a PDF (.pdf).
                    </div>
                  )}
                </div>
              </div>
            ),
          },
          {
            id: 'preview',
            title: 'Slide Preview & Editor',
            defaultWeight: 48,
            minWeight: 28,
            content: (
              <div className="h-full bg-studio-app flex flex-col overflow-hidden">
                <div className="px-4 py-2.5 border-b border-studio bg-studio-panel flex items-center justify-between">
                  <span className="text-xs font-semibold text-studio-ink">
                    {isPptx && showEditor ? 'Click Any Text Box on Slide to Edit' : 'Preview'}
                  </span>
                  {selected && (
                    <div className="flex items-center gap-2 text-xs">
                      {isPptx && pptxSaveState !== 'idle' && (
                        <span className="text-[11px] text-emerald-400">
                          {pptxSaveState === 'saving' ? 'Saving...' : 'Saved'}
                        </span>
                      )}
                      <span className="font-mono text-studio-muted">
                        Slide {previewPage} / {totalPages}
                      </span>
                    </div>
                  )}
                </div>

                {selected ? (
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {/* Large 16:9 Stage Preview */}
                    {isPptx && currentPptxSlide ? (
                      <ScaledStageFrame className="rounded border border-studio">
                        <PptxSlideCanvas
                          slide={currentPptxSlide}
                          interactive={showEditor}
                          selectedElementId={selectedElementId}
                          onSelectElement={(id) => {
                            setSelectedElementId(id);
                            setShowEditor(true);
                          }}
                        />
                      </ScaledStageFrame>
                    ) : (
                      <div className="aspect-video w-full bg-black border border-studio rounded flex items-center justify-center overflow-hidden relative">
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{
                            transform:
                              tweakDraft && tweakDraft.zoom > 1
                                ? `scale(${tweakDraft.zoom})`
                                : undefined,
                          }}
                        >
                          <PdfPageCanvas
                            url={selected.fileUrl}
                            page={previewPage}
                            targetWidth={960}
                            onLoaded={handlePdfLoaded}
                          />
                        </div>
                        <SlideTweakOverlay tweak={tweakDraft} />
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          disabled={previewPage <= 1}
                          onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                          className="btn-surface inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" /> Prev
                        </button>
                        <button
                          disabled={previewPage >= totalPages}
                          onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
                          className="btn-surface inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs disabled:opacity-40 cursor-pointer"
                        >
                          Next <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setShowEditor((v) => !v)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs cursor-pointer ${
                            showEditor ? 'btn-primary' : 'btn-surface'
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {isPptx ? 'Edit Slide Content' : `Tweak Slide #${previewPage}`}
                        </button>
                      </div>

                      <button
                        onClick={() => takeLive(selected, previewPage)}
                        className="btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-semibold cursor-pointer"
                      >
                        Take Slide #{previewPage} Live
                      </button>
                    </div>

                    {/* === NATIVE PPTX TEXT-ONLY EDITOR (PRESERVES ORIGINAL CANVA BACKGROUND & ARTWORK) === */}
                    {isPptx && showEditor && currentPptxSlide && (
                      <div className="studio-rack rounded p-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-studio pb-2">
                          <div>
                            <span className="font-semibold text-studio-ink">
                              Slide #{previewPage} Text Editor
                            </span>
                            <span className="ml-2 text-[11px] text-studio-muted">
                              Original background &amp; elements stay intact
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={addTextBoxToSlide}
                              className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] cursor-pointer"
                            >
                              <Type className="w-3 h-3" /> + Text Box
                            </button>
                            <button
                              onClick={async () => {
                                if (!selected) return;
                                try {
                                  const res = await apiJson<{ slides: PptxSlideData[] }>(
                                    `/api/presentations/${selected.id}/reparse`,
                                    { method: 'POST' }
                                  );
                                  setPptxSlides(res.slides);
                                  setErrorMsg(null);
                                } catch (err: unknown) {
                                  setErrorMsg(
                                    err instanceof Error ? err.message : 'Could not restore original PPTX.'
                                  );
                                }
                              }}
                              className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] cursor-pointer"
                              title="Restore original backgrounds, fonts, and layout from the uploaded .pptx file"
                            >
                              <RotateCcw className="w-3 h-3" /> Restore Original
                            </button>
                            {pptxSlides.length > 1 && (
                              <button
                                onClick={deleteCurrentPptxSlide}
                                className="btn-surface px-2 py-1 rounded text-[11px] text-red-300 cursor-pointer"
                                title="Delete this slide"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Text Elements Picker Pills */}
                        <div className="flex flex-wrap gap-1.5">
                          {currentPptxSlide.elements
                            .filter((el) => el.type === 'text')
                            .map((el, idx) => (
                              <button
                                key={el.id}
                                onClick={() => setSelectedElementId(el.id)}
                                className={`px-2.5 py-1 rounded text-[11px] max-w-[200px] truncate border cursor-pointer ${
                                  selectedElementId === el.id
                                    ? 'btn-primary border-transparent'
                                    : 'bg-studio-app border-studio text-studio-muted hover:text-studio-ink'
                                }`}
                              >
                                Text {idx + 1}: {(el.text || '').split('\n')[0] || 'Empty'}
                              </button>
                            ))}
                        </div>

                        {selectedElement && selectedElement.type === 'text' ? (
                          <div className="space-y-3 pt-1">
                            <textarea
                              rows={3}
                              value={selectedElement.text || ''}
                              onChange={(e) => updateSelectedElement({ text: e.target.value })}
                              className="studio-input w-full p-2.5 rounded text-sm"
                              placeholder="Edit slide text..."
                            />
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                              <label className="block">
                                <span className="text-[10px] text-studio-muted">
                                  Size ({selectedElement.fontSize || 54}px)
                                </span>
                                <input
                                  type="range"
                                  min={22}
                                  max={132}
                                  value={selectedElement.fontSize || 54}
                                  onChange={(e) =>
                                    updateSelectedElement({ fontSize: Number(e.target.value) })
                                  }
                                  className="w-full mt-1"
                                />
                              </label>
                              <label className="block">
                                <span className="text-[10px] text-studio-muted">Text Color</span>
                                <input
                                  type="color"
                                  value={selectedElement.color || '#FFFFFF'}
                                  onChange={(e) => updateSelectedElement({ color: e.target.value })}
                                  className="w-full h-7 mt-1 bg-transparent border border-studio rounded cursor-pointer"
                                />
                              </label>
                              <label className="block">
                                <span className="text-[10px] text-studio-muted">Align</span>
                                <select
                                  value={selectedElement.align || 'left'}
                                  onChange={(e) =>
                                    updateSelectedElement({
                                      align: e.target.value as 'left' | 'center' | 'right',
                                    })
                                  }
                                  className="studio-input w-full mt-1 px-2 py-1 rounded text-xs"
                                >
                                  <option value="left">Left</option>
                                  <option value="center">Center</option>
                                  <option value="right">Right</option>
                                </select>
                              </label>
                              <div className="flex items-end gap-1">
                                <button
                                  onClick={() =>
                                    updateSelectedElement({
                                      fontWeight:
                                        selectedElement.fontWeight === 'bold' ? 'normal' : 'bold',
                                    })
                                  }
                                  className={`flex-1 py-1.5 rounded font-bold cursor-pointer ${
                                    selectedElement.fontWeight === 'bold'
                                      ? 'btn-primary'
                                      : 'btn-surface'
                                  }`}
                                >
                                  B
                                </button>
                                <button
                                  onClick={() =>
                                    updateSelectedElement({
                                      fontStyle:
                                        selectedElement.fontStyle === 'italic' ? 'normal' : 'italic',
                                    })
                                  }
                                  className={`flex-1 py-1.5 rounded italic cursor-pointer ${
                                    selectedElement.fontStyle === 'italic'
                                      ? 'btn-primary'
                                      : 'btn-surface'
                                  }`}
                                >
                                  I
                                </button>
                              </div>
                              <div className="flex items-end">
                                <button
                                  onClick={deleteSelectedElement}
                                  className="w-full py-1.5 rounded btn-surface text-red-300 hover:border-red-500 cursor-pointer"
                                >
                                  Remove Box
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5 pt-1">
                              <label className="block">
                                <span className="text-[10px] text-studio-muted">
                                  X Position ({Math.round(selectedElement.x)}%)
                                </span>
                                <input
                                  type="range"
                                  min={0}
                                  max={90}
                                  value={selectedElement.x}
                                  onChange={(e) =>
                                    updateSelectedElement({ x: Number(e.target.value) })
                                  }
                                  className="w-full"
                                />
                              </label>
                              <label className="block">
                                <span className="text-[10px] text-studio-muted">
                                  Y Position ({Math.round(selectedElement.y)}%)
                                </span>
                                <input
                                  type="range"
                                  min={0}
                                  max={90}
                                  value={selectedElement.y}
                                  onChange={(e) =>
                                    updateSelectedElement({ y: Number(e.target.value) })
                                  }
                                  className="w-full"
                                />
                              </label>
                              <label className="block">
                                <span className="text-[10px] text-studio-muted">
                                  Width ({Math.round(selectedElement.w)}%)
                                </span>
                                <input
                                  type="range"
                                  min={15}
                                  max={100}
                                  value={selectedElement.w}
                                  onChange={(e) =>
                                    updateSelectedElement({ w: Number(e.target.value) })
                                  }
                                  className="w-full"
                                />
                              </label>
                            </div>
                          </div>
                        ) : (
                          <div className="text-studio-muted py-2">
                            Click any text box on the slide above or tap &ldquo;+ Text Box&rdquo; to add text.
                          </div>
                        )}
                      </div>
                    )}

                    {/* === PDF SLIDE OVERLAY TWEAK EDITOR === */}
                    {!isPptx && showEditor && tweakDraft && (
                      <div className="studio-rack rounded p-4 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-studio-ink">
                            Edit Slide #{previewPage} Overlay
                          </span>
                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-studio-muted cursor-pointer">
                              <input
                                type="checkbox"
                                checked={tweakDraft.replaceMode}
                                onChange={(e) =>
                                  saveCurrentTweak({
                                    ...tweakDraft,
                                    replaceMode: e.target.checked,
                                  })
                                }
                              />
                              Replace Full Slide
                            </label>
                            <button
                              onClick={clearCurrentTweak}
                              className="btn-surface px-2.5 py-1 rounded text-[11px] cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={2}
                          value={tweakDraft.overlayText}
                          onChange={(e) =>
                            saveCurrentTweak({ ...tweakDraft, overlayText: e.target.value })
                          }
                          placeholder="Overlay or replacement headline text..."
                          className="studio-input w-full p-2.5 rounded"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            value={tweakDraft.overlaySubtext}
                            onChange={(e) =>
                              saveCurrentTweak({ ...tweakDraft, overlaySubtext: e.target.value })
                            }
                            placeholder="Optional subtext / verse"
                            className="studio-input px-2.5 py-1.5 rounded"
                          />
                          <select
                            value={tweakDraft.position}
                            onChange={(e) =>
                              saveCurrentTweak({
                                ...tweakDraft,
                                position: e.target.value as SlideTweak['position'],
                              })
                            }
                            className="studio-input px-2.5 py-1.5 rounded"
                          >
                            <option value="bottom">Bottom Callout</option>
                            <option value="center">Center</option>
                            <option value="top">Top Callout</option>
                          </select>
                          <label className="flex items-center gap-1.5 text-[11px] text-studio-muted">
                            Zoom {tweakDraft.zoom.toFixed(2)}×
                            <input
                              type="range"
                              min={1}
                              max={1.4}
                              step={0.05}
                              value={tweakDraft.zoom}
                              onChange={(e) =>
                                saveCurrentTweak({ ...tweakDraft, zoom: Number(e.target.value) })
                              }
                              className="w-full"
                            />
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Slide Thumbnails Grid */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                          Slides ({totalPages}) — Click to Preview, Double-Click to Take Live
                        </span>
                        {isPptx && (
                          <button
                            onClick={addNewPptxSlide}
                            className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> Add Slide
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                          const isPrev = pageNum === previewPage;
                          const isLivePage =
                            state.presentation.visible &&
                            state.presentation.presentationId === selected.id &&
                            state.presentation.currentPage === pageNum;
                          const slideData = isPptx
                            ? pptxSlides.find((s) => s.pageNumber === pageNum)
                            : null;
                          return (
                            <div
                              key={pageNum}
                              onClick={() => setPreviewPage(pageNum)}
                              onDoubleClick={() => takeLive(selected, pageNum)}
                              className={`p-1.5 rounded border cursor-pointer transition-colors ${
                                isLivePage
                                  ? 'bg-red-950/30 border-[#e53935]'
                                  : isPrev
                                    ? 'bg-studio-surface'
                                    : 'bg-studio-panel border-studio hover:border-white/25'
                              }`}
                              style={
                                !isLivePage && isPrev
                                  ? { borderColor: 'var(--studio-accent)' }
                                  : undefined
                              }
                            >
                              {isPptx && slideData ? (
                                <ScaledStageFrame className="rounded-xs">
                                  <PptxSlideCanvas slide={slideData} />
                                </ScaledStageFrame>
                              ) : (
                                <div className="aspect-video bg-black flex items-center justify-center overflow-hidden">
                                  <PdfPageCanvas
                                    url={selected.fileUrl}
                                    page={pageNum}
                                    targetWidth={280}
                                  />
                                </div>
                              )}
                              <div className="flex items-center justify-between mt-1 px-0.5 text-[10px]">
                                <span className="font-mono text-studio-muted">Slide {pageNum}</span>
                                {isLivePage && (
                                  <span className="px-1 rounded bg-[#e53935] text-white font-bold uppercase">
                                    LIVE
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-studio-muted p-6">
                    Import a PowerPoint (.pptx) or PDF presentation to begin.
                  </div>
                )}
              </div>
            ),
          },
          {
            id: 'live',
            title: 'Live Output',
            defaultWeight: 30,
            minWeight: 22,
            content: (
              <div className="h-full bg-studio-panel p-4 space-y-4 overflow-y-auto">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-red-400">
                      <Radio className="w-3.5 h-3.5" /> Live Output
                    </span>
                    <span className="text-[11px] font-mono text-studio-muted">
                      {state.presentation.visible
                        ? `${state.presentation.currentPage} / ${state.presentation.totalPages}`
                        : 'OFF'}
                    </span>
                  </div>
                  <div className="aspect-video w-full bg-black border border-studio rounded flex items-center justify-center overflow-hidden">
                    {state.emergencyBlank ||
                    state.presentation.blackScreen ||
                    !state.presentation.visible ||
                    (!state.presentation.fileUrl && !state.presentation.pptxSlide) ? (
                      <div className="text-xs uppercase tracking-wider text-studio-muted">
                        {state.emergencyBlank
                          ? 'EMERGENCY BLANK'
                          : state.presentation.blackScreen
                            ? 'BLACK SCREEN'
                            : 'STANDBY'}
                      </div>
                    ) : state.presentation.format === 'pptx' && state.presentation.pptxSlide ? (
                      <ScaledStageFrame className="w-full h-full">
                        <PptxSlideCanvas slide={state.presentation.pptxSlide} />
                      </ScaledStageFrame>
                    ) : (
                      state.presentation.fileUrl && (
                        <PdfPageCanvas
                          url={state.presentation.fileUrl}
                          page={state.presentation.currentPage}
                          targetWidth={720}
                        />
                      )
                    )}
                  </div>
                  <div className="text-[11px] text-studio-muted mt-1.5 truncate">
                    {state.presentation.visible ? state.presentation.title : 'Standby'}
                  </div>
                </div>

                <div className="studio-rack rounded p-3.5 space-y-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Live Slide Transport
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={!state.presentation.visible || state.presentation.currentPage <= 1}
                      onClick={() => stepLivePage(-1)}
                      className="btn-surface flex items-center justify-center gap-1.5 py-2.5 rounded text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" /> Prev
                    </button>
                    <button
                      disabled={
                        !state.presentation.visible ||
                        state.presentation.currentPage >= state.presentation.totalPages
                      }
                      onClick={() => stepLivePage(1)}
                      className="btn-primary flex items-center justify-center gap-1.5 py-2.5 rounded text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() =>
                        emit('broadcast:presentation', {
                          blackScreen: !state.presentation.blackScreen,
                        })
                      }
                      className={`flex items-center justify-center gap-1.5 py-2 rounded text-xs font-semibold border cursor-pointer ${
                        state.presentation.blackScreen
                          ? 'bg-amber-600 border-amber-400 text-white'
                          : 'btn-surface text-studio-ink'
                      }`}
                    >
                      <MonitorOff className="w-3.5 h-3.5" />
                      {state.presentation.blackScreen ? 'Restore' : 'Black Screen'}
                    </button>
                    <button
                      onClick={() =>
                        emit('broadcast:presentation', { visible: false, blackScreen: false })
                      }
                      className="py-2 rounded bg-red-950/40 hover:bg-red-900/50 border border-red-800/60 text-red-200 text-xs font-semibold cursor-pointer"
                    >
                      Stop Output
                    </button>
                  </div>
                </div>
              </div>
            ),
          },
        ]}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Presentation"
        description={`Delete "${deleteTarget?.title || ''}" and remove its local file?`}
        confirmLabel="Delete"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
