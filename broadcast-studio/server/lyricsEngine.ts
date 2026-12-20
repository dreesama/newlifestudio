export interface OnlineLyricResult {
  id: string;
  title: string;
  artist: string;
  album: string;
  lyrics: string;
  source: string;
  confidence?: number;
  videoId?: string;
  thumbnailUrl?: string;
  durationSec?: number;
  extractionNote?: string;
}

export interface YouTubeSearchHit {
  videoId: string;
  title: string;
  channel: string;
  durationText: string;
  thumbnailUrl: string;
  url: string;
}

export interface YouTubeVideoMeta {
  videoId: string;
  title: string;
  channel: string;
  thumbnailUrl: string;
  durationSec: number;
  url: string;
}

export interface SmartLyricsSearchResponse {
  mode: 'youtube' | 'search';
  engines: string[];
  youtubeMeta?: YouTubeVideoMeta;
  results: OnlineLyricResult[];
  youtubeVideos?: YouTubeSearchHit[];
  message?: string;
}

const YT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+667',
};

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function extractYouTubeVideoId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  // Direct 11-char ID is NOT assumed unless it looks like a YouTube URL
  if (!/(?:youtube\.com|youtu\.be|youtube-nocookie\.com)/i.test(raw)) {
    return null;
  }
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const m = raw.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

/**
 * Balanced-brace JSON object extractor starting from a JS variable assignment in YouTube HTML.
 */
function extractAssignedJson(html: string, marker: string): Record<string, unknown> | null {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const braceStart = html.indexOf('{', idx + marker.length);
  if (braceStart === -1) return null;

  let depth = 0;
  let inStr = false;
  let escaped = false;
  for (let i = braceStart; i < html.length; i++) {
    const ch = html[i];
    if (inStr) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inStr = false;
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        const jsonStr = html.slice(braceStart, i + 1);
        try {
          return JSON.parse(jsonStr) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * Cleans a YouTube worship video title into searchable { cleanTitle, cleanArtist, medleyParts }.
 * Example: "The Joy / Joy To The World (Feat. David Dennis) // The Belonging Co"
 *   -> cleanTitle: "The Joy / Joy To The World", cleanArtist: "The Belonging Co"
 */
export function parseYouTubeMusicTitle(rawTitle: string, channelName: string): {
  cleanTitle: string;
  cleanArtist: string;
  medleyParts: string[];
} {
  let title = rawTitle.trim();
  let artist = channelName
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s*VEVO$/i, '')
    .replace(/\s*Official$/i, '')
    .trim();

  // Split common worship delimiters: "//", "|", " - "
  if (title.includes('//')) {
    const parts = title.split('//').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      title = parts[0];
      if (!artist || parts[1].length < 48) artist = parts[1];
    }
  } else if (title.includes('|')) {
    const parts = title.split('|').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const second = parts[1];
      const looksLikeNoise = /official|lyric|video|worship|hd|4k|live|audio|chords|bisaya/i.test(second);
      title = parts[0];
      if (!looksLikeNoise && second.length < 42) artist = second;
    }
  } else if (title.includes(' - ')) {
    const parts = title.split(' - ').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      // Determine which side matches channel name
      const chLow = artist.toLowerCase();
      if (chLow && parts[0].toLowerCase().includes(chLow)) {
        artist = parts[0];
        title = parts.slice(1).join(' - ');
      } else if (chLow && parts[1].toLowerCase().includes(chLow)) {
        title = parts[0];
        artist = parts[1];
      } else {
        title = parts[0];
        if (!/official|lyric|live|audio|video/i.test(parts[1])) {
          artist = parts[1];
        }
      }
    }
  }

  // Strip parenthetical / bracketed video tags
  const stripTags = (s: string) =>
    s
      .replace(/\s*[\(\[][^)\]]*(?:official|lyric|lyrics|video|audio|live|hd|4k|visualizer|acoustic|session|cover|karaoke|chords|feat\.?|ft\.?|with lyrics)[^)\]]*[\)\]]/gi, '')
      .replace(/\s+(?:official\s+(?:music\s+|lyric\s+|live\s+)?video|with\s+lyrics|lyrics\s+video|lyric\s+video)\b.*$/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

  const cleanTitle = stripTags(title) || rawTitle.trim();
  const cleanArtist = stripTags(artist);
  const medleyParts = cleanTitle
    .split(/\s*(?:\/|\+|&|,|\bmedley\b)\s*/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 3);

  return {
    cleanTitle,
    cleanArtist,
    medleyParts: medleyParts.length > 1 ? medleyParts : [],
  };
}

