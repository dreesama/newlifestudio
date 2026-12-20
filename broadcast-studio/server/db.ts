import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AppSettings,
  BroadcastState,
  GraphicTemplate,
  LogEntry,
  MediaAsset,
  PptxSlideData,
  Presentation,
  ReelHighlightMarker,
  ReelProject,
  RundownSegment,
  SavedScriptureSlide,
  ScriptureEntry,
  ServiceRundown,
  SlideTweak,
  Song,
} from '../shared/types.js';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
export const PRESENTATIONS_DIR = path.join(DATA_DIR, 'presentations');
export const REELS_DIR = path.join(DATA_DIR, 'reels');
export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
export const DB_PATH = path.join(DATA_DIR, 'studio.sqlite');

for (const dir of [DATA_DIR, MEDIA_DIR, PRESENTATIONS_DIR, REELS_DIR, BACKUPS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA temp_store = MEMORY;
  PRAGMA cache_size = -16000;
  PRAGMA busy_timeout = 5000;
  PRAGMA mmap_size = 67108864;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS songs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    artist TEXT NOT NULL DEFAULT '',
    key_signature TEXT NOT NULL DEFAULT '',
    tempo TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '',
    sections_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS presentations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_url TEXT NOT NULL,
    page_count INTEGER NOT NULL DEFAULT 1,
    file_size INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS scripture_verses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    translation TEXT NOT NULL DEFAULT 'KJV',
    book TEXT NOT NULL,
    chapter INTEGER NOT NULL,
    verse INTEGER NOT NULL,
    text TEXT NOT NULL,
    UNIQUE(translation, book, chapter, verse)
  );

  CREATE INDEX IF NOT EXISTS idx_scripture_lookup
    ON scripture_verses (translation, book, chapter, verse);
  CREATE INDEX IF NOT EXISTS idx_songs_title
    ON songs (title);
  CREATE INDEX IF NOT EXISTS idx_rundown_service
    ON rundown_segments (service_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_media_category
    ON media_assets (category);

  CREATE TABLE IF NOT EXISTS saved_scriptures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT NOT NULL,
    book TEXT NOT NULL,
    chapter INTEGER NOT NULL,
    verse_range TEXT NOT NULL,
    translation TEXT NOT NULL DEFAULT 'KJV',
    text TEXT NOT NULL,
    display_mode TEXT NOT NULL DEFAULT 'lower-third',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS graphics_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    fields_json TEXT NOT NULL DEFAULT '{}',
    background_url TEXT,
    transition TEXT NOT NULL DEFAULT 'fade',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS media_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_url TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'image',
    folder TEXT NOT NULL DEFAULT 'General',
    file_size INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    service_date TEXT NOT NULL DEFAULT '',
    theme TEXT NOT NULL DEFAULT '',
    scripture TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS rundown_segments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    title TEXT NOT NULL,
    segment_type TEXT NOT NULL DEFAULT 'note',
    duration_minutes INTEGER NOT NULL DEFAULT 5,
    notes TEXT NOT NULL DEFAULT '',
    linked_id INTEGER,
    linked_meta TEXT
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS broadcast_state_store (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS presentation_slide_tweaks (
    presentation_id INTEGER NOT NULL REFERENCES presentations(id) ON DELETE CASCADE,
    page_number INTEGER NOT NULL,
    tweak_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (presentation_id, page_number)
  );

  CREATE TABLE IF NOT EXISTS presentation_pptx_slides (
    presentation_id INTEGER NOT NULL REFERENCES presentations(id) ON DELETE CASCADE,
    page_number INTEGER NOT NULL,
    slide_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (presentation_id, page_number)
  );

  CREATE TABLE IF NOT EXISTS app_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    level TEXT NOT NULL DEFAULT 'info',
    module TEXT NOT NULL DEFAULT 'system',
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reel_highlights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_file_url TEXT NOT NULL DEFAULT '',
    timestamp_sec REAL NOT NULL DEFAULT 0,
    duration_sec REAL NOT NULL DEFAULT 30,
    kind TEXT NOT NULL DEFAULT 'manual',
    label TEXT NOT NULL DEFAULT '',
    quote TEXT NOT NULL DEFAULT '',
    score INTEGER NOT NULL DEFAULT 80,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reel_projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    source_file_url TEXT NOT NULL,
    output_url TEXT NOT NULL,
    filename TEXT NOT NULL,
    orientation TEXT NOT NULL DEFAULT '9:16',
    start_sec REAL NOT NULL DEFAULT 0,
    end_sec REAL NOT NULL DEFAULT 30,
    audio_preset TEXT NOT NULL DEFAULT 'sermon-clarity',
    camera_mode TEXT NOT NULL DEFAULT 'dynamic-3-angle',
    subtitle_style TEXT NOT NULL DEFAULT 'bold-modern',
    file_size INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sync_tombstones (
    entity TEXT NOT NULL,
    sync_key TEXT NOT NULL,
    deleted_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (entity, sync_key)
  );
`);

// Safe online schema migration for presentations.format ('pdf' | 'pptx')
try {
  db.exec(`ALTER TABLE presentations ADD COLUMN format TEXT NOT NULL DEFAULT 'pdf';`);
} catch {
  // column already exists
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  churchName: 'New Life Church of Jesus Christ',
  serviceTitle: 'Sunday Broadcast',
  manualLanIp: '',
  uiTheme: 'charcoal-neutral',
  customAccentColor: '',
  lowerThirdStyle: {
    variant: 'editorial',
    accentColor: '#CFAF78',
    backgroundColor: '#111113',
    backgroundOpacity: 92,
    textColor: '#F7F5F2',
    borderRadius: 6,
    showLogo: true,
    position: 'left',
    fontFamily: 'sans',
  },
  scriptureStyle: {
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
  },
  livestreamLyricsStyle: {
    fontFamily: 'Inter',
    fontSize: 44,
    fontWeight: 700,
    textColor: '#FFFFFF',
    backgroundColor: '#0E0E10',
    backgroundOpacity: 78,
    borderRadius: 12,
    paddingX: 36,
    paddingY: 18,
    bottomMargin: 60,
    align: 'center',
    backgroundStyle: 'pill',
    textShadow: true,
    borderOpacity: 16,
    maxLines: 2,
    uppercase: false,
  },
  sanctuaryLyricsStyle: {
    fontFamily: 'Inter',
    fontSize: 60,
    textColor: '#FFFFFF',
    align: 'center',
    backgroundColor: '#0A0A0C',
    maxLines: 4,
    uppercase: false,
  },
  stageDisplayStyle: {
    mode: 'stanza-4',
    headerTitle: 'New Life Church',
    showLogo: true,
    showSongTitle: true,
    showClock: false,
    fontFamily: 'Montserrat',
    fontSize: 102,
    lineHeight: 1.18,
    textColor: '#FFFFFF',
    nextTextColor: '#A1A1AA',
    uppercase: false,
    textShadow: true,
    backgroundType: 'media',
    backgroundColor: '#070709',
    backgroundMediaUrl: '/media/files/thanksgiving-sunrise.jpg',
    backgroundCamSlot: '1',
    backgroundOpacity: 38,
    backgroundBlur: 3,
    loopVideoUrl: '/media/files/thanksgiving-live-loop-1080p60.mp4',
    loopVideoMuted: true,
    loopVideoFit: 'cover',
  },
  programBackdropStyle: {
    type: 'live-matte',
    baseColor: '#0d0b09',
    accentColor: '#CFAF78',
    mediaUrl: '/media/files/thanksgiving-sunrise.jpg',
    mediaOpacity: 42,
    mediaBlur: 8,
    motif: 'silk-waves',
    motifOpacity: 24,
    accentBorders: true,
  },
  obsConfig: {
    host: '127.0.0.1',
    port: 4455,
    password: '',
    autoConnect: false,
  },
  peerSync: {
    peerUrl: '',
    autoSync: false,
    intervalSec: 10,
  },
};

export function addLog(level: 'info' | 'warn' | 'error', moduleName: string, message: string): void {
  try {
    db.prepare(
      'INSERT INTO app_logs (level, module, message) VALUES (?, ?, ?)'
    ).run(level, moduleName, message);
    // Keep log table bounded to last 500 entries
    db.prepare(
      'DELETE FROM app_logs WHERE id NOT IN (SELECT id FROM app_logs ORDER BY id DESC LIMIT 500)'
    ).run();
  } catch {
    // Do not crash broadcast engine on logging errors
  }
}

export function getLogs(limit = 100): LogEntry[] {
  const rows = db
    .prepare('SELECT id, level, module, message, created_at FROM app_logs ORDER BY id DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    level: (r.level as LogEntry['level']) || 'info',
    module: String(r.module),
    message: String(r.message),
    createdAt: String(r.created_at),
  }));
}

export function getAppSettings(): AppSettings {
  const row = db
    .prepare('SELECT value_json FROM app_settings WHERE key = ?')
    .get('app_settings') as { value_json?: string } | undefined;
  if (!row?.value_json) {
    saveAppSettings(DEFAULT_APP_SETTINGS);
    return structuredClone(DEFAULT_APP_SETTINGS);
  }
  try {
    const parsed = JSON.parse(row.value_json) as Partial<AppSettings>;
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      lowerThirdStyle: {
        ...DEFAULT_APP_SETTINGS.lowerThirdStyle,
        ...(parsed.lowerThirdStyle || {}),
      },
      scriptureStyle: {
        ...DEFAULT_APP_SETTINGS.scriptureStyle,
        ...(parsed.scriptureStyle || {}),
      },
      livestreamLyricsStyle: {
        ...DEFAULT_APP_SETTINGS.livestreamLyricsStyle,
        ...(parsed.livestreamLyricsStyle || {}),
      },
      sanctuaryLyricsStyle: {
        ...DEFAULT_APP_SETTINGS.sanctuaryLyricsStyle,
        ...(parsed.sanctuaryLyricsStyle || {}),
      },
      stageDisplayStyle: (() => {
        const merged = {
          ...DEFAULT_APP_SETTINGS.stageDisplayStyle,
          ...(parsed.stageDisplayStyle || {}),
        };
        if (merged.backgroundType === 'ambient' && !merged.backgroundMediaUrl) {
          merged.backgroundType = 'media';
          merged.backgroundMediaUrl = '/media/files/thanksgiving-sunrise.jpg';
          merged.backgroundOpacity = 38;
          merged.backgroundBlur = 3;
        }
        return merged;
      })(),
      programBackdropStyle: {
        ...DEFAULT_APP_SETTINGS.programBackdropStyle!,
        ...(parsed.programBackdropStyle || {}),
      },
      obsConfig: {
        ...DEFAULT_APP_SETTINGS.obsConfig,
        ...(parsed.obsConfig || {}),
      },
      peerSync: {
        ...DEFAULT_APP_SETTINGS.peerSync!,
        ...(parsed.peerSync || {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_APP_SETTINGS);
  }
}

export function saveAppSettings(settings: AppSettings): AppSettings {
  db.prepare(
    `INSERT INTO app_settings (key, value_json, updated_at)
     VALUES ('app_settings', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
  ).run(JSON.stringify(settings));
  return settings;
}

export function loadPersistedBroadcastState(): BroadcastState | null {
  const row = db
    .prepare('SELECT state_json FROM broadcast_state_store WHERE id = 1')
    .get() as { state_json?: string } | undefined;
  if (!row?.state_json) return null;
  try {
    return JSON.parse(row.state_json) as BroadcastState;
  } catch {
    return null;
  }
}

export function savePersistedBroadcastState(state: BroadcastState): void {
  db.prepare(
    `INSERT INTO broadcast_state_store (id, state_json, updated_at)
     VALUES (1, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = datetime('now')`
  ).run(JSON.stringify(state));
}

// --- Songs CRUD ---
export function listSongs(query = ''): Song[] {
  const rows = query.trim()
    ? (db
        .prepare(
          `SELECT * FROM songs
           WHERE title LIKE ? OR artist LIKE ? OR tags LIKE ? OR sections_json LIKE ?
           ORDER BY updated_at DESC, id DESC`
        )
        .all(`%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`) as Array<Record<string, unknown>>)
    : (db.prepare('SELECT * FROM songs ORDER BY title ASC').all() as Array<Record<string, unknown>>);

  return rows.map(mapSongRow);
}

export function getSongById(id: number): Song | null {
  const row = db.prepare('SELECT * FROM songs WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapSongRow(row) : null;
}

function mapSongRow(r: Record<string, unknown>): Song {
  let sections = [];
  try {
    sections = JSON.parse(String(r.sections_json || '[]'));
  } catch {
    sections = [];
  }
  return {
    id: Number(r.id),
    title: String(r.title),
    artist: String(r.artist || ''),
    keySignature: String(r.key_signature || ''),
    tempo: String(r.tempo || ''),
    tags: String(r.tags || ''),
    sections,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function recordSyncTombstone(entity: string, syncKey: string, deletedAt?: string): void {
  const cleanKey = syncKey.trim().toLowerCase();
  if (!cleanKey) return;
  if (deletedAt) {
    db.prepare(
      `INSERT INTO sync_tombstones (entity, sync_key, deleted_at)
       VALUES (?, ?, ?)
       ON CONFLICT(entity, sync_key) DO UPDATE SET deleted_at = CASE WHEN excluded.deleted_at > sync_tombstones.deleted_at THEN excluded.deleted_at ELSE sync_tombstones.deleted_at END`
    ).run(entity, cleanKey, deletedAt);
  } else {
    db.prepare(
      `INSERT INTO sync_tombstones (entity, sync_key, deleted_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(entity, sync_key) DO UPDATE SET deleted_at = datetime('now')`
    ).run(entity, cleanKey);
  }
}

export function clearSyncTombstone(entity: string, syncKey: string): void {
  const cleanKey = syncKey.trim().toLowerCase();
  if (!cleanKey) return;
  db.prepare('DELETE FROM sync_tombstones WHERE entity = ? AND sync_key = ?').run(entity, cleanKey);
}

export function listSyncTombstones(): Array<{ entity: string; syncKey: string; deletedAt: string }> {
  const rows = db
    .prepare('SELECT entity, sync_key, deleted_at FROM sync_tombstones')
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    entity: String(r.entity),
    syncKey: String(r.sync_key),
    deletedAt: String(r.deleted_at),
  }));
}

export function createSong(input: Omit<Song, 'id' | 'createdAt' | 'updatedAt'>): Song {
  clearSyncTombstone('song', input.title);
  const info = db
    .prepare(
      `INSERT INTO songs (title, artist, key_signature, tempo, tags, sections_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.title.trim(),
      input.artist || '',
      input.keySignature || '',
      input.tempo || '',
      input.tags || '',
      JSON.stringify(input.sections || [])
    );
  return getSongById(Number(info.lastInsertRowid))!;
}

export function updateSong(id: number, input: Partial<Omit<Song, 'id' | 'createdAt' | 'updatedAt'>>): Song | null {
  const existing = getSongById(id);
  if (!existing) return null;
  const nextTitle = input.title !== undefined ? input.title.trim() : existing.title;
  clearSyncTombstone('song', nextTitle);
  db.prepare(
    `UPDATE songs
     SET title = ?, artist = ?, key_signature = ?, tempo = ?, tags = ?, sections_json = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    nextTitle,
    input.artist !== undefined ? input.artist : existing.artist,
    input.keySignature !== undefined ? input.keySignature : existing.keySignature,
    input.tempo !== undefined ? input.tempo : existing.tempo,
    input.tags !== undefined ? input.tags : existing.tags,
    input.sections !== undefined ? JSON.stringify(input.sections) : JSON.stringify(existing.sections),
    id
  );
  return getSongById(id);
}

export function deleteSong(id: number): boolean {
  const existing = getSongById(id);
  const info = db.prepare('DELETE FROM songs WHERE id = ?').run(id);
  if (Number(info.changes) > 0 && existing) {
    recordSyncTombstone('song', existing.title);
    return true;
  }
  return false;
}

// --- Presentations CRUD ---
export function listPresentations(): Presentation[] {
  const rows = db.prepare('SELECT * FROM presentations ORDER BY created_at DESC, id DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map(mapPresentationRow);
}

export function getPresentationById(id: number): Presentation | null {
  const row = db.prepare('SELECT * FROM presentations WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapPresentationRow(row) : null;
}

function mapPresentationRow(r: Record<string, unknown>): Presentation {
  const filename = String(r.filename || '');
  const formatRaw = String(r.format || (filename.toLowerCase().endsWith('.pptx') ? 'pptx' : 'pdf'));
  return {
    id: Number(r.id),
    title: String(r.title),
    filename,
    fileUrl: String(r.file_url),
    format: formatRaw === 'pptx' ? 'pptx' : 'pdf',
    pageCount: Number(r.page_count || 1),
    fileSize: Number(r.file_size || 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function createPresentation(input: {
  title: string;
  filename: string;
  fileUrl: string;
  format?: 'pdf' | 'pptx';
  pageCount: number;
  fileSize: number;
}): Presentation {
  const format = input.format === 'pptx' ? 'pptx' : 'pdf';
  const info = db
    .prepare(
      `INSERT INTO presentations (title, filename, file_url, format, page_count, file_size)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(input.title, input.filename, input.fileUrl, format, input.pageCount, input.fileSize);
  return getPresentationById(Number(info.lastInsertRowid))!;
}

export function updatePresentation(id: number, input: { title?: string; pageCount?: number }): Presentation | null {
  const existing = getPresentationById(id);
  if (!existing) return null;
  db.prepare(
    `UPDATE presentations SET title = ?, page_count = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    input.title !== undefined ? input.title.trim() : existing.title,
    input.pageCount !== undefined ? input.pageCount : existing.pageCount,
    id
  );
  return getPresentationById(id);
}

export function deletePresentation(id: number): Presentation | null {
  const existing = getPresentationById(id);
  if (!existing) return null;
  db.prepare('DELETE FROM presentations WHERE id = ?').run(id);
  return existing;
}

export function getSlideTweaks(presentationId: number): Record<number, SlideTweak> {
  const rows = db
    .prepare('SELECT page_number, tweak_json FROM presentation_slide_tweaks WHERE presentation_id = ?')
    .all(presentationId) as Array<{ page_number: number; tweak_json: string }>;
  const map: Record<number, SlideTweak> = {};
  for (const r of rows) {
    try {
      map[Number(r.page_number)] = JSON.parse(r.tweak_json) as SlideTweak;
    } catch {
      // ignore invalid
    }
  }
  return map;
}

export function getSlideTweak(presentationId: number, pageNumber: number): SlideTweak | null {
  const row = db
    .prepare(
      'SELECT tweak_json FROM presentation_slide_tweaks WHERE presentation_id = ? AND page_number = ?'
    )
    .get(presentationId, pageNumber) as { tweak_json?: string } | undefined;
  if (!row?.tweak_json) return null;
  try {
    return JSON.parse(row.tweak_json) as SlideTweak;
  } catch {
    return null;
  }
}

export function saveSlideTweak(tweak: SlideTweak): SlideTweak {
  db.prepare(
    `INSERT INTO presentation_slide_tweaks (presentation_id, page_number, tweak_json, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(presentation_id, page_number) DO UPDATE SET tweak_json = excluded.tweak_json, updated_at = datetime('now')`
  ).run(tweak.presentationId, tweak.pageNumber, JSON.stringify(tweak));
  return tweak;
}

export function deleteSlideTweak(presentationId: number, pageNumber: number): boolean {
  return (
    Number(
      db
        .prepare('DELETE FROM presentation_slide_tweaks WHERE presentation_id = ? AND page_number = ?')
        .run(presentationId, pageNumber).changes
    ) > 0
  );
}

// --- Editable PPTX Slides Persistence ---
export function getPptxSlides(presentationId: number): PptxSlideData[] {
  const rows = db
    .prepare('SELECT page_number, slide_json FROM presentation_pptx_slides WHERE presentation_id = ? ORDER BY page_number ASC')
    .all(presentationId) as Array<{ page_number: number; slide_json: string }>;
  const list: PptxSlideData[] = [];
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.slide_json) as PptxSlideData;
      list.push({ ...parsed, pageNumber: Number(r.page_number) });
    } catch {
      // ignore invalid
    }
  }
  return list;
}

export function getPptxSlide(presentationId: number, pageNumber: number): PptxSlideData | null {
  const row = db
    .prepare('SELECT slide_json FROM presentation_pptx_slides WHERE presentation_id = ? AND page_number = ?')
    .get(presentationId, pageNumber) as { slide_json?: string } | undefined;
  if (!row?.slide_json) return null;
  try {
    return { ...(JSON.parse(row.slide_json) as PptxSlideData), pageNumber };
  } catch {
    return null;
  }
}

export function savePptxSlidesBulk(presentationId: number, slides: PptxSlideData[]): void {
  const stmt = db.prepare(
    `INSERT INTO presentation_pptx_slides (presentation_id, page_number, slide_json, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(presentation_id, page_number) DO UPDATE SET slide_json = excluded.slide_json, updated_at = datetime('now')`
  );
  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM presentation_pptx_slides WHERE presentation_id = ?').run(presentationId);
    slides.forEach((s, idx) => {
      const pageNum = idx + 1;
      stmt.run(presentationId, pageNum, JSON.stringify({ ...s, pageNumber: pageNum }));
    });
    db.prepare(`UPDATE presentations SET page_count = ?, updated_at = datetime('now') WHERE id = ?`).run(
      slides.length,
      presentationId
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function savePptxSlide(presentationId: number, slide: PptxSlideData): PptxSlideData {
  const pageNum = Math.max(1, Number(slide.pageNumber));
  const clean: PptxSlideData = { ...slide, pageNumber: pageNum };
  db.prepare(
    `INSERT INTO presentation_pptx_slides (presentation_id, page_number, slide_json, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(presentation_id, page_number) DO UPDATE SET slide_json = excluded.slide_json, updated_at = datetime('now')`
  ).run(presentationId, pageNum, JSON.stringify(clean));
  return clean;
}

export function importFullBibleJsonIfNeeded(translation: string, jsonPath: string): number {
  if (!fs.existsSync(jsonPath)) return 0;
  const existing = (
    db.prepare('SELECT COUNT(*) as c FROM scripture_verses WHERE translation = ?').get(translation) as {
      c: number;
    }
  ).c;
  if (existing >= 1000) return 0; // already loaded complete 66-book dataset

  const raw = fs.readFileSync(jsonPath, 'utf8').replace(/^\uFEFF/, '');
  const books = JSON.parse(raw) as Array<{ name: string; chapters: string[][] }>;
  const stmt = db.prepare(
    `INSERT INTO scripture_verses (translation, book, chapter, verse, text)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(translation, book, chapter, verse) DO UPDATE SET text = excluded.text`
  );
  let count = 0;
  db.exec('BEGIN');
  try {
    for (const book of books) {
      if (!book?.name || !Array.isArray(book.chapters)) continue;
      for (let cIdx = 0; cIdx < book.chapters.length; cIdx++) {
        const verses = book.chapters[cIdx];
        if (!Array.isArray(verses)) continue;
        for (let vIdx = 0; vIdx < verses.length; vIdx++) {
          const text = String(verses[vIdx] || '').trim();
          if (!text) continue;
          stmt.run(translation, book.name.trim(), cIdx + 1, vIdx + 1, text);
          count++;
        }
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return count;
}

// --- Scripture Dataset & Saved Slides ---
export function getScriptureStats(translation?: string): {
  translations: string[];
  totalVerses: number;
  books: string[];
  countsByTranslation: Record<string, number>;
} {
  const rawTranslations = (
    db.prepare('SELECT DISTINCT translation FROM scripture_verses ORDER BY translation').all() as Array<{
      translation: string;
    }>
  ).map((r) => r.translation);
  // Always expose KJV, NKJV, and Bisaya (Ang Biblia) as first-class selectable translations
  const merged = Array.from(new Set(['KJV', 'NKJV', 'Bisaya', ...rawTranslations]));

  const countRows = db
    .prepare('SELECT translation, COUNT(*) as c FROM scripture_verses GROUP BY translation')
    .all() as Array<{ translation: string; c: number }>;
  const countsByTranslation: Record<string, number> = { KJV: 0, NKJV: 0, Bisaya: 0 };
  for (const r of countRows) {
    countsByTranslation[r.translation] = Number(r.c);
  }

  const totalRow = translation
    ? (db.prepare('SELECT COUNT(*) as c FROM scripture_verses WHERE translation = ?').get(translation) as { c: number })
    : (db.prepare('SELECT COUNT(*) as c FROM scripture_verses').get() as { c: number });

  const books = translation
    ? (
        db
          .prepare('SELECT DISTINCT book FROM scripture_verses WHERE translation = ? ORDER BY id')
          .all(translation) as Array<{ book: string }>
      ).map((r) => r.book)
    : (
        db.prepare('SELECT DISTINCT book FROM scripture_verses ORDER BY id').all() as Array<{ book: string }>
      ).map((r) => r.book);

  return {
    translations: merged,
    totalVerses: Number(totalRow?.c || 0),
    books,
    countsByTranslation,
  };
}

export function getScriptureChapters(translation: string, book: string): number[] {
  const rows = db
    .prepare('SELECT DISTINCT chapter FROM scripture_verses WHERE translation = ? AND book = ? ORDER BY chapter')
    .all(translation, book) as Array<{ chapter: number }>;
  return rows.map((r) => Number(r.chapter));
}

export function getScriptureVerses(translation: string, book: string, chapter: number): ScriptureEntry[] {
  const rows = db
    .prepare(
      'SELECT * FROM scripture_verses WHERE translation = ? AND book = ? AND chapter = ? ORDER BY verse'
    )
    .all(translation, book, chapter) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    translation: String(r.translation),
    book: String(r.book),
    chapter: Number(r.chapter),
    verse: Number(r.verse),
    text: String(r.text),
  }));
}

export function searchScripture(query: string, translation = 'KJV'): ScriptureEntry[] {
  const rows = db
    .prepare(
      `SELECT * FROM scripture_verses
       WHERE translation = ? AND (text LIKE ? OR book LIKE ?)
       ORDER BY id LIMIT 40`
    )
    .all(translation, `%${query}%`, `%${query}%`) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    translation: String(r.translation),
    book: String(r.book),
    chapter: Number(r.chapter),
    verse: Number(r.verse),
    text: String(r.text),
  }));
}

export function importScriptureVerses(
  entries: Array<{ translation?: string; book: string; chapter: number; verse: number; text: string }>
): number {
  const stmt = db.prepare(
    `INSERT INTO scripture_verses (translation, book, chapter, verse, text)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(translation, book, chapter, verse) DO UPDATE SET text = excluded.text`
  );
  let inserted = 0;
  db.exec('BEGIN');
  try {
    for (const e of entries) {
      if (!e.book || !e.chapter || !e.verse || !e.text) continue;
      stmt.run(e.translation || 'KJV', e.book.trim(), Number(e.chapter), Number(e.verse), e.text.trim());
      inserted++;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return inserted;
}

export function listSavedScriptures(): SavedScriptureSlide[] {
  const rows = db.prepare('SELECT * FROM saved_scriptures ORDER BY id DESC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => ({
    id: Number(r.id),
    reference: String(r.reference),
    book: String(r.book),
    chapter: Number(r.chapter),
    verseRange: String(r.verse_range),
    translation: String(r.translation),
    text: String(r.text),
    displayMode: r.display_mode === 'fullscreen' ? 'fullscreen' : 'lower-third',
    createdAt: String(r.created_at),
  }));
}

export function createSavedScripture(
  input: Omit<SavedScriptureSlide, 'id' | 'createdAt'>
): SavedScriptureSlide {
  const info = db
    .prepare(
      `INSERT INTO saved_scriptures (reference, book, chapter, verse_range, translation, text, display_mode)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.reference,
      input.book,
      input.chapter,
      input.verseRange,
      input.translation,
      input.text,
      input.displayMode
    );
  const row = db.prepare('SELECT * FROM saved_scriptures WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<
    string,
    unknown
  >;
  return {
    id: Number(row.id),
    reference: String(row.reference),
    book: String(row.book),
    chapter: Number(row.chapter),
    verseRange: String(row.verse_range),
    translation: String(row.translation),
    text: String(row.text),
    displayMode: row.display_mode === 'fullscreen' ? 'fullscreen' : 'lower-third',
    createdAt: String(row.created_at),
  };
}

export function deleteSavedScripture(id: number): boolean {
  return Number(db.prepare('DELETE FROM saved_scriptures WHERE id = ?').run(id).changes) > 0;
}

// --- Graphics Templates CRUD ---
export function listGraphicsTemplates(): GraphicTemplate[] {
  const rows = db.prepare('SELECT * FROM graphics_templates ORDER BY id ASC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map(mapGraphicRow);
}

export function getGraphicTemplateById(id: number): GraphicTemplate | null {
  const row = db.prepare('SELECT * FROM graphics_templates WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapGraphicRow(row) : null;
}

function mapGraphicRow(r: Record<string, unknown>): GraphicTemplate {
  let fields: Record<string, string> = {};
  try {
    fields = JSON.parse(String(r.fields_json || '{}'));
  } catch {
    fields = {};
  }
  return {
    id: Number(r.id),
    name: String(r.name),
    type: String(r.type) as GraphicTemplate['type'],
    fields,
    backgroundUrl: r.background_url ? String(r.background_url) : null,
    transition: (r.transition ? String(r.transition) : 'fade') as GraphicTemplate['transition'],
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function createGraphicTemplate(
  input: Omit<GraphicTemplate, 'id' | 'createdAt' | 'updatedAt'>
): GraphicTemplate {
  const info = db
    .prepare(
      `INSERT INTO graphics_templates (name, type, fields_json, background_url, transition)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      input.name.trim(),
      input.type,
      JSON.stringify(input.fields || {}),
      input.backgroundUrl || null,
      input.transition || 'fade'
    );
  return getGraphicTemplateById(Number(info.lastInsertRowid))!;
}

export function updateGraphicTemplate(
  id: number,
  input: Partial<Omit<GraphicTemplate, 'id' | 'createdAt' | 'updatedAt'>>
): GraphicTemplate | null {
  const existing = getGraphicTemplateById(id);
  if (!existing) return null;
  db.prepare(
    `UPDATE graphics_templates
     SET name = ?, type = ?, fields_json = ?, background_url = ?, transition = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    input.name !== undefined ? input.name.trim() : existing.name,
    input.type !== undefined ? input.type : existing.type,
    input.fields !== undefined ? JSON.stringify(input.fields) : JSON.stringify(existing.fields),
    input.backgroundUrl !== undefined ? input.backgroundUrl : existing.backgroundUrl,
    input.transition !== undefined ? input.transition : existing.transition,
    id
  );
  return getGraphicTemplateById(id);
}

export function deleteGraphicTemplate(id: number): boolean {
  return Number(db.prepare('DELETE FROM graphics_templates WHERE id = ?').run(id).changes) > 0;
}

// --- Media Library CRUD ---
export function listMediaAssets(category?: string, search?: string): MediaAsset[] {
  let sql = 'SELECT * FROM media_assets WHERE 1=1';
  const params: Array<string> = [];
  if (category && category !== 'all') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (search && search.trim()) {
    sql += ' AND (name LIKE ? OR original_name LIKE ? OR folder LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  sql += ' ORDER BY created_at DESC, id DESC';
  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  return rows.map(mapMediaRow);
}

export function getMediaAssetById(id: number): MediaAsset | null {
  const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapMediaRow(row) : null;
}

function mapMediaRow(r: Record<string, unknown>): MediaAsset {
  return {
    id: Number(r.id),
    name: String(r.name),
    originalName: String(r.original_name),
    filename: String(r.filename),
    fileUrl: String(r.file_url),
    mimeType: String(r.mime_type),
    category: String(r.category) as MediaAsset['category'],
    folder: String(r.folder || 'General'),
    fileSize: Number(r.file_size || 0),
    createdAt: String(r.created_at),
  };
}

export function createMediaAsset(input: Omit<MediaAsset, 'id' | 'createdAt'>): MediaAsset {
  const info = db
    .prepare(
      `INSERT INTO media_assets (name, original_name, filename, file_url, mime_type, category, folder, file_size)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.name,
      input.originalName,
      input.filename,
      input.fileUrl,
      input.mimeType,
      input.category,
      input.folder || 'General',
      input.fileSize
    );
  return getMediaAssetById(Number(info.lastInsertRowid))!;
}

export function updateMediaAsset(id: number, input: { name?: string; folder?: string; category?: string }): MediaAsset | null {
  const existing = getMediaAssetById(id);
  if (!existing) return null;
  db.prepare('UPDATE media_assets SET name = ?, folder = ?, category = ? WHERE id = ?').run(
    input.name !== undefined ? input.name.trim() : existing.name,
    input.folder !== undefined ? input.folder.trim() : existing.folder,
    input.category !== undefined ? input.category : existing.category,
    id
  );
  return getMediaAssetById(id);
}

export function deleteMediaAsset(id: number): MediaAsset | null {
  const existing = getMediaAssetById(id);
  if (!existing) return null;
  db.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
  return existing;
}

// --- Service Rundowns CRUD ---
export function listServices(): ServiceRundown[] {
  const rows = db.prepare('SELECT * FROM services ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    subtitle: String(r.subtitle || ''),
    serviceDate: String(r.service_date || ''),
    theme: String(r.theme || ''),
    scripture: String(r.scripture || ''),
    segments: getSegmentsForService(Number(r.id)),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function getServiceById(id: number): ServiceRundown | null {
  const r = db.prepare('SELECT * FROM services WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: Number(r.id),
    title: String(r.title),
    subtitle: String(r.subtitle || ''),
    serviceDate: String(r.service_date || ''),
    theme: String(r.theme || ''),
    scripture: String(r.scripture || ''),
    segments: getSegmentsForService(Number(r.id)),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export function getSegmentsForService(serviceId: number): RundownSegment[] {
  const rows = db
    .prepare('SELECT * FROM rundown_segments WHERE service_id = ? ORDER BY sort_order ASC, id ASC')
    .all(serviceId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    serviceId: Number(r.service_id),
    sortOrder: Number(r.sort_order),
    title: String(r.title),
    segmentType: String(r.segment_type) as RundownSegment['segmentType'],
    durationMinutes: Number(r.duration_minutes || 5),
    notes: String(r.notes || ''),
    linkedId: r.linked_id !== null && r.linked_id !== undefined ? Number(r.linked_id) : null,
    linkedMeta: r.linked_meta ? String(r.linked_meta) : null,
  }));
}

export function createService(input: {
  title: string;
  subtitle?: string;
  serviceDate?: string;
  theme?: string;
  scripture?: string;
}): ServiceRundown {
  const info = db
    .prepare(
      `INSERT INTO services (title, subtitle, service_date, theme, scripture)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      input.title.trim(),
      input.subtitle || '',
      input.serviceDate || '',
      input.theme || '',
      input.scripture || ''
    );
  return getServiceById(Number(info.lastInsertRowid))!;
}

export function updateService(
  id: number,
  input: Partial<{ title: string; subtitle: string; serviceDate: string; theme: string; scripture: string }>
): ServiceRundown | null {
  const existing = getServiceById(id);
  if (!existing) return null;
  db.prepare(
    `UPDATE services
     SET title = ?, subtitle = ?, service_date = ?, theme = ?, scripture = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    input.title !== undefined ? input.title.trim() : existing.title,
    input.subtitle !== undefined ? input.subtitle : existing.subtitle,
    input.serviceDate !== undefined ? input.serviceDate : existing.serviceDate,
    input.theme !== undefined ? input.theme : existing.theme,
    input.scripture !== undefined ? input.scripture : existing.scripture,
    id
  );
  return getServiceById(id);
}

export function deleteService(id: number): boolean {
  return Number(db.prepare('DELETE FROM services WHERE id = ?').run(id).changes) > 0;
}

export function addRundownSegment(
  serviceId: number,
  input: Omit<RundownSegment, 'id' | 'serviceId' | 'sortOrder'>
): RundownSegment {
  const maxRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) as m FROM rundown_segments WHERE service_id = ?')
    .get(serviceId) as { m: number };
  const nextOrder = Number(maxRow.m) + 1;
  const info = db
    .prepare(
      `INSERT INTO rundown_segments (service_id, sort_order, title, segment_type, duration_minutes, notes, linked_id, linked_meta)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      serviceId,
      nextOrder,
      input.title.trim(),
      input.segmentType,
      Number(input.durationMinutes || 5),
      input.notes || '',
      input.linkedId ?? null,
      input.linkedMeta ?? null
    );
  const segs = getSegmentsForService(serviceId);
  return segs.find((s) => s.id === Number(info.lastInsertRowid))!;
}

export function updateRundownSegment(
  segmentId: number,
  input: Partial<Omit<RundownSegment, 'id' | 'serviceId'>>
): RundownSegment | null {
  const row = db.prepare('SELECT * FROM rundown_segments WHERE id = ?').get(segmentId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  db.prepare(
    `UPDATE rundown_segments
     SET title = ?, segment_type = ?, duration_minutes = ?, notes = ?, linked_id = ?, linked_meta = ?, sort_order = ?
     WHERE id = ?`
  ).run(
    input.title !== undefined ? input.title.trim() : String(row.title),
    input.segmentType !== undefined ? input.segmentType : String(row.segment_type),
    input.durationMinutes !== undefined ? Number(input.durationMinutes) : Number(row.duration_minutes),
    input.notes !== undefined ? input.notes : String(row.notes || ''),
    input.linkedId !== undefined ? input.linkedId : row.linked_id != null ? Number(row.linked_id) : null,
    input.linkedMeta !== undefined ? input.linkedMeta : row.linked_meta != null ? String(row.linked_meta) : null,
    input.sortOrder !== undefined ? Number(input.sortOrder) : Number(row.sort_order),
    segmentId
  );
  const updated = db.prepare('SELECT * FROM rundown_segments WHERE id = ?').get(segmentId) as Record<
    string,
    unknown
  >;
  return {
    id: Number(updated.id),
    serviceId: Number(updated.service_id),
    sortOrder: Number(updated.sort_order),
    title: String(updated.title),
    segmentType: String(updated.segment_type) as RundownSegment['segmentType'],
    durationMinutes: Number(updated.duration_minutes),
    notes: String(updated.notes || ''),
    linkedId: updated.linked_id !== null && updated.linked_id !== undefined ? Number(updated.linked_id) : null,
    linkedMeta: updated.linked_meta ? String(updated.linked_meta) : null,
  };
}

export function reorderRundownSegments(serviceId: number, segmentIds: number[]): RundownSegment[] {
  const stmt = db.prepare('UPDATE rundown_segments SET sort_order = ? WHERE id = ? AND service_id = ?');
  db.exec('BEGIN');
  try {
    segmentIds.forEach((segId, idx) => stmt.run(idx, segId, serviceId));
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return getSegmentsForService(serviceId);
}

export function deleteRundownSegment(segmentId: number): boolean {
  return Number(db.prepare('DELETE FROM rundown_segments WHERE id = ?').run(segmentId).changes) > 0;
}

export function createDatabaseBackupFile(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = path.join(BACKUPS_DIR, `new-life-studio-backup-${stamp}.sqlite`);
  // Flush WAL checkpoint so a direct copy is clean & consistent
  db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  fs.copyFileSync(DB_PATH, target);
  return target;
}

// --- Church Reels & Highlights Persistence ---
export function listReelHighlights(sourceFileUrl?: string): ReelHighlightMarker[] {
  const rows = sourceFileUrl
    ? (db
        .prepare('SELECT * FROM reel_highlights WHERE source_file_url = ? OR source_file_url = \'\' ORDER BY score DESC, timestamp_sec ASC LIMIT 120')
        .all(sourceFileUrl) as Record<string, unknown>[])
    : (db
        .prepare('SELECT * FROM reel_highlights ORDER BY id DESC LIMIT 120')
        .all() as Record<string, unknown>[]);
  return rows.map((r) => ({
    id: Number(r.id),
    sourceFileUrl: String(r.source_file_url || ''),
    timestampSec: Number(r.timestamp_sec || 0),
    durationSec: Number(r.duration_sec || 30),
    kind: String(r.kind || 'manual') as ReelHighlightMarker['kind'],
    label: String(r.label || ''),
    quote: String(r.quote || ''),
    score: Number(r.score || 80),
    createdAt: String(r.created_at),
  }));
}

export function createReelHighlight(
  input: Omit<ReelHighlightMarker, 'id' | 'createdAt'>
): ReelHighlightMarker {
  const info = db
    .prepare(
      `INSERT INTO reel_highlights (source_file_url, timestamp_sec, duration_sec, kind, label, quote, score)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(input.sourceFileUrl || ''),
      Number(input.timestampSec || 0),
      Number(input.durationSec || 30),
      String(input.kind || 'manual'),
      String(input.label || 'Highlight'),
      String(input.quote || ''),
      Math.max(0, Math.min(100, Math.round(Number(input.score || 80))))
    );
  const row = db
    .prepare('SELECT * FROM reel_highlights WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
  return {
    id: Number(row.id),
    sourceFileUrl: String(row.source_file_url || ''),
    timestampSec: Number(row.timestamp_sec || 0),
    durationSec: Number(row.duration_sec || 30),
    kind: String(row.kind || 'manual') as ReelHighlightMarker['kind'],
    label: String(row.label || ''),
    quote: String(row.quote || ''),
    score: Number(row.score || 80),
    createdAt: String(row.created_at),
  };
}

export function deleteReelHighlight(id: number): boolean {
  return Number(db.prepare('DELETE FROM reel_highlights WHERE id = ?').run(id).changes) > 0;
}

export function clearReelHighlights(sourceFileUrl?: string): void {
  if (sourceFileUrl) {
    db.prepare('DELETE FROM reel_highlights WHERE source_file_url = ?').run(sourceFileUrl);
  } else {
    db.prepare('DELETE FROM reel_highlights').run();
  }
}

export function listReelProjects(): ReelProject[] {
  const rows = db
    .prepare('SELECT * FROM reel_projects ORDER BY id DESC')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    sourceFileUrl: String(r.source_file_url),
    outputUrl: String(r.output_url),
    filename: String(r.filename),
    orientation: String(r.orientation) as ReelProject['orientation'],
    startSec: Number(r.start_sec),
    endSec: Number(r.end_sec),
    audioPreset: String(r.audio_preset) as ReelProject['audioPreset'],
    cameraMode: String(r.camera_mode) as ReelProject['cameraMode'],
    subtitleStyle: String(r.subtitle_style) as ReelProject['subtitleStyle'],
    fileSize: Number(r.file_size),
    createdAt: String(r.created_at),
  }));
}

export function createReelProject(
  input: Omit<ReelProject, 'id' | 'createdAt'>
): ReelProject {
  const info = db
    .prepare(
      `INSERT INTO reel_projects (title, source_file_url, output_url, filename, orientation, start_sec, end_sec, audio_preset, camera_mode, subtitle_style, file_size)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.title.trim() || 'Church Highlight Reel',
      input.sourceFileUrl,
      input.outputUrl,
      input.filename,
      input.orientation,
      Number(input.startSec),
      Number(input.endSec),
      input.audioPreset,
      input.cameraMode,
      input.subtitleStyle,
      Number(input.fileSize || 0)
    );
  const row = db
    .prepare('SELECT * FROM reel_projects WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
  return {
    id: Number(row.id),
    title: String(row.title),
    sourceFileUrl: String(row.source_file_url),
    outputUrl: String(row.output_url),
    filename: String(row.filename),
    orientation: String(row.orientation) as ReelProject['orientation'],
    startSec: Number(row.start_sec),
    endSec: Number(row.end_sec),
    audioPreset: String(row.audio_preset) as ReelProject['audioPreset'],
    cameraMode: String(row.camera_mode) as ReelProject['cameraMode'],
    subtitleStyle: String(row.subtitle_style) as ReelProject['subtitleStyle'],
    fileSize: Number(row.file_size),
    createdAt: String(row.created_at),
  };
}

export function deleteReelProject(id: number): ReelProject | null {
  const row = db
    .prepare('SELECT * FROM reel_projects WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  db.prepare('DELETE FROM reel_projects WHERE id = ?').run(id);
  return {
    id: Number(row.id),
    title: String(row.title),
    sourceFileUrl: String(row.source_file_url),
    outputUrl: String(row.output_url),
    filename: String(row.filename),
    orientation: String(row.orientation) as ReelProject['orientation'],
    startSec: Number(row.start_sec),
    endSec: Number(row.end_sec),
    audioPreset: String(row.audio_preset) as ReelProject['audioPreset'],
    cameraMode: String(row.camera_mode) as ReelProject['cameraMode'],
    subtitleStyle: String(row.subtitle_style) as ReelProject['subtitleStyle'],
    fileSize: Number(row.file_size),
    createdAt: String(row.created_at),
  };
}

// --- Multi-Laptop Peer Database Synchronization ---
export interface SyncSnapshotPayload {
  version: number;
  exportedAt: string;
  songs: Song[];
  graphics: GraphicTemplate[];
  savedScriptures: SavedScriptureSlide[];
  services: ServiceRundown[];
  tombstones: Array<{ entity: string; syncKey: string; deletedAt: string }>;
}

export interface SyncMergeResult {
  changed: boolean;
  addedSongs: number;
  updatedSongs: number;
  deletedSongs: number;
  addedGraphics: number;
  updatedGraphics: number;
  addedScriptures: number;
  addedServices: number;
  updatedServices: number;
}

export function checkpointDatabase(): void {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // ignore if locked
  }
}

export function getSyncSnapshot(): SyncSnapshotPayload {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    songs: listSongs(),
    graphics: listGraphicsTemplates(),
    savedScriptures: listSavedScriptures(),
    services: listServices(),
    tombstones: listSyncTombstones(),
  };
}

function normalizeSqlTime(ts?: string | null): string {
  if (!ts) return '1970-01-01 00:00:00';
  // Convert ISO '2026-12-20T03:00:00.000Z' to SQLite datetime '2026-12-20 03:00:00' for lexicographical comparison
  return String(ts).replace('T', ' ').replace(/\.\d+Z?$/, '').replace(/Z$/, '').trim();
}

export function mergeSyncSnapshot(payload: Partial<SyncSnapshotPayload>): SyncMergeResult {
  const result: SyncMergeResult = {
    changed: false,
    addedSongs: 0,
    updatedSongs: 0,
    deletedSongs: 0,
    addedGraphics: 0,
    updatedGraphics: 0,
    addedScriptures: 0,
    addedServices: 0,
    updatedServices: 0,
  };

  // 1. Merge tombstones first
  const localTombstones = new Map<string, string>();
  for (const t of listSyncTombstones()) {
    localTombstones.set(`${t.entity}|${t.syncKey}`, normalizeSqlTime(t.deletedAt));
  }
  if (Array.isArray(payload.tombstones)) {
    for (const t of payload.tombstones) {
      if (!t?.entity || !t?.syncKey || !t?.deletedAt) continue;
      const key = `${t.entity}|${String(t.syncKey).trim().toLowerCase()}`;
      const ts = normalizeSqlTime(t.deletedAt);
      const prev = localTombstones.get(key);
      if (!prev || ts > prev) {
        recordSyncTombstone(t.entity, t.syncKey, ts);
        localTombstones.set(key, ts);
      }
    }
  }

  // 2. Sync Songs / Lyrics (insert new, update newer lyrics, apply newer deletions)
  const existingSongsByKey = new Map<string, Song>();
  for (const s of listSongs()) {
    existingSongsByKey.set(s.title.trim().toLowerCase(), s);
  }

  // Apply song tombstones to existing songs if deleted AFTER local updatedAt
  for (const [k, s] of existingSongsByKey.entries()) {
    const delAt = localTombstones.get(`song|${k}`);
    if (delAt && delAt > normalizeSqlTime(s.updatedAt)) {
      db.prepare('DELETE FROM songs WHERE id = ?').run(s.id);
      existingSongsByKey.delete(k);
      result.deletedSongs++;
      result.changed = true;
    }
  }

  if (Array.isArray(payload.songs)) {
    for (const incoming of payload.songs) {
      const title = String(incoming?.title || '').trim();
      if (!title) continue;
      const key = title.toLowerCase();
      const incUpdated = normalizeSqlTime(incoming.updatedAt || incoming.createdAt);
      const delAt = localTombstones.get(`song|${key}`);
      if (delAt && delAt >= incUpdated) continue; // Tombstone wins over older song copy

      const sections = Array.isArray(incoming.sections) ? incoming.sections : [];
      const sectionsJson = JSON.stringify(sections);
      const existing = existingSongsByKey.get(key);

      if (!existing) {
        db.prepare(
          `INSERT INTO songs (title, artist, key_signature, tempo, tags, sections_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          title,
          String(incoming.artist || ''),
          String(incoming.keySignature || ''),
          String(incoming.tempo || ''),
          String(incoming.tags || ''),
          sectionsJson,
          normalizeSqlTime(incoming.createdAt || incUpdated),
          incUpdated
        );
        clearSyncTombstone('song', title);
        result.addedSongs++;
        result.changed = true;
      } else {
        const curUpdated = normalizeSqlTime(existing.updatedAt);
        const contentDiffers =
          existing.artist !== String(incoming.artist || '') ||
          existing.keySignature !== String(incoming.keySignature || '') ||
          existing.tempo !== String(incoming.tempo || '') ||
          existing.tags !== String(incoming.tags || '') ||
          JSON.stringify(existing.sections) !== sectionsJson;
        if (contentDiffers && incUpdated > curUpdated) {
          db.prepare(
            `UPDATE songs
             SET title = ?, artist = ?, key_signature = ?, tempo = ?, tags = ?, sections_json = ?, updated_at = ?
             WHERE id = ?`
          ).run(
            title,
            String(incoming.artist || ''),
            String(incoming.keySignature || ''),
            String(incoming.tempo || ''),
            String(incoming.tags || ''),
            sectionsJson,
            incUpdated,
            existing.id
          );
          result.updatedSongs++;
          result.changed = true;
        }
      }
    }
  }

  // 3. Sync Graphics Templates
  if (Array.isArray(payload.graphics)) {
    const existingByName = new Map<string, GraphicTemplate>();
    for (const g of listGraphicsTemplates()) {
      existingByName.set(g.name.trim().toLowerCase(), g);
    }
    for (const incoming of payload.graphics) {
      const name = String(incoming?.name || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const incUpdated = normalizeSqlTime(incoming.updatedAt || incoming.createdAt);
      const fieldsObj = incoming.fields && typeof incoming.fields === 'object' ? incoming.fields : {};
      const fieldsJson = JSON.stringify(fieldsObj);
      const existing = existingByName.get(key);

      if (!existing) {
        db.prepare(
          `INSERT INTO graphics_templates (name, type, fields_json, background_url, transition, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(
          name,
          String(incoming.type || 'announcement'),
          fieldsJson,
          typeof incoming.backgroundUrl === 'string' ? incoming.backgroundUrl : null,
          String(incoming.transition || 'fade'),
          normalizeSqlTime(incoming.createdAt || incUpdated),
          incUpdated
        );
        result.addedGraphics++;
        result.changed = true;
      } else {
        const curUpdated = normalizeSqlTime(existing.updatedAt);
        const contentDiffers =
          existing.type !== incoming.type ||
          JSON.stringify(existing.fields) !== fieldsJson ||
          (existing.backgroundUrl || null) !== (incoming.backgroundUrl || null) ||
          existing.transition !== incoming.transition;
        if (contentDiffers && incUpdated > curUpdated) {
          db.prepare(
            `UPDATE graphics_templates
             SET type = ?, fields_json = ?, background_url = ?, transition = ?, updated_at = ?
             WHERE id = ?`
          ).run(
            String(incoming.type || existing.type),
            fieldsJson,
            typeof incoming.backgroundUrl === 'string' ? incoming.backgroundUrl : null,
            String(incoming.transition || existing.transition),
            incUpdated,
            existing.id
          );
          result.updatedGraphics++;
          result.changed = true;
        }
      }
    }
  }

  // 4. Sync Saved Scriptures
  if (Array.isArray(payload.savedScriptures)) {
    const existingRefs = new Set(
      listSavedScriptures().map((sc) => `${sc.reference.trim().toLowerCase()}|${sc.translation.toLowerCase()}`)
    );
    for (const sc of payload.savedScriptures) {
      const reference = String(sc?.reference || '').trim();
      const text = String(sc?.text || '').trim();
      const translation = String(sc?.translation || 'KJV');
      const key = `${reference.toLowerCase()}|${translation.toLowerCase()}`;
      if (!reference || !text || existingRefs.has(key)) continue;
      createSavedScripture({
        reference,
        book: String(sc.book || reference),
        chapter: Number(sc.chapter || 1),
        verseRange: String(sc.verseRange || '1'),
        translation,
        text,
        displayMode: sc.displayMode === 'fullscreen' ? 'fullscreen' : 'lower-third',
      });
      existingRefs.add(key);
      result.addedScriptures++;
      result.changed = true;
    }
  }

  // 5. Sync Service Rundowns & Segments
  if (Array.isArray(payload.services)) {
    const existingSvcs = new Map<string, ServiceRundown>();
    for (const sv of listServices()) {
      existingSvcs.set(`${sv.title.trim().toLowerCase()}|${sv.serviceDate || ''}`, sv);
    }
    for (const sv of payload.services) {
      const title = String(sv?.title || '').trim();
      if (!title) continue;
      const serviceDate = String(sv.serviceDate || '');
      const key = `${title.toLowerCase()}|${serviceDate}`;
      const incUpdated = normalizeSqlTime(sv.updatedAt || sv.createdAt);
      const existing = existingSvcs.get(key);

      if (!existing) {
        const created = createService({
          title,
          subtitle: String(sv.subtitle || ''),
          serviceDate,
          theme: String(sv.theme || ''),
          scripture: String(sv.scripture || ''),
        });
        if (Array.isArray(sv.segments)) {
          for (const seg of sv.segments) {
            addRundownSegment(created.id, {
              title: String(seg?.title || 'Segment'),
              segmentType: seg?.segmentType || 'note',
              durationMinutes: Math.max(1, Number(seg?.durationMinutes || 5)),
              notes: String(seg?.notes || ''),
              linkedId: null,
              linkedMeta: typeof seg?.linkedMeta === 'string' ? seg.linkedMeta : null,
            });
          }
        }
        db.prepare('UPDATE services SET updated_at = ? WHERE id = ?').run(incUpdated, created.id);
        result.addedServices++;
        result.changed = true;
      } else {
        const curUpdated = normalizeSqlTime(existing.updatedAt);
        const incSegs = Array.isArray(sv.segments) ? sv.segments : [];
        const sigA = JSON.stringify(
          existing.segments.map((s) => [s.title, s.segmentType, s.durationMinutes, s.notes, s.linkedMeta])
        );
        const sigB = JSON.stringify(
          incSegs.map((s) => [s.title, s.segmentType, s.durationMinutes, s.notes, s.linkedMeta ?? null])
        );
        if (incUpdated > curUpdated && (sigA !== sigB || existing.theme !== sv.theme || existing.subtitle !== sv.subtitle)) {
          db.prepare(
            `UPDATE services SET subtitle = ?, theme = ?, scripture = ?, updated_at = ? WHERE id = ?`
          ).run(
            String(sv.subtitle || ''),
            String(sv.theme || ''),
            String(sv.scripture || ''),
            incUpdated,
            existing.id
          );
          db.prepare('DELETE FROM rundown_segments WHERE service_id = ?').run(existing.id);
          for (const seg of incSegs) {
            addRundownSegment(existing.id, {
              title: String(seg?.title || 'Segment'),
              segmentType: seg?.segmentType || 'note',
              durationMinutes: Math.max(1, Number(seg?.durationMinutes || 5)),
              notes: String(seg?.notes || ''),
              linkedId: null,
              linkedMeta: typeof seg?.linkedMeta === 'string' ? seg.linkedMeta : null,
            });
          }
          result.updatedServices++;
          result.changed = true;
        }
      }
    }
  }

  return result;
}
