import React from 'react';
import type { ScriptureEntry } from '../../shared/types';

export interface ScriptureSlideChunk {
  index: number;
  reference: string;
  verseRange: string;
  startVerse: number;
  endVerse: number;
  partLabel?: string;
  text: string; // Encoded with [v:N] verse number markers
  plainLength: number;
}

export interface ScriptureLayoutPlan {
  overflows: boolean;
  totalChars: number;
  maxCharsPerSlide: number;
  fullReference: string;
  slides: ScriptureSlideChunk[];
}

/**
 * Calculates the maximum TV-readable character budget per slide for the chosen
 * display mode and font size so text NEVER overflows or shrinks unreadably.
 */
export function computeSafeScriptureCharLimit(
  displayMode: 'lower-third' | 'fullscreen',
  fontSize: number
): number {
  const safeFont = Math.max(22, Math.min(64, fontSize || 34));
  const scaleFactor = Math.pow(34 / safeFont, 1.18);
  if (displayMode === 'lower-third') {
    return Math.max(110, Math.min(310, Math.round(230 * scaleFactor)));
  }
  return Math.max(170, Math.min(480, Math.round(350 * scaleFactor)));
}

/**
 * Splits a single unusually long verse cleanly at sentence/clause boundaries.
 */
function splitLongVerseText(text: string, maxChars: number): string[] {
  const clean = text.trim();
  if (clean.length <= maxChars) return [clean];

  const parts: string[] = [];
  let remaining = clean;

  while (remaining.length > maxChars) {
    const window = remaining.slice(0, maxChars);
    // Prefer breaking at sentence or clause punctuation (. ; : ? ! ,)
    let cut = -1;
    for (const sep of ['. ', '; ', ': ', '? ', '! ', ', ']) {
      const idx = window.lastIndexOf(sep);
      if (idx >= Math.floor(maxChars * 0.45)) {
        cut = idx + 1;
        break;
      }
    }
    if (cut === -1) {
      const sp = window.lastIndexOf(' ');
      cut = sp > 30 ? sp : maxChars;
    }
    parts.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

export function formatVerseWithMarker(verseNum: number, text: string): string {
  return `[v:${verseNum}] ${text.trim()}`;
}

export function stripVerseMarkers(text: string): string {
  return text.replace(/\[v:\d+\]\s*/g, '').trim();
}

/**
 * Splits a selected verse range into TV-safe slides with inline verse numbers.
 * Never lets an oversized multi-verse range (e.g. v.1–8) overflow the screen.
 */
export function buildSafeScripturePlan(
  selectedVerses: ScriptureEntry[],
  book: string,
  chapter: number,
  displayMode: 'lower-third' | 'fullscreen',
  fontSize: number
): ScriptureLayoutPlan {
  const maxChars = computeSafeScriptureCharLimit(displayMode, fontSize);
  if (selectedVerses.length === 0) {
    return {
      overflows: false,
      totalChars: 0,
      maxCharsPerSlide: maxChars,
      fullReference: '',
      slides: [],
    };
  }

  const firstV = selectedVerses[0].verse;
  const lastV = selectedVerses[selectedVerses.length - 1].verse;
  const fullRange = firstV === lastV ? String(firstV) : `${firstV}–${lastV}`;
  const fullReference = book ? `${book} ${chapter}:${fullRange}` : '';
  const totalChars = selectedVerses.reduce((sum, v) => sum + v.text.trim().length + 4, 0);

  const slides: ScriptureSlideChunk[] = [];
  let bucket: ScriptureEntry[] = [];
  let bucketLen = 0;

  const flushBucket = () => {
    if (bucket.length === 0) return;
    const sV = bucket[0].verse;
    const eV = bucket[bucket.length - 1].verse;
    const rangeStr = sV === eV ? String(sV) : `${sV}–${eV}`;
    const encoded = bucket.map((v) => formatVerseWithMarker(v.verse, v.text)).join(' ');
    slides.push({
      index: slides.length,
      reference: `${book} ${chapter}:${rangeStr}`,
      verseRange: rangeStr,
      startVerse: sV,
      endVerse: eV,
      text: encoded,
      plainLength: stripVerseMarkers(encoded).length,
    });
    bucket = [];
    bucketLen = 0;
  };

  for (const v of selectedVerses) {
    const cleanText = v.text.trim();
    const vLen = cleanText.length + 4;

    // Single verse longer than TV capacity -> split cleanly into Part 1/N, Part 2/N
    if (vLen > maxChars) {
      flushBucket();
      const chunks = splitLongVerseText(cleanText, maxChars);
      chunks.forEach((chunkText, idx) => {
        const encoded = idx === 0 ? formatVerseWithMarker(v.verse, chunkText) : chunkText;
        slides.push({
          index: slides.length,
          reference: `${book} ${chapter}:${v.verse}`,
          verseRange: String(v.verse),
          startVerse: v.verse,
          endVerse: v.verse,
          partLabel: chunks.length > 1 ? `Part ${idx + 1}/${chunks.length}` : undefined,
          text: encoded,
          plainLength: stripVerseMarkers(encoded).length,
        });
      });
      continue;
    }

    if (bucket.length > 0 && bucketLen + vLen > maxChars) {
      flushBucket();
    }

    bucket.push(v);
    bucketLen += vLen;
  }

  flushBucket();

  return {
    overflows: slides.length > 1 || totalChars > maxChars,
    totalChars,
    maxCharsPerSlide: maxChars,
    fullReference,
    slides,
  };
}

/**
 * Renders scripture text containing `[v:12]` verse markers as crisp inline superscript
 * verse numbers on /scripture/live, /stage/live, and operator previews.
 */
export function renderScriptureWithVerseNumbers(
  rawText: string,
  accentColor: string,
  showVerseNumbers = true,
  fallbackSingleVerse?: string
): React.ReactNode {
  const hasMarkers = /\[v:\d+\]/.test(rawText);

  if (!hasMarkers) {
    const singleNum =
      showVerseNumbers && fallbackSingleVerse && /^\d+$/.test(fallbackSingleVerse.trim())
        ? fallbackSingleVerse.trim()
        : null;
    return (
      <>
        {singleNum && (
          <sup
            style={{
              color: accentColor,
              fontSize: '0.58em',
              fontWeight: 700,
              marginRight: '0.28em',
              verticalAlign: 'super',
              fontStyle: 'normal',
            }}
          >
            {singleNum}
          </sup>
        )}
        {rawText}
      </>
    );
  }

  const tokens = rawText.split(/(\[v:\d+\]\s*)/g).filter(Boolean);
  return tokens.map((tok, i) => {
    const m = tok.match(/^\[v:(\d+)\]\s*$/);
    if (m) {
      if (!showVerseNumbers) return null;
      return (
        <sup
          key={`vn-${i}-${m[1]}`}
          style={{
            color: accentColor,
            fontSize: '0.58em',
            fontWeight: 700,
            marginLeft: i === 0 ? 0 : '0.38em',
            marginRight: '0.26em',
            verticalAlign: 'super',
            fontStyle: 'normal',
          }}
        >
          {m[1]}
        </sup>
      );
    }
    return <React.Fragment key={`vt-${i}`}>{tok}</React.Fragment>;
  });
}
