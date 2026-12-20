import type { GeneratedSlide, SongSection } from './types.js';

/**
 * Splits a song's sections into slides respecting manual slide breaks (`---` or blank lines)
 * and maximum lines per slide (2 lines for livestream by default, 4-6 for sanctuary).
 */
export function buildSlidesFromSections(
  sections: SongSection[],
  maxLinesPerSlide: number
): GeneratedSlide[] {
  const safeMax = Math.max(1, Math.min(8, maxLinesPerSlide || 2));
  const slides: GeneratedSlide[] = [];
  let slideIdx = 0;
  let globalLineCursor = 0;

  for (const section of sections) {
    if (section.manualSlides && section.manualSlides.length > 0) {
      for (const block of section.manualSlides) {
        const lines = block
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length === 0) continue;
        for (let i = 0; i < lines.length; i += safeMax) {
          const slice = lines.slice(i, i + safeMax);
          slides.push({
            index: slideIdx++,
            sectionId: section.id,
            sectionLabel: section.label,
            lines: slice,
            lineStart: globalLineCursor,
            lineEnd: globalLineCursor + slice.length - 1,
          });
          globalLineCursor += slice.length;
        }
      }
      continue;
    }

    const raw = (section.lyrics || '').trim();
    if (!raw) continue;

    const manualChunks = raw
      .split(/\r?\n\s*---\s*\r?\n|\r?\n\s*\r?\n/)
      .map((c) => c.trim())
      .filter(Boolean);

    for (const chunk of manualChunks) {
      const lines = chunk
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      for (let i = 0; i < lines.length; i += safeMax) {
        const slice = lines.slice(i, i + safeMax);
        slides.push({
          index: slideIdx++,
          sectionId: section.id,
          sectionLabel: section.label,
          lines: slice,
          lineStart: globalLineCursor,
          lineEnd: globalLineCursor + slice.length - 1,
        });
        globalLineCursor += slice.length;
      }
    }
  }

  return slides;
}

/**
 * Finds the exact 4-line sanctuary/TV slide that contains the currently live 2-line slide,
 * keeping 4-line stanza output 100% locked in sync even when an entire song is in a single stanza.
 */
export function findMatchingSanctuarySlideIndex(
  liveSlide: GeneratedSlide | undefined,
  sanctuarySlides: GeneratedSlide[]
): number {
  if (!liveSlide || sanctuarySlides.length === 0) return 0;

  if (typeof liveSlide.lineStart === 'number') {
    const targetLine = liveSlide.lineStart;
    const exactInSection = sanctuarySlides.findIndex(
      (s) =>
        s.sectionId === liveSlide.sectionId &&
        typeof s.lineStart === 'number' &&
        typeof s.lineEnd === 'number' &&
        targetLine >= s.lineStart &&
        targetLine <= s.lineEnd
    );
    if (exactInSection >= 0) return exactInSection;

    const exactGlobal = sanctuarySlides.findIndex(
      (s) =>
        typeof s.lineStart === 'number' &&
        typeof s.lineEnd === 'number' &&
        targetLine >= s.lineStart &&
        targetLine <= s.lineEnd
    );
    if (exactGlobal >= 0) return exactGlobal;
  }

  const firstLiveLine = (liveSlide.lines[0] || '').trim().toLowerCase();
  if (firstLiveLine) {
    const textMatch = sanctuarySlides.findIndex(
      (s) =>
        s.sectionId === liveSlide.sectionId &&
        s.lines.some((l) => l.trim().toLowerCase() === firstLiveLine)
    );
    if (textMatch >= 0) return textMatch;
  }

  return Math.max(0, sanctuarySlides.findIndex((s) => s.sectionId === liveSlide.sectionId));
}

/**
 * Strips inline bracketed chords like [G], [D/F#], [Em7] and standalone chord-only lines
 * commonly copied from worship chord websites (English & Bisaya).
 */
