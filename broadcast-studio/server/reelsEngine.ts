import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type {
  AnalyzedMediaResult,
  ReelAudioPreset,
  ReelBrandingStyle,
  ReelCameraMode,
  ReelColorGrade,
  ReelEngineStatus,
  ReelHighlightKind,
  ReelIntroStyle,
  ReelOrientation,
  ReelOutroStyle,
  ReelSubtitleCue,
  ReelSubtitleStyle,
} from '../shared/types.js';
import { MEDIA_DIR, REELS_DIR } from './db.js';

const execFileAsync = promisify(execFile);

let cachedBinaries: { ffmpeg: string | null; ffprobe: string | null; version: string | null } | null = null;

function findLocalFfmpegDirs(): string[] {
  const dirs: string[] = [];
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const wingetDir = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(wingetDir)) {
      try {
        const pkgs = fs.readdirSync(wingetDir).filter((d) => d.toLowerCase().includes('ffmpeg'));
        for (const pkg of pkgs) {
          const pkgPath = path.join(wingetDir, pkg);
          if (fs.existsSync(path.join(pkgPath, 'bin', 'ffmpeg.exe'))) {
            dirs.push(path.join(pkgPath, 'bin'));
          }
          for (const sub of fs.readdirSync(pkgPath)) {
            const binDir = path.join(pkgPath, sub, 'bin');
            if (fs.existsSync(path.join(binDir, 'ffmpeg.exe'))) {
              dirs.push(binDir);
            }
          }
        }
      } catch {
        // ignore scan errors
      }
    }
  }
  for (const common of ['C:\\ffmpeg\\bin', 'C:\\Program Files\\ffmpeg\\bin']) {
    if (fs.existsSync(path.join(common, 'ffmpeg.exe'))) dirs.push(common);
  }
  return dirs;
}

async function resolveBinaries(forceRefresh = false): Promise<{
  ffmpeg: string | null;
  ffprobe: string | null;
  version: string | null;
}> {
  if (cachedBinaries && !forceRefresh) return cachedBinaries;

  const candidates: Array<{ ffmpeg: string; ffprobe: string }> = [
    { ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' },
    ...findLocalFfmpegDirs().map((dir) => ({
      ffmpeg: path.join(dir, 'ffmpeg.exe'),
      ffprobe: path.join(dir, 'ffprobe.exe'),
    })),
  ];

  for (const cand of candidates) {
    try {
      const { stdout } = await execFileAsync(cand.ffmpeg, ['-version'], { timeout: 6000 });
      const firstLine = stdout.split(/\r?\n/)[0]?.trim() || 'ffmpeg';
      cachedBinaries = { ffmpeg: cand.ffmpeg, ffprobe: cand.ffprobe, version: firstLine };
      return cachedBinaries;
    } catch {
      // try next candidate
    }
  }

  cachedBinaries = { ffmpeg: null, ffprobe: null, version: null };
  return cachedBinaries;
}

export async function getReelEngineStatus(forceRefresh = false): Promise<ReelEngineStatus> {
  const bins = await resolveBinaries(forceRefresh);
  return {
    ffmpegAvailable: Boolean(bins.ffmpeg),
    ffmpegVersion: bins.version,
    ffmpegPath: bins.ffmpeg,
  };
}

export function resolveStudioVideoPath(fileUrl: string): string {
  const clean = String(fileUrl || '').trim();
  if (clean.startsWith('/media/files/')) {
    const base = path.basename(clean);
    const full = path.join(MEDIA_DIR, base);
    if (!fs.existsSync(full)) throw new Error('Source media file not found on disk.');
    return full;
  }
  if (clean.startsWith('/media/reels/')) {
    const base = path.basename(clean);
    const full = path.join(REELS_DIR, base);
    if (!fs.existsSync(full)) throw new Error('Reel file not found on disk.');
    return full;
  }
  throw new Error('Unsupported media path. Please select a video from Media Library or Live Capture.');
}

export async function probeMediaFile(filePath: string): Promise<{
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  audioChannels: number;
  audioSampleRate: number;
}> {
  const bins = await resolveBinaries();
  if (!bins.ffprobe) {
    throw new Error('FFprobe is not installed on this machine.');
  }

  const { stdout } = await execFileAsync(
    bins.ffprobe,
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { timeout: 20000, maxBuffer: 8 * 1024 * 1024 }
  );

  const info = JSON.parse(stdout || '{}');
  const streams: Array<Record<string, unknown>> = Array.isArray(info.streams) ? info.streams : [];
  const vStream = streams.find((s) => s.codec_type === 'video');
  const aStream = streams.find((s) => s.codec_type === 'audio');
  const durationSec = Math.max(
    0.5,
    Number(info.format?.duration || vStream?.duration || aStream?.duration || 0)
  );

  return {
    durationSec,
    width: Number(vStream?.width || 1920),
    height: Number(vStream?.height || 1080),
    hasAudio: Boolean(aStream),
    audioChannels: Number(aStream?.channels || 0),
    audioSampleRate: Number(aStream?.sample_rate || 48000),
  };
}

/**
 * Real FFmpeg EBU R128 loudness + silence-boundary highlight detector.
 * Scans preaching passion peaks and choir worship climaxes and snaps clips to natural pauses.
 */
export async function analyzeMediaHighlights(
  filePath: string,
  maxClips = 5
): Promise<AnalyzedMediaResult> {
  const bins = await resolveBinaries();
  if (!bins.ffmpeg) {
    throw new Error('FFmpeg is not installed on Laptop 1.');
  }

  const meta = await probeMediaFile(filePath);
  if (!meta.hasAudio) {
    return {
      ...meta,
      peakLufs: -70,
      warning:
        'This video has no audio track. Record a sermon or worship session with Focusrite / OBS audio to auto-detect peaks, or set Start / End manually below.',
      highlights: [],
    };
  }
  if (meta.durationSec < 10) {
    return {
      ...meta,
      peakLufs: -70,
      warning:
        'Video is shorter than 10 seconds. Auto-detect works on church recordings (10s+), or you can trim and render manually below.',
      highlights: [],
    };
  }

  const stderrText = await new Promise<string>((resolve, reject) => {
    const proc = spawn(bins.ffmpeg!, [
      '-hide_banner',
      '-nostats',
      '-i',
      filePath,
      '-vn',
      '-af',
      'ebur128=framelog=info,silencedetect=n=-32dB:d=0.55',
      '-f',
      'null',
      '-',
    ]);
    let errBuf = '';
    proc.stderr.on('data', (chunk) => {
      errBuf += chunk.toString();
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0 || errBuf.length > 0) resolve(errBuf);
      else reject(new Error(`FFmpeg audio analysis exited with code ${code}`));
    });
  });

  const secBuckets = new Map<number, number[]>();
  const silencePoints: number[] = [];

  for (const line of stderrText.split(/\r?\n/)) {
    const ebuMatch = line.match(/t:\s*([\d.]+)\s+.*?M:\s*([-\d.]+)/);
    if (ebuMatch) {
      const t = Math.floor(Number(ebuMatch[1]));
      const m = Number(ebuMatch[2]);
      if (Number.isFinite(t) && Number.isFinite(m) && m > -65) {
        const arr = secBuckets.get(t) || [];
        arr.push(m);
        secBuckets.set(t, arr);
      }
    }
    const silEnd = line.match(/silence_end:\s*([\d.]+)/);
    if (silEnd) {
      const t = Number(silEnd[1]);
      if (Number.isFinite(t)) silencePoints.push(t);
    }
    const silStart = line.match(/silence_start:\s*([\d.]+)/);
    if (silStart) {
      const t = Number(silStart[1]);
      if (Number.isFinite(t)) silencePoints.push(t);
    }
  }

  const totalSec = Math.max(1, Math.floor(meta.durationSec));
  const perSecLufs: number[] = [];
  for (let s = 0; s < totalSec; s++) {
    const vals = secBuckets.get(s);
    perSecLufs.push(vals && vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : -55);
  }

  const validLufs = perSecLufs.filter((v) => v > -50);
  const maxPeakLufs = validLufs.length > 0 ? Math.max(...validLufs) : -70;
  const roundedPeak = Math.round(maxPeakLufs * 10) / 10;

  if (validLufs.length === 0 || maxPeakLufs < -25) {
    return {
      ...meta,
      peakLufs: roundedPeak,
      warning: `No strong vocal or worship audio detected (peak ${roundedPeak} LUFS — threshold is -25 LUFS). Make sure this is a real sermon or worship recording with mic / Focusrite audio, or select Start / End manually below.`,
      highlights: [],
    };
  }

  const medianLufs =
    validLufs.slice().sort((a, b) => a - b)[Math.floor(validLufs.length / 2)];

  const winLen =
    totalSec >= 60 ? 28 : totalSec >= 10 ? Math.max(5, Math.floor(totalSec * 0.55)) : Math.max(3, totalSec);
  const step = totalSec > 120 ? 3 : 1;

  interface Candidate {
    startSec: number;
    endSec: number;
    peakSec: number;
    avgLufs: number;
    variance: number;
    energyScore: number;
  }

  const candidates: Candidate[] = [];
  for (let start = 0; start <= Math.max(0, totalSec - winLen); start += step) {
    const end = Math.min(totalSec, start + winLen);
    const slice = perSecLufs.slice(start, end);
    if (slice.length === 0) continue;
    const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
    if (avg < -25) continue;
    const variance = slice.reduce((acc, v) => acc + Math.pow(v - avg, 2), 0) / slice.length;
    const maxVal = Math.max(...slice);
    const peakOffset = slice.indexOf(maxVal);
    const delta = avg - medianLufs;
    const rawScore = 62 + delta * 4.5 + Math.min(18, Math.sqrt(variance) * 2.2);
    candidates.push({
      startSec: start,
      endSec: end,
      peakSec: start + Math.max(0, peakOffset),
      avgLufs: Math.round(avg * 10) / 10,
      variance,
      energyScore: Math.max(40, Math.min(99, Math.round(rawScore))),
    });
  }

  candidates.sort((a, b) => b.energyScore - a.energyScore);

  const selected: AnalyzedMediaResult['highlights'] = [];
  const minSpacing = Math.max(winLen * 0.8, 12);

  for (const cand of candidates) {
    if (selected.length >= maxClips) break;
    if (selected.some((s) => Math.abs(s.startSec - cand.startSec) < minSpacing)) continue;

    let snappedStart = cand.startSec;
    let snappedEnd = cand.endSec;
    const nearStart = silencePoints.find((p) => Math.abs(p - cand.startSec) <= 3);
    const nearEnd = silencePoints.find((p) => Math.abs(p - cand.endSec) <= 3);
    if (nearStart !== undefined && nearStart < snappedEnd - 3) {
      snappedStart = Math.max(0, Math.round(nearStart * 10) / 10);
    }
    if (nearEnd !== undefined && nearEnd > snappedStart + 3) {
      snappedEnd = Math.min(meta.durationSec, Math.round(nearEnd * 10) / 10);
    }

    const isWorship = cand.avgLufs > medianLufs + 2.0 && cand.variance < 18;
    const kind: ReelHighlightKind = isWorship ? 'worship-peak' : 'sermon-wisdom';
    const label = isWorship
      ? `Music / Choir Energy Peak #${selected.length + 1}`
      : `Vocal / Audio Energy Peak #${selected.length + 1}`;

    selected.push({
      startSec: Number(snappedStart.toFixed(1)),
      endSec: Number(snappedEnd.toFixed(1)),
      peakSec: cand.peakSec,
      kind,
      label,
      score: cand.energyScore,
      avgLufs: cand.avgLufs,
    });
  }

  if (selected.length === 0) {
    return {
      ...meta,
      peakLufs: roundedPeak,
      warning: `No sustained vocal or music sections exceeded -25 LUFS (peak ${roundedPeak} LUFS). Select Start / End manually below to edit this clip.`,
      highlights: [],
    };
  }

  return { ...meta, peakLufs: roundedPeak, highlights: selected };
}

