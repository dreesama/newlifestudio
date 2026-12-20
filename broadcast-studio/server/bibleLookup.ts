import { getScriptureVerses } from './db.js';
import type { ScriptureEntry } from '../shared/types.js';

interface CanonicalBook {
  kjv: string;
  bisaya: string;
  aliases: string[];
}

export const CANONICAL_BIBLE_BOOKS: CanonicalBook[] = [
  { kjv: 'Genesis', bisaya: 'Genesis', aliases: ['gen', 'ge', 'gn'] },
  { kjv: 'Exodus', bisaya: 'Exodo', aliases: ['exod', 'ex', 'exo'] },
  { kjv: 'Leviticus', bisaya: 'Levitico', aliases: ['lev', 'le', 'lv'] },
  { kjv: 'Numbers', bisaya: 'Numeros', aliases: ['num', 'nu', 'nm', 'nb'] },
  { kjv: 'Deuteronomy', bisaya: 'Deuteronomio', aliases: ['deut', 'deu', 'dt'] },
  { kjv: 'Joshua', bisaya: 'Josue', aliases: ['josh', 'jos', 'jsh'] },
  { kjv: 'Judges', bisaya: 'Mga Maghuhukom', aliases: ['judg', 'jdg', 'jg', 'maghuhukom'] },
  { kjv: 'Ruth', bisaya: 'Ruth', aliases: ['rth', 'ru'] },
  { kjv: '1 Samuel', bisaya: '1 Samuel', aliases: ['1sam', '1 sam', '1sa', '1 sa', 'i sam', 'i samuel'] },
  { kjv: '2 Samuel', bisaya: '2 Samuel', aliases: ['2sam', '2 sam', '2sa', '2 sa', 'ii sam', 'ii samuel'] },
  { kjv: '1 Kings', bisaya: '1 Mga Hari', aliases: ['1kgs', '1 kgs', '1ki', '1 ki', '1 king', '1 hari', '1 mga hari'] },
  { kjv: '2 Kings', bisaya: '2 Mga Hari', aliases: ['2kgs', '2 kgs', '2ki', '2 ki', '2 king', '2 hari', '2 mga hari'] },
  { kjv: '1 Chronicles', bisaya: '1 Cronicas', aliases: ['1chr', '1 chr', '1chron', '1 chron', '1 cronicas'] },
  { kjv: '2 Chronicles', bisaya: '2 Cronicas', aliases: ['2chr', '2 chr', '2chron', '2 chron', '2 cronicas'] },
  { kjv: 'Ezra', bisaya: 'Ezra', aliases: ['ezr', 'esdras'] },
  { kjv: 'Nehemiah', bisaya: 'Nehemias', aliases: ['neh', 'ne'] },
  { kjv: 'Esther', bisaya: 'Ester', aliases: ['est', 'esth', 'es'] },
  { kjv: 'Job', bisaya: 'Job', aliases: ['jb'] },
  { kjv: 'Psalms', bisaya: 'Mga Salmo', aliases: ['ps', 'psa', 'psalm', 'psalms', 'salmo', 'mga salmo'] },
  { kjv: 'Proverbs', bisaya: 'Mga Panultihon', aliases: ['prov', 'pro', 'prv', 'pr', 'panultihon', 'mga panultihon'] },
  { kjv: 'Ecclesiastes', bisaya: 'Ecclesiastes', aliases: ['eccl', 'ecc', 'ec', 'qoh'] },
  { kjv: 'Song of Solomon', bisaya: 'Awit sa mga Awit', aliases: ['song', 'sos', 'so', 'cant', 'awit', 'awit sa mga awit'] },
  { kjv: 'Isaiah', bisaya: 'Isaias', aliases: ['isa', 'is'] },
  { kjv: 'Jeremiah', bisaya: 'Jeremias', aliases: ['jer', 'je', 'jr'] },
  { kjv: 'Lamentations', bisaya: 'Pagbangotan', aliases: ['lam', 'la', 'pagbangotan'] },
  { kjv: 'Ezekiel', bisaya: 'Ezekiel', aliases: ['ezek', 'eze', 'ezk'] },
  { kjv: 'Daniel', bisaya: 'Daniel', aliases: ['dan', 'da', 'dn'] },
  { kjv: 'Hosea', bisaya: 'Oseas', aliases: ['hos', 'ho', 'oseas'] },
  { kjv: 'Joel', bisaya: 'Joel', aliases: ['jl', 'joe'] },
  { kjv: 'Amos', bisaya: 'Amos', aliases: ['am'] },
  { kjv: 'Obadiah', bisaya: 'Obadias', aliases: ['obad', 'ob'] },
  { kjv: 'Jonah', bisaya: 'Jonas', aliases: ['jon', 'jnh'] },
  { kjv: 'Micah', bisaya: 'Mikeas', aliases: ['mic', 'mc', 'mikeas'] },
  { kjv: 'Nahum', bisaya: 'Nahum', aliases: ['nah', 'na'] },
  { kjv: 'Habakkuk', bisaya: 'Habakuk', aliases: ['hab', 'hb'] },
  { kjv: 'Zephaniah', bisaya: 'Sofonias', aliases: ['zeph', 'zep', 'zp', 'sofonias'] },
  { kjv: 'Haggai', bisaya: 'Haggai', aliases: ['hag', 'hg'] },
  { kjv: 'Zechariah', bisaya: 'Zacarias', aliases: ['zech', 'zec', 'zc', 'zacarias'] },
  { kjv: 'Malachi', bisaya: 'Malakias', aliases: ['mal', 'ml', 'malakias'] },
  { kjv: 'Matthew', bisaya: 'Mateo', aliases: ['matt', 'mat', 'mt', 'mateo'] },
  { kjv: 'Mark', bisaya: 'Marcos', aliases: ['mk', 'mrk', 'mar', 'marcos'] },
  { kjv: 'Luke', bisaya: 'Lucas', aliases: ['lk', 'luk', 'lu', 'lucas'] },
  { kjv: 'John', bisaya: 'Juan', aliases: ['jn', 'joh', 'jhn', 'juan'] },
  { kjv: 'Acts', bisaya: 'Mga Buhat', aliases: ['act', 'ac', 'buhat', 'mga buhat'] },
  { kjv: 'Romans', bisaya: 'Mga Taga-Roma', aliases: ['rom', 'ro', 'rm', 'roma', 'mga taga-roma'] },
  { kjv: '1 Corinthians', bisaya: '1 Mga Taga-Corinto', aliases: ['1cor', '1 cor', '1co', '1 co', 'i cor', '1 corinto', '1 mga taga-corinto'] },
  { kjv: '2 Corinthians', bisaya: '2 Mga Taga-Corinto', aliases: ['2cor', '2 cor', '2co', '2 co', 'ii cor', '2 corinto', '2 mga taga-corinto'] },
  { kjv: 'Galatians', bisaya: 'Mga Taga-Galacia', aliases: ['gal', 'ga', 'galacia', 'mga taga-galacia'] },
  { kjv: 'Ephesians', bisaya: 'Mga Taga-Efeso', aliases: ['eph', 'ep', 'efeso', 'mga taga-efeso'] },
  { kjv: 'Philippians', bisaya: 'Mga Taga-Filipos', aliases: ['phil', 'php', 'pp', 'filipos', 'mga taga-filipos'] },
  { kjv: 'Colossians', bisaya: 'Mga Taga-Colosas', aliases: ['col', 'co', 'colosas', 'mga taga-colosas'] },
  { kjv: '1 Thessalonians', bisaya: '1 Mga Taga-Tesalonica', aliases: ['1thes', '1 thes', '1thess', '1 thess', '1th', '1 tesalonica'] },
  { kjv: '2 Thessalonians', bisaya: '2 Mga Taga-Tesalonica', aliases: ['2thes', '2 thes', '2thess', '2 thess', '2th', '2 tesalonica'] },
  { kjv: '1 Timothy', bisaya: '1 Timoteo', aliases: ['1tim', '1 tim', '1ti', '1 ti', '1 timoteo'] },
  { kjv: '2 Timothy', bisaya: '2 Timoteo', aliases: ['2tim', '2 tim', '2ti', '2 ti', '2 timoteo'] },
  { kjv: 'Titus', bisaya: 'Tito', aliases: ['tit', 'ti', 'tito'] },
  { kjv: 'Philemon', bisaya: 'Filemon', aliases: ['phlm', 'phm', 'pm', 'filemon'] },
  { kjv: 'Hebrews', bisaya: 'Mga Hebreohanon', aliases: ['heb', 'he', 'hebreohanon', 'mga hebreohanon'] },
  { kjv: 'James', bisaya: 'Santiago', aliases: ['jas', 'jam', 'jm', 'santiago'] },
  { kjv: '1 Peter', bisaya: '1 Pedro', aliases: ['1pet', '1 pet', '1pe', '1 pe', '1pt', '1 pedro'] },
  { kjv: '2 Peter', bisaya: '2 Pedro', aliases: ['2pet', '2 pet', '2pe', '2 pe', '2pt', '2 pedro'] },
  { kjv: '1 John', bisaya: '1 Juan', aliases: ['1jn', '1 jn', '1joh', '1 joh', '1 juan'] },
  { kjv: '2 John', bisaya: '2 Juan', aliases: ['2jn', '2 jn', '2joh', '2 joh', '2 juan'] },
  { kjv: '3 John', bisaya: '3 Juan', aliases: ['3jn', '3 jn', '3joh', '3 joh', '3 juan'] },
  { kjv: 'Jude', bisaya: 'Judas', aliases: ['jud', 'jd', 'judas'] },
  { kjv: 'Revelation', bisaya: 'Gipadayag', aliases: ['rev', 're', 'rv', 'revelations', 'gipadayag'] },
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/[-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findCanonicalBook(input: string): CanonicalBook | null {
  const q = norm(input);
  if (!q) return null;
  const qCompact = q.replace(/\s+/g, '');

  for (const b of CANONICAL_BIBLE_BOOKS) {
    if (norm(b.kjv) === q || norm(b.bisaya) === q) return b;
    if (norm(b.kjv).replace(/\s+/g, '') === qCompact || norm(b.bisaya).replace(/\s+/g, '') === qCompact) return b;
    if (b.aliases.some((a) => norm(a) === q || norm(a).replace(/\s+/g, '') === qCompact)) return b;
  }

  // Prefix fallback (e.g. "corinthians" -> wait, require startsWith on full name)
  for (const b of CANONICAL_BIBLE_BOOKS) {
    if (norm(b.kjv).startsWith(q) || norm(b.bisaya).startsWith(q)) return b;
    if (b.aliases.some((a) => norm(a).startsWith(q))) return b;
  }
  return null;
}

export function getBookNameForTranslation(book: CanonicalBook, translation: string): string {
  return translation.toLowerCase() === 'bisaya' ? book.bisaya : book.kjv;
}

function formatVersesWithMarkers(entries: ScriptureEntry[]): string {
  return entries.map((e) => `[v:${e.verse}]${e.text.trim()}`).join(' ');
}

function buildRangeString(start: number, end: number): string {
  return start === end ? String(start) : `${start}-${end}`;
}

export function lookupParallelVerses(params: {
  book: string;
  chapter: number;
  startVerse: number;
  endVerse: number;
  toTranslation: string;
}): {
  book: string;
  reference: string;
  translation: string;
  text: string;
  verses: ScriptureEntry[];
} | null {
  const canon = findCanonicalBook(params.book);
  const targetBook = canon ? getBookNameForTranslation(canon, params.toTranslation) : params.book;
  const chapterVerses = getScriptureVerses(params.toTranslation, targetBook, params.chapter);

  // Fallback: if Bisaya has seeded English book name entries (e.g. "2 Corinthians" with 1 verse), try canonical Bisaya first, then KJV name
  const resolvedVerses =
    chapterVerses.length > 0
      ? chapterVerses
      : canon
        ? getScriptureVerses(params.toTranslation, canon.kjv, params.chapter)
        : [];

  const minV = Math.min(params.startVerse, params.endVerse);
  const maxV = Math.max(params.startVerse, params.endVerse);
  const slice = resolvedVerses.filter((v) => v.verse >= minV && v.verse <= maxV);
  if (slice.length === 0) return null;

  const actualBook = slice[0].book;
  const rangeStr = buildRangeString(slice[0].verse, slice[slice.length - 1].verse);
  return {
    book: actualBook,
    reference: `${actualBook} ${params.chapter}:${rangeStr}`,
    translation: params.toTranslation,
    text: formatVersesWithMarkers(slice),
    verses: slice,
  };
}

export interface QuickScriptureResult {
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
}

/**
 * Parses natural church operator shorthand:
 *   "2 cor 9:15" | "jn 3:16" | "ps 23:1-3" | "isaiah 9:6" | "rom 8 28" | "juan 1:14"
 */
export function lookupQuickScripture(
  rawQuery: string,
  translation = 'KJV',
  bilingual = false
): QuickScriptureResult | { error: string } {
  const clean = rawQuery.trim().replace(/\s+/g, ' ');
  if (!clean) return { error: 'Enter a scripture reference (e.g. "2 cor 9:15" or "jn 3:16").' };

  // Match: <book name> <chapter>[: or space]<startVerse>[- or – <endVerse>]
  const match = clean.match(/^(.+?)\s+(\d+)(?:\s*[:.\s]\s*(\d+)(?:\s*[-–—]\s*(\d+))?)?$/);
  if (!match) {
    return { error: `Could not understand "${clean}". Try format like "2 cor 9:15" or "jn 3:16-17".` };
  }

  const bookRaw = match[1].trim();
  const chapter = Number(match[2]);
  const startVerse = match[3] ? Number(match[3]) : 1;
  const endVerse = match[4] ? Math.max(startVerse, Number(match[4])) : startVerse;

  const canon = findCanonicalBook(bookRaw);
  if (!canon) {
    return { error: `Unknown Bible book "${bookRaw}". Try e.g. "2 cor 9:15", "jn 3:16", or "ps 23:1".` };
  }

  const primaryBook = getBookNameForTranslation(canon, translation);
  let primaryEntries = getScriptureVerses(translation, primaryBook, chapter);
  if (primaryEntries.length === 0 && translation !== 'KJV') {
    primaryEntries = getScriptureVerses(translation, canon.kjv, chapter);
  }
  const primarySlice = primaryEntries.filter((v) => v.verse >= startVerse && v.verse <= endVerse);
  if (primarySlice.length === 0) {
    return { error: `${primaryBook} ${chapter}:${buildRangeString(startVerse, endVerse)} was not found in ${translation}.` };
  }

  // TV safety cap on quick-jump: cap to 4 verses max so it stays crisp and readable on TV
  const safeSlice = primarySlice.slice(0, 4);
  const actualStart = safeSlice[0].verse;
  const actualEnd = safeSlice[safeSlice.length - 1].verse;
  const verseRange = buildRangeString(actualStart, actualEnd);
  const reference = `${safeSlice[0].book} ${chapter}:${verseRange}`;

  let secondaryTranslation: string | undefined;
  let secondaryReference: string | undefined;
  let secondaryText: string | undefined;

  if (bilingual) {
    const otherTr = translation.toLowerCase() === 'bisaya' ? 'KJV' : 'Bisaya';
    const parallel = lookupParallelVerses({
      book: canon.kjv,
      chapter,
      startVerse: actualStart,
      endVerse: actualEnd,
      toTranslation: otherTr,
    });
    if (parallel) {
      secondaryTranslation = parallel.translation;
      secondaryReference = parallel.reference;
      secondaryText = parallel.text;
    }
  }

  return {
    book: safeSlice[0].book,
    chapter,
    startVerse: actualStart,
    endVerse: actualEnd,
    verseRange,
    reference,
    translation,
    text: formatVersesWithMarkers(safeSlice),
    bilingual: Boolean(bilingual && secondaryText),
    secondaryTranslation,
    secondaryReference,
    secondaryText,
  };
}