export function stripChordsFromLyrics(rawText: string): string {
  const chordToken = /^[A-G](#|b)?(m|min|maj|dim|aug|sus|add)?[0-9]*(\/[A-G](#|b)?)?$/;
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const cleaned: string[] = [];

  for (const line of lines) {
    // Strip LRC timestamps [00:12.34]
    let next = line.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '');
    // Strip inline bracketed chords like [G], [Em7], [D/F#]
    next = next.replace(/\[([A-G][#b]?(?:m|min|maj|dim|aug|sus|add)?[0-9]*(?:\/[A-G][#b]?)?)\]/g, '');

    const trimmed = next.trim();
    if (!trimmed) {
      cleaned.push('');
      continue;
    }

    // Detect standalone chord-only lines (e.g. "G   D/F#   Em7   C")
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    const isChordLine =
      tokens.length > 0 &&
      tokens.every((tok) => chordToken.test(tok.replace(/[()|-]/g, '')) || tok === '|' || tok === '-');

    if (isChordLine) continue;
    cleaned.push(next.replace(/\s+$/, ''));
  }

  return cleaned.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * EasyWorship-style parser:
 * - Recognizes English & Bisaya/Tagalog headers ([Verse 1], [Chorus], [Koro], [Bridge], [Tulay], etc.)
 * - When pasted without headers, EVERY blank-line-separated stanza automatically becomes its own section!
 */
export function parseRawLyricsToSections(rawText: string): SongSection[] {
  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '')
    .trim();
  if (!normalized) return [];

  const headerRegex =
    /^\[?\s*(Verse|Chorus|Pre-Chorus|Pre Chorus|Bridge|Tag|Intro|Outro|Refrain|Ending|Stanza|Koro|Bersikulo|Tulay|Coda)(?:\s+(\d+|[A-Za-z0-9]+))?\s*\]?:?$/i;

  const lines = normalized.split('\n');
  const hasExplicitHeaders = lines.some((l) => headerRegex.test(l.trim()));

  // EasyWorship direct stanza mode: every blank-line-separated paragraph = its own stanza section
  if (!hasExplicitHeaders) {
    const stanzas = normalized
      .split(/\n\s*\n+/)
      .map((b) => b.trim())
      .filter(Boolean);
    return stanzas.map((stanza, idx) => ({
      id: `stanza-${idx + 1}`,
      type: 'Verse' as const,
      label: `Stanza ${idx + 1}`,
      lyrics: stanza,
    }));
  }

  const sections: SongSection[] = [];
  let currentType: SongSection['type'] = 'Verse';
  let currentLabel = 'Verse 1';
  let buffer: string[] = [];
  let verseCount = 1;

  const flush = () => {
    const text = buffer.join('\n').trim();
    if (text) {
      sections.push({
        id: `sec-${sections.length + 1}`,
        type: currentType,
        label: currentLabel,
        lyrics: text,
      });
    }
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(headerRegex);
    if (match) {
      flush();
      const rawType = match[1].toLowerCase();
      const suffix = match[2] ? ` ${match[2]}` : '';
      if (rawType === 'verse' || rawType === 'bersikulo' || rawType === 'stanza') {
        currentType = 'Verse';
        const prefix = rawType === 'stanza' ? 'Stanza' : 'Verse';
        currentLabel = suffix ? `${prefix}${suffix}` : `${prefix} ${verseCount++}`;
      } else if (rawType === 'chorus' || rawType === 'koro' || rawType === 'refrain') {
        currentType = 'Chorus';
        currentLabel = rawType === 'koro' ? `Koro${suffix}` : `Chorus${suffix}`;
      } else if (rawType === 'pre-chorus' || rawType === 'pre chorus') {
        currentType = 'Pre-Chorus';
        currentLabel = `Pre-Chorus${suffix}`;
      } else if (rawType === 'bridge' || rawType === 'tulay') {
        currentType = 'Bridge';
        currentLabel = `Bridge${suffix}`;
      } else if (rawType === 'tag' || rawType === 'coda') {
        currentType = 'Tag';
        currentLabel = `Tag${suffix}`;
      } else if (rawType === 'intro') {
        currentType = 'Intro';
        currentLabel = `Intro${suffix}`;
      } else if (rawType === 'outro' || rawType === 'ending') {
        currentType = 'Outro';
        currentLabel = `Outro${suffix}`;
      }
      continue;
    }
    buffer.push(line);
  }
  flush();

  return sections;
}

/**
 * Serializes SongSection[] back into one clean EasyWorship-style text document
 * so operators can edit an entire song smoothly in a single textarea.
 */
export function sectionsToRawText(sections: SongSection[]): string {
  if (!sections || sections.length === 0) return '';
  const allGenericStanzas = sections.every((s) => /^Stanza\s+\d+$/i.test(s.label));
  return sections
    .map((s) => {
      const body = (s.lyrics || '').trim();
      if (!body) return '';
      if (allGenericStanzas) return body;
      return `[${s.label}]\n${body}`;
    })
    .filter(Boolean)
    .join('\n\n');
}
