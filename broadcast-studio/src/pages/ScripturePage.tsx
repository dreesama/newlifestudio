import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  ExternalLink,
  FileUp,
  Radio,
  Save,
  Search,
  Settings2,
  Trash2,
} from 'lucide-react';
import type {
  AppSettings,
  BroadcastState,
  SavedScriptureSlide,
  ScriptureEntry,
  ScriptureStyle,
} from '../../shared/types';
import { apiJson } from '../lib/api';
import { useLibrarySync } from '../lib/socket';
import {
  buildSafeScripturePlan,
  formatVerseWithMarker,
  renderScriptureWithVerseNumbers,
} from '../lib/scriptureUtils';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { ModularWorkspace } from '../components/ModularDock';

interface ScriptureStats {
  translations: string[];
  totalVerses: number;
  books: string[];
  countsByTranslation?: Record<string, number>;
}

interface ScripturePageProps {
  state: BroadcastState;
  settings: AppSettings | null;
  emit: (event: string, payload?: unknown) => void;
}

export const ScripturePage: React.FC<ScripturePageProps> = ({ state, settings, emit }) => {
  const [stats, setStats] = useState<ScriptureStats>({
    translations: ['KJV', 'NKJV', 'Bisaya'],
    totalVerses: 0,
    books: [],
    countsByTranslation: { KJV: 0, NKJV: 0, Bisaya: 0 },
  });
  const [translation, setTranslation] = useState('KJV');
  const [selectedBook, setSelectedBook] = useState('');
  const [chapters, setChapters] = useState<number[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [verses, setVerses] = useState<ScriptureEntry[]>([]);
  const [startVerse, setStartVerse] = useState<number>(1);
  const [endVerse, setEndVerse] = useState<number>(1);
  const [displayMode, setDisplayMode] = useState<'lower-third' | 'fullscreen'>('lower-third');
  const [savedSlides, setSavedSlides] = useState<SavedScriptureSlide[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ScriptureEntry[]>([]);

  const [manualRef, setManualRef] = useState('');
  const [manualText, setManualText] = useState('');
  const [manualTranslation, setManualTranslation] = useState('NKJV');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [activeChunkIdx, setActiveChunkIdx] = useState(0);
  const [bilingual, setBilingual] = useState(false);
  const [parallelData, setParallelData] = useState<{
    translation: string;
    reference: string;
    text: string;
  } | null>(null);
  const [quickJump, setQuickJump] = useState('');
  const [quickJumpError, setQuickJumpError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const scStyle: ScriptureStyle = {
    fontFamily: 'Cormorant Garamond',
    fontSize: 34,
    fontWeight: 500,
    fontStyle: 'normal',
    textColor: '#FFFFFF',
    referenceColor: '#CFAF78',
    backgroundColor: '#101012',
    backgroundOpacity: 92,
    borderRadius: 10,
    paddingX: 36,
    paddingY: 22,
    bottomMargin: 52,
    borderOpacity: 16,
    align: 'left',
    textShadow: false,
    showAccentBar: true,
    showTranslationBadge: true,
    showVerseNumbers: true,
    ...(settings?.scriptureStyle || {}),
  };

  const updateScriptureStyle = async (patch: Partial<ScriptureStyle>) => {
    await apiJson('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        scriptureStyle: { ...scStyle, ...patch },
      }),
    });
  };

  const loadStatsAndSaved = async (activeTr = translation) => {
    try {
      const [st, saved] = await Promise.all([
        apiJson<ScriptureStats>(`/api/scripture/stats?translation=${encodeURIComponent(activeTr)}`),
        apiJson<SavedScriptureSlide[]>('/api/scripture/saved'),
      ]);
      setStats(st);
      setSavedSlides(saved);
      if (st.books.length > 0) {
        if (!st.books.includes(selectedBook)) {
          setSelectedBook(st.books[0]);
        }
      } else {
        setSelectedBook('');
        setChapters([]);
        setVerses([]);
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadStatsAndSaved(translation);
  }, [translation]);

  useLibrarySync(['scriptures'], () => {
    void loadStatsAndSaved(translation);
  });

  useEffect(() => {
    if (!selectedBook) return;
    apiJson<number[]>(
      `/api/scripture/chapters?translation=${encodeURIComponent(translation)}&book=${encodeURIComponent(selectedBook)}`
    )
      .then((chs) => {
        setChapters(chs);
        if (chs.length > 0) setSelectedChapter(chs[0]);
      })
      .catch(() => {});
  }, [selectedBook, translation]);

  useEffect(() => {
    if (!selectedBook || !selectedChapter) return;
    apiJson<ScriptureEntry[]>(
      `/api/scripture/verses?translation=${encodeURIComponent(translation)}&book=${encodeURIComponent(selectedBook)}&chapter=${selectedChapter}`
    )
      .then((vs) => {
        setVerses(vs);
        if (vs.length > 0) {
          setStartVerse(vs[0].verse);
          setEndVerse(vs[0].verse);
        }
      })
      .catch(() => {});
  }, [selectedBook, selectedChapter, translation]);

  const selectedVerseSlice = useMemo(
    () =>
      verses.filter(
        (v) => v.verse >= Math.min(startVerse, endVerse) && v.verse <= Math.max(startVerse, endVerse)
      ),
    [verses, startVerse, endVerse]
  );

  // TV Readability Guard: auto-splits overflowing verse ranges (e.g. v.1–8) into TV-safe slides!
  const layoutPlan = useMemo(
    () =>
      buildSafeScripturePlan(
        selectedVerseSlice,
        selectedBook,
        selectedChapter,
        displayMode,
        scStyle.fontSize
      ),
    [selectedVerseSlice, selectedBook, selectedChapter, displayMode, scStyle.fontSize]
  );

  useEffect(() => {
    setActiveChunkIdx(0);
  }, [selectedBook, selectedChapter, startVerse, endVerse, translation, displayMode, scStyle.fontSize]);

  const activeChunk =
    layoutPlan.slides[Math.min(activeChunkIdx, Math.max(0, layoutPlan.slides.length - 1))] || null;
  const combinedText = activeChunk?.text || '';
  const combinedRange = activeChunk?.verseRange || String(startVerse);
  const combinedReference = activeChunk
    ? activeChunk.partLabel
      ? `${activeChunk.reference} (${activeChunk.partLabel})`
      : activeChunk.reference
    : selectedBook
      ? `${selectedBook} ${selectedChapter}:${startVerse}`
      : '';

  const secondaryTr = translation.toLowerCase() === 'bisaya' ? 'KJV' : 'Bisaya';

  useEffect(() => {
    if (!bilingual || !selectedBook || !activeChunk) {
      setParallelData(null);
      return;
    }
    let cancelled = false;
    apiJson<{ translation: string; reference: string; text: string }>(
      `/api/scripture/parallel?book=${encodeURIComponent(selectedBook)}&chapter=${selectedChapter}&start=${activeChunk.startVerse}&end=${activeChunk.endVerse}&to=${encodeURIComponent(secondaryTr)}`
    )
      .then((res) => {
        if (!cancelled) setParallelData(res);
      })
      .catch(() => {
        if (!cancelled) setParallelData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [bilingual, selectedBook, selectedChapter, activeChunk?.startVerse, activeChunk?.endVerse, secondaryTr]);

  const handleQuickJumpSubmit = async (e: React.FormEvent, takeLiveImmediately = true) => {
    e.preventDefault();
    if (!quickJump.trim()) return;
    setQuickJumpError(null);
    try {
      const res = await apiJson<{
        book: string;
        chapter: number;
        startVerse: number;
        endVerse: number;
        verseRange: string;
        reference: string;
        translation: string;
        text: string;
        bilingual: boolean;
        secondaryTranslation?: string;
        secondaryReference?: string;
        secondaryText?: string;
      }>(
        `/api/scripture/quick?ref=${encodeURIComponent(quickJump.trim())}&translation=${encodeURIComponent(translation)}&bilingual=${bilingual ? '1' : '0'}`
      );
      if (takeLiveImmediately) {
        emit('broadcast:scripture', {
          visible: true,
          reference: res.reference,
          book: res.book,
          chapter: res.chapter,
          verseRange: res.verseRange,
          translation: res.translation,
          text: res.text,
          displayMode,
          bilingual: res.bilingual,
          secondaryTranslation: res.secondaryTranslation || '',
          secondaryReference: res.secondaryReference || '',
          secondaryText: res.secondaryText || '',
        });
      }
      setQuickJump('');
    } catch (err: unknown) {
      setQuickJumpError(err instanceof Error ? err.message : 'Scripture not found');
    }
  };

  const takeScriptureLive = (payload: {
    reference: string;
    book: string;
    chapter: number;
    verseRange: string;
    translation: string;
    text: string;
    mode?: 'lower-third' | 'fullscreen';
    bilingualOverride?: boolean;
    secondaryTranslation?: string;
    secondaryReference?: string;
    secondaryText?: string;
  }) => {
    const useBi = payload.bilingualOverride !== undefined ? payload.bilingualOverride : bilingual;
    const secText = payload.secondaryText !== undefined ? payload.secondaryText : parallelData?.text || '';
    const secTr = payload.secondaryTranslation !== undefined ? payload.secondaryTranslation : parallelData?.translation || '';
    const secRef = payload.secondaryReference !== undefined ? payload.secondaryReference : parallelData?.reference || '';
    emit('broadcast:scripture', {
      visible: true,
      reference: payload.reference,
      book: payload.book,
      chapter: payload.chapter,
      verseRange: payload.verseRange,
      translation: payload.translation,
      text: payload.text,
      displayMode: payload.mode || displayMode,
      bilingual: Boolean(useBi && secText),
      secondaryTranslation: useBi && secText ? secTr : '',
      secondaryReference: useBi && secText ? secRef : '',
      secondaryText: useBi && secText ? secText : '',
    });
  };

  const stepChunkOrVerse = (delta: number) => {
    // If the selected range is split into TV-safe slides, step through parts smoothly first!
    if (layoutPlan.slides.length > 1) {
      const nextChunkIdx = activeChunkIdx + delta;
      if (nextChunkIdx >= 0 && nextChunkIdx < layoutPlan.slides.length) {
        const nextChunk = layoutPlan.slides[nextChunkIdx];
        setActiveChunkIdx(nextChunkIdx);
        takeScriptureLive({
          reference: nextChunk.partLabel
            ? `${nextChunk.reference} (${nextChunk.partLabel})`
            : nextChunk.reference,
          book: selectedBook,
          chapter: selectedChapter,
          verseRange: nextChunk.verseRange,
          translation,
          text: nextChunk.text,
        });
        return;
      }
    }

    if (verses.length === 0) return;
    const idx = verses.findIndex((v) => v.verse === startVerse);
    const nextIdx = Math.max(0, Math.min(verses.length - 1, idx + delta));
    const target = verses[nextIdx];
    if (!target) return;
    setStartVerse(target.verse);
    setEndVerse(target.verse);
    takeScriptureLive({
      reference: `${target.book} ${target.chapter}:${target.verse}`,
      book: target.book,
      chapter: target.chapter,
      verseRange: String(target.verse),
      translation: target.translation,
      text: formatVerseWithMarker(target.verse, target.text),
    });
  };

  const handleSaveCurrentSlide = async () => {
    if (!combinedReference || !combinedText) return;
    await apiJson('/api/scripture/saved', {
      method: 'POST',
      body: JSON.stringify({
        reference: combinedReference,
        book: selectedBook,
        chapter: selectedChapter,
        verseRange: combinedRange,
        translation,
        text: combinedText,
        displayMode,
      }),
    });
    await loadStatsAndSaved(translation);
  };

  const handleManualSave = async (takeLiveNow: boolean) => {
    if (!manualRef.trim() || !manualText.trim()) return;
    const saved = await apiJson<SavedScriptureSlide>('/api/scripture/saved', {
      method: 'POST',
      body: JSON.stringify({
        reference: manualRef.trim(),
        book: manualRef.trim(),
        chapter: 1,
        verseRange: '1',
        translation: manualTranslation,
        text: manualText.trim(),
        displayMode,
      }),
    });
    if (takeLiveNow) {
      takeScriptureLive({
        reference: saved.reference,
        book: saved.book,
        chapter: saved.chapter,
        verseRange: saved.verseRange,
        translation: saved.translation,
        text: saved.text,
      });
    }
    setManualRef('');
    setManualText('');
    await loadStatsAndSaved(translation);
  };

  const handleDatasetImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus(`Importing into ${translation}...`);
    try {
      const text = await file.text();
      let entries: Array<{ translation?: string; book: string; chapter: number; verse: number; text: string }> = [];

      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          entries = parsed.map((row: Record<string, unknown>) => ({
            translation: String(row.translation || translation),
            book: String(row.book || row.book_name || ''),
            chapter: Number(row.chapter || 0),
            verse: Number(row.verse || 0),
            text: String(row.text || ''),
          }));
        }
      } else {
        const lines = text.split(/\r?\n/).filter(Boolean);
        for (const line of lines) {
          const match = line.match(/^"?([^",]+)"?,(\d+),(\d+),"?(.*)"?$/);
          if (match) {
            entries.push({
              translation,
              book: match[1].trim(),
              chapter: Number(match[2]),
              verse: Number(match[3]),
              text: match[4].replace(/""/g, '"').trim(),
            });
          }
        }
      }

      if (entries.length === 0) {
        setImportStatus('No valid verses found. Expected JSON [{book, chapter, verse, text}] or CSV.');
      } else {
        const res = await apiJson<{ imported: number }>('/api/scripture/import', {
          method: 'POST',
          body: JSON.stringify({ verses: entries }),
        });
        setImportStatus(`Imported ${res.imported} ${translation} verses.`);
        await loadStatsAndSaved(translation);
      }
    } catch (err: unknown) {
      setImportStatus(err instanceof Error ? err.message : 'Import failed');
    } finally {
      e.target.value = '';
    }
  };

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await apiJson<ScriptureEntry[]>(
        `/api/scripture/search?translation=${encodeURIComponent(translation)}&q=${encodeURIComponent(q)}`
      );
      setSearchResults(res);
    } catch {
      setSearchResults([]);
    }
  };

  const counts = stats.countsByTranslation || {};

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-studio bg-studio-panel shrink-0">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-base font-semibold text-studio-ink">Scripture</h1>
          {/* Quick Translation Tabs: KJV | NKJV | Bisaya */}
          <div className="flex items-center gap-1 bg-studio-panel p-1 rounded border border-studio text-xs">
            {stats.translations.map((tr) => (
              <button
                key={tr}
                onClick={() => {
                  setTranslation(tr);
                  setManualTranslation(tr);
                  setSearchResults([]);
                }}
                className={`px-3 py-1 rounded font-medium cursor-pointer ${
                  translation === tr ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                {tr === 'Bisaya' ? 'Bisaya (Ang Biblia)' : tr}
                <span className="ml-1.5 opacity-70 text-[10px]">({counts[tr] ?? 0})</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => importInputRef.current?.click()}
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" /> Import {translation} JSON/CSV
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,.csv"
            className="hidden"
            onChange={handleDatasetImport}
          />
          <button
            onClick={() => setShowStylePanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer ${
              showStylePanel ? 'btn-primary' : 'btn-surface'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" /> Style
          </button>
          <button
            onClick={() => emit('broadcast:scripture', { visible: false })}
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5" /> Hide
          </button>
          <a
            href="/scripture/live"
            target="_blank"
            rel="noreferrer"
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs"
          >
            /scripture/live <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {showStylePanel && (
        <div className="px-5 py-3.5 bg-studio-panel border-b border-studio space-y-3 text-xs shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <label className="block">
              <span className="text-[11px] text-studio-muted">Font</span>
              <select
                value={scStyle.fontFamily}
                onChange={(e) =>
                  updateScriptureStyle({ fontFamily: e.target.value as ScriptureStyle['fontFamily'] })
                }
                className="studio-input mt-1 w-full px-2 py-1.5 rounded"
              >
                <option value="Cormorant Garamond">Cormorant Garamond</option>
                <option value="Playfair Display">Playfair Display</option>
                <option value="Montserrat">Montserrat (Bold TV Sans)</option>
                <option value="Inter">Inter (Modern Sans)</option>
                <option value="Georgia">Georgia</option>
                <option value="system-ui">System Sans</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Weight &amp; Style</span>
              <div className="grid grid-cols-2 gap-1 mt-1">
                <select
                  value={scStyle.fontWeight || 500}
                  onChange={(e) =>
                    updateScriptureStyle({
                      fontWeight: Number(e.target.value) as ScriptureStyle['fontWeight'],
                    })
                  }
                  className="studio-input px-1.5 py-1.5 rounded"
                >
                  <option value={400}>Regular</option>
                  <option value={500}>Medium</option>
                  <option value={600}>SemiBold</option>
                  <option value={700}>Bold</option>
                </select>
                <select
                  value={scStyle.fontStyle || 'normal'}
                  onChange={(e) =>
                    updateScriptureStyle({
                      fontStyle: e.target.value as 'normal' | 'italic',
                    })
                  }
                  className="studio-input px-1.5 py-1.5 rounded"
                >
                  <option value="normal">Normal</option>
                  <option value="italic">Italic</option>
                </select>
              </div>
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Alignment</span>
              <select
                value={scStyle.align}
                onChange={(e) =>
                  updateScriptureStyle({ align: e.target.value as ScriptureStyle['align'] })
                }
                className="studio-input mt-1 w-full px-2 py-1.5 rounded"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
                <option value="justify">Justified</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Text Color</span>
              <input
                type="color"
                value={scStyle.textColor}
                onChange={(e) => updateScriptureStyle({ textColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Reference / Accent</span>
              <input
                type="color"
                value={scStyle.referenceColor}
                onChange={(e) => updateScriptureStyle({ referenceColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Background Color</span>
              <input
                type="color"
                value={scStyle.backgroundColor}
                onChange={(e) => updateScriptureStyle({ backgroundColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
              />
            </label>
            <div className="flex flex-col justify-center gap-1">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={scStyle.showAccentBar}
                  onChange={(e) => updateScriptureStyle({ showAccentBar: e.target.checked })}
                />
                Accent Bar
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={scStyle.showTranslationBadge}
                  onChange={(e) => updateScriptureStyle({ showTranslationBadge: e.target.checked })}
                />
                Version Badge
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={scStyle.showVerseNumbers !== false}
                  onChange={(e) => updateScriptureStyle({ showVerseNumbers: e.target.checked })}
                />
                Verse Numbers
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <label className="block">
              <span className="text-[11px] text-studio-muted">Font Size ({scStyle.fontSize}px)</span>
              <input
                type="range"
                min={22}
                max={60}
                value={scStyle.fontSize}
                onChange={(e) => updateScriptureStyle({ fontSize: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">BG Opacity ({scStyle.backgroundOpacity}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={scStyle.backgroundOpacity}
                onChange={(e) => updateScriptureStyle({ backgroundOpacity: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Corners ({scStyle.borderRadius}px)</span>
              <input
                type="range"
                min={0}
                max={32}
                value={scStyle.borderRadius}
                onChange={(e) => updateScriptureStyle({ borderRadius: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Bottom Margin ({scStyle.bottomMargin}px)</span>
              <input
                type="range"
                min={16}
                max={160}
                value={scStyle.bottomMargin}
                onChange={(e) => updateScriptureStyle({ bottomMargin: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Border ({scStyle.borderOpacity}%)</span>
              <input
                type="range"
                min={0}
                max={60}
                value={scStyle.borderOpacity}
                onChange={(e) => updateScriptureStyle({ borderOpacity: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink self-center">
              <input
                type="checkbox"
                checked={scStyle.textShadow}
                onChange={(e) => updateScriptureStyle({ textShadow: e.target.checked })}
              />
              Text Shadow
            </label>
          </div>
        </div>
      )}

      {importStatus && (
        <div className="studio-rack rounded px-4 py-2.5 text-xs text-studio-ink">
          {importStatus}
        </div>
      )}

      <ModularWorkspace
        workspaceId="scripture"
        className="flex-1 min-h-0"
        panels={[
          {
            id: 'lookup',
            title: 'Bible Lookup & Composer',
            defaultWeight: 56,
            minWeight: 32,
            content: (
              <div className="h-full overflow-y-auto p-4 space-y-5">
          {/* Lookup Card */}
          <div className="studio-rack rounded p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-studio-ink">
                Bible Lookup ({translation})
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setBilingual((v) => !v)}
                  className={`px-2.5 py-1 rounded cursor-pointer font-medium ${
                    bilingual ? 'btn-primary' : 'btn-surface'
                  }`}
                  title="Show English KJV + Bisaya (Ang Biblia) together on screen"
                >
                  Bilingual ({translation} + {secondaryTr})
                </button>
                <button
                  onClick={() => {
                    setDisplayMode('lower-third');
                    if (state.scripture.visible) {
                      emit('broadcast:scripture', { displayMode: 'lower-third' });
                    }
                  }}
                  className={`px-2.5 py-1 rounded cursor-pointer ${
                    displayMode === 'lower-third' ? 'btn-primary' : 'btn-surface'
                  }`}
                >
                  Lower Third
                </button>
                <button
                  onClick={() => {
                    setDisplayMode('fullscreen');
                    if (state.scripture.visible) {
                      emit('broadcast:scripture', { displayMode: 'fullscreen' });
                    }
                  }}
                  className={`px-2.5 py-1 rounded cursor-pointer ${
                    displayMode === 'fullscreen' ? 'btn-primary' : 'btn-surface'
                  }`}
                >
                  Full Screen
                </button>
              </div>
            </div>

            {/* Instant Shorthand Jump Bar ("2 cor 9:15" + Enter -> Live!) */}
            <form onSubmit={(e) => void handleQuickJumpSubmit(e, true)} className="space-y-1">
              <div className="flex gap-2">
                <input
                  value={quickJump}
                  onChange={(e) => {
                    setQuickJump(e.target.value);
                    if (quickJumpError) setQuickJumpError(null);
                  }}
                  placeholder='Quick Jump & Take Live (e.g. "2 cor 9:15", "jn 3:16", "ps 23:1-2")...'
                  className="studio-input flex-1 px-3 py-1.5 rounded text-xs"
                />
                <button
                  type="submit"
                  className="btn-primary px-3 py-1.5 rounded text-xs font-semibold cursor-pointer shrink-0"
                >
                  Go Live
                </button>
              </div>
              {quickJumpError && (
                <div className="text-[11px] text-amber-300">{quickJumpError}</div>
              )}
            </form>

            {stats.books.length > 0 ? (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <label className="block col-span-2">
                    <span className="text-[11px] text-studio-muted">Book</span>
                    <select
                      value={selectedBook}
                      onChange={(e) => setSelectedBook(e.target.value)}
                      className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                    >
                      {stats.books.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[11px] text-studio-muted">Chapter</span>
                    <select
                      value={selectedChapter}
                      onChange={(e) => setSelectedChapter(Number(e.target.value))}
                      className="studio-input mt-1 w-full px-2.5 py-2 rounded"
                    >
                      {chapters.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-1">
                    <label className="block">
                      <span className="text-[11px] text-studio-muted">From</span>
                      <select
                        value={startVerse}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setStartVerse(v);
                          if (endVerse < v) setEndVerse(v);
                        }}
                        className="studio-input mt-1 w-full px-1.5 py-2 rounded"
                      >
                        {verses.map((v) => (
                          <option key={v.verse} value={v.verse}>{v.verse}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-studio-muted">To</span>
                      <select
                        value={endVerse}
                        onChange={(e) => setEndVerse(Number(e.target.value))}
                        className="studio-input mt-1 w-full px-1.5 py-2 rounded"
                      >
                        {verses.map((v) => (
                          <option key={v.verse} value={v.verse}>{v.verse}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                {/* Inline Quick Font Style & Size Strip (Always accessible right above scripture preview) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded bg-studio-app border border-studio text-[11px]">
                  <label className="block">
                    <span className="text-[10px] text-studio-muted">Font Style</span>
                    <select
                      value={scStyle.fontFamily}
                      onChange={(e) =>
                        updateScriptureStyle({ fontFamily: e.target.value as ScriptureStyle['fontFamily'] })
                      }
                      className="studio-input mt-0.5 w-full px-2 py-1 rounded text-xs"
                    >
                      <option value="Cormorant Garamond">Cormorant Serif</option>
                      <option value="Playfair Display">Playfair Serif</option>
                      <option value="Montserrat">Montserrat Sans</option>
                      <option value="Inter">Inter Sans</option>
                      <option value="Georgia">Georgia Serif</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-studio-muted">Weight / Italic</span>
                    <div className="flex gap-1 mt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateScriptureStyle({
                            fontWeight: (scStyle.fontWeight || 500) >= 700 ? 400 : 700,
                          })
                        }
                        className={`flex-1 py-1 rounded text-xs font-bold cursor-pointer ${
                          (scStyle.fontWeight || 500) >= 700 ? 'btn-primary' : 'btn-surface'
                        }`}
                        title="Toggle Bold"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateScriptureStyle({
                            fontStyle: scStyle.fontStyle === 'italic' ? 'normal' : 'italic',
                          })
                        }
                        className={`flex-1 py-1 rounded text-xs italic cursor-pointer ${
                          scStyle.fontStyle === 'italic' ? 'btn-primary' : 'btn-surface'
                        }`}
                        title="Toggle Italic"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateScriptureStyle({
                            align: scStyle.align === 'justify' ? 'left' : 'justify',
                          })
                        }
                        className={`flex-1 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                          scStyle.align === 'justify' ? 'btn-primary' : 'btn-surface'
                        }`}
                        title="Toggle Justified Alignment"
                      >
                        J
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateScriptureStyle({
                            showVerseNumbers: scStyle.showVerseNumbers === false,
                          })
                        }
                        className={`flex-1 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                          scStyle.showVerseNumbers !== false ? 'btn-primary' : 'btn-surface'
                        }`}
                        title="Show / Hide inline verse numbers"
                      >
                        #
                      </button>
                    </div>
                  </label>
                  <label className="block col-span-2">
                    <span className="text-[10px] text-studio-muted flex justify-between">
                      <span>Font Size ({displayMode === 'fullscreen' ? 'TV Full' : 'Lower 3rd'})</span>
                      <span className="font-mono">
                        {displayMode === 'fullscreen'
                          ? `${Math.round(scStyle.fontSize * 1.65)}px`
                          : `${scStyle.fontSize}px`}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={22}
                      max={58}
                      step={2}
                      value={scStyle.fontSize}
                      onChange={(e) => updateScriptureStyle({ fontSize: Number(e.target.value) })}
                      className="w-full mt-1.5"
                    />
                  </label>
                </div>

                {/* TV Screen Overflow Guard Alert (Blocks oversized multi-verse walls & suggests TV-safe slides!) */}
                {layoutPlan.overflows && layoutPlan.slides.length > 1 && (
                  <div className="p-3 rounded-lg bg-amber-950/45 border border-amber-500/50 text-amber-100 text-xs space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div className="flex-1 leading-relaxed">
                        <strong>{layoutPlan.fullReference}</strong> is too long for one{' '}
                        {displayMode === 'fullscreen' ? 'TV screen' : 'lower-third'} (
                        {layoutPlan.totalChars} chars vs {layoutPlan.maxCharsPerSlide}-char readable limit) — showing all at once would overflow or shrink text too small.
                        <div className="text-amber-200/90 mt-0.5">
                          Automatically split into <strong>{layoutPlan.slides.length} TV-safe slides</strong>. Suggested first:{' '}
                          <strong>{layoutPlan.slides[0].reference}</strong>.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEndVerse(layoutPlan.slides[0].endVerse)}
                        className="btn-surface px-2.5 py-1 rounded text-[11px] shrink-0 cursor-pointer"
                      >
                        Trim to v.{layoutPlan.slides[0].verseRange}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {layoutPlan.slides.map((chunk, idx) => (
                        <button
                          key={`${chunk.reference}-${idx}`}
                          type="button"
                          onClick={() => setActiveChunkIdx(idx)}
                          className={`px-2.5 py-1 rounded text-[11px] cursor-pointer transition-colors ${
                            activeChunkIdx === idx
                              ? 'btn-primary font-semibold'
                              : 'bg-studio-app border border-studio text-studio-muted hover:text-studio-ink'
                          }`}
                        >
                          Slide {idx + 1}: v.{chunk.verseRange}
                          {chunk.partLabel ? ` (${chunk.partLabel})` : ''}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-studio-app border border-studio rounded p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-studio-accent">
                        {combinedReference} ({translation})
                      </span>
                      {layoutPlan.slides.length > 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-studio-surface text-[10px] text-studio-muted">
                          TV-Safe Slide {activeChunkIdx + 1} of {layoutPlan.slides.length}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => stepChunkOrVerse(-1)}
                        className="btn-surface p-1.5 rounded cursor-pointer"
                        title={layoutPlan.slides.length > 1 ? 'Previous TV-safe slide & take live' : 'Previous verse'}
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => stepChunkOrVerse(1)}
                        className="btn-surface p-1.5 rounded cursor-pointer"
                        title={layoutPlan.slides.length > 1 ? 'Next TV-safe slide & take live' : 'Next verse'}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p
                    className={`text-lg text-studio-ink leading-relaxed ${
                      scStyle.align === 'justify'
                        ? 'text-justify'
                        : scStyle.align === 'center'
                          ? 'text-center'
                          : scStyle.align === 'right'
                            ? 'text-right'
                            : 'text-left'
                    }`}
                    style={{
                      fontFamily: `"${scStyle.fontFamily}", Georgia, serif`,
                      fontWeight: scStyle.fontWeight || 500,
                      fontStyle: scStyle.fontStyle || 'normal',
                    }}
                  >
                    {renderScriptureWithVerseNumbers(
                      combinedText,
                      scStyle.referenceColor,
                      scStyle.showVerseNumbers !== false,
                      combinedRange
                    )}
                  </p>
                  {bilingual && parallelData?.text && (
                    <div className="pt-2.5 border-t border-studio space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-studio-accent">
                        {parallelData.reference} ({parallelData.translation})
                      </div>
                      <p
                        className={`text-base text-studio-ink/90 italic leading-relaxed ${
                          scStyle.align === 'justify'
                            ? 'text-justify'
                            : scStyle.align === 'center'
                              ? 'text-center'
                              : scStyle.align === 'right'
                                ? 'text-right'
                                : 'text-left'
                        }`}
                        style={{
                          fontFamily: `"${scStyle.fontFamily}", Georgia, serif`,
                          fontWeight: scStyle.fontWeight || 500,
                        }}
                      >
                        {renderScriptureWithVerseNumbers(
                          parallelData.text,
                          scStyle.referenceColor,
                          scStyle.showVerseNumbers !== false,
                          combinedRange
                        )}
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={!combinedText}
                      onClick={() =>
                        takeScriptureLive({
                          reference: combinedReference,
                          book: selectedBook,
                          chapter: selectedChapter,
                          verseRange: combinedRange,
                          translation,
                          text: combinedText,
                        })
                      }
                      className="btn-primary px-4 py-2 rounded text-xs cursor-pointer disabled:opacity-40"
                    >
                      {layoutPlan.slides.length > 1
                        ? `Take Slide ${activeChunkIdx + 1} Live (${combinedReference})`
                        : 'Take Live'}
                    </button>
                    {layoutPlan.slides.length > 1 && activeChunkIdx < layoutPlan.slides.length - 1 && (
                      <button
                        onClick={() => stepChunkOrVerse(1)}
                        className="btn-surface px-3.5 py-2 rounded text-xs cursor-pointer"
                      >
                        Next Slide Live →
                      </button>
                    )}
                    <button
                      disabled={!combinedText}
                      onClick={handleSaveCurrentSlide}
                      className="btn-surface inline-flex items-center gap-1.5 px-3 py-2 rounded text-xs cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" /> Save Slide
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-studio-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    placeholder={`Search loaded ${translation} verses...`}
                    className="studio-input w-full pl-8 pr-3 py-2 rounded text-xs"
                  />
                </div>
                {searchResults.length > 0 && (
                  <div className="max-h-36 overflow-y-auto divide-y divide-white/6 border border-studio rounded bg-studio-app">
                    {searchResults.map((v) => (
                      <div
                        key={v.id}
                        onClick={() =>
                          takeScriptureLive({
                            reference: `${v.book} ${v.chapter}:${v.verse}`,
                            book: v.book,
                            chapter: v.chapter,
                            verseRange: String(v.verse),
                            translation: v.translation,
                            text: formatVerseWithMarker(v.verse, v.text),
                          })
                        }
                        className="px-3 py-2 hover:bg-white/5 cursor-pointer text-xs"
                      >
                        <span className="font-semibold text-studio-accent">
                          {v.book} {v.chapter}:{v.verse}
                        </span>{' '}
                        <span className="text-studio-muted">{v.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="bg-studio-app border border-studio rounded p-4 text-xs text-studio-muted space-y-2">
                <div className="text-studio-ink font-medium">
                  No local {translation} dataset imported yet.
                </div>
                <p>
                  {translation === 'NKJV'
                    ? 'NKJV is copyrighted and not pre-bundled. Click "Import NKJV JSON/CSV" above to load a local NKJV dataset you own, or paste any NKJV verse below.'
                    : `Import a ${translation} JSON/CSV file above or paste a verse manually below.`}
                </p>
              </div>
            )}
          </div>

          {/* Manual Verse Composer */}
          <div className="studio-rack rounded p-4 space-y-3 text-xs">
            <div className="font-semibold text-studio-ink">Prepare Scripture Manually</div>
            <div className="grid grid-cols-3 gap-2">
              <input
                placeholder="Reference (e.g. 2 Corinthians 9:15)"
                value={manualRef}
                onChange={(e) => setManualRef(e.target.value)}
                className="studio-input col-span-2 px-3 py-2 rounded"
              />
              <select
                value={manualTranslation}
                onChange={(e) => setManualTranslation(e.target.value)}
                className="studio-input px-2.5 py-2 rounded"
              >
                <option value="KJV">KJV</option>
                <option value="NKJV">NKJV</option>
                <option value="Bisaya">Bisaya</option>
              </select>
            </div>
            <textarea
              rows={3}
              placeholder="Paste exact verse text..."
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              className="studio-input w-full p-3 rounded"
            />
            <div className="flex gap-2">
              <button
                disabled={!manualRef.trim() || !manualText.trim()}
                onClick={() => handleManualSave(false)}
                className="btn-surface px-3.5 py-2 rounded cursor-pointer disabled:opacity-40"
              >
                Save to Deck
              </button>
              <button
                disabled={!manualRef.trim() || !manualText.trim()}
                onClick={() => handleManualSave(true)}
                className="btn-primary px-4 py-2 rounded cursor-pointer disabled:opacity-40"
              >
                Save &amp; Take Live
              </button>
            </div>
          </div>
              </div>
            ),
          },
          {
            id: 'live',
            title: 'Live Output & Saved Deck',
            defaultWeight: 44,
            minWeight: 28,
            content: (
              <div className="h-full overflow-y-auto p-4 space-y-5 bg-studio-panel">
          <div className="studio-rack rounded p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-studio-ink">
                <Radio className={`w-3.5 h-3.5 ${state.scripture.visible ? 'text-[#e53935]' : 'text-studio-muted'}`} />
                Live Output
              </span>
              <span className="text-studio-muted">
                {state.scripture.visible ? state.scripture.displayMode : 'Hidden'}
              </span>
            </div>
            <ScaledStageFrame className="rounded border border-studio" checkerboard>
              <iframe
                src="/scripture/live"
                title="Scripture Live Mirror"
                className="w-[1920px] h-[1080px] border-0"
              />
            </ScaledStageFrame>
          </div>

          <div className="studio-rack rounded overflow-hidden">
            <div className="px-4 py-3 border-b border-studio text-xs font-semibold text-studio-ink">
              Prepared Scriptures ({savedSlides.length})
            </div>
            <div className="divide-y divide-white/6 max-h-[380px] overflow-y-auto">
              {savedSlides.map((slide) => (
                <div key={slide.id} className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-studio-accent">
                      {slide.reference} ({slide.translation})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          takeScriptureLive({
                            reference: slide.reference,
                            book: slide.book,
                            chapter: slide.chapter,
                            verseRange: slide.verseRange,
                            translation: slide.translation,
                            text: slide.text,
                            mode: 'lower-third',
                          })
                        }
                        className="btn-primary px-2 py-1 rounded text-[10px] cursor-pointer"
                      >
                        Lower 3rd
                      </button>
                      <button
                        onClick={() =>
                          takeScriptureLive({
                            reference: slide.reference,
                            book: slide.book,
                            chapter: slide.chapter,
                            verseRange: slide.verseRange,
                            translation: slide.translation,
                            text: slide.text,
                            mode: 'fullscreen',
                          })
                        }
                        className="btn-surface px-2 py-1 rounded text-[10px] cursor-pointer"
                      >
                        Full
                      </button>
                      <button
                        onClick={async () => {
                          await apiJson(`/api/scripture/saved/${slide.id}`, { method: 'DELETE' });
                          await loadStatsAndSaved(translation);
                        }}
                        className="p-1 text-studio-muted hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-studio-muted font-serif-broadcast leading-relaxed">
                    {renderScriptureWithVerseNumbers(
                      slide.text,
                      scStyle.referenceColor,
                      scStyle.showVerseNumbers !== false,
                      slide.verseRange
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