function getDimensions(orientation: ReelOrientation): { width: number; height: number } {
  switch (orientation) {
    case '9:16':
      return { width: 1080, height: 1920 };
    case '4:5':
      return { width: 1080, height: 1350 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '16:9':
      return { width: 1920, height: 1080 };
  }
}

function formatAssTime(sec: number): string {
  const clamped = Math.max(0, sec);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  const cs = Math.floor((clamped - Math.floor(clamped)) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAssText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\N');
}

/**
 * Formats text as true editorial Small-Caps Serif in ASS subtitles
 * (tall capital initials + 76% uppercase body glyphs, matching Cinzel / Trajan cinema style).
 */
function formatAssSmallCaps(text: string, fullSize: number): string {
  const smallSize = Math.max(18, Math.round(fullSize * 0.76));
  const lines = text.split(/\r?\n/);
  return lines
    .map((line) => {
      let out = '';
      let mode: 'big' | 'small' = 'big';
      const words = line.split(/(\s+)/);
      for (const token of words) {
        if (/^\s+$/.test(token)) {
          out += token;
          continue;
        }
        // First alphabetic letter of capitalized words or sentence starts stays full-height; rest become small-caps
        for (let i = 0; i < token.length; i++) {
          const ch = token[i];
          const escaped = ch === '\\' ? '\\\\' : ch === '{' ? '\\{' : ch === '}' ? '\\}' : ch;
          const isLower = ch >= 'a' && ch <= 'z';
          const want: 'big' | 'small' = isLower ? 'small' : 'big';
          if (want !== mode) {
            out += want === 'small' ? `{\\fs${smallSize}}` : `{\\fs${fullSize}}`;
            mode = want;
          }
          out += escaped.toUpperCase();
        }
      }
      if (mode !== 'big') out += `{\\fs${fullSize}}`;
      return out;
    })
    .join('\\N');
}

function sanitizeHexColor(hex: string | undefined, fallback: string): string {
  const clean = String(hex || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback.toUpperCase();
}

function hexToAssColor(hex: string | undefined, opacityPct = 100, fallback = '#FFFFFF'): string {
  const safe = sanitizeHexColor(hex, fallback);
  const r = safe.slice(1, 3);
  const g = safe.slice(3, 5);
  const b = safe.slice(5, 7);
  const op = Math.max(0, Math.min(100, Number(opacityPct)));
  const alphaByte = Math.round(((100 - op) / 100) * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `&H${alphaByte}${b}${g}${r}`;
}

function resolveLogoFilePath(logoUrl?: string): string | null {
  const defaultLogo = path.resolve(process.cwd(), 'public', 'brand', 'new-life-logo.png');
  const raw = String(logoUrl || '').trim();
  if (raw.startsWith('/media/files/')) {
    const candidate = path.join(MEDIA_DIR, path.basename(raw));
    if (fs.existsSync(candidate)) return candidate;
  } else if (raw.startsWith('/brand/')) {
    const candidate = path.resolve(process.cwd(), 'public', 'brand', path.basename(raw));
    if (fs.existsSync(candidate)) return candidate;
  }
  return fs.existsSync(defaultLogo) ? defaultLogo : null;
}

function buildAssContent(params: {
  cues: ReelSubtitleCue[];
  orientation: ReelOrientation;
  style: ReelSubtitleStyle;
  clipDurationSec: number;
  introOffsetSec: number;
  introDurationSec: number;
  introStyle: ReelIntroStyle;
  introTitle: string;
  introEyebrow: string;
  outroStartSec: number;
  outroDurationSec: number;
  outroStyle: ReelOutroStyle;
  outroCta: string;
  headerBadge?: string;
  scriptureBadge?: string;
  branding?: Partial<ReelBrandingStyle>;
}): string {
  const { width, height } = getDimensions(params.orientation);
  const isVertical = params.orientation === '9:16';
  const isLandscape = params.orientation === '16:9';
  const b = params.branding || {};

  let marginV = isVertical ? 340 : isLandscape ? 92 : 165;
  const marginLR = isVertical ? 84 : 110;

  let fontName = 'Arial';
  let fontSize = isVertical ? 68 : isLandscape ? 54 : 58;
  let primaryColour = '&H00FFFFFF';
  let outlineColour = '&H00101014';
  let backColour = '&H9008080B';
  let bold = -1;
  let spacing = 0;
  let borderStyle = 1;
  let outline = 4;
  let shadow = 2;
  let alignment = 2;

  if (params.style === 'cinema-small-caps') {
    fontName = 'Georgia';
    fontSize = isVertical ? 44 : isLandscape ? 42 : 44;
    primaryColour = '&H00FFFFFF';
    outlineColour = '&H99000000';
    backColour = '&H66000000';
    bold = 0;
    spacing = 1.4;
    borderStyle = 1;
    outline = 1.2;
    shadow = 2.4;
    alignment = 5;
    marginV = 0;
  } else if (params.style === 'editorial-serif') {
    fontName = 'Georgia';
    fontSize = isVertical ? 66 : 54;
    primaryColour = '&H00EBFAF7';
    outlineColour = '&H0012100E';
    backColour = '&HA00E0C0A';
    bold = -1;
    borderStyle = 1;
    outline = 3;
    shadow = 2;
  } else if (params.style === 'minimal-pill') {
    fontName = 'Segoe UI';
    fontSize = isVertical ? 58 : 48;
    primaryColour = '&H00FFFFFF';
    outlineColour = '&H88101014';
    backColour = '&HB8101014';
    bold = -1;
    borderStyle = 3;
    outline = 16;
    shadow = 0;
  } else if (params.style === 'worship-center') {
    fontName = 'Georgia';
    fontSize = isVertical ? 74 : 60;
    primaryColour = '&H00FFFFFF';
    outlineColour = '&H00000000';
    backColour = '&H70000000';
    bold = -1;
    borderStyle = 1;
    outline = 4;
    shadow = 3;
    alignment = 5;
  }

  // Apply custom operator subtitle styling overrides (modifiable just like Lyrics/Scripture)
  if (b.subtitleFontSize && Number.isFinite(Number(b.subtitleFontSize))) {
    const scale = isVertical ? 1 : isLandscape ? 0.85 : 0.9;
    fontSize = Math.max(26, Math.min(96, Math.round(Number(b.subtitleFontSize) * scale)));
  }
  if (b.subtitleTextColor) {
    primaryColour = hexToAssColor(b.subtitleTextColor, 100, '#FFFFFF');
  }
  if (typeof b.subtitleBgOpacity === 'number') {
    const bgOp = Math.max(0, Math.min(100, b.subtitleBgOpacity));
    if (bgOp > 0) {
      const boxAss = hexToAssColor(b.subtitleBgColor, bgOp, '#0E0E10');
      borderStyle = 3;
      outlineColour = boxAss;
      backColour = boxAss;
      outline = 14;
      shadow = 0;
    } else if (params.style === 'cinema-small-caps') {
      borderStyle = 1;
      outlineColour = '&H99000000';
      backColour = '&H66000000';
      outline = 1.2;
      shadow = 2.4;
    } else {
      borderStyle = 1;
      outlineColour = '&H00101014';
      backColour = '&H8008080B';
      outline = 4;
      shadow = 2;
    }
  }
  if (b.subtitlePosition === 'top') {
    alignment = 8;
    marginV = isVertical ? 260 : 120;
  } else if (b.subtitlePosition === 'center') {
    alignment = 5;
    marginV = 0;
  } else if (b.subtitlePosition === 'bottom') {
    alignment = 2;
    marginV = isVertical ? 340 : isLandscape ? 92 : 165;
  }

  const accentAss = hexToAssColor(b.accentColor, 100, '#CFAF78');
  const headerSize = b.headerFontSize
    ? Math.max(20, Math.min(56, Math.round(Number(b.headerFontSize) * (isVertical ? 1 : 0.85))))
    : isVertical
      ? 34
      : 28;
  const headerTextAss = hexToAssColor(b.headerTextColor || b.accentColor, 100, '#CFAF78');
  const headerBgOp = typeof b.headerBgOpacity === 'number' ? Math.max(0, Math.min(100, b.headerBgOpacity)) : 75;
  const headerBorderStyle = headerBgOp > 0 ? 3 : 1;
  const headerOutlineColor =
    headerBgOp > 0 ? hexToAssColor(b.headerBgColor, headerBgOp, '#101014') : '&H00101014';
  const headerOutlineSize = headerBgOp > 0 ? 12 : 2;
  const headerMarginV = isVertical ? 140 : 50;
  const footerSize = isVertical ? 34 : 28;
  const footerMarginV = isVertical ? 235 : 42;
  const cardTitleSize = isVertical ? 76 : 68;
  const cardSubSize = isVertical ? 36 : 32;

  const lines: string[] = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    'ScaledBorderAndShadow: yes',
    'WrapStyle: 1',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Main,${fontName},${fontSize},${primaryColour},${accentAss},${outlineColour},${backColour},${bold},0,0,0,100,100,${spacing},0,${borderStyle},${outline},${shadow},${alignment},${marginLR},${marginLR},${marginV},1`,
    `Style: Header,Segoe UI,${headerSize},${headerTextAss},&H00FFFFFF,${headerOutlineColor},${headerOutlineColor},-1,0,0,0,100,100,2,0,${headerBorderStyle},${headerOutlineSize},0,8,60,60,${headerMarginV},1`,
    `Style: Ref,Georgia,${footerSize},${accentAss},&H00FFFFFF,&H00101014,&H90101014,0,-1,0,0,100,100,1,0,1,2,1,2,60,60,${footerMarginV},1`,
    `Style: CardEyebrow,Segoe UI,${cardSubSize},${accentAss},&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,4,0,1,0,0,5,70,70,0,1`,
    `Style: CardTitle,Georgia,${cardTitleSize},&H00F2F7FA,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,1,1,5,80,80,0,1`,
    `Style: CardCta,Segoe UI,${cardSubSize},&H00D8D8DC,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,1,0,1,0,0,5,80,80,0,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  // === CINEMA INTRO CARD TYPOGRAPHY ===
  if (params.introStyle !== 'none' && params.introDurationSec > 0) {
    const iEnd = formatAssTime(Math.max(0.6, params.introDurationSec - 0.15));
    const cx = Math.round(width / 2);
    const titleY = params.introStyle === 'church-crest' ? Math.round(height * 0.59) : Math.round(height * 0.48);
    const eyeY = titleY - (isVertical ? 88 : 74);
    const subY = titleY + (isVertical ? 96 : 80);

    if (params.introEyebrow.trim()) {
      lines.push(
        `Dialogue: 3,0:00:00.15,${iEnd},CardEyebrow,,0,0,0,,{\\an5\\pos(${cx},${eyeY})\\fad(350,350)}${escapeAssText(params.introEyebrow.trim().toUpperCase())}`
      );
    }
    if (params.introTitle.trim()) {
      lines.push(
        `Dialogue: 3,0:00:00.22,${iEnd},CardTitle,,0,0,0,,{\\an5\\pos(${cx},${titleY})\\fad(400,350)}${escapeAssText(params.introTitle.trim())}`
      );
    }
    if (params.scriptureBadge && params.scriptureBadge.trim()) {
      lines.push(
        `Dialogue: 3,0:00:00.30,${iEnd},CardCta,,0,0,0,,{\\an5\\pos(${cx},${subY})\\fad(400,350)}${escapeAssText(params.scriptureBadge.trim())}`
      );
    }
  }

  // === MAIN CLIP BADGES & SUBTITLES (shifted precisely by introOffsetSec!) ===
  const clipStartStr = formatAssTime(params.introOffsetSec);
  const clipEndStr = formatAssTime(params.introOffsetSec + params.clipDurationSec);

  if (params.headerBadge && params.headerBadge.trim()) {
    lines.push(
      `Dialogue: 1,${clipStartStr},${clipEndStr},Header,,0,0,0,,{\\fad(350,350)}${escapeAssText(params.headerBadge.trim().toUpperCase())}`
    );
  }
  if (params.scriptureBadge && params.scriptureBadge.trim()) {
    lines.push(
      `Dialogue: 1,${clipStartStr},${clipEndStr},Ref,,0,0,0,,{\\fad(350,350)}${escapeAssText(params.scriptureBadge.trim())}`
    );
  }

  for (const cue of params.cues) {
    const txt = String(cue.text || '').replace(/\[v:\d+\]\s*/g, '').trim();
    if (!txt) continue;
    const relStart = Math.max(0, Number(cue.startSec));
    const relEnd = Math.min(params.clipDurationSec, Math.max(relStart + 0.35, Number(cue.endSec)));
    if (relStart >= params.clipDurationSec) continue;
    const formattedCue =
      params.style === 'cinema-small-caps'
        ? formatAssSmallCaps(txt, fontSize)
        : escapeAssText(txt);
    lines.push(
      `Dialogue: 2,${formatAssTime(params.introOffsetSec + relStart)},${formatAssTime(params.introOffsetSec + relEnd)},Main,,0,0,0,,{\\fad(140,140)}${formattedCue}`
    );
  }

  // === BRANDED CHURCH OUTRO TYPOGRAPHY ===
  if (params.outroStyle !== 'none' && params.outroDurationSec > 0) {
    const oStart = formatAssTime(params.outroStartSec + 0.25);
    const oEnd = formatAssTime(params.outroStartSec + params.outroDurationSec - 0.1);
    const cx = Math.round(width / 2);
    const headlineY = Math.round(height * 0.58);
    const ctaY = headlineY + (isVertical ? 94 : 78);

    const outroHeadline =
      params.outroStyle === 'scripture-card' && params.scriptureBadge?.trim()
        ? params.scriptureBadge.trim()
        : 'New Life Church of Jesus Christ';
    const outroSub =
      params.outroCta.trim() ||
      (params.outroStyle === 'scripture-card'
        ? 'New Life Church • Worship With Us'
        : 'Join Us This Sunday • Worship With Us');

    lines.push(
      `Dialogue: 3,${oStart},${oEnd},CardTitle,,0,0,0,,{\\an5\\pos(${cx},${headlineY})\\fad(450,450)}${escapeAssText(outroHeadline)}`
    );
    lines.push(
      `Dialogue: 3,${oStart},${oEnd},CardCta,,0,0,0,,{\\an5\\pos(${cx},${ctaY})\\fad(500,450)}${escapeAssText(outroSub)}`
    );
  }

  return lines.join('\r\n');
}

export interface TrackKeyframe {
  t: number;
  x: number; // 0..1 normalized horizontal focal point
  y: number; // 0..1 normalized vertical focal point
}

function smoothGimbalSeries(vals: number[], alpha = 0.26): number[] {
  if (vals.length <= 1) return [...vals];
  const fwd: number[] = [vals[0]];
  for (let i = 1; i < vals.length; i++) {
    fwd.push(fwd[i - 1] + alpha * (vals[i] - fwd[i - 1]));
  }
  const bwd: number[] = new Array(vals.length);
  bwd[vals.length - 1] = fwd[vals.length - 1];
  for (let i = vals.length - 2; i >= 0; i--) {
    bwd[i] = bwd[i + 1] + alpha * (fwd[i] - bwd[i + 1]);
  }
  return bwd;
}

/**
 * Real Offline Person / Face + Motion Tracker using FFmpeg raw RGB24 sampling (< 0.4s per clip).
 * Works on 100% of .webm, .mp4, and .mov recordings without seeking glitches.
 * Combines 2D spatial motion energy + YCbCr face/skin-tone clustering + zero-phase gimbal smoothing
 * so the crop smoothly tracks and centers the speaking person even when they sit off-center or walk.
 */
export async function trackPersonInClip(
  filePath: string,
  startSec: number,
  endSec: number
): Promise<{ keyframes: TrackKeyframe[]; detectedPerson: boolean; samples: number }> {
  const bins = await resolveBinaries();
  if (!bins.ffmpeg || !fs.existsSync(filePath)) {
    return { keyframes: [{ t: 0, x: 0.5, y: 0.38 }], detectedPerson: false, samples: 0 };
  }

  const clipDur = Math.max(0.8, endSec - startSec);
  const sampleFps = clipDur > 25 ? 1.5 : 2.5;
  const W = 96;
  const H = 54;
  const frameBytes = W * H * 3;

  const rawBuf = await new Promise<Buffer>((resolve) => {
    const proc = spawn(bins.ffmpeg!, [
      '-hide_banner',
      '-loglevel',
      'error',
      '-ss',
      String(Math.max(0, startSec)),
      '-t',
      String(clipDur),
      '-i',
      filePath,
      '-vf',
      `fps=${sampleFps},scale=${W}:${H}:flags=fast_bilinear`,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      'pipe:1',
    ]);
    const chunks: Buffer[] = [];
    proc.stdout.on('data', (c: Buffer) => chunks.push(c));
    proc.on('error', () => resolve(Buffer.alloc(0)));
    proc.on('close', () => resolve(Buffer.concat(chunks)));
  });

  const frameCount = Math.floor(rawBuf.length / frameBytes);
  if (frameCount < 1) {
    return { keyframes: [{ t: 0, x: 0.5, y: 0.38 }], detectedPerson: false, samples: 0 };
  }

  const COLS = 12;
  const ROWS = 6;
  const cellW = W / COLS;
  const cellH = H / ROWS;

  let prevLuma: Uint8Array | null = null;
  let lastX = 0.5;
  let lastY = 0.42;
  let hitCount = 0;

  const rawX: number[] = [];
  const rawY: number[] = [];
  const times: number[] = [];

  for (let f = 0; f < frameCount; f++) {
    const base = f * frameBytes;
    const curLuma = new Uint8Array(W * H);
    const cellMotion = new Float64Array(COLS * ROWS);
    const cellSkin = new Float64Array(COLS * ROWS);
    const cellMotionX = new Float64Array(COLS * ROWS);
    const cellMotionY = new Float64Array(COLS * ROWS);
    const cellSkinX = new Float64Array(COLS * ROWS);
    const cellSkinY = new Float64Array(COLS * ROWS);

    for (let y = 0; y < H; y++) {
      const cy = Math.min(ROWS - 1, Math.floor(y / cellH));
      for (let x = 0; x < W; x++) {
        const idx = y * W + x;
        const p = base + idx * 3;
        const r = rawBuf[p];
        const g = rawBuf[p + 1];
        const b = rawBuf[p + 2];
        const luma = (r * 77 + g * 150 + b * 29) >> 8;
        curLuma[idx] = luma;

        const cx = Math.min(COLS - 1, Math.floor(x / cellW));
        const ci = cy * COLS + cx;

        if (prevLuma) {
          const diff = Math.abs(luma - prevLuma[idx]);
          if (diff > 16) {
            cellMotion[ci] += diff;
            cellMotionX[ci] += x * diff;
            cellMotionY[ci] += y * diff;
          }
        }

        // YCbCr skin-tone cluster prior (robust across warm church lighting & skin tones)
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (luma > 55 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && r > g + 8 && r > b + 14) {
          cellSkin[ci] += 1;
          cellSkinX[ci] += x;
          cellSkinY[ci] += y;
        }
      }
    }
    prevLuma = curLuma;

    // Score each spatial cell: skin + active motion together = speaking person's face/upper body
    let bestCi = -1;
    let bestScore = 0;
    for (let cy = 0; cy < ROWS; cy++) {
      for (let cx = 0; cx < COLS; cx++) {
        const ci = cy * COLS + cx;
        const mot = cellMotion[ci] / 28;
        const sk = cellSkin[ci];
        // Slight continuity bonus near previous lock so background movement doesn't steal focus
        const cellNormX = (cx + 0.5) / COLS;
        const cellNormY = (cy + 0.5) / ROWS;
        const dist = Math.hypot(cellNormX - lastX, cellNormY - lastY);
        const contBoost = hitCount > 0 ? Math.max(0.55, 1.15 - dist * 0.7) : 1.0;
        const joint = mot > 2 && sk > 4 ? sk * 2.8 + mot * 1.8 : 0;
        const score = (mot * 1.5 + sk * 1.35 + joint) * contBoost;
        if (score > bestScore && (mot > 4 || sk > 8)) {
          bestScore = score;
          bestCi = ci;
        }
      }
    }

    if (bestCi >= 0) {
      const bRow = Math.floor(bestCi / COLS);
      const bCol = bestCi % COLS;
      let sumW = 0;
      let sumX = 0;
      let sumY = 0;
      // Aggregate 3x3 neighborhood around peak cell for accurate face/shoulders center
      for (let dr = -1; dr <= 1; dr++) {
        const nr = bRow + dr;
        if (nr < 0 || nr >= ROWS) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const nc = bCol + dc;
          if (nc < 0 || nc >= COLS) continue;
          const ni = nr * COLS + nc;
          const mw = cellMotion[ni] / 28;
          const sw = cellSkin[ni];
          if (mw > 1) {
            sumW += mw * 1.4;
            sumX += (cellMotionX[ni] / cellMotion[ni]) * (mw * 1.4);
            sumY += (cellMotionY[ni] / cellMotion[ni]) * (mw * 1.4);
          }
          if (sw > 2) {
            sumW += sw * 1.8;
            sumX += (cellSkinX[ni] / sw) * (sw * 1.8);
            sumY += (cellSkinY[ni] / sw) * (sw * 1.8);
          }
        }
      }
      if (sumW > 0) {
        const nx = Math.max(0.08, Math.min(0.92, sumX / sumW / W));
        const ny = Math.max(0.12, Math.min(0.88, sumY / sumW / H + 0.02));
        // Gentle deadzone so tiny micro-movements don't wobble the camera
        if (hitCount === 0 || Math.hypot(nx - lastX, ny - lastY) > 0.025) {
          lastX = hitCount === 0 ? nx : lastX + 0.55 * (nx - lastX);
          lastY = hitCount === 0 ? ny : lastY + 0.45 * (ny - lastY);
        }
        hitCount++;
      }
    }

    rawX.push(lastX);
    rawY.push(lastY);
    times.push(Number((f / sampleFps).toFixed(2)));
  }

  // Zero-phase gimbal smoothing
  const smoothX = smoothGimbalSeries(rawX, 0.26);
  const smoothY = smoothGimbalSeries(rawY, 0.22);

  // Downsample to <= 12 clean keyframes for ultra-fast FFmpeg filter evaluation
  const maxKf = 12;
  const indices: number[] =
    frameCount <= maxKf
      ? Array.from({ length: frameCount }, (_, i) => i)
      : Array.from(
          new Set(
            Array.from({ length: maxKf }, (_, i) =>
              Math.round((i * (frameCount - 1)) / (maxKf - 1))
            )
          )
        );

  const keyframes: TrackKeyframe[] = indices.map((i) => ({
    t: times[i],
    x: Number(smoothX[i].toFixed(4)),
    y: Number(smoothY[i].toFixed(4)),
  }));

  return { keyframes, detectedPerson: hitCount > 0, samples: frameCount };
}

/**
 * Compiles smooth gimbal keyframes into a comma-escaped FFmpeg crop expression
 * evaluated cleanly per frame using timestamp `t`.
 */
function buildTrackedAxisExpr(
  keyframes: TrackKeyframe[],
  axis: 'x' | 'y',
  defaultVal: number,
  timeShiftSec = 0
): string {
  if (!keyframes || keyframes.length === 0) return defaultVal.toFixed(4);
  if (keyframes.length === 1) return keyframes[0][axis].toFixed(4);

  const tVar = timeShiftSec > 0 ? `(t+${timeShiftSec.toFixed(2)})` : 't';
  const last = keyframes[keyframes.length - 1];
  let expr = last[axis].toFixed(4);

  for (let i = keyframes.length - 2; i >= 0; i--) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    const dt = Math.max(0.05, b.t - a.t);
    const dv = b[axis] - a[axis];
    const segExpr =
      Math.abs(dv) < 0.002
        ? a[axis].toFixed(4)
        : `(${a[axis].toFixed(4)}+(${dv.toFixed(4)})*(${tVar}-${a.t.toFixed(2)})/${dt.toFixed(2)})`;
    expr = `if(lt(${tVar}\\,${b.t.toFixed(2)})\\,${segExpr}\\,${expr})`;
  }
  return expr;
}

/**
 * Offline Speech-to-Text Subtitle Generator using local faster-whisper (medium.en cached offline).
 * Extracts a clean 16kHz vocal WAV for [startSec, endSec], transcribes exact spoken words,
 * and returns broadcast-ready timestamped subtitle cues.
 */
export async function transcribeClipSpeech(
  filePath: string,
  startSec: number,
  endSec: number,
  language = ''
): Promise<{
  cues: ReelSubtitleCue[];
  fullText: string;
  model: string;
  offline: boolean;
  language: string;
}> {
  const bins = await resolveBinaries();
  if (!bins.ffmpeg) {
    throw new Error('FFmpeg is required to extract audio for transcription.');
  }
  const meta = await probeMediaFile(filePath);
  if (!meta.hasAudio) {
    throw new Error('This video has no audio track to transcribe.');
  }

  const safeStart = Math.max(0, Math.min(meta.durationSec - 0.5, Number(startSec || 0)));
  const safeEnd = Math.max(safeStart + 0.8, Math.min(meta.durationSec, Number(endSec || meta.durationSec)));
  const dur = Number((safeEnd - safeStart).toFixed(2));
  const tmpWav = path.join(REELS_DIR, `stt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.wav`);
  const scriptPath = path.resolve(process.cwd(), 'scripts', 'transcribe_clip.py');

  if (!fs.existsSync(scriptPath)) {
    throw new Error('Speech transcription script (scripts/transcribe_clip.py) not found.');
  }

  try {
    await execFileAsync(
      bins.ffmpeg,
      [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-ss',
        String(safeStart),
        '-t',
        String(dur),
        '-i',
        filePath,
        '-vn',
        '-ac',
        '1',
        '-ar',
        '16000',
        '-af',
        'highpass=f=85,loudnorm=I=-16:TP=-1.5:LRA=11',
        tmpWav,
      ],
      { timeout: 60000 }
    );

    const args = [scriptPath, tmpWav];
    if (language.trim()) args.push(language.trim());

    const { stdout } = await execFileAsync('python', args, {
      timeout: 180000,
      maxBuffer: 8 * 1024 * 1024,
    });
    const parsed = JSON.parse(stdout.trim() || '{}');
    if (!parsed.ok) {
      throw new Error(parsed.error || 'Speech transcription failed.');
    }
    return {
      cues: Array.isArray(parsed.cues) ? parsed.cues : [],
      fullText: String(parsed.fullText || ''),
      model: String(parsed.model || 'faster-whisper'),
      offline: Boolean(parsed.offline),
      language: String(parsed.language || 'en'),
    };
  } finally {
    try {
      if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
    } catch {
      // ignore cleanup
    }
  }
}

export interface RenderReelOptions {
  title: string;
  sourceFilePath: string;
  secondAngleFilePath?: string | null;
  thirdAngleFilePath?: string | null;
  motionTrack?: boolean;
  orientation: ReelOrientation;
  startSec: number;
  endSec: number;
  audioPreset: ReelAudioPreset;
  cameraMode: ReelCameraMode;
  subtitleStyle: ReelSubtitleStyle;
  subtitles: ReelSubtitleCue[];
  introStyle?: ReelIntroStyle;
  outroStyle?: ReelOutroStyle;
  outroCta?: string;
  colorGrade?: ReelColorGrade;
  headerBadge?: string;
  scriptureBadge?: string;
  branding?: Partial<ReelBrandingStyle>;
}

export async function renderReelMp4(opts: RenderReelOptions): Promise<{
  filename: string;
  outputUrl: string;
  outputPath: string;
  fileSize: number;
}> {
  const bins = await resolveBinaries();
  if (!bins.ffmpeg) {
    throw new Error('FFmpeg is required to render reels. Please install FFmpeg on Laptop 1.');
  }

  const meta = await probeMediaFile(opts.sourceFilePath);
  const startSec = Math.max(0, Math.min(meta.durationSec - 1, Number(opts.startSec || 0)));
  const endSec = Math.max(startSec + 1, Math.min(meta.durationSec, Number(opts.endSec || meta.durationSec)));
  const clipDurationSec = Number((endSec - startSec).toFixed(2));
  const { width, height } = getDimensions(opts.orientation);

  const introStyle: ReelIntroStyle = opts.introStyle || 'church-crest';
  const outroStyle: ReelOutroStyle = opts.outroStyle || 'church-invite';
  const colorGrade: ReelColorGrade = opts.colorGrade || 'warm-sanctuary';

  const xfadeDur = 0.55;
  const introDur = introStyle !== 'none' ? 2.1 : 0;
  const outroDur = outroStyle !== 'none' ? 2.5 : 0;
  const introOffsetSec = introDur > 0 ? Number((introDur - xfadeDur).toFixed(2)) : 0;
  const outroStartSec = Number((introOffsetSec + clipDurationSec - (outroDur > 0 ? xfadeDur : 0)).toFixed(2));
  const totalOutDuration = Number((introOffsetSec + clipDurationSec + (outroDur > 0 ? outroDur - xfadeDur : 0)).toFixed(2));

  const safeSlug =
    opts.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'church-reel';
  const stamp = Date.now();
  const filename = `${stamp}-${safeSlug}-${opts.orientation.replace(':', 'x')}.mp4`;
  const outputPath = path.join(REELS_DIR, filename);

  const branding: ReelBrandingStyle = {
    showLogoWatermark: opts.branding?.showLogoWatermark ?? true,
    logoUrl: opts.branding?.logoUrl || '/brand/new-life-logo.png',
    logoPosition: opts.branding?.logoPosition || 'top-right',
    logoSize: Math.max(40, Math.min(240, Number(opts.branding?.logoSize ?? 88))),
    logoOpacity: Math.max(15, Math.min(100, Number(opts.branding?.logoOpacity ?? 85))),
    logoMargin: Math.max(16, Math.min(140, Number(opts.branding?.logoMargin ?? 36))),
    headerTextColor: sanitizeHexColor(opts.branding?.headerTextColor, '#CFAF78'),
    headerBgColor: sanitizeHexColor(opts.branding?.headerBgColor, '#0E0E10'),
    headerBgOpacity: Math.max(0, Math.min(100, Number(opts.branding?.headerBgOpacity ?? 75))),
    headerFontSize: Math.max(20, Math.min(56, Number(opts.branding?.headerFontSize ?? 32))),
    subtitleTextColor: sanitizeHexColor(opts.branding?.subtitleTextColor, '#FFFFFF'),
    subtitleBgColor: sanitizeHexColor(opts.branding?.subtitleBgColor, '#0E0E10'),
    subtitleBgOpacity: Math.max(0, Math.min(100, Number(opts.branding?.subtitleBgOpacity ?? 0))),
    subtitleFontSize: Math.max(26, Math.min(92, Number(opts.branding?.subtitleFontSize ?? 44))),
    subtitlePosition: opts.branding?.subtitlePosition || 'bottom',
    showProgressBar: opts.branding?.showProgressBar ?? true,
    accentColor: sanitizeHexColor(opts.branding?.accentColor, '#CFAF78'),
  };

  const resolvedLogoPath = resolveLogoFilePath(branding.logoUrl);
  const useWatermarkLogo = Boolean(branding.showLogoWatermark && resolvedLogoPath);
  const useCrestLogo = Boolean(resolvedLogoPath && (introStyle === 'church-crest' || outroStyle !== 'none'));
  const useLogoInput = useWatermarkLogo || useCrestLogo;

  const assFilename = `sub-${stamp}.ass`;
  const assPath = path.join(REELS_DIR, assFilename);
  const hasOverlayText =
    opts.subtitles.some((c) => String(c.text || '').trim().length > 0) ||
    Boolean(opts.headerBadge?.trim()) ||
    Boolean(opts.scriptureBadge?.trim()) ||
    introStyle !== 'none' ||
    outroStyle !== 'none';

  if (hasOverlayText) {
    const assText = buildAssContent({
      cues: opts.subtitles,
      orientation: opts.orientation,
      style: opts.subtitleStyle,
      clipDurationSec,
      introOffsetSec,
      introDurationSec: introDur,
      introStyle,
      introTitle: opts.title || 'New Life Church',
      introEyebrow: opts.headerBadge || 'New Life Church',
      outroStartSec,
      outroDurationSec: outroDur,
      outroStyle,
      outroCta: opts.outroCta || 'Join Us This Sunday • Worship With Us',
      headerBadge: opts.headerBadge,
      scriptureBadge: opts.scriptureBadge,
      branding,
    });
    fs.writeFileSync(assPath, assText, 'utf8');
  }

  const useSecondAngle = Boolean(opts.secondAngleFilePath && fs.existsSync(opts.secondAngleFilePath));
  const useThirdAngle = Boolean(opts.thirdAngleFilePath && fs.existsSync(opts.thirdAngleFilePath));
  const enableMotionTrack = opts.motionTrack !== false;

  // Compute smooth person/face tracking keyframes when Motion Tracking is ON
  let cam1Track: TrackKeyframe[] = [];
  let cam2Track: TrackKeyframe[] = [];
  if (enableMotionTrack && opts.cameraMode !== 'full-fit') {
    try {
      const t1 = await trackPersonInClip(opts.sourceFilePath, startSec, endSec);
      if (t1.detectedPerson && t1.keyframes.length > 0) {
        cam1Track = t1.keyframes;
      }
      if (useSecondAngle && opts.secondAngleFilePath) {
        const t2 = await trackPersonInClip(opts.secondAngleFilePath, startSec, endSec);
        if (t2.detectedPerson && t2.keyframes.length > 0) {
          cam2Track = t2.keyframes;
        }
      }
    } catch {
      // gracefully fall back to clean centered framing
    }
  }

  // Build input list and track indices cleanly
  const inputArgs: string[] = [
    '-y',
    '-hide_banner',
    '-ss',
    String(startSec),
    '-t',
    String(clipDurationSec),
    '-i',
    opts.sourceFilePath,
  ];
  let nextIdx = 1;
  let cam2Idx = -1;
  if (useSecondAngle && opts.secondAngleFilePath) {
    cam2Idx = nextIdx++;
    inputArgs.push('-ss', String(startSec), '-t', String(clipDurationSec), '-i', opts.secondAngleFilePath);
  }
  let cam3Idx = -1;
  if (useThirdAngle && opts.thirdAngleFilePath) {
    cam3Idx = nextIdx++;
    inputArgs.push('-ss', String(startSec), '-t', String(clipDurationSec), '-i', opts.thirdAngleFilePath);
  }
  let logoIdx = -1;
  if (useLogoInput && resolvedLogoPath) {
    logoIdx = nextIdx++;
    const logoLoopDur = Math.max(clipDurationSec, introDur, outroDur, 3) + 1;
    inputArgs.push('-loop', '1', '-t', String(logoLoopDur), '-i', resolvedLogoPath);
  }

  const makeCropChain = (
    zoom: number,
    yFactor: number,
    targetW = width,
    targetH = height,
    track?: TrackKeyframe[],
    timeShiftSec = 0
  ) => {
    const zw = Math.round((targetW * zoom) / 2) * 2;
    const zh = Math.round((targetH * zoom) / 2) * 2;
    if (track && track.length > 0) {
      const xExpr = buildTrackedAxisExpr(track, 'x', 0.5, timeShiftSec);
      const yExpr = buildTrackedAxisExpr(track, 'y', yFactor, timeShiftSec);
      return `scale=${zw}:${zh}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH}:x='clip(iw*(${xExpr})-ow/2\\,0\\,iw-ow)':y='clip(ih*(${yExpr})-oh/2\\,0\\,ih-oh)',setsar=1,fps=30,format=yuv420p`;
    }
    return `scale=${zw}:${zh}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH}:(iw-ow)/2:(ih-oh)*${yFactor},setsar=1,fps=30,format=yuv420p`;
  };

  const filterParts: string[] = [];

  // === 1. MAIN CLIP CAMERA ANGLE HANDLING (WITH PERSON MOTION TRACKING & 3-CAM SUPPORT) ===
  if (opts.cameraMode === 'square-letterbox') {
    // Classic Impactful Church Reel: centered 1:1 square shot surrounded by pure #000000 letterbox bars
    // When Person Motion Tracking is ON, applies a subtle 1.12x framing buffer so it smoothly tracks both X & Y!
    const sqSize = Math.min(width, height);
    const padX = Math.round((width - sqSize) / 2);
    const padY = Math.round((height - sqSize) / 2);
    const sqZoom = cam1Track.length > 0 ? 1.12 : 1.0;
    const sqScale = Math.round((sqSize * sqZoom) / 2) * 2;
    const sqCrop =
      cam1Track.length > 0
        ? `crop=${sqSize}:${sqSize}:x='clip(iw*(${buildTrackedAxisExpr(cam1Track, 'x', 0.5)})-ow/2\\,0\\,iw-ow)':y='clip(ih*(${buildTrackedAxisExpr(cam1Track, 'y', 0.38)})-oh/2\\,0\\,ih-oh)'`
        : `crop=${sqSize}:${sqSize}:(iw-ow)/2:(ih-oh)*0.30`;
    filterParts.push(
      `[0:v]scale=${sqScale}:${sqScale}:force_original_aspect_ratio=increase,${sqCrop},pad=${width}:${height}:${padX}:${padY}:color=black,setsar=1,fps=30,format=yuv420p,setpts=PTS-STARTPTS[vclipraw]`
    );
  } else if (opts.cameraMode === 'dual-stack') {
    // Vertical Split-Screen Stack (Top = 1F Pulpit, Bottom = 2F Musicians / Audience / Close-Up)
    const topH = Math.round((height / 2 - 2) / 2) * 2;
    const botH = height - topH - 4;
    const stackSecondIdx = cam2Idx >= 0 ? cam2Idx : cam3Idx;
    const stackSecondTrack = cam2Idx >= 0 ? cam2Track : undefined;
    if (stackSecondIdx >= 0) {
      filterParts.push(
        `[0:v]${makeCropChain(1.12, 0.42, width, topH, cam1Track)}[topv]`,
        `[${stackSecondIdx}:v]${makeCropChain(1.08, 0.48, width, botH, stackSecondTrack)}[botv]`
      );
    } else {
      filterParts.push(
        `[0:v]split=2[s0][s1]`,
        `[s0]${makeCropChain(1.02, 0.48, width, topH, cam1Track)}[topv]`,
        `[s1]${makeCropChain(1.42, 0.35, width, botH, cam1Track)}[botv]`
      );
    }
    filterParts.push(
      `color=c=${branding.accentColor}:s=${width}x4:r=30:d=${clipDurationSec},format=yuv420p[divbar]`,
      `[topv][divbar][botv]vstack=inputs=3,setsar=1,setpts=PTS-STARTPTS[vclipraw]`
    );
  } else if (opts.cameraMode === 'full-fit') {
    filterParts.push(
      `[0:v]split=2[vbg][vfg]`,
      `[vbg]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},gblur=sigma=28,eq=brightness=-0.12,setsar=1,fps=30,format=yuv420p[bg]`,
      `[vfg]scale=${width}:${height}:force_original_aspect_ratio=decrease,setsar=1,fps=30,format=yuv420p[fg]`,
      `[bg][fg]overlay=(W-w)/2:(H-h)/2,setpts=PTS-STARTPTS[vclipraw]`
    );
  } else if (opts.cameraMode === 'center-tight') {
    filterParts.push(`[0:v]${makeCropChain(1.36, 0.36, width, height, cam1Track)},setpts=PTS-STARTPTS[vclipraw]`);
  } else if (opts.cameraMode === 'center-medium') {
    filterParts.push(`[0:v]${makeCropChain(1.12, 0.44, width, height, cam1Track)},setpts=PTS-STARTPTS[vclipraw]`);
  } else {
    // Dynamic 3-Angle Auto-Cut:
    // Angle 0 = Cam 1 (Pulpit Main, motion-tracked)
    // Angle 1 = Cam 2 (Pulpit Angle 2 if loaded, else close-up tracked on Cam 1)
    // Angle 2 = Cam 3 (Audience / 2F Musicians if loaded, else wide shot on Cam 1)
    const beatSec = clipDurationSec <= 9 ? Math.max(2.5, clipDurationSec / 2) : 5.2;
    const segments: Array<{ s: number; e: number; angleIdx: number }> = [];
    let cursor = 0;
    let idx = 0;
    while (cursor < clipDurationSec - 0.4) {
      const nextEnd = Math.min(clipDurationSec, cursor + beatSec);
      if (clipDurationSec - nextEnd < 2.0 && nextEnd < clipDurationSec) {
        segments.push({ s: cursor, e: clipDurationSec, angleIdx: idx % 3 });
        break;
      }
      segments.push({ s: cursor, e: nextEnd, angleIdx: idx % 3 });
      cursor = nextEnd;
      idx++;
    }

    if (segments.length <= 1) {
      filterParts.push(`[0:v]${makeCropChain(1.14, 0.42, width, height, cam1Track)},setpts=PTS-STARTPTS[vclipraw]`);
    } else {
      const cam0Segs = segments.filter(
        (seg) => !(cam2Idx >= 0 && seg.angleIdx === 1) && !(cam3Idx >= 0 && seg.angleIdx === 2)
      );
      const cam1Segs = segments.filter((seg) => cam2Idx >= 0 && seg.angleIdx === 1);
      const cam2Segs = segments.filter((seg) => cam3Idx >= 0 && seg.angleIdx === 2);

      if (cam0Segs.length > 1) {
        filterParts.push(`[0:v]split=${cam0Segs.length}${cam0Segs.map((_, i) => `[c0s${i}]`).join('')}`);
      }
      if (cam1Segs.length > 1) {
        filterParts.push(`[${cam2Idx}:v]split=${cam1Segs.length}${cam1Segs.map((_, i) => `[c1s${i}]`).join('')}`);
      }
      if (cam2Segs.length > 1) {
        filterParts.push(`[${cam3Idx}:v]split=${cam2Segs.length}${cam2Segs.map((_, i) => `[c2s${i}]`).join('')}`);
      }

      let c0Cursor = 0;
      let c1Cursor = 0;
      let c2Cursor = 0;
      const concatInputs: string[] = [];

      segments.forEach((seg, segIdx) => {
        const isCam2 = cam2Idx >= 0 && seg.angleIdx === 1;
        const isCam3 = cam3Idx >= 0 && seg.angleIdx === 2;
        const srcLabel = isCam2
          ? cam1Segs.length > 1
            ? `[c1s${c1Cursor++}]`
            : `[${cam2Idx}:v]`
          : isCam3
            ? cam2Segs.length > 1
              ? `[c2s${c2Cursor++}]`
              : `[${cam3Idx}:v]`
            : cam0Segs.length > 1
              ? `[c0s${c0Cursor++}]`
              : '[0:v]';

        const cropChain =
          seg.angleIdx === 1
            ? isCam2
              ? makeCropChain(1.08, 0.42, width, height, cam2Track, seg.s)
              : makeCropChain(1.38, 0.35, width, height, cam1Track, seg.s)
            : seg.angleIdx === 2
              ? isCam3
                ? makeCropChain(1.04, 0.48, width, height) // Wide audience / 2F musicians shot
                : makeCropChain(1.0, 0.46, width, height, cam1Track, seg.s)
              : makeCropChain(1.14, 0.43, width, height, cam1Track, seg.s);

        filterParts.push(
          `${srcLabel}trim=start=${seg.s.toFixed(2)}:end=${seg.e.toFixed(2)},setpts=PTS-STARTPTS,${cropChain}[seg${segIdx}]`
        );
        concatInputs.push(`[seg${segIdx}]`);
      });

      filterParts.push(`${concatInputs.join('')}concat=n=${segments.length}:v=1:a=0[vclipraw]`);
    }
  }

  // === 2. CINEMA COLOR GRADE ===
  if (colorGrade === 'moody-sermon') {
    // Understated dark stage cinema look: lifted charcoal shadows, gentle desaturation, natural skin tones
    filterParts.push(
      `[vclipraw]eq=contrast=1.06:saturation=0.88:brightness=-0.025,colorbalance=rs=-0.015:gs=-0.005:bs=0.025:rh=0.012:gh=0.006:bh=-0.01,fps=30,settb=AVTB,format=yuv420p[vclipgraded]`
    );
  } else if (colorGrade === 'warm-sanctuary') {
    filterParts.push(
      `[vclipraw]eq=contrast=1.06:saturation=1.08:brightness=0.01,colorbalance=rs=0.025:gs=0.01:bs=-0.025:rh=0.035:gh=0.015:bh=-0.02,vignette=PI/5,fps=30,settb=AVTB,format=yuv420p[vclipgraded]`
    );
  } else if (colorGrade === 'clean-broadcast') {
    filterParts.push(
      `[vclipraw]eq=contrast=1.05:saturation=1.04,unsharp=5:5:0.35:5:5:0.0,fps=30,settb=AVTB,format=yuv420p[vclipgraded]`
    );
  } else {
    filterParts.push(`[vclipraw]fps=30,settb=AVTB,format=yuv420p[vclipgraded]`);
  }

  // === 3. LOGO BRANCHING (WATERMARK + INTRO CREST + OUTRO CREST) ===
  const crestLogoSize = Math.round(Math.min(width, height) * 0.22);
  const crestLogoY = Math.round(height * 0.32);

  const logoTargets: string[] = [];
  if (logoIdx >= 0 && useWatermarkLogo) logoTargets.push('wm');
  if (logoIdx >= 0 && introStyle === 'church-crest') logoTargets.push('intro');
  if (logoIdx >= 0 && outroStyle !== 'none') logoTargets.push('outro');

  if (logoTargets.length > 1) {
    filterParts.push(`[${logoIdx}:v]split=${logoTargets.length}${logoTargets.map((t) => `[lsrc_${t}]`).join('')}`);
  } else if (logoTargets.length === 1) {
    filterParts.push(`[${logoIdx}:v]null[lsrc_${logoTargets[0]}]`);
  }

  let clipLabel = '[vclipgraded]';

  // Editable Church Logo Watermark on Main Video Clip
  if (logoIdx >= 0 && useWatermarkLogo) {
    const wmW = Math.round(branding.logoSize / 2) * 2;
    const wmAlpha = (branding.logoOpacity / 100).toFixed(2);
    const m = branding.logoMargin;
    let wmCoords = `x=W-w-${m}:y=${m}`;
    if (branding.logoPosition === 'top-left') wmCoords = `x=${m}:y=${m}`;
    else if (branding.logoPosition === 'top-center') wmCoords = `x=(W-w)/2:y=${m}`;
    else if (branding.logoPosition === 'bottom-left') wmCoords = `x=${m}:y=H-h-${m}`;
    else if (branding.logoPosition === 'bottom-right') wmCoords = `x=W-w-${m}:y=H-h-${m}`;

    filterParts.push(
      `[lsrc_wm]scale=${wmW}:-1,format=rgba,colorchannelmixer=aa=${wmAlpha}[logowm]`,
      `${clipLabel}[logowm]overlay=${wmCoords}:shortest=1,fps=30,settb=AVTB,format=yuv420p[vclipwm]`
    );
    clipLabel = '[vclipwm]';
  }

  // Optional Animated Accent Progress Bar Additive across Main Clip
  if (branding.showProgressBar) {
    const barH = 8;
    filterParts.push(
      `color=c=${branding.accentColor}:s=${width}x${barH}:r=30:d=${clipDurationSec},format=yuv420p[pbar]`,
      `${clipLabel}[pbar]overlay=x='min(0,-W+(W*t/${Math.max(0.5, clipDurationSec).toFixed(2)}))':y=H-${barH}:shortest=1,fps=30,settb=AVTB,format=yuv420p[vclipbar]`
    );
    clipLabel = '[vclipbar]';
  }

  // === 4. CINEMA INTRO & BRANDED OUTRO CROSSFADE COMPOSITION ===
  if (logoIdx >= 0 && introStyle === 'church-crest') {
    filterParts.push(`[lsrc_intro]scale=${crestLogoSize}:${crestLogoSize},format=rgba[logoi]`);
  }
  if (logoIdx >= 0 && outroStyle !== 'none') {
    filterParts.push(`[lsrc_outro]scale=${crestLogoSize}:${crestLogoSize},format=rgba[logoo]`);
  }

  let currentVideoLabel = clipLabel;

  if (introDur > 0) {
    if (logoIdx >= 0 && introStyle === 'church-crest') {
      filterParts.push(
        `color=c=#0D0C0B:s=${width}x${height}:r=30:d=${introDur},vignette=PI/4,format=yuv420p[ibg]`,
        `[ibg][logoi]overlay=(W-w)/2:${crestLogoY}:shortest=1,fade=t=in:st=0:d=0.45,fps=30,settb=AVTB,format=yuv420p[vintro]`
      );
    } else {
      filterParts.push(
        `color=c=#0D0C0B:s=${width}x${height}:r=30:d=${introDur},vignette=PI/4,fade=t=in:st=0:d=0.45,fps=30,settb=AVTB,format=yuv420p[vintro]`
      );
    }
    filterParts.push(
      `[vintro]${currentVideoLabel}xfade=transition=fade:duration=${xfadeDur}:offset=${introOffsetSec},fps=30,settb=AVTB,format=yuv420p[vwithintro]`
    );
    currentVideoLabel = '[vwithintro]';
  }

  if (outroDur > 0) {
    if (logoIdx >= 0) {
      filterParts.push(
        `color=c=#0D0C0B:s=${width}x${height}:r=30:d=${outroDur},vignette=PI/4,format=yuv420p[obg]`,
        `[obg][logoo]overlay=(W-w)/2:${crestLogoY}:shortest=1,fade=t=out:st=${(outroDur - 0.5).toFixed(2)}:d=0.5,fps=30,settb=AVTB,format=yuv420p[voutro]`
      );
    } else {
      filterParts.push(
        `color=c=#0D0C0B:s=${width}x${height}:r=30:d=${outroDur},vignette=PI/4,fade=t=out:st=${(outroDur - 0.5).toFixed(2)}:d=0.5,fps=30,settb=AVTB,format=yuv420p[voutro]`
      );
    }
    filterParts.push(
      `${currentVideoLabel}[voutro]xfade=transition=fade:duration=${xfadeDur}:offset=${outroStartSec},fps=30,settb=AVTB,format=yuv420p[vwithall]`
    );
    currentVideoLabel = '[vwithall]';
  } else if (opts.cameraMode === 'square-letterbox') {
    // Clean seamless loop / instant end with zero fade-out clutter (classic FB/IG Reel style)
    filterParts.push(`${currentVideoLabel}null[vwithall]`);
    currentVideoLabel = '[vwithall]';
  } else {
    // Soft fade out at end of clip even when no outro card
    const fadeSt = Math.max(0, totalOutDuration - 0.45).toFixed(2);
    filterParts.push(`${currentVideoLabel}fade=t=out:st=${fadeSt}:d=0.45[vwithall]`);
    currentVideoLabel = '[vwithall]';
  }

  // === 4. BURN-IN ASS SUBTITLES + INTRO/OUTRO TYPOGRAPHY ===
  if (hasOverlayText) {
    filterParts.push(`${currentVideoLabel}ass=${assFilename}[vfinal]`);
    currentVideoLabel = '[vfinal]';
  }

  // === 5. STUDIO FOCUSRITE VOICE MASTERING & SYNCED AUDIO ALIGNMENT ===
  const audioArgs: string[] = [];
  if (meta.hasAudio) {
    const afSteps: string[] = [];
    if (opts.audioPreset === 'sermon-clarity') {
      afSteps.push(
        'highpass=f=85',
        'afftdn=nr=10:nf=-28',
        'equalizer=f=220:width_type=o:width=1.2:g=-2.0',
        'equalizer=f=3200:width_type=o:width=1.4:g=3.0',
        'acompressor=threshold=-20dB:ratio=3:attack=8:release=110:makeup=2.5',
        'loudnorm=I=-14:TP=-1.5:LRA=8'
      );
    } else if (opts.audioPreset === 'worship-full') {
      afSteps.push(
        'highpass=f=50',
        'equalizer=f=120:width_type=o:width=1.3:g=1.2',
        'acompressor=threshold=-16dB:ratio=2.2:attack=18:release=180:makeup=1.5',
        'loudnorm=I=-14:TP=-1.0:LRA=11'
      );
    }
    // Smooth edge fades (zero clicks/pops)
    afSteps.push(
      'afade=t=in:st=0:d=0.25',
      `afade=t=out:st=${Math.max(0, clipDurationSec - 0.5).toFixed(2)}:d=0.5`
    );
    // Align audio precisely with Intro xfade offset & pad tail through Outro!
    if (introOffsetSec > 0) {
      const delayMs = Math.round(introOffsetSec * 1000);
      afSteps.push(`adelay=${delayMs}|${delayMs}`);
    }
    if (outroDur > 0) {
      afSteps.push(`apad=whole_dur=${totalOutDuration}`);
    }
    filterParts.push(`[0:a]${afSteps.join(',')}[aout]`);
    audioArgs.push('-map', '[aout]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  } else {
    audioArgs.push('-an');
  }

  const args: string[] = [
    ...inputArgs,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    currentVideoLabel,
    ...audioArgs,
    '-t',
    String(totalOutDuration),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '19',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    outputPath,
  ];

  try {
    await new Promise<void>((resolve, reject) => {
      const proc = spawn(bins.ffmpeg!, args, { cwd: REELS_DIR });
      let errLog = '';
      proc.stderr.on('data', (d) => {
        errLog += d.toString();
      });
      proc.on('error', reject);
      proc.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg render failed (code ${code}): ${errLog.slice(-700)}`));
      });
    });
  } finally {
    if (fs.existsSync(assPath)) {
      try {
        fs.unlinkSync(assPath);
      } catch {
        // ignore temp cleanup
      }
    }
  }

  const stat = fs.statSync(outputPath);
  return {
    filename,
    outputUrl: `/media/reels/${filename}`,
    outputPath,
    fileSize: stat.size,
  };
}