const SECTION_HEADER_RE =
  /^\s*[\[\(]?\s*(verse|pre[-\s]?chorus|chorus|bridge|tag|intro|outro|ending|interlude|vamp|refrain|hook|coda|koro|berso|tul[ao]y)(?:\s*\d+[a-z]?)?(?:\s*\(x\d+\))?\s*[\]\)]?\s*:?\s*$/i;

const BOILERPLATE_LINE_RE =
  /https?:\/\/|www\.|\.com\b|\.org\b|\.net\b|subscribe|follow\s+us|connect\s+with|listen\s+(?:now|on|here|to)|stream\s+(?:now|on|here)|spotify|apple\s+music|amazon\s+music|instagram|facebook|tiktok|twitter|youtube\.com|youtu\.be|ccli|copyright|©|℗|all\s+rights\s+reserved|written\s+by|produced\s+by|mixed\s+by|mastered\s+by|recorded\s+live|directed\s+by|camera|director|merch|donate|giving|prayer\s+request|chapter|setlist|tracklist|click\s+here|download|chord\s+chart|multitracks|loop\s+community|songselect|^\s*#\S+|^\s*\d{1,2}:\d{2}\s+/i;

/**
 * Extracts clean, stanza-formatted lyrics from a YouTube video's description
 * (very common on The Belonging Co, Elevation Worship, Bethel, Hillsong, and Bisaya lyric videos!).
 */
export function extractLyricsFromDescription(description: string): string | null {
  if (!description || description.trim().length < 80) return null;

  const rawLines = description.replace(/\r\n/g, '\n').split('\n');

  // 1. Check for explicit "LYRICS:" marker or first [Verse]/[Chorus] header
  let startIdx = -1;
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].trim();
    if (/^(?:official\s+)?lyrics\s*:?\s*$/i.test(line)) {
      startIdx = i + 1;
      break;
    }
    if (SECTION_HEADER_RE.test(line)) {
      startIdx = i;
      break;
    }
  }

  const cleanBlock = (lines: string[]): string => {
    const out: string[] = [];
    let consecutiveBlank = 0;
    let consecutiveBoilerplate = 0;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        if (out.length > 0 && consecutiveBlank === 0) {
          out.push('');
        }
        consecutiveBlank++;
        continue;
      }

      if (BOILERPLATE_LINE_RE.test(line)) {
        consecutiveBoilerplate++;
        // Stop once we hit the credits/links footer after collecting substantial lyrics
        if (out.filter((l) => l.length > 0).length >= 8 && consecutiveBoilerplate >= 2) {
          break;
        }
        continue;
      }

      // Stop on separator lines like "------" or "======" after collecting lyrics
      if (/^[-_=*~•]{4,}$/.test(line)) {
        if (out.filter((l) => l.length > 0).length >= 8) break;
        continue;
      }

      // Skip excessively long prose paragraphs (>130 chars) unless we haven't started
      if (line.length > 130 && !SECTION_HEADER_RE.test(line)) {
        if (out.filter((l) => l.length > 0).length >= 10) break;
        continue;
      }

      consecutiveBoilerplate = 0;
      consecutiveBlank = 0;

      if (SECTION_HEADER_RE.test(line)) {
        const cleanHeader = line.replace(/^[\[\(]+|[\]\):]+$/g, '').trim();
        if (out.length > 0 && out[out.length - 1] !== '') out.push('');
        out.push(`[${cleanHeader}]`);
      } else {
        out.push(line);
      }
    }

    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  };

  if (startIdx >= 0) {
    const extracted = cleanBlock(rawLines.slice(startIdx));
    const lyricLineCount = extracted
      .split('\n')
      .filter((l) => l.trim() && !l.trim().startsWith('[')).length;
    if (lyricLineCount >= 6) {
      return extracted;
    }
  }

  // 2. Heuristic stanza finder for descriptions without [Verse] labels (common in Bisaya worship videos)
  const blocks: string[][] = [];
  let current: string[] = [];
  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line || BOILERPLATE_LINE_RE.test(line) || line.length > 110 || /^[-_=*~]{4,}$/.test(line)) {
      if (current.length >= 2) blocks.push(current);
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.length >= 2) blocks.push(current);

  // Keep poetic stanza blocks (short-to-medium lines)
  const poeticBlocks = blocks.filter((b) => {
    const avgLen = b.reduce((sum, l) => sum + l.length, 0) / b.length;
    return b.length >= 2 && avgLen >= 10 && avgLen <= 75;
  });

  const totalPoeticLines = poeticBlocks.reduce((sum, b) => sum + b.length, 0);
  if (poeticBlocks.length >= 2 && totalPoeticLines >= 8) {
    return poeticBlocks.map((b) => b.join('\n')).join('\n\n').trim();
  }

  return null;
}

