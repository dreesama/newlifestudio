import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Edit3,
  EyeOff,
  ExternalLink,
  FileUp,
  Globe,
  GripVertical,
  Loader2,
  MonitorOff,
  Plus,
  Radio,
  Search,
  Settings2,
  Sparkles,
  Star,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import type { AppSettings, BroadcastState, Song } from '../../shared/types';
import {
  buildSlidesFromSections,
  findMatchingSanctuarySlideIndex,
  parseRawLyricsToSections,
  sectionsToRawText,
  stripChordsFromLyrics,
} from '../../shared/lyricsParser';
import { apiJson } from '../lib/api';
import { useLibrarySync } from '../lib/socket';
import { ScaledStageFrame } from '../components/ScaledStageFrame';
import { ModularWorkspace } from '../components/ModularDock';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/ToastContext';

interface LyricsPageProps {
  state: BroadcastState;
  settings: AppSettings | null;
  emit: (event: string, payload?: unknown) => void;
}

interface OnlineLyricResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  lyrics: string;
  source: string;
  confidence?: number;
  videoId?: string;
  thumbnailUrl?: string;
  extractionNote?: string;
}

interface YouTubeSearchHit {
  videoId: string;
  title: string;
  channel: string;
  durationText: string;
  thumbnailUrl: string;
  url: string;
}

interface YouTubeVideoMeta {
  videoId: string;
  title: string;
  channel: string;
  thumbnailUrl: string;
  durationSec: number;
  url: string;
}

interface SmartLyricsResponse {
  mode: 'youtube' | 'search';
  engines?: string[];
  youtubeMeta?: YouTubeVideoMeta;
  results: OnlineLyricResult[];
  youtubeVideos?: YouTubeSearchHit[];
  message?: string;
}

const isSetlistSong = (song: Song) =>
  song.tags
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .some((t) => t === 'setlist' || t.startsWith('setlist:'));

const getSetlistOrder = (song: Song): number => {
  for (const part of song.tags.split(',')) {
    const clean = part.trim().toLowerCase();
    if (clean.startsWith('setlist:')) {
      const n = Number(clean.slice('setlist:'.length));
      if (Number.isFinite(n)) return n;
    }
  }
  return Number.MAX_SAFE_INTEGER;
};

const buildTagsWithSetlistOrder = (tags: string, order: number | null): string => {
  const others = tags
    .split(',')
    .map((t) => t.trim())
    .filter((t) => {
      if (!t) return false;
      const lower = t.toLowerCase();
      return lower !== 'setlist' && !lower.startsWith('setlist:');
    });
  if (order === null) return others.join(', ');
  return [...others, 'setlist', `setlist:${order}`].join(', ');
};