interface CaptionTrack {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
  name?: { simpleText?: string };
}

/**
 * Downloads and formats YouTube Timed Captions (Manual or Auto-Generated) into clean worship stanzas.
 */
async function extractLyricsFromCaptions(tracks: CaptionTrack[]): Promise<{
  lyrics: string;
  langLabel: string;
  isAuto: boolean;
} | null> {
  if (!Array.isArray(tracks) || tracks.length === 0) return null;

  // Prefer manual captions over auto-generated ASR, prioritizing English/Filipino/Cebuano
  const rankTrack = (t: CaptionTrack): number => {
    let score = 0;
    const isAuto = t.kind === 'asr';
    if (!isAuto) score += 50;
    const lang = (t.languageCode || '').toLowerCase();
    if (lang === 'en' || lang.startsWith('en-')) score += 30;
    else if (lang === 'fil' || lang === 'tl' || lang === 'ceb') score += 28;
    else score += 10;
    return score;
  };

  const chosen = tracks
    .filter((t) => Boolean(t.baseUrl))
    .sort((a, b) => rankTrack(b) - rankTrack(a))[0];
  if (!chosen?.baseUrl) return null;

  const isAuto = chosen.kind === 'asr';
  const langLabel = chosen.name?.simpleText || chosen.languageCode || 'Captions';

  // Try json3 first (clean timestamps + segments)
  try {
    const jsonUrl = chosen.baseUrl.includes('fmt=')
      ? chosen.baseUrl.replace(/fmt=[^&]+/, 'fmt=json3')
      : `${chosen.baseUrl}&fmt=json3`;
    const res = await fetchWithTimeout(jsonUrl, { headers: YT_HEADERS }, 8000);
    if (res.ok) {
      const data = (await res.json()) as {
        events?: Array<{ tStartMs?: number; dDurationMs?: number; segs?: Array<{ utf8?: string }> }>;
      };
      const rawEvents: Array<{ startSec: number; endSec: number; text: string }> = [];
      for (const ev of data.events || []) {
        if (!Array.isArray(ev.segs)) continue;
        const text = decodeHtmlEntities(ev.segs.map((s) => s.utf8 || '').join(''))
          .replace(/\[(?:music|applause|laughter|cheering|singing|instrumental|crowd|♪|\s)*\]/gi, '')
          .replace(/[♪♫]+/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (!text || text.length < 2) continue;
        const startSec = (ev.tStartMs || 0) / 1000;
        const endSec = startSec + (ev.dDurationMs || 2500) / 1000;
        rawEvents.push({ startSec, endSec, text });
      }
      if (rawEvents.length >= 4) {
        const formatted = groupTimedLinesIntoStanzas(rawEvents);
        if (formatted) return { lyrics: formatted, langLabel, isAuto };
      }
    }
  } catch {
    // Fallback to XML below
  }

  // Fallback: standard YouTube XML captions
  try {
    const res = await fetchWithTimeout(chosen.baseUrl, { headers: YT_HEADERS }, 8000);
    if (res.ok) {
      const xml = await res.text();
      const matches = [...xml.matchAll(/<text\s+start="([\d.]+)"(?:\s+dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g)];
      const rawEvents: Array<{ startSec: number; endSec: number; text: string }> = [];
      for (const m of matches) {
        const startSec = Number(m[1]) || 0;
        const durSec = Number(m[2]) || 2.5;
        const text = decodeHtmlEntities(m[3].replace(/<[^>]+>/g, ' '))
          .replace(/\[(?:music|applause|laughter|cheering|singing|instrumental|crowd|♪|\s)*\]/gi, '')
          .replace(/[♪♫]+/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (!text || text.length < 2) continue;
        rawEvents.push({ startSec, endSec: startSec + durSec, text });
      }
      if (rawEvents.length >= 4) {
        const formatted = groupTimedLinesIntoStanzas(rawEvents);
        if (formatted) return { lyrics: formatted, langLabel, isAuto };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

function groupTimedLinesIntoStanzas(
  events: Array<{ startSec: number; endSec: number; text: string }>
): string | null {
  const stanzas: string[][] = [];
  let cur: string[] = [];
  let prevEnd = events[0]?.startSec ?? 0;

  for (const ev of events) {
    const gap = ev.startSec - prevEnd;
    // Start new stanza on musical pause (> 2.2s) or every 4 lines
    if (cur.length > 0 && (gap > 2.2 || cur.length >= 4)) {
      stanzas.push(cur);
      cur = [];
    }
    // Split overly long caption lines cleanly into readable phrases
    const cleanText = ev.text.charAt(0).toUpperCase() + ev.text.slice(1);
    if (cur[cur.length - 1]?.toLowerCase() !== cleanText.toLowerCase()) {
      cur.push(cleanText);
    }
    prevEnd = Math.max(prevEnd, ev.endSec);
  }
  if (cur.length > 0) stanzas.push(cur);

  const output = stanzas.map((s) => s.join('\n')).join('\n\n').trim();
  return output.length >= 40 ? output : null;
}

/**
 * Fetches YouTube video player metadata, full description, and caption tracks without any API key.
 */
async function fetchYouTubePlayerInfo(videoId: string): Promise<{
  meta: YouTubeVideoMeta;
  description: string;
  captionTracks: CaptionTrack[];
}> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let title = '';
  let channel = '';
  let durationSec = 0;
  let description = '';
  let captionTracks: CaptionTrack[] = [];

  // 1. Watch page HTML -> ytInitialPlayerResponse
  try {
    const res = await fetchWithTimeout(`${watchUrl}&hl=en`, { headers: YT_HEADERS }, 10000);
    if (res.ok) {
      const html = await res.text();
      const player =
        extractAssignedJson(html, 'var ytInitialPlayerResponse = ') ||
        extractAssignedJson(html, 'ytInitialPlayerResponse = ');

      if (player) {
        const vd = player.videoDetails as Record<string, unknown> | undefined;
        if (vd) {
          title = String(vd.title || '');
          channel = String(vd.author || '');
          durationSec = Number(vd.lengthSeconds || 0);
          description = String(vd.shortDescription || '');
        }
        const caps = (player.captions as Record<string, unknown> | undefined)
          ?.playerCaptionsTracklistRenderer as Record<string, unknown> | undefined;
        if (Array.isArray(caps?.captionTracks)) {
          captionTracks = caps.captionTracks as CaptionTrack[];
        }
      }
    }
  } catch {
    // Fallback to InnerTube / oEmbed below
  }

  // 2. InnerTube Android player endpoint fallback (if watch page missed description or captions)
  if (!title || (!description && captionTracks.length === 0)) {
    try {
      const itRes = await fetchWithTimeout(
        'https://www.youtube.com/youtubei/v1/player?prettyPrint=false',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip',
          },
          body: JSON.stringify({
            videoId,
            context: {
              client: {
                clientName: 'ANDROID',
                clientVersion: '19.09.37',
                hl: 'en',
                gl: 'US',
              },
            },
          }),
        },
        9000
      );
      if (itRes.ok) {
        const itJson = (await itRes.json()) as Record<string, unknown>;
        const vd = itJson.videoDetails as Record<string, unknown> | undefined;
        if (vd) {
          if (!title) title = String(vd.title || '');
          if (!channel) channel = String(vd.author || '');
          if (!durationSec) durationSec = Number(vd.lengthSeconds || 0);
          if (!description) description = String(vd.shortDescription || '');
        }
        if (captionTracks.length === 0) {
          const caps = (itJson.captions as Record<string, unknown> | undefined)
            ?.playerCaptionsTracklistRenderer as Record<string, unknown> | undefined;
          if (Array.isArray(caps?.captionTracks)) {
            captionTracks = caps.captionTracks as CaptionTrack[];
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // 3. oEmbed fallback for guaranteed title + channel name
  if (!title) {
    try {
      const oeRes = await fetchWithTimeout(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
        { headers: YT_HEADERS },
        6000
      );
      if (oeRes.ok) {
        const oe = (await oeRes.json()) as { title?: string; author_name?: string };
        title = oe.title || title;
        channel = oe.author_name || channel;
      }
    } catch {
      // ignore
    }
  }

  return {
    meta: {
      videoId,
      title: title || `YouTube Video (${videoId})`,
      channel: channel || 'YouTube',
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      durationSec,
      url: watchUrl,
    },
    description,
    captionTracks,
  };
}

/**
 * Searches YouTube directly (no API key) so operators can find exact live worship recordings / medleys
 * and extract lyrics with 1 click.
 */
export async function searchYouTubeVideos(query: string, limit = 6): Promise<YouTubeSearchHit[]> {
  try {
    const res = await fetchWithTimeout(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      { headers: YT_HEADERS },
      9000
    );
    if (!res.ok) return [];
    const html = await res.text();
    const initialData =
      extractAssignedJson(html, 'var ytInitialData = ') ||
      extractAssignedJson(html, 'ytInitialData = ');
    if (!initialData) return [];

    const hits: YouTubeSearchHit[] = [];
    const seen = new Set<string>();

    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object' || hits.length >= limit) return;
      if (Array.isArray(node)) {
        for (const item of node) walk(item);
        return;
      }
      const obj = node as Record<string, unknown>;
      if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
        const vr = obj.videoRenderer as Record<string, unknown>;
        const videoId = String(vr.videoId || '');
        if (videoId && !seen.has(videoId)) {
          const titleRuns = (vr.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined);
          const title =
            titleRuns?.runs?.map((r) => r.text || '').join('') ||
            titleRuns?.simpleText ||
            '';
          const ownerRuns = (vr.ownerText as { runs?: Array<{ text?: string }> } | undefined);
          const channel = ownerRuns?.runs?.map((r) => r.text || '').join('') || '';
          const lengthText = (vr.lengthText as { simpleText?: string } | undefined)?.simpleText || '';
          if (title) {
            seen.add(videoId);
            hits.push({
              videoId,
              title,
              channel,
              durationText: lengthText,
              thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
              url: `https://www.youtube.com/watch?v=${videoId}`,
            });
          }
        }
        return;
      }
      for (const val of Object.values(obj)) {
        if (val && typeof val === 'object') walk(val);
      }
    };

    walk(initialData);
    return hits;
  } catch {
    return [];
  }
}

function scoreRelevance(itemTitle: string, itemArtist: string, targetQuery: string, preferArtist = ''): number {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2);

  const qTokens = norm(targetQuery);
  const aTokens = norm(preferArtist);
  const tLow = itemTitle.toLowerCase();
  const arLow = itemArtist.toLowerCase();

  let score = 40;
  if (qTokens.length > 0) {
    let matched = 0;
    for (const tok of qTokens) {
      if (tLow.includes(tok) || arLow.includes(tok)) matched++;
    }
    score += Math.round((matched / qTokens.length) * 42);
  }
  if (aTokens.length > 0) {
    let aMatched = 0;
    for (const tok of aTokens) {
      if (arLow.includes(tok)) aMatched++;
    }
    score += Math.round((aMatched / aTokens.length) * 28);
  }
  return Math.min(99, score);
}

async function queryLrclib(
  query: string,
  preferArtist = '',
  limit = 10
): Promise<OnlineLyricResult[]> {
  try {
    const res = await fetchWithTimeout(
      `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent': 'NewLifeBroadcastStudio/2.5 (Church Worship Lyrics)',
          Accept: 'application/json',
        },
      },
      9000
    );
    if (!res.ok) return [];
    const items = (await res.json()) as Array<{
      id?: number;
      trackName?: string;
      artistName?: string;
      albumName?: string;
      plainLyrics?: string | null;
      syncedLyrics?: string | null;
    }>;

    const out: OnlineLyricResult[] = [];
    const seen = new Set<string>();
    for (const item of items) {
      const rawLyrics = (item.plainLyrics || item.syncedLyrics || '')
        .replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/g, '')
        .trim();
      if (!rawLyrics || !item.trackName) continue;
      const title = item.trackName.trim();
      const artist = (item.artistName || '').trim();
      const key = `${title.toLowerCase()}|${artist.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: `lrc-${item.id ?? out.length}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        artist,
        album: (item.albumName || '').trim(),
        lyrics: rawLyrics,
        source: 'LRCLIB',
        confidence: scoreRelevance(title, artist, query, preferArtist),
      });
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function queryLyricsOvh(query: string, preferArtist = '', limit = 4): Promise<OnlineLyricResult[]> {
  try {
    const sugRes = await fetchWithTimeout(
      `https://api.lyrics.ovh/suggest/${encodeURIComponent(query)}`,
      {},
      6500
    );
    if (!sugRes.ok) return [];
    const sugJson = (await sugRes.json()) as {
      data?: Array<{ id?: number; title?: string; artist?: { name?: string }; album?: { title?: string } }>;
    };
    const candidates = (sugJson.data || []).slice(0, limit);
    const fetched = await Promise.all(
      candidates.map(async (c, idx): Promise<OnlineLyricResult | null> => {
        const artist = c.artist?.name?.trim() || '';
        const title = c.title?.trim() || '';
        if (!artist || !title) return null;
        try {
          const lyrRes = await fetchWithTimeout(
            `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
            {},
            5000
          );
          if (!lyrRes.ok) return null;
          const lyrData = (await lyrRes.json()) as { lyrics?: string };
          if (!lyrData.lyrics?.trim()) return null;
          return {
            id: `ovh-${c.id ?? idx}`,
            title,
            artist,
            album: c.album?.title?.trim() || '',
            lyrics: lyrData.lyrics.trim(),
            source: 'Lyrics.ovh',
            confidence: scoreRelevance(title, artist, query, preferArtist),
          };
        } catch {
          return null;
        }
      })
    );
    return fetched.filter((x): x is OnlineLyricResult => x !== null);
  } catch {
    return [];
  }
}

/**
 * Full High-Tech YouTube URL -> Multi-Source Lyrics Extraction Pipeline:
 * 1. Official YouTube Video Description Lyrics (best for The Belonging Co, Elevation, Bethel, Bisaya lyric videos)
 * 2. Smart Parsed Title + Channel Lookup on LRCLIB (including medley song parts!)
 * 3. YouTube Timed Captions / Auto-Transcript grouped by musical pauses
 * 4. Lyrics.ovh backup
 */
export async function extractLyricsFromYouTubeUrl(urlOrId: string): Promise<SmartLyricsSearchResponse> {
  const videoId = extractYouTubeVideoId(urlOrId) || (/^[a-zA-Z0-9_-]{11}$/.test(urlOrId.trim()) ? urlOrId.trim() : null);
  if (!videoId) {
    throw new Error('Invalid YouTube URL. Paste a link like https://www.youtube.com/watch?v=... or https://youtu.be/...');
  }

  const info = await fetchYouTubePlayerInfo(videoId);
  const parsed = parseYouTubeMusicTitle(info.meta.title, info.meta.channel);
  const engines = ['YouTube Description', 'YouTube Captions', 'LRCLIB', 'Lyrics.ovh'];
  const results: OnlineLyricResult[] = [];

  // Stage 1: Official YouTube Description Lyrics
  const descLyrics = extractLyricsFromDescription(info.description);
  if (descLyrics) {
    results.push({
      id: `yt-desc-${videoId}`,
      title: parsed.cleanTitle,
      artist: parsed.cleanArtist || info.meta.channel,
      album: 'YouTube Video',
      lyrics: descLyrics,
      source: 'YouTube Description',
      confidence: 98,
      videoId,
      thumbnailUrl: info.meta.thumbnailUrl,
      durationSec: info.meta.durationSec,
      extractionNote: 'Extracted directly from the official YouTube video description.',
    });
  }

  // Stage 2 & 3 in parallel: YouTube Timed Captions + Smart LRCLIB search (title + artist + medley parts)
  const searchQueries: string[] = [];
  if (parsed.cleanArtist) {
    searchQueries.push(`${parsed.cleanTitle} ${parsed.cleanArtist}`);
  }
  searchQueries.push(parsed.cleanTitle);
  for (const part of parsed.medleyParts.slice(0, 2)) {
    searchQueries.push(parsed.cleanArtist ? `${part} ${parsed.cleanArtist}` : part);
  }
  const uniqueQueries = [...new Set(searchQueries.map((q) => q.trim()).filter((q) => q.length >= 2))].slice(0, 3);

  const [captionRes, ...lrcBatches] = await Promise.all([
    extractLyricsFromCaptions(info.captionTracks),
    ...uniqueQueries.map((q) => queryLrclib(q, parsed.cleanArtist, 6)),
  ]);

  if (captionRes) {
    results.push({
      id: `yt-cap-${videoId}`,
      title: parsed.cleanTitle,
      artist: parsed.cleanArtist || info.meta.channel,
      album: 'YouTube Video',
      lyrics: captionRes.lyrics,
      source: captionRes.isAuto ? 'YouTube Auto-Captions' : 'YouTube Subtitles',
      confidence: captionRes.isAuto ? 86 : 94,
      videoId,
      thumbnailUrl: info.meta.thumbnailUrl,
      durationSec: info.meta.durationSec,
      extractionNote: captionRes.isAuto
        ? `Auto-transcribed from YouTube captions (${captionRes.langLabel}) & grouped by musical pauses — quick review recommended.`
        : `Extracted from official YouTube closed captions (${captionRes.langLabel}).`,
    });
  }

  // Merge LRCLIB hits sorted by relevance to this exact YouTube song + artist
  const seenKeys = new Set<string>();
  const dbHits: OnlineLyricResult[] = [];
  for (const batch of lrcBatches) {
    for (const item of batch) {
      const key = `${item.title.toLowerCase()}|${item.artist.toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      dbHits.push({
        ...item,
        confidence: scoreRelevance(item.title, item.artist, parsed.cleanTitle, parsed.cleanArtist),
        videoId,
        thumbnailUrl: info.meta.thumbnailUrl,
      });
    }
  }
  dbHits.sort((a, b) => (b.confidence || 0) - (a.confidence || 0));

  // If LRCLIB returned nothing, try Lyrics.ovh on the cleaned title
  if (dbHits.length === 0) {
    const ovhHits = await queryLyricsOvh(
      parsed.cleanArtist ? `${parsed.cleanTitle} ${parsed.cleanArtist}` : parsed.cleanTitle,
      parsed.cleanArtist,
      3
    );
    dbHits.push(...ovhHits);
  }

  results.push(...dbHits.slice(0, 6));

  if (results.length === 0) {
    return {
      mode: 'youtube',
      engines,
      youtubeMeta: info.meta,
      results: [],
      message: `Found YouTube video "${info.meta.title}" by ${info.meta.channel}, but this video has no lyrics in its description, no closed captions enabled, and no LRCLIB match. You can paste lyrics directly into the Editor.`,
    };
  }

  return {
    mode: 'youtube',
    engines,
    youtubeMeta: info.meta,
    results,
  };
}

/**
 * Unified Smart Search:
 * - If user pastes ANY YouTube URL -> automatically runs the 4-stage YouTube Lyrics Extractor!
 * - Otherwise -> runs LRCLIB + Lyrics.ovh + YouTube Video Discovery in parallel with smart ranking!
 */
export async function smartSearchLyrics(query: string): Promise<SmartLyricsSearchResponse> {
  const trimmed = query.trim();
  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) {
    return extractLyricsFromYouTubeUrl(ytId);
  }

  const engines = ['LRCLIB', 'YouTube Discovery', 'Lyrics.ovh'];

  // Handle medley slash queries (e.g. "The Joy / Joy To The World") smoothly
  const cleanSearch = trimmed.replace(/\s*\/\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const medleySplit = cleanSearch.includes('/')
    ? cleanSearch
        .split('/')
        .map((s) => s.trim())
        .filter((s) => s.length >= 3)
    : [];

  const [primaryLrc, medleyLrc, ytVideos] = await Promise.all([
    queryLrclib(cleanSearch, '', 10),
    medleySplit.length >= 2 ? queryLrclib(medleySplit[0], '', 5) : Promise.resolve([]),
    searchYouTubeVideos(`${cleanSearch} lyrics worship`, 6),
  ]);

  const merged: OnlineLyricResult[] = [];
  const seen = new Set<string>();
  for (const item of [...primaryLrc, ...medleyLrc]) {
    const key = `${item.title.toLowerCase()}|${item.artist.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({
      ...item,
      confidence: scoreRelevance(item.title, item.artist, cleanSearch),
    });
  }

  if (merged.length < 3) {
    const ovh = await queryLyricsOvh(cleanSearch, '', 4);
    for (const item of ovh) {
      const key = `${item.title.toLowerCase()}|${item.artist.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }

  merged.sort((a, b) => (b.confidence || 0) - (a.confidence || 0));

  return {
    mode: 'search',
    engines,
    results: merged.slice(0, 12),
    youtubeVideos: ytVideos,
    message:
      merged.length === 0 && ytVideos.length === 0
        ? 'No online matches found (or Laptop 1 has no internet). Try pasting a YouTube link directly, or paste lyrics into the Editor.'
        : undefined,
  };
}