const hexToRgba = (hex: string, opacityPct: number): string => {
  const clean = (hex || '#0e0e10').replace('#', '');
  const a = Math.max(0, Math.min(1, opacityPct / 100));
  if (clean.length !== 6) return `rgba(14, 14, 16, ${a})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

export const LyricsPage: React.FC<LyricsPageProps> = memo(({ state, settings, emit }) => {
  const { pushToast } = useToast();
  const [songs, setSongs] = useState<Song[]>([]);
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'setlist'>('all');
  const [search, setSearch] = useState('');
  const [selectedSongId, setSelectedSongId] = useState<number | null>(null);
  const [continuousFlow, setContinuousFlow] = useState<boolean>(true);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);

  // EasyWorship Single-Box Editor with SQLite Auto-Save
  const [centerMode, setCenterMode] = useState<'cue' | 'edit'>('cue');
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editKey, setEditKey] = useState('');
  const [editRawText, setEditRawText] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const autoSaveTimerRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);

  // Online Lyrics Search & YouTube Link Extractor (English & Bisaya)
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [onlineQuery, setOnlineQuery] = useState('');
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [extractingVideoId, setExtractingVideoId] = useState<string | null>(null);
  const [onlineResults, setOnlineResults] = useState<OnlineLyricResult[]>([]);
  const [onlineYtVideos, setOnlineYtVideos] = useState<YouTubeSearchHit[]>([]);
  const [onlineYtMeta, setOnlineYtMeta] = useState<YouTubeVideoMeta | null>(null);
  const [onlineLeftTab, setOnlineLeftTab] = useState<'lyrics' | 'youtube'>('lyrics');
  const [onlinePreview, setOnlinePreview] = useState<OnlineLyricResult | null>(null);
  const [onlineMsg, setOnlineMsg] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Song | null>(null);
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [draggingTxt, setDraggingTxt] = useState(false);
  const [dragSetlistId, setDragSetlistId] = useState<number | null>(null);
  const [dragOverSetlistId, setDragOverSetlistId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const slideRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const lsStyle = settings?.livestreamLyricsStyle ?? {
    fontFamily: 'Inter' as const,
    fontSize: 44,
    fontWeight: 700 as const,
    textColor: '#FFFFFF',
    backgroundColor: '#0E0E10',
    backgroundOpacity: 78,
    borderRadius: 12,
    paddingX: 36,
    paddingY: 18,
    bottomMargin: 60,
    align: 'center' as const,
    backgroundStyle: 'pill' as const,
    textShadow: true,
    borderOpacity: 16,
    maxLines: 2,
    uppercase: false,
  };
  const sanctuaryMaxLines = settings?.sanctuaryLyricsStyle.maxLines ?? 4;

  const loadSongs = async (q = search, selectId?: number) => {
    try {
      const list = await apiJson<Song[]>(`/api/songs${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setSongs(list);
      if (selectId !== undefined) {
        setSelectedSongId(selectId);
      } else if (list.length > 0 && selectedSongId === null) {
        const liveMatch = list.find((s) => s.id === state.lyrics.songId);
        setSelectedSongId(liveMatch ? liveMatch.id : list[0].id);
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadSongs('');
  }, []);

  // Real-time multi-laptop sync: instantly reflect songs added, edited, or deleted on the other laptop
  useLibrarySync(['songs'], () => {
    void loadSongs(search);
  });

  const setlistSongs = useMemo(() => {
    return songs
      .filter(isSetlistSong)
      .slice()
      .sort((a, b) => {
        const diff = getSetlistOrder(a) - getSetlistOrder(b);
        if (diff !== 0) return diff;
        return a.title.localeCompare(b.title);
      });
  }, [songs]);

  const filteredSongs = useMemo(() => {
    if (libraryFilter === 'setlist') {
      return setlistSongs;
    }
    return songs;
  }, [songs, setlistSongs, libraryFilter]);

  const selectedSong = useMemo(
    () => songs.find((s) => s.id === selectedSongId) || null,
    [songs, selectedSongId]
  );
  const setlistIdx = useMemo(
    () => (selectedSong ? setlistSongs.findIndex((s) => s.id === selectedSong.id) : -1),
    [selectedSong, setlistSongs]
  );
  const nextSetlistSong =
    setlistIdx >= 0 && setlistIdx + 1 < setlistSongs.length ? setlistSongs[setlistIdx + 1] : null;
  const prevSetlistSong = setlistIdx > 0 ? setlistSongs[setlistIdx - 1] : null;

  const lastHydratedSongIdRef = useRef<number | null>(null);
  // Hydrate editor fields whenever a different song is selected OR synced from the other laptop (when not mid-typing)
  useEffect(() => {
    if (!selectedSong) return;
    const switchedSong = lastHydratedSongIdRef.current !== selectedSong.id;
    if (!switchedSong && dirtyRef.current) return;
    lastHydratedSongIdRef.current = selectedSong.id;
    dirtyRef.current = false;
    setEditTitle(selectedSong.title);
    setEditArtist(selectedSong.artist);
    setEditKey(selectedSong.keySignature);
    setEditRawText(sectionsToRawText(selectedSong.sections));
    setSaveState('idle');
  }, [selectedSong?.id, selectedSong?.updatedAt]);

  // Live parsed sections from editor text when in Edit mode, or saved song sections in Cue mode
  const activeSections = useMemo(() => {
    if (centerMode === 'edit') {
      return parseRawLyricsToSections(editRawText);
    }
    return selectedSong?.sections || [];
  }, [centerMode, editRawText, selectedSong]);

  const livestreamSlides = useMemo(
    () => buildSlidesFromSections(activeSections, lsStyle.maxLines),
    [activeSections, lsStyle.maxLines]
  );

  const sanctuarySlides = useMemo(
    () => buildSlidesFromSections(activeSections, sanctuaryMaxLines),
    [activeSections, sanctuaryMaxLines]
  );

  // Unique section jump markers for instant Chorus / Bridge jump during worship
  const sectionMarkers = useMemo(() => {
    const map: Array<{ sectionId: string; label: string; firstSlideIndex: number }> = [];
    const seen = new Set<string>();
    for (const slide of livestreamSlides) {
      if (!seen.has(slide.sectionId)) {
        seen.add(slide.sectionId);
        map.push({
          sectionId: slide.sectionId,
          label: slide.sectionLabel,
          firstSlideIndex: slide.index,
        });
      }
    }
    return map;
  }, [livestreamSlides]);

  useEffect(() => {
    if (previewSlideIdx >= livestreamSlides.length) {
      setPreviewSlideIdx(0);
    }
  }, [livestreamSlides.length]);

  // === AUTOMATIC SQLITE AUTO-SAVE (550ms debounce) ===
  const scheduleAutoSave = (
    songId: number,
    nextTitle: string,
    nextArtist: string,
    nextKey: string,
    nextRaw: string
  ) => {
    dirtyRef.current = true;
    setSaveState('saving');
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(async () => {
      try {
        const sections = parseRawLyricsToSections(nextRaw);
        const updated = await apiJson<Song>(`/api/songs/${songId}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: nextTitle.trim() || 'Untitled Song',
            artist: nextArtist,
            keySignature: nextKey,
            sections,
          }),
        });
        setSongs((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        dirtyRef.current = false;
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, 550);
  };

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  const createAndOpenNewSong = async (
    title = 'Untitled Song',
    artist = '',
    rawLyrics = ''
  ) => {
    const sections = parseRawLyricsToSections(rawLyrics);
    const created = await apiJson<Song>('/api/songs', {
      method: 'POST',
      body: JSON.stringify({
        title: title.trim() || 'Untitled Song',
        artist: artist.trim(),
        keySignature: '',
        tempo: '',
        tags: libraryFilter === 'setlist' ? 'setlist' : '',
        sections,
      }),
    });
    await loadSongs(search, created.id);
    setEditTitle(created.title);
    setEditArtist(created.artist);
    setEditKey(created.keySignature);
    setEditRawText(rawLyrics || sectionsToRawText(created.sections));
    setSaveState('saved');
    setCenterMode('edit');
    setPreviewSlideIdx(0);
    pushToast({ type: 'success', message: `Saved "${created.title}" to database.` });
    setTimeout(() => textareaRef.current?.focus(), 60);
    return created;
  };

  const handleDuplicateSong = async () => {
    if (!selectedSong) return;
    await createAndOpenNewSong(
      `${selectedSong.title} (Copy)`,
      selectedSong.artist,
      sectionsToRawText(selectedSong.sections)
    );
  };

  const persistSetlistOrder = async (ordered: Song[]) => {
    const tagById = new Map<number, string>();
    const changed: Array<{ id: number; tags: string }> = [];
    ordered.forEach((song, idx) => {
      const nextTags = buildTagsWithSetlistOrder(song.tags, idx + 1);
      tagById.set(song.id, nextTags);
      if (nextTags !== song.tags) {
        changed.push({ id: song.id, tags: nextTags });
      }
    });

    setSongs((prev) =>
      prev.map((s) => (tagById.has(s.id) ? { ...s, tags: tagById.get(s.id)! } : s))
    );

    if (changed.length === 0) return;
    try {
      await Promise.all(
        changed.map((item) =>
          apiJson<Song>(`/api/songs/${item.id}`, {
            method: 'PUT',
            body: JSON.stringify({ tags: item.tags }),
          })
        )
      );
    } catch {
      pushToast({ type: 'error', message: 'Could not save setlist order.' });
    }
  };

  const reorderSetlist = (fromId: number, toId: number) => {
    if (fromId === toId) return;
    const list = [...setlistSongs];
    const fromIdx = list.findIndex((s) => s.id === fromId);
    const toIdx = list.findIndex((s) => s.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    void persistSetlistOrder(list);
  };

  const nudgeSetlist = (songId: number, delta: -1 | 1, e: React.MouseEvent) => {
    e.stopPropagation();
    const list = [...setlistSongs];
    const idx = list.findIndex((s) => s.id === songId);
    const targetIdx = idx + delta;
    if (idx === -1 || targetIdx < 0 || targetIdx >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    void persistSetlistOrder(list);
  };

  const toggleSetlistPin = async (song: Song, e: React.MouseEvent) => {
    e.stopPropagation();
    const has = isSetlistSong(song);
    const nextOrder = has ? null : setlistSongs.length + 1;
    const nextTags = buildTagsWithSetlistOrder(song.tags, nextOrder);
    const updated = await apiJson<Song>(`/api/songs/${song.id}`, {
      method: 'PUT',
      body: JSON.stringify({ tags: nextTags }),
    });
    setSongs((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const sendSlideLive = (song: Song, slideIdx: number, overrideSections = activeSections) => {
    const lsSlides = buildSlidesFromSections(overrideSections, lsStyle.maxLines);
    const sancSlides = buildSlidesFromSections(overrideSections, sanctuaryMaxLines);
    const safeIdx = Math.max(0, Math.min(lsSlides.length - 1, slideIdx));
    const lsSlide = lsSlides[safeIdx];
    if (!lsSlide) return;

    const sancIdx = findMatchingSanctuarySlideIndex(lsSlide, sancSlides);
    const sancSlide = sancSlides[sancIdx] || lsSlide;
    const nextSlide = lsSlides[safeIdx + 1] || null;

    setPreviewSlideIdx(safeIdx);
    emit('broadcast:lyrics', {
      visible: true,
      blank: false,
      songId: song.id,
      songTitle: centerMode === 'edit' ? editTitle || song.title : song.title,
      artist: centerMode === 'edit' ? editArtist : song.artist,
      sectionLabel: lsSlide.sectionLabel,
      livestreamSlideIndex: safeIdx,
      livestreamLines: lsSlide.lines,
      nextLivestreamLines: nextSlide ? nextSlide.lines : [],
      livestreamTotalSlides: lsSlides.length,
      sanctuarySlideIndex: sancIdx,
      sanctuaryLines: sancSlide.lines,
      sanctuaryTotalSlides: sancSlides.length,
    });
  };

  const stepLive = (delta: number) => {
    if (!selectedSong || livestreamSlides.length === 0) return;
    const isSameSongLive = state.lyrics.songId === selectedSong.id && state.lyrics.visible;
    if (!isSameSongLive && previewSlideIdx === 0 && delta > 0) {
      sendSlideLive(selectedSong, 0);
      return;
    }
    const baseIdx = isSameSongLive ? state.lyrics.livestreamSlideIndex : previewSlideIdx;
    const rawNext = baseIdx + delta;

    // Continuous Worship Setlist Flow: stepping past last slide rolls into Slide 1 of next Setlist song
    if (continuousFlow && rawNext >= livestreamSlides.length && nextSetlistSong) {
      setSelectedSongId(nextSetlistSong.id);
      setCenterMode('cue');
      sendSlideLive(nextSetlistSong, 0, nextSetlistSong.sections);
      pushToast({ type: 'info', message: `Setlist Flow → ${nextSetlistSong.title}` });
      return;
    }
    if (continuousFlow && rawNext < 0 && prevSetlistSong) {
      const prevSlides = buildSlidesFromSections(prevSetlistSong.sections, lsStyle.maxLines);
      const lastIdx = Math.max(0, prevSlides.length - 1);
      setSelectedSongId(prevSetlistSong.id);
      setCenterMode('cue');
      sendSlideLive(prevSetlistSong, lastIdx, prevSetlistSong.sections);
      pushToast({ type: 'info', message: `Setlist Flow ← ${prevSetlistSong.title}` });
      return;
    }

    const nextIdx = Math.max(0, Math.min(livestreamSlides.length - 1, rawNext));
    sendSlideLive(selectedSong, nextIdx);
  };

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (onlineOpen || deleteTarget !== null) return;

      if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown' ||
        e.key === 'PageDown' ||
        e.key === ' '
      ) {
        e.preventDefault();
        stepLive(1);
      } else if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowUp' ||
        e.key === 'PageUp'
      ) {
        e.preventDefault();
        stepLive(-1);
      } else if (e.key === 'Home') {
        if (selectedSong && livestreamSlides.length > 0) {
          e.preventDefault();
          sendSlideLive(selectedSong, 0);
        }
      } else if (e.key === 'End') {
        if (selectedSong && livestreamSlides.length > 0) {
          e.preventDefault();
          sendSlideLive(selectedSong, livestreamSlides.length - 1);
        }
      } else if (
        e.key === 'Enter' &&
        target?.tagName !== 'BUTTON' &&
        target?.tagName !== 'A'
      ) {
        if (selectedSong && livestreamSlides.length > 0) {
          e.preventDefault();
          sendSlideLive(selectedSong, previewSlideIdx);
        }
      } else if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        emit('broadcast:lyrics', { blank: !state.lyrics.blank });
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        emit('broadcast:lyricsClear');
      }
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await apiJson(`/api/songs/${id}`, { method: 'DELETE' });
    if (selectedSongId === id) {
      setSelectedSongId(null);
      setCenterMode('cue');
    }
    await loadSongs(search);
    pushToast({ type: 'info', message: 'Song deleted.' });
  };

  const importTxtFile = async (file: File) => {
    const content = await file.text();
    const cleaned = stripChordsFromLyrics(content);
    const baseTitle = file.name.replace(/\.[^.]+$/, '');
    await createAndOpenNewSong(baseTitle, '', cleaned);
  };

  const isYouTubeLinkInput = /(?:youtube\.com|youtu\.be|youtube-nocookie\.com)/i.test(onlineQuery);

  const handleOnlineSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onlineQuery.trim()) return;
    setOnlineLoading(true);
    setOnlineMsg(null);
    setOnlineResults([]);
    setOnlineYtVideos([]);
    setOnlineYtMeta(null);
    setOnlinePreview(null);
    try {
      const data = await apiJson<SmartLyricsResponse>(
        `/api/lyrics/search-online?q=${encodeURIComponent(onlineQuery.trim())}`
      );
      setOnlineResults(data.results || []);
      setOnlineYtVideos(data.youtubeVideos || []);
      setOnlineYtMeta(data.youtubeMeta || null);
      if (data.results?.length) {
        setOnlinePreview(data.results[0]);
        setOnlineLeftTab('lyrics');
      } else if (data.youtubeVideos?.length) {
        setOnlineLeftTab('youtube');
      }
      if (data.message) {
        setOnlineMsg(data.message);
      } else if (!data.results?.length && !data.youtubeVideos?.length) {
        setOnlineMsg('No songs found online.');
      }
    } catch (err: unknown) {
      setOnlineMsg(err instanceof Error ? err.message : 'Online search failed (check internet).');
    } finally {
      setOnlineLoading(false);
    }
  };

  const handleExtractFromYouTubeVideo = async (video: YouTubeSearchHit) => {
    setExtractingVideoId(video.videoId);
    setOnlineMsg(null);
    try {
      const data = await apiJson<SmartLyricsResponse>('/api/lyrics/from-youtube', {
        method: 'POST',
        body: JSON.stringify({ url: video.url }),
      });
      setOnlineYtMeta(data.youtubeMeta || null);
      setOnlineResults(data.results || []);
      setOnlineLeftTab('lyrics');
      if (data.results?.length) {
        setOnlinePreview(data.results[0]);
      } else {
        setOnlinePreview(null);
        setOnlineMsg(data.message || 'No lyrics could be extracted from this video.');
      }
    } catch (err: unknown) {
      setOnlineMsg(err instanceof Error ? err.message : 'YouTube lyrics extraction failed.');
    } finally {
      setExtractingVideoId(null);
    }
  };

  const handleImportOnlineSong = async (item: OnlineLyricResult) => {
    setOnlineOpen(false);
    await createAndOpenNewSong(item.title, item.artist, item.lyrics);
  };

  const handleStripChords = () => {
    if (!selectedSong) return;
    const cleaned = stripChordsFromLyrics(editRawText);
    setEditRawText(cleaned);
    scheduleAutoSave(selectedSong.id, editTitle, editArtist, editKey, cleaned);
    pushToast({ type: 'info', message: 'Cleaned chords & extra blank lines.' });
  };

  const insertTag = (tag: string) => {
    if (!selectedSong) return;
    const el = textareaRef.current;
    const insertion = `\n\n[${tag}]\n`;
    let next = editRawText;
    if (el) {
      const start = el.selectionStart ?? editRawText.length;
      const end = el.selectionEnd ?? editRawText.length;
      next = `${editRawText.slice(0, start)}${insertion}${editRawText.slice(end)}`.trimStart();
    } else {
      next = `${editRawText}${insertion}`;
    }
    setEditRawText(next);
    scheduleAutoSave(selectedSong.id, editTitle, editArtist, editKey, next);
  };

  const updateStyle = async (
    which: 'livestreamLyricsStyle' | 'sanctuaryLyricsStyle',
    patch: Record<string, unknown>
  ) => {
    if (!settings) return;
    await apiJson('/api/settings', {
      method: 'PUT',
      body: JSON.stringify({
        [which]: {
          ...settings[which],
          ...patch,
        },
      }),
    });
  };

  const previewSlide = livestreamSlides[previewSlideIdx] || null;
  const isSelectedSongLive = Boolean(
    selectedSong && state.lyrics.visible && state.lyrics.songId === selectedSong.id
  );
  const activeSlideIndex = isSelectedSongLive
    ? state.lyrics.livestreamSlideIndex
    : previewSlideIdx;

  useEffect(() => {
    if (centerMode !== 'cue') return;
    slideRefs.current[activeSlideIndex]?.scrollIntoView({
      block: 'nearest',
      behavior: 'smooth',
    });
  }, [activeSlideIndex, selectedSongId, centerMode]);

  return (
    <div
      className="h-full flex flex-col relative"
      onDragOver={(e) => {
        if (!Array.from(e.dataTransfer.types || []).includes('Files')) return;
        e.preventDefault();
        setDraggingTxt(true);
      }}
      onDragLeave={() => setDraggingTxt(false)}
      onDrop={(e) => {
        if (!Array.from(e.dataTransfer.types || []).includes('Files')) return;
        e.preventDefault();
        setDraggingTxt(false);
        const file = e.dataTransfer.files?.[0];
        if (file && /\.(txt|lrc)$/i.test(file.name)) {
          void importTxtFile(file);
        }
      }}
    >
      {draggingTxt && (
        <div className="fixed inset-0 z-40 bg-black/80 border-2 border-dashed border-studio-accent flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <FileUp className="w-10 h-10 text-studio-accent mx-auto mb-2" />
            <div className="text-lg font-semibold text-white">Drop .TXT Lyrics File to Auto-Save</div>
          </div>
        </div>
      )}

      {/* Clean Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-studio bg-studio-panel">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold text-studio-ink">Lyrics</h1>
          <div className="flex items-center gap-1 bg-studio-app p-0.5 rounded border border-studio text-xs">
            <button
              onClick={() => setCenterMode('cue')}
              className={`px-3 py-1 rounded cursor-pointer ${
                centerMode === 'cue' ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
              }`}
            >
              Project Slides
            </button>
            <button
              onClick={() => setCenterMode('edit')}
              className={`px-3 py-1 rounded cursor-pointer ${
                centerMode === 'edit' ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
              }`}
            >
              Editor
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setOnlineOpen(true)}
            className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" /> Search Online (EN / Bisaya)
          </button>
          <button
            onClick={() => void createAndOpenNewSong('New Worship Song', '', '')}
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Song
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" /> .TXT
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.lrc"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importTxtFile(f);
              e.target.value = '';
            }}
          />
          <button
            onClick={() => setShowStylePanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs cursor-pointer ${
              showStylePanel ? 'btn-primary' : 'btn-surface'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" /> Style
          </button>
          <a
            href="/lyrics/live"
            target="_blank"
            rel="noreferrer"
            className="btn-surface inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs"
          >
            /lyrics/live <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Collapsible Lyrics Style & Background Drawer */}
      {showStylePanel && settings && (
        <div className="px-5 py-4 bg-studio-panel border-b border-studio space-y-3 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            <label className="block">
              <span className="text-[11px] text-studio-muted">Style</span>
              <select
                value={lsStyle.backgroundStyle}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { backgroundStyle: e.target.value })}
                className="studio-input mt-1 w-full px-2 py-1.5 rounded"
              >
                <option value="pill">Rounded Box / Pill</option>
                <option value="bar">Full-Width Lower Bar</option>
                <option value="transparent">Transparent Text Only</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Font</span>
              <select
                value={lsStyle.fontFamily}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { fontFamily: e.target.value })}
                className="studio-input mt-1 w-full px-2 py-1.5 rounded"
              >
                <option value="Inter">Inter (Modern Sans)</option>
                <option value="Playfair Display">Playfair Display</option>
                <option value="Cormorant Garamond">Cormorant Garamond</option>
                <option value="Georgia">Georgia</option>
                <option value="system-ui">System Sans</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Lines / Slide</span>
              <select
                value={lsStyle.maxLines}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { maxLines: Number(e.target.value) })}
                className="studio-input mt-1 w-full px-2 py-1.5 rounded"
              >
                <option value={1}>1 Line</option>
                <option value={2}>2 Lines</option>
                <option value={3}>3 Lines</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Alignment</span>
              <select
                value={lsStyle.align}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { align: e.target.value })}
                className="studio-input mt-1 w-full px-2 py-1.5 rounded"
              >
                <option value="center">Center</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Text Color</span>
              <input
                type="color"
                value={lsStyle.textColor}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { textColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Background Color</span>
              <input
                type="color"
                value={lsStyle.backgroundColor}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { backgroundColor: e.target.value })}
                className="mt-1 w-full h-8 rounded bg-transparent border border-studio cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
            <label className="block">
              <span className="text-[11px] text-studio-muted">Font Size ({lsStyle.fontSize}px)</span>
              <input
                type="range"
                min={24}
                max={76}
                value={lsStyle.fontSize}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { fontSize: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">BG Opacity ({lsStyle.backgroundOpacity}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={lsStyle.backgroundOpacity}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { backgroundOpacity: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Corners ({lsStyle.borderRadius}px)</span>
              <input
                type="range"
                min={0}
                max={32}
                value={lsStyle.borderRadius}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { borderRadius: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Bottom Margin ({lsStyle.bottomMargin}px)</span>
              <input
                type="range"
                min={16}
                max={180}
                value={lsStyle.bottomMargin}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { bottomMargin: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-studio-muted">Border ({lsStyle.borderOpacity}%)</span>
              <input
                type="range"
                min={0}
                max={60}
                value={lsStyle.borderOpacity}
                onChange={(e) => updateStyle('livestreamLyricsStyle', { borderOpacity: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </label>
            <div className="flex flex-col justify-center gap-1.5">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={lsStyle.textShadow}
                  onChange={(e) => updateStyle('livestreamLyricsStyle', { textShadow: e.target.checked })}
                />
                Text Shadow
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-studio-ink">
                <input
                  type="checkbox"
                  checked={lsStyle.uppercase}
                  onChange={(e) => updateStyle('livestreamLyricsStyle', { uppercase: e.target.checked })}
                />
                Uppercase
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Main 3-Pane Modular Lyrics Docks */}
      <ModularWorkspace
        workspaceId="lyrics"
        className="flex-1 min-h-0"
        panels={[
          {
            id: 'library',
            title: 'Song Library & Setlist',
            defaultWeight: 24,
            minWeight: 16,
            content: (
              <div className="h-full flex flex-col bg-studio-panel min-h-0">
          <div className="p-3 border-b border-studio space-y-2">
            <div className="grid grid-cols-2 gap-1 bg-studio-app p-0.5 rounded border border-studio text-[11px]">
              <button
                onClick={() => setLibraryFilter('all')}
                className={`py-1 rounded cursor-pointer ${
                  libraryFilter === 'all' ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                All Songs ({songs.length})
              </button>
              <button
                onClick={() => setLibraryFilter('setlist')}
                className={`py-1 rounded cursor-pointer inline-flex items-center justify-center gap-1 ${
                  libraryFilter === 'setlist' ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
                }`}
              >
                <Star className="w-3 h-3" /> Setlist ({songs.filter(isSetlistSong).length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-studio-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  void loadSongs(e.target.value);
                }}
                placeholder="Search local songs..."
                className="studio-input w-full pl-8 pr-3 py-1.5 rounded text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto studio-scroll divide-y divide-white/6">
            {libraryFilter === 'setlist' && filteredSongs.length > 1 && (
              <div className="px-3.5 py-1.5 text-[10px] text-studio-muted bg-studio-app/60 flex items-center justify-between">
                <span>Drag songs to arrange worship lineup</span>
                <span className="font-mono">Flow order</span>
              </div>
            )}
            {filteredSongs.map((song, songIdx) => {
              const selected = song.id === selectedSongId;
              const live = state.lyrics.visible && state.lyrics.songId === song.id;
              const pinned = isSetlistSong(song);
              const isSetlistMode = libraryFilter === 'setlist';
              const isDragOver = isSetlistMode && dragOverSetlistId === song.id && dragSetlistId !== song.id;
              return (
                <div
                  key={song.id}
                  draggable={isSetlistMode}
                  onDragStart={(e) => {
                    if (!isSetlistMode) return;
                    setDragSetlistId(song.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(song.id));
                  }}
                  onDragOver={(e) => {
                    if (!isSetlistMode || dragSetlistId === null) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverSetlistId !== song.id) setDragOverSetlistId(song.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverSetlistId === song.id) setDragOverSetlistId(null);
                  }}
                  onDrop={(e) => {
                    if (!isSetlistMode || dragSetlistId === null) return;
                    e.preventDefault();
                    e.stopPropagation();
                    reorderSetlist(dragSetlistId, song.id);
                    setDragSetlistId(null);
                    setDragOverSetlistId(null);
                  }}
                  onDragEnd={() => {
                    setDragSetlistId(null);
                    setDragOverSetlistId(null);
                  }}
                  onClick={() => {
                    setSelectedSongId(song.id);
                    setPreviewSlideIdx(0);
                  }}
                  className={`px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 select-none ${
                    selected ? 'bg-studio-surface' : 'hover:bg-white/3'
                  } ${isDragOver ? 'border-t-2 border-t-amber-400 bg-white/5' : ''} ${
                    dragSetlistId === song.id ? 'opacity-50' : ''
                  }`}
                  style={selected ? { boxShadow: 'inset 2px 0 0 var(--studio-accent)' } : undefined}
                >
                  {isSetlistMode && (
                    <div
                      className="flex items-center gap-1 shrink-0 text-studio-muted cursor-grab active:cursor-grabbing"
                      title="Drag to reorder lineup"
                    >
                      <GripVertical className="w-3.5 h-3.5 opacity-60" />
                      <span className="w-4 text-center text-[10px] font-mono font-semibold text-studio-accent">
                        {songIdx + 1}
                      </span>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-medium text-studio-ink truncate">{song.title}</span>
                      {live && (
                        <span className="px-1.5 py-0.5 rounded-xs text-[9px] font-bold bg-[#e53935] text-white shrink-0">
                          LIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-studio-muted truncate mt-0.5">
                      {song.artist || 'Saved in database'}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {isSetlistMode && (
                      <>
                        <button
                          type="button"
                          disabled={songIdx === 0}
                          onClick={(e) => nudgeSetlist(song.id, -1, e)}
                          className="p-0.5 rounded text-studio-muted hover:text-studio-ink disabled:opacity-25 cursor-pointer"
                          title="Move up in lineup"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={songIdx === filteredSongs.length - 1}
                          onClick={(e) => nudgeSetlist(song.id, 1, e)}
                          className="p-0.5 rounded text-studio-muted hover:text-studio-ink disabled:opacity-25 cursor-pointer"
                          title="Move down in lineup"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={(e) => toggleSetlistPin(song, e)}
                      className={`p-1 rounded cursor-pointer shrink-0 ${
                        pinned ? 'text-amber-400' : 'text-zinc-600 hover:text-zinc-300'
                      }`}
                      title={pinned ? 'Remove from Worship Setlist' : 'Pin to Worship Setlist'}
                    >
                      <Star className={`w-3.5 h-3.5 ${pinned ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredSongs.length === 0 && (
              <div className="p-5 text-center text-xs text-studio-muted space-y-2">
                <div>{libraryFilter === 'setlist' ? 'No songs pinned to Setlist yet.' : 'No songs found.'}</div>
                <button
                  onClick={() => setOnlineOpen(true)}
                  className="btn-primary px-3 py-1.5 rounded text-xs cursor-pointer"
                >
                  Search Online Lyrics
                </button>
              </div>
            )}
          </div>
              </div>
            ),
          },
          {
            id: 'slides',
            title: centerMode === 'edit' ? 'Editor' : 'Lyrics Slides',
            defaultWeight: 44,
            minWeight: 26,
            content: (
              <div className="h-full flex flex-col bg-studio-app overflow-hidden">
          {selectedSong ? (
            centerMode === 'edit' ? (
              /* === EASYWORSHIP SINGLE-BOX AUTO-SAVE EDITOR === */
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="px-4 py-2.5 border-b border-studio bg-studio-panel flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-studio-ink">Editor</span>
                    <span className="text-[11px] text-studio-muted">
                      {saveState === 'saving' ? (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Loader2 className="w-3 h-3 animate-spin" /> Saving...
                        </span>
                      ) : saveState === 'saved' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Check className="w-3 h-3" /> Auto-saved to database
                        </span>
                      ) : saveState === 'error' ? (
                        <span className="text-red-400">Save failed</span>
                      ) : (
                        'Auto-saves as you type'
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isSelectedSongLive && (
                      <button
                        onClick={() => sendSlideLive(selectedSong, state.lyrics.livestreamSlideIndex)}
                        className="btn-primary px-2.5 py-1 rounded text-[11px] cursor-pointer"
                      >
                        Update Live Slide
                      </button>
                    )}
                    <button
                      onClick={() => setCenterMode('cue')}
                      className="btn-surface px-2.5 py-1 rounded text-[11px] cursor-pointer"
                    >
                      Done → Slides ({livestreamSlides.length})
                    </button>
                  </div>
                </div>

                <div className="p-3.5 border-b border-studio grid grid-cols-3 gap-2 text-xs bg-studio-panel/50">
                  <input
                    value={editTitle}
                    onChange={(e) => {
                      setEditTitle(e.target.value);
                      scheduleAutoSave(selectedSong.id, e.target.value, editArtist, editKey, editRawText);
                    }}
                    placeholder="Song Title"
                    className="studio-input col-span-2 px-3 py-1.5 rounded font-medium"
                  />
                  <input
                    value={editArtist}
                    onChange={(e) => {
                      setEditArtist(e.target.value);
                      scheduleAutoSave(selectedSong.id, editTitle, e.target.value, editKey, editRawText);
                    }}
                    placeholder="Artist / Band"
                    className="studio-input px-2.5 py-1.5 rounded"
                  />
                </div>

                {/* Quick Paste Helpers: Strip Chords + Optional Section Tags */}
                <div className="px-3.5 py-2 border-b border-studio flex flex-wrap items-center justify-between gap-1.5 text-[11px] bg-studio-panel/30">
                  <div className="flex flex-wrap items-center gap-1">
                    {['Verse 1', 'Chorus', 'Bridge', 'Koro'].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => insertTag(tag)}
                        className="btn-surface px-2 py-0.5 rounded cursor-pointer"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleStripChords}
                    className="btn-surface inline-flex items-center gap-1 px-2.5 py-0.5 rounded cursor-pointer"
                    title="Remove pasted guitar chords like [G] or G D Em C"
                  >
                    <Sparkles className="w-3 h-3 text-studio-accent" /> Strip Chords
                  </button>
                </div>

                {/* Single Clean EasyWorship Text Box */}
                <div className="flex-1 p-3.5 flex flex-col min-h-0">
                  <textarea
                    ref={textareaRef}
                    value={editRawText}
                    onChange={(e) => {
                      setEditRawText(e.target.value);
                      scheduleAutoSave(selectedSong.id, editTitle, editArtist, editKey, e.target.value);
                    }}
                    placeholder={
                      'Paste full lyrics directly here (English or Bisaya)...\n\nLeave a blank line between stanzas — each stanza automatically splits into slides and saves to database.'
                    }
                    className="studio-input flex-1 w-full p-3.5 rounded text-sm leading-relaxed font-mono resize-none"
                  />
                  <div className="flex items-center justify-between text-[11px] text-studio-muted pt-2">
                    <span>
                      Blank lines = new stanza automatically • {activeSections.length} stanza{activeSections.length === 1 ? '' : 's'} →{' '}
                      <strong className="text-studio-ink">{livestreamSlides.length}</strong> livestream slides ({lsStyle.maxLines}-line)
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* === LIVE CUE SLIDES VIEW === */
              <>
                <div className="px-4 py-3 border-b border-studio flex items-center justify-between bg-studio-panel">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-studio-ink truncate">{selectedSong.title}</div>
                    <div className="text-[11px] text-studio-muted">
                      {livestreamSlides.length} slides ({lsStyle.maxLines}-line livestream • {sanctuarySlides.length} sanctuary)
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {setlistSongs.length > 1 && setlistIdx >= 0 && (
                      <button
                        onClick={() => setContinuousFlow((v) => !v)}
                        className={`px-2.5 py-1.5 rounded text-[11px] font-medium cursor-pointer ${
                          continuousFlow ? 'btn-primary' : 'btn-surface'
                        }`}
                        title="When ON, stepping past the last slide rolls straight into the next song in your Setlist"
                      >
                        Setlist Flow: {continuousFlow ? 'ON' : 'OFF'}
                      </button>
                    )}
                    <button
                      onClick={() => setCenterMode('edit')}
                      className="btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs cursor-pointer"
                      title="Edit Lyrics"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={handleDuplicateSong}
                      className="btn-surface p-1.5 rounded cursor-pointer"
                      title="Duplicate Song"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(selectedSong)}
                      className="btn-surface p-1.5 rounded hover:text-red-400 cursor-pointer"
                      title="Delete Song"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Quick Chorus / Stanza Jump Pills */}
                {sectionMarkers.length > 1 && (
                  <div className="px-3 py-2 border-b border-studio bg-studio-panel/50 flex flex-wrap gap-1.5">
                    {sectionMarkers.map((m) => (
                      <button
                        key={m.sectionId}
                        onClick={() => setPreviewSlideIdx(m.firstSlideIndex)}
                        onDoubleClick={() => sendSlideLive(selectedSong, m.firstSlideIndex)}
                        className="px-2.5 py-1 rounded text-[11px] font-medium bg-studio-surface border border-studio hover:border-white/30 text-studio-ink cursor-pointer"
                        title="Click to jump, double-click to take live"
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex-1 overflow-y-auto studio-scroll p-3 space-y-2">
                  {livestreamSlides.map((slide) => {
                    const isLiveSlide = isSelectedSongLive && state.lyrics.livestreamSlideIndex === slide.index;
                    const isPreview = previewSlideIdx === slide.index;
                    return (
                      <div
                        key={slide.index}
                        ref={(el) => {
                          slideRefs.current[slide.index] = el;
                        }}
                        onClick={() => setPreviewSlideIdx(slide.index)}
                        onDoubleClick={() => sendSlideLive(selectedSong, slide.index)}
                        className={`p-3 rounded border cursor-pointer transition-colors ${
                          isLiveSlide
                            ? 'bg-red-950/30 border-[#e53935]'
                            : isPreview
                              ? 'bg-studio-surface'
                              : 'bg-studio-panel border-studio hover:border-white/25'
                        }`}
                        style={!isLiveSlide && isPreview ? { borderColor: 'var(--studio-accent)' } : undefined}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[11px] font-medium text-studio-muted">
                            {slide.sectionLabel} • #{slide.index + 1}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              sendSlideLive(selectedSong, slide.index);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                              isLiveSlide ? 'bg-[#e53935] text-white' : 'btn-primary'
                            }`}
                          >
                            {isLiveSlide ? 'LIVE' : 'Take Live'}
                          </button>
                        </div>
                        <div className="text-sm font-medium text-studio-ink leading-snug">
                          {slide.lines.map((line, i) => (
                            <div key={i}>{line}</div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  {nextSetlistSong && (
                    <button
                      onClick={() => {
                        setSelectedSongId(nextSetlistSong.id);
                        sendSlideLive(nextSetlistSong, 0, nextSetlistSong.sections);
                        pushToast({ type: 'info', message: `Setlist Flow → ${nextSetlistSong.title}` });
                      }}
                      className="w-full p-3 rounded border border-dashed border-studio bg-studio-panel/60 hover:bg-studio-surface flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-studio-accent">
                          Up Next in Setlist
                        </div>
                        <div className="text-xs font-semibold text-studio-ink truncate mt-0.5">
                          {nextSetlistSong.title}
                        </div>
                      </div>
                      <span className="btn-primary px-2.5 py-1 rounded text-[10px] font-semibold shrink-0">
                        Start Song →
                      </span>
                    </button>
                  )}
                  {livestreamSlides.length === 0 && (
                    <div className="py-12 text-center text-xs text-studio-muted space-y-2">
                      <div>This song has no lyrics yet.</div>
                      <button
                        onClick={() => setCenterMode('edit')}
                        className="btn-primary px-3 py-1.5 rounded text-xs cursor-pointer"
                      >
                        Open Editor
                      </button>
                    </div>
                  )}
                </div>
              </>
            )
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-xs text-studio-muted gap-3 p-6">
              <div>Select a song or search online to add lyrics.</div>
              <button
                onClick={() => setOnlineOpen(true)}
                className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" /> Search Online (English / Bisaya)
              </button>
            </div>
          )}
              </div>
            ),
          },
          {
            id: 'live',
            title: 'Live Output & Transport',
            defaultWeight: 32,
            minWeight: 22,
            content: (
              <div className="h-full bg-studio-panel p-5 flex flex-col gap-4 overflow-y-auto">
          <div>
            <div className="flex items-center justify-between mb-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-studio-ink">
                <Radio className={`w-3.5 h-3.5 ${state.lyrics.visible ? 'text-[#e53935]' : 'text-studio-muted'}`} />
                Live Output (/lyrics/live)
              </span>
              <span className="text-studio-muted font-mono">
                {state.lyrics.visible
                  ? `${state.lyrics.livestreamSlideIndex + 1} / ${state.lyrics.livestreamTotalSlides || 1}`
                  : 'Clear'}
              </span>
            </div>

            <ScaledStageFrame className="rounded border border-studio" checkerboard>
              <div
                className={`w-[1920px] h-[1080px] flex flex-col justify-end pointer-events-none ${
                  lsStyle.align === 'left'
                    ? 'items-start text-left'
                    : lsStyle.align === 'right'
                      ? 'items-end text-right'
                      : 'items-center text-center'
                }`}
                style={{
                  paddingBottom: `${lsStyle.bottomMargin}px`,
                  paddingLeft: lsStyle.backgroundStyle === 'bar' ? 0 : '96px',
                  paddingRight: lsStyle.backgroundStyle === 'bar' ? 0 : '96px',
                }}
              >
                {!state.emergencyBlank &&
                  !state.graphicsHidden &&
                  !state.lyrics.blank &&
                  state.lyrics.visible &&
                  state.lyrics.livestreamLines.length > 0 && (
                    <div
                      style={{
                        backgroundColor:
                          lsStyle.backgroundStyle === 'pill' || lsStyle.backgroundStyle === 'bar'
                            ? hexToRgba(lsStyle.backgroundColor, lsStyle.backgroundOpacity)
                            : 'transparent',
                        borderRadius:
                          lsStyle.backgroundStyle === 'bar' ? '0px' : `${lsStyle.borderRadius}px`,
                        paddingLeft: `${lsStyle.paddingX}px`,
                        paddingRight: `${lsStyle.paddingX}px`,
                        paddingTop: `${lsStyle.paddingY}px`,
                        paddingBottom: `${lsStyle.paddingY}px`,
                        border:
                          (lsStyle.backgroundStyle === 'pill' || lsStyle.backgroundStyle === 'bar') &&
                          lsStyle.borderOpacity > 0
                            ? `1px solid rgba(255, 255, 255, ${lsStyle.borderOpacity / 100})`
                            : 'none',
                        width: lsStyle.backgroundStyle === 'bar' ? '100%' : undefined,
                        maxWidth: lsStyle.backgroundStyle === 'bar' ? '100%' : '88%',
                      }}
                    >
                      {state.lyrics.livestreamLines.map((line, idx) => (
                        <div
                          key={idx}
                          className={`leading-[1.3] ${lsStyle.uppercase ? 'uppercase tracking-wider' : 'tracking-tight'}`}
                          style={{
                            fontFamily: `"${lsStyle.fontFamily}", sans-serif`,
                            fontSize: `${lsStyle.fontSize}px`,
                            fontWeight: lsStyle.fontWeight || 700,
                            color: lsStyle.textColor || '#FFFFFF',
                            textShadow: lsStyle.textShadow
                              ? '0 2px 14px rgba(0, 0, 0, 0.92), 0 1px 4px rgba(0, 0, 0, 0.9)'
                              : 'none',
                          }}
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            </ScaledStageFrame>
          </div>

          <div className="space-y-2.5">
            <button
              disabled={!selectedSong || !previewSlide}
              onClick={() => selectedSong && sendSlideLive(selectedSong, previewSlideIdx)}
              className="btn-primary w-full rounded py-2.5 text-xs uppercase tracking-wider cursor-pointer disabled:opacity-40"
            >
              Take Selected Slide Live
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={!selectedSong}
                onClick={() => stepLive(-1)}
                className="btn-surface rounded py-2.5 text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <button
                disabled={!selectedSong}
                onClick={() => stepLive(1)}
                className="btn-surface rounded py-2.5 text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => emit('broadcast:lyrics', { blank: !state.lyrics.blank })}
                className="btn-surface rounded py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MonitorOff className="w-3.5 h-3.5" />
                {state.lyrics.blank ? 'Unblank' : 'Blank'}
              </button>
              <button
                onClick={() => emit('broadcast:lyricsClear')}
                className="btn-surface rounded py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 text-red-300 cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
          </div>

          <div className="mt-auto text-[11px] text-studio-muted pt-3 border-t border-studio">
            Shortcuts: ↑ / ↓ / ← / → / Space (Slides) • Enter (Take Live) • B (Blank) • C (Clear)
          </div>
              </div>
            ),
          },
        ]}
      />
      {onlineOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setOnlineOpen(false)}
        >
          <div
            className="w-full max-w-4xl studio-rack rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-studio">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-studio-ink">
                <Globe className="w-4 h-4 text-studio-accent" />
                <span>Smart Lyrics Finder &amp; YouTube Extractor</span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-studio-surface text-[10px] font-normal text-studio-muted">
                  YouTube Description • Captions • LRCLIB • Lyrics.ovh
                </span>
              </div>
              <button onClick={() => setOnlineOpen(false)} className="text-studio-muted hover:text-studio-ink cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOnlineSearch} className="p-3.5 border-b border-studio space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    autoFocus
                    value={onlineQuery}
                    onChange={(e) => setOnlineQuery(e.target.value)}
                    placeholder='Search song title or paste a YouTube link (e.g. https://youtube.com/watch?v=...)...'
                    className="studio-input w-full px-3 py-2 rounded text-xs pr-28"
                  />
                  {isYouTubeLinkInput && (
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600/20 border border-red-500/40 text-[10px] font-semibold text-red-300">
                      <Youtube className="w-3 h-3" /> YouTube Link
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={onlineLoading || onlineQuery.trim().length < 2}
                  className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs cursor-pointer disabled:opacity-40 shrink-0"
                >
                  {onlineLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isYouTubeLinkInput ? (
                    <Youtube className="w-3.5 h-3.5" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  {isYouTubeLinkInput ? 'Extract Lyrics' : 'Search'}
                </button>
              </div>
              <div className="text-[10px] text-studio-muted">
                Tip: Paste any YouTube worship link to automatically pull lyrics from its official video description, closed captions, or matched studio track.
              </div>
            </form>

            {/* Matched YouTube Video Banner (when extracting from a YouTube URL or clicked video) */}
            {onlineYtMeta && (
              <div className="px-4 py-2.5 bg-studio-panel border-b border-studio flex items-center gap-3">
                <img
                  src={onlineYtMeta.thumbnailUrl}
                  alt=""
                  className="w-20 h-11 rounded object-cover border border-white/15 shrink-0 bg-black"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-studio-ink truncate">{onlineYtMeta.title}</div>
                  <div className="text-[11px] text-studio-muted truncate flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-red-400">
                      <Youtube className="w-3 h-3" /> {onlineYtMeta.channel}
                    </span>
                    {onlineResults.length > 0 && (
                      <span>• {onlineResults.length} lyric source{onlineResults.length === 1 ? '' : 's'} extracted</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {onlineMsg && (
              <div className="px-4 py-2.5 text-xs text-amber-200 bg-amber-950/30 border-b border-studio">
                {onlineMsg}
              </div>
            )}

            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-[340px] overflow-hidden">
              {/* Left Column: Lyrics Matches | YouTube Videos */}
              <div className="md:col-span-5 border-r border-studio flex flex-col overflow-hidden">
                {onlineYtVideos.length > 0 && (
                  <div className="grid grid-cols-2 gap-1 p-2 border-b border-studio bg-studio-panel text-[11px]">
                    <button
                      type="button"
                      onClick={() => setOnlineLeftTab('lyrics')}
                      className={`py-1 rounded font-medium cursor-pointer ${
                        onlineLeftTab === 'lyrics' ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
                      }`}
                    >
                      Lyrics ({onlineResults.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnlineLeftTab('youtube')}
                      className={`py-1 rounded font-medium inline-flex items-center justify-center gap-1 cursor-pointer ${
                        onlineLeftTab === 'youtube' ? 'btn-primary' : 'text-studio-muted hover:text-studio-ink'
                      }`}
                    >
                      <Youtube className="w-3.5 h-3.5" /> YouTube ({onlineYtVideos.length})
                    </button>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto divide-y divide-white/6">
                  {onlineLeftTab === 'youtube' ? (
                    onlineYtVideos.map((vid) => {
                      const busy = extractingVideoId === vid.videoId;
                      return (
                        <div
                          key={vid.videoId}
                          onClick={() => !busy && void handleExtractFromYouTubeVideo(vid)}
                          className="p-2.5 flex items-center gap-2.5 cursor-pointer hover:bg-white/4 transition-colors"
                        >
                          <div className="relative w-20 h-12 rounded overflow-hidden bg-black shrink-0 border border-white/10">
                            <img src={vid.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                            {vid.durationText && (
                              <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-[9px] text-white font-mono">
                                {vid.durationText}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-studio-ink line-clamp-2 leading-snug">
                              {vid.title}
                            </div>
                            <div className="text-[10px] text-studio-muted truncate mt-0.5">
                              {vid.channel}
                            </div>
                          </div>
                          <span className="px-2 py-1 rounded btn-surface text-[10px] font-medium shrink-0">
                            {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Extract'}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <>
                      {onlineResults.map((item) => {
                        const active = onlinePreview?.id === item.id;
                        const isYtSource = item.source.startsWith('YouTube');
                        return (
                          <div
                            key={item.id}
                            onClick={() => setOnlinePreview(item)}
                            className={`px-3.5 py-2.5 cursor-pointer transition-colors ${
                              active ? 'bg-studio-surface' : 'hover:bg-white/4'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-studio-ink truncate">{item.title}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0 ${
                                  isYtSource
                                    ? 'bg-red-950/60 text-red-300 border border-red-500/30'
                                    : 'bg-studio-app text-studio-muted border border-studio'
                                }`}
                              >
                                {item.source}
                              </span>
                            </div>
                            <div className="text-[11px] text-studio-muted truncate mt-0.5">
                              {item.artist || 'Unknown Artist'}
                              {item.confidence ? ` • ${item.confidence}% match` : ''}
                            </div>
                          </div>
                        );
                      })}
                      {!onlineLoading && onlineResults.length === 0 && !onlineMsg && (
                        <div className="p-6 text-center text-xs text-studio-muted space-y-2">
                          <div>Search any worship song (English or Bisaya) OR paste a YouTube link above.</div>
                          <div className="text-[11px] opacity-80">
                            Imported songs automatically split into stanzas and save offline to local database.
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Right Column: Clean Lyrics Preview + 1-Click Import */}
              <div className="md:col-span-7 flex flex-col overflow-hidden bg-studio-app">
                {onlinePreview ? (
                  <>
                    <div className="px-4 py-3 border-b border-studio flex items-center justify-between gap-2 bg-studio-panel">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-studio-ink truncate">
                          {onlinePreview.title}
                        </div>
                        <div className="text-[11px] text-studio-muted truncate">
                          {onlinePreview.artist} • {onlinePreview.source}
                        </div>
                      </div>
                      <button
                        onClick={() => void handleImportOnlineSong(onlinePreview)}
                        className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs cursor-pointer shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" /> Import &amp; Tweak
                      </button>
                    </div>
                    {onlinePreview.extractionNote && (
                      <div className="px-4 py-2 text-[11px] text-emerald-300 bg-emerald-950/25 border-b border-studio">
                        {onlinePreview.extractionNote}
                      </div>
                    )}
                    <pre className="flex-1 overflow-y-auto p-4 text-xs text-studio-ink font-sans whitespace-pre-wrap leading-relaxed">
                      {onlinePreview.lyrics}
                    </pre>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-studio-muted p-6 text-center">
                    {onlineLeftTab === 'youtube'
                      ? 'Click any YouTube video on the left to automatically extract lyrics from its description, captions, or matched track.'
                      : 'Select a result to preview its lyrics before importing into the Editor.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Song"
        description={`Permanently delete "${deleteTarget?.title || ''}" from database?`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
});
LyricsPage.displayName = 'LyricsPage';
