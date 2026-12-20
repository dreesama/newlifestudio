import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import type { PptxElement, PptxSlideData } from '../shared/types.js';
import { PRESENTATIONS_DIR } from './db.js';

interface GroupTransform {
  scaleX: number;
  scaleY: number;
  offsetX: number;
  offsetY: number;
}

const IDENTITY_TRANSFORM: GroupTransform = {
  scaleX: 1,
  scaleY: 1,
  offsetX: 0,
  offsetY: 0,
};

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function getAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}="([^"]*)"`, 'i');
  const m = tag.match(re);
  return m ? decodeXmlEntities(m[1]) : null;
}

function parseRelsMap(relsXml: string): Map<string, string> {
  const map = new Map<string, string>();
  const re = /<Relationship\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(relsXml)) !== null) {
    const id = getAttr(m[0], 'Id');
    const target = getAttr(m[0], 'Target');
    if (id && target) map.set(id, target);
  }
  return map;
}

function resolvePptPath(baseDir: string, relTarget: string): string {
  if (relTarget.startsWith('/')) return relTarget.replace(/^\/+/, '');
  const joined = path.posix.normalize(path.posix.join(baseDir, relTarget));
  return joined.replace(/^\/+/, '');
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(3))})`;
}

function extractColorFromChunk(xml: string, fallback: string): string {
  let hex = '';
  const srgb = xml.match(/<a:srgbClr\b[^>]*\bval="([0-9A-Fa-f]{6})"/);
  if (srgb) {
    hex = `#${srgb[1].toUpperCase()}`;
  } else {
    const scheme = xml.match(/<a:schemeClr\b[^>]*\bval="([^"]+)"/);
    if (scheme) {
      const v = scheme[1].toLowerCase();
      if (v === 'dk1' || v === 'tx1' || v === 'bg2') hex = '#18181B';
      else if (v === 'lt1' || v === 'bg1' || v === 'tx2') hex = '#FFFFFF';
      else if (v === 'accent1') hex = '#CFAF78';
      else if (v === 'accent2') hex = '#60BC67';
    }
  }
  if (!hex) return fallback;

  const alphaMatch = xml.match(/<a:alpha\b[^>]*\bval="(\d+)"/);
  if (alphaMatch) {
    const a = Math.max(0, Math.min(1, Number(alphaMatch[1]) / 100000));
    if (a < 0.995) return hexToRgba(hex, a);
  }
  return hex;
}

function extractGradientCss(gradFillXml: string): string | null {
  const stops: Array<{ pos: number; color: string }> = [];
  const gsRe = /<a:gs\b[^>]*\bpos="(\d+)"[^>]*>([\s\S]*?)<\/a:gs>/g;
  let m: RegExpExecArray | null;
  while ((m = gsRe.exec(gradFillXml)) !== null) {
    const pos = Math.max(0, Math.min(100, Number(m[1]) / 1000));
    const color = extractColorFromChunk(m[2], '');
    if (color) stops.push({ pos, color });
  }
  if (stops.length < 2) return null;
  stops.sort((a, b) => a.pos - b.pos);
  const linMatch = gradFillXml.match(/<a:lin\b[^>]*\bang="(\d+)"/);
  const deg = linMatch ? Math.round((Number(linMatch[1]) / 60000 + 90) % 360) : 180;
  return `linear-gradient(${deg}deg, ${stops.map((s) => `${s.color} ${s.pos.toFixed(1)}%`).join(', ')})`;
}

/**
 * Extracts raw `<a:xfrm>` from a shape or group's OWN properties block (NOT children's xfrms).
 */
function extractDirectXfrm(xml: string): {
  x: number;
  y: number;
  cx: number;
  cy: number;
  chX: number;
  chY: number;
  chCx: number;
  chCy: number;
  rotDeg: number;
} | null {
  const xfrmMatch = xml.match(/<a:xfrm\b[^>]*>[\s\S]*?<\/a:xfrm>/);
  if (!xfrmMatch) return null;
  const xfrmXml = xfrmMatch[0];
  const offMatch = xfrmXml.match(/<a:off\b[^>]*>/);
  const extMatch = xfrmXml.match(/<a:ext\b[^>]*>/);
  if (!offMatch || !extMatch) return null;

  const chOffMatch = xfrmXml.match(/<a:chOff\b[^>]*>/);
  const chExtMatch = xfrmXml.match(/<a:chExt\b[^>]*>/);
  const rotRaw = Number(getAttr(xfrmXml, 'rot') || 0);
  const rotDeg = Number.isFinite(rotRaw) ? Number((rotRaw / 60000).toFixed(2)) : 0;

  return {
    x: Number(getAttr(offMatch[0], 'x') || 0),
    y: Number(getAttr(offMatch[0], 'y') || 0),
    cx: Number(getAttr(extMatch[0], 'cx') || 0),
    cy: Number(getAttr(extMatch[0], 'cy') || 0),
    chX: chOffMatch ? Number(getAttr(chOffMatch[0], 'x') || 0) : 0,
    chY: chOffMatch ? Number(getAttr(chOffMatch[0], 'y') || 0) : 0,
    chCx: chExtMatch ? Number(getAttr(chExtMatch[0], 'cx') || 0) : 0,
    chCy: chExtMatch ? Number(getAttr(chExtMatch[0], 'cy') || 0) : 0,
    rotDeg,
  };
}

function mapBoxWithTransform(
  raw: { x: number; y: number; cx: number; cy: number; rotDeg: number },
  parentTf: GroupTransform,
  slideW: number,
  slideH: number
): { x: number; y: number; w: number; h: number; rotation: number } | null {
  if (raw.cx <= 0 || raw.cy <= 0) return null;
  const absX = parentTf.offsetX + raw.x * parentTf.scaleX;
  const absY = parentTf.offsetY + raw.y * parentTf.scaleY;
  const absW = raw.cx * parentTf.scaleX;
  const absH = raw.cy * parentTf.scaleY;

  return {
    x: Number(((absX / slideW) * 100).toFixed(2)),
    y: Number(((absY / slideH) * 100).toFixed(2)),
    w: Number(((absW / slideW) * 100).toFixed(2)),
    h: Number(((absH / slideH) * 100).toFixed(2)),
    rotation: raw.rotDeg,
  };
}

function composeGroupTransform(
  parentTf: GroupTransform,
  grpPrXml: string
): GroupTransform {
  const xfrm = extractDirectXfrm(grpPrXml);
  if (!xfrm || xfrm.cx <= 0 || xfrm.cy <= 0 || xfrm.chCx <= 0 || xfrm.chCy <= 0) {
    return parentTf;
  }
  const localScaleX = xfrm.cx / xfrm.chCx;
  const localScaleY = xfrm.cy / xfrm.chCy;
  const localOffsetX = xfrm.x - xfrm.chX * localScaleX;
  const localOffsetY = xfrm.y - xfrm.chY * localScaleY;

  return {
    scaleX: parentTf.scaleX * localScaleX,
    scaleY: parentTf.scaleY * localScaleY,
    offsetX: parentTf.offsetX + localOffsetX * parentTf.scaleX,
    offsetY: parentTf.offsetY + localOffsetY * parentTf.scaleY,
  };
}

/**
 * Extracts direct top-level child blocks (`p:grpSp`, `p:pic`, `p:sp`) inside a container XML
 * in exact OpenXML Z-order so Canva's grouped backgrounds, photos, shapes, and text stay layered accurately.
 */
function extractDirectContainerChildren(
  containerInnerXml: string
): Array<{ tag: 'p:grpSp' | 'p:pic' | 'p:sp'; xml: string }> {
  const results: Array<{ tag: 'p:grpSp' | 'p:pic' | 'p:sp'; xml: string }> = [];
  const tokenRe = /<(\/?)(p:grpSp|p:sp|p:pic)(?=[\s/>])[^>]*?(\/?)>/g;
  let depth = 0;
  let currentTag: 'p:grpSp' | 'p:pic' | 'p:sp' | null = null;
  let startIdx = -1;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(containerInnerXml)) !== null) {
    const isClose = m[1] === '/';
    const tag = m[2] as 'p:grpSp' | 'p:pic' | 'p:sp';
    const isSelfClose = m[3] === '/';

    if (!isClose && !isSelfClose) {
      if (depth === 0) {
        currentTag = tag;
        startIdx = m.index;
      }
      depth++;
    } else if (isClose) {
      depth = Math.max(0, depth - 1);
      if (depth === 0 && currentTag === tag && startIdx >= 0) {
        results.push({ tag: currentTag, xml: containerInnerXml.slice(startIdx, tokenRe.lastIndex) });
        currentTag = null;
        startIdx = -1;
      }
    }
  }
  return results;
}

function normalizeFontFamily(rawTypeface: string): { family: string; impliesBold: boolean; impliesItalic: boolean } {
  const clean = rawTypeface.trim();
  const low = clean.toLowerCase();
  const impliesBold = /\b(bold|black|extrabold|semibold|heavy)\b/i.test(low);
  const impliesItalic = /\b(italic|oblique)\b/i.test(low);
  const baseName = clean
    .replace(/\s+(Bold|Regular|Medium|SemiBold|ExtraBold|Light|Thin|Black|Italic|Oblique)+$/i, '')
    .trim();

  if (!baseName || baseName.startsWith('+')) {
    return { family: 'Arial, Helvetica, sans-serif', impliesBold, impliesItalic };
  }
  if (/^arial$/i.test(baseName)) {
    return { family: 'Arial, Helvetica, sans-serif', impliesBold, impliesItalic };
  }
  if (/^montserrat$/i.test(baseName)) {
    return { family: '"Montserrat", Arial, sans-serif', impliesBold, impliesItalic };
  }
  if (/^inter$/i.test(baseName)) {
    return { family: '"Inter", Arial, sans-serif', impliesBold, impliesItalic };
  }
  if (/^playfair/i.test(baseName)) {
    return { family: '"Playfair Display", Georgia, serif', impliesBold, impliesItalic };
  }
  if (/^cormorant/i.test(baseName)) {
    return { family: '"Cormorant Garamond", Georgia, serif', impliesBold, impliesItalic };
  }
  if (/^georgia$/i.test(baseName) || /^times/i.test(baseName)) {
    return { family: `"${baseName}", Georgia, serif`, impliesBold, impliesItalic };
  }
  return { family: `"${baseName}", Arial, sans-serif`, impliesBold, impliesItalic };
}

function parseParagraphs(txBodyXml: string, slideWidthEmu: number): {
  text: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  color: string;
  align: 'left' | 'center' | 'right';
  valign: 'top' | 'middle' | 'bottom';
} {
  const paragraphs: string[] = [];
  let maxSz = 0;
  let isBold = false;
  let isItalic = false;
  let detectedColor = '';
  let detectedTypeface = '';
  let detectedLineSpcPts = 0;
  let detectedLineSpcPct = 0;
  let align: 'left' | 'center' | 'right' = 'left';
  let valign: 'top' | 'middle' | 'bottom' = 'top';

  const bodyPrMatch = txBodyXml.match(/<a:bodyPr\b[^>]*>/);
  if (bodyPrMatch) {
    const anchor = getAttr(bodyPrMatch[0], 'anchor');
    if (anchor === 'ctr') valign = 'middle';
    else if (anchor === 'b') valign = 'bottom';
    else valign = 'top';
  }

  // Convert PowerPoint 1/100 pt to exact px on our 1920px broadcast stage
  const slideWidthPt = (slideWidthEmu / 914400) * 72; // 1440pt for Canva 16:9, 960pt for PowerPoint 16:9
  const ptTo1920Px = 1920 / Math.max(480, slideWidthPt);

  const pRe = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g;
  let pm: RegExpExecArray | null;
  while ((pm = pRe.exec(txBodyXml)) !== null) {
    const pXml = pm[1];
    const pPrMatch = pXml.match(/<a:pPr\b[^>]*>([\s\S]*?)<\/a:pPr>|<a:pPr\b[^>]*\/>/);
    if (pPrMatch) {
      if (paragraphs.length === 0) {
        const algn = getAttr(pPrMatch[0], 'algn');
        if (algn === 'ctr') align = 'center';
        else if (algn === 'r') align = 'right';
      }
      if (!detectedLineSpcPts && !detectedLineSpcPct) {
        const spcPts = pPrMatch[0].match(/<a:spcPts\b[^>]*\bval="(\d+)"/);
        if (spcPts) detectedLineSpcPts = Number(spcPts[1]) / 100;
        const spcPct = pPrMatch[0].match(/<a:spcPct\b[^>]*\bval="(\d+)"/);
        if (spcPct) detectedLineSpcPct = Number(spcPct[1]) / 100000;
      }
    }

    const runs: string[] = [];
    const rRe = /<a:r\b[^>]*>([\s\S]*?)<\/a:r>|<a:br\b[^>]*\/>/g;
    let rm: RegExpExecArray | null;
    while ((rm = rRe.exec(pXml)) !== null) {
      if (rm[0].startsWith('<a:br')) {
        runs.push('\n');
        continue;
      }
      const rXml = rm[1];
      const rPrMatch = rXml.match(/<a:rPr\b[^>]*>([\s\S]*?)<\/a:rPr>|<a:rPr\b[^>]*\/>/);
      if (rPrMatch) {
        const openTag = rPrMatch[0];
        const szAttr = getAttr(openTag, 'sz');
        if (szAttr) {
          const szVal = Number(szAttr) / 100;
          if (szVal > maxSz) maxSz = szVal;
        }
        const bAttr = getAttr(openTag, 'b');
        if (bAttr === '1' || bAttr === 'true') isBold = true;
        const iAttr = getAttr(openTag, 'i');
        if (iAttr === '1' || iAttr === 'true') isItalic = true;

        if (!detectedTypeface) {
          const latin = openTag.match(/<a:latin\b[^>]*\btypeface="([^"]+)"/);
          if (latin) detectedTypeface = decodeXmlEntities(latin[1]);
        }
        if (!detectedColor) {
          const solidFill = openTag.match(/<a:solidFill>[\s\S]*?<\/a:solidFill>/);
          if (solidFill) {
            detectedColor = extractColorFromChunk(solidFill[0], '');
          }
        }
      }
      const tMatch = rXml.match(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/);
      if (tMatch) {
        runs.push(decodeXmlEntities(tMatch[1]));
      }
    }
    paragraphs.push(runs.join(''));
  }

  const text = paragraphs.join('\n').trim();
  const basePt = maxSz > 0 ? maxSz : 28;
  const fontSize = Math.max(18, Math.min(180, Math.round(basePt * ptTo1920Px)));

  let lineHeight = 1.15;
  if (detectedLineSpcPts > 0 && basePt > 0) {
    lineHeight = Math.max(0.95, Math.min(2.0, Number((detectedLineSpcPts / basePt).toFixed(2))));
  } else if (detectedLineSpcPct > 0) {
    lineHeight = Math.max(0.95, Math.min(2.0, Number(detectedLineSpcPct.toFixed(2))));
  }

  const fontInfo = normalizeFontFamily(detectedTypeface);
  if (fontInfo.impliesBold) isBold = true;
  if (fontInfo.impliesItalic) isItalic = true;

  return {
    text,
    fontFamily: fontInfo.family,
    fontSize,
    lineHeight,
    fontWeight: isBold ? 'bold' : 'normal',
    fontStyle: isItalic ? 'italic' : 'normal',
    color: detectedColor || '#FFFFFF',
    align,
    valign,
  };
}

function extractBackgroundFromXml(
  xml: string,
  relsMap: Map<string, string>,
  baseDir: string,
  extractedMediaUrls: Map<string, string>
): { backgroundColor: string | null; backgroundImageUrl: string | null } {
  const bgMatch = xml.match(/<p:bg\b[^>]*>([\s\S]*?)<\/p:bg>/);
  if (!bgMatch) return { backgroundColor: null, backgroundImageUrl: null };
  const bgXml = bgMatch[1];

  const blip = bgXml.match(/<a:blip\b[^>]*r:embed="([^"]+)"/);
  if (blip && relsMap.has(blip[1])) {
    const mediaKey = resolvePptPath(baseDir, relsMap.get(blip[1])!).toLowerCase();
    const url = extractedMediaUrls.get(mediaKey) || null;
    if (url) return { backgroundColor: null, backgroundImageUrl: url };
  }

  const grad = bgXml.match(/<a:gradFill\b[^>]*>[\s\S]*?<\/a:gradFill>/);
  if (grad) {
    const cssGrad = extractGradientCss(grad[0]);
    if (cssGrad) return { backgroundColor: cssGrad, backgroundImageUrl: null };
  }

  const solid = bgXml.match(/<a:solidFill>[\s\S]*?<\/a:solidFill>/);
  if (solid) {
    const c = extractColorFromChunk(solid[0], '');
    if (c) return { backgroundColor: c, backgroundImageUrl: null };
  }

  return { backgroundColor: null, backgroundImageUrl: null };
}

export async function parsePptxFile(
  pptxFilePath: string,
  assetFolderName: string
): Promise<{ slides: PptxSlideData[]; slideCount: number }> {
  const buf = fs.readFileSync(pptxFilePath);
  const zip = await JSZip.loadAsync(buf);

  const mediaOutDir = path.join(PRESENTATIONS_DIR, assetFolderName, 'media');
  fs.mkdirSync(mediaOutDir, { recursive: true });

  // 1. Extract all embedded images from ppt/media/*
  const extractedMediaUrls = new Map<string, string>();
  for (const [entryPath, zipEntry] of Object.entries(zip.files)) {
    if (zipEntry.dir) continue;
    if (!entryPath.toLowerCase().startsWith('ppt/media/')) continue;
    const ext = path.extname(entryPath).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) continue;
    const safeName = path.basename(entryPath).replace(/[^a-zA-Z0-9._-]/g, '_');
    const outPath = path.join(mediaOutDir, safeName);
    const data = await zipEntry.async('nodebuffer');
    fs.writeFileSync(outPath, data);
    extractedMediaUrls.set(
      entryPath.toLowerCase(),
      `/media/presentations/${assetFolderName}/media/${safeName}`
    );
  }

  // 2. Read presentation.xml for exact slide size & ordered slide list
  let slideW = 12192000;
  let slideH = 6858000;
  const orderedSlidePaths: string[] = [];

  const presXmlFile = zip.file('ppt/presentation.xml');
  const presRelsFile = zip.file('ppt/_rels/presentation.xml.rels');
  if (presXmlFile) {
    const presXml = await presXmlFile.async('string');
    const szMatch = presXml.match(/<p:sldSz\b[^>]*>/);
    if (szMatch) {
      const cx = Number(getAttr(szMatch[0], 'cx') || 0);
      const cy = Number(getAttr(szMatch[0], 'cy') || 0);
      if (cx > 0 && cy > 0) {
        slideW = cx;
        slideH = cy;
      }
    }
    if (presRelsFile) {
      const presRels = parseRelsMap(await presRelsFile.async('string'));
      const sldIdRe = /<p:sldId\b[^>]*>/g;
      let sm: RegExpExecArray | null;
      while ((sm = sldIdRe.exec(presXml)) !== null) {
        const rId = getAttr(sm[0], 'r:id');
        if (rId && presRels.has(rId)) {
          orderedSlidePaths.push(resolvePptPath('ppt', presRels.get(rId)!));
        }
      }
    }
  }

  if (orderedSlidePaths.length === 0) {
    Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)/i)?.[1] || 0);
        const nb = Number(b.match(/slide(\d+)/i)?.[1] || 0);
        return na - nb;
      })
      .forEach((p) => orderedSlidePaths.push(p));
  }

  const slides: PptxSlideData[] = [];

  for (let i = 0; i < orderedSlidePaths.length; i++) {
    const slidePath = orderedSlidePaths[i];
    const slideFile = zip.file(slidePath);
    if (!slideFile) continue;
    const slideXml = await slideFile.async('string');

    const slideDir = path.posix.dirname(slidePath);
    const relsPath = path.posix.join(slideDir, '_rels', `${path.posix.basename(slidePath)}.rels`);
    const relsFile = zip.file(relsPath);
    const relsMap = relsFile ? parseRelsMap(await relsFile.async('string')) : new Map<string, string>();

    let backgroundColor = '#111114';
    let backgroundImageUrl: string | null = null;

    // Parse slide-level <p:bg>
    const slideBg = extractBackgroundFromXml(slideXml, relsMap, slideDir, extractedMediaUrls);
    if (slideBg.backgroundImageUrl) backgroundImageUrl = slideBg.backgroundImageUrl;
    if (slideBg.backgroundColor) backgroundColor = slideBg.backgroundColor;

    // Fallback to slideLayout -> slideMaster <p:bg> if slide itself has no explicit <p:bg>
    if (!backgroundImageUrl && !slideBg.backgroundColor) {
      for (const relTarget of relsMap.values()) {
        if (!relTarget.toLowerCase().includes('slidelayout')) continue;
        const layoutPath = resolvePptPath(slideDir, relTarget);
        const layoutFile = zip.file(layoutPath);
        if (!layoutFile) continue;
        const layoutXml = await layoutFile.async('string');
        const layoutDir = path.posix.dirname(layoutPath);
        const layoutRelsPath = path.posix.join(layoutDir, '_rels', `${path.posix.basename(layoutPath)}.rels`);
        const layoutRelsFile = zip.file(layoutRelsPath);
        const layoutRels = layoutRelsFile
          ? parseRelsMap(await layoutRelsFile.async('string'))
          : new Map<string, string>();

        const layBg = extractBackgroundFromXml(layoutXml, layoutRels, layoutDir, extractedMediaUrls);
        if (layBg.backgroundImageUrl) backgroundImageUrl = layBg.backgroundImageUrl;
        if (layBg.backgroundColor) backgroundColor = layBg.backgroundColor;

        if (!backgroundImageUrl && !layBg.backgroundColor) {
          for (const mTarget of layoutRels.values()) {
            if (!mTarget.toLowerCase().includes('slidemaster')) continue;
            const masterPath = resolvePptPath(layoutDir, mTarget);
            const masterFile = zip.file(masterPath);
            if (!masterFile) continue;
            const masterXml = await masterFile.async('string');
            const masterDir = path.posix.dirname(masterPath);
            const masterRelsPath = path.posix.join(
              masterDir,
              '_rels',
              `${path.posix.basename(masterPath)}.rels`
            );
            const masterRelsFile = zip.file(masterRelsPath);
            const masterRels = masterRelsFile
              ? parseRelsMap(await masterRelsFile.async('string'))
              : new Map<string, string>();
            const masBg = extractBackgroundFromXml(masterXml, masterRels, masterDir, extractedMediaUrls);
            if (masBg.backgroundImageUrl) backgroundImageUrl = masBg.backgroundImageUrl;
            if (masBg.backgroundColor) backgroundColor = masBg.backgroundColor;
          }
        }
        break;
      }
    }

    const elements: PptxElement[] = [];
    let elCounter = 0;

    // Recursive shape/group/picture walker preserving Canva's exact Z-order and group coordinate transforms!
    const walkContainer = (innerXml: string, parentTf: GroupTransform) => {
      const children = extractDirectContainerChildren(innerXml);
      for (const child of children) {
        if (child.tag === 'p:grpSp') {
          const openEnd = child.xml.indexOf('>') + 1;
          const closeStart = child.xml.lastIndexOf('</p:grpSp>');
          const grpInner = child.xml.slice(openEnd, closeStart);
          const grpPrMatch = grpInner.match(/<p:grpSpPr\b[^>]*>[\s\S]*?<\/p:grpSpPr>/);
          const nextTf = grpPrMatch ? composeGroupTransform(parentTf, grpPrMatch[0]) : parentTf;
          walkContainer(grpInner, nextTf);
          continue;
        }

        if (child.tag === 'p:pic') {
          const spPrMatch = child.xml.match(/<p:spPr\b[^>]*>[\s\S]*?<\/p:spPr>/);
          const rawXfrm = extractDirectXfrm(spPrMatch ? spPrMatch[0] : child.xml);
          const box = rawXfrm ? mapBoxWithTransform(rawXfrm, parentTf, slideW, slideH) : null;
          const blip = child.xml.match(/<a:blip\b[^>]*r:embed="([^"]+)"/);
          if (box && blip && relsMap.has(blip[1])) {
            const mediaKey = resolvePptPath(slideDir, relsMap.get(blip[1])!).toLowerCase();
            const imageUrl = extractedMediaUrls.get(mediaKey);
            if (imageUrl) {
              const isFullBleedBg =
                !backgroundImageUrl &&
                elements.length === 0 &&
                box.w >= 92 &&
                box.h >= 92 &&
                box.x <= 4 &&
                box.y <= 4;
              if (isFullBleedBg) {
                backgroundImageUrl = imageUrl;
              } else {
                elements.push({
                  id: `s${i + 1}-img-${elCounter++}`,
                  type: 'image',
                  x: box.x,
                  y: box.y,
                  w: box.w,
                  h: box.h,
                  rotation: box.rotation || undefined,
                  imageUrl,
                  objectFit: box.w >= 90 && box.h >= 90 ? 'cover' : 'contain',
                });
              }
            }
          }
          continue;
        }

        if (child.tag === 'p:sp') {
          const spPrMatch = child.xml.match(/<p:spPr\b[^>]*>([\s\S]*?)<\/p:spPr>/);
          const spPrXml = spPrMatch ? spPrMatch[1] : '';
          const rawXfrm = extractDirectXfrm(spPrXml);
          const mappedBox = rawXfrm ? mapBoxWithTransform(rawXfrm, parentTf, slideW, slideH) : null;

          // CRITICAL FOR CANVA: Canva exports background photos & image shapes as `<p:sp>` with `<a:blipFill>`!
          const blipFillMatch = spPrXml.match(/<a:blipFill\b[^>]*>([\s\S]*?)<\/a:blipFill>/);
          if (blipFillMatch) {
            const blip = blipFillMatch[1].match(/<a:blip\b[^>]*r:embed="([^"]+)"/);
            if (mappedBox && blip && relsMap.has(blip[1])) {
              const mediaKey = resolvePptPath(slideDir, relsMap.get(blip[1])!).toLowerCase();
              const imageUrl = extractedMediaUrls.get(mediaKey);
              if (imageUrl) {
                const isFullBleedBg =
                  !backgroundImageUrl &&
                  elements.length === 0 &&
                  mappedBox.w >= 92 &&
                  mappedBox.h >= 92 &&
                  mappedBox.x <= 4 &&
                  mappedBox.y <= 4;
                if (isFullBleedBg) {
                  backgroundImageUrl = imageUrl;
                } else {
                  elements.push({
                    id: `s${i + 1}-img-${elCounter++}`,
                    type: 'image',
                    x: mappedBox.x,
                    y: mappedBox.y,
                    w: mappedBox.w,
                    h: mappedBox.h,
                    rotation: mappedBox.rotation || undefined,
                    imageUrl,
                    objectFit: 'cover',
                  });
                }
              }
            }
          }

          // Shape fill (solid or gradient)
          let shapeBg = '';
          const gradMatch = spPrXml.match(/<a:gradFill\b[^>]*>[\s\S]*?<\/a:gradFill>/);
          if (gradMatch) {
            shapeBg = extractGradientCss(gradMatch[0]) || '';
          } else {
            const solidMatch = spPrXml.match(/<a:solidFill>[\s\S]*?<\/a:solidFill>/);
            if (solidMatch) {
              shapeBg = extractColorFromChunk(solidMatch[0], '');
            }
          }
          const isRoundRect = /prst="roundRect"/i.test(spPrXml);
          const isEllipse = /prst="ellipse"/i.test(spPrXml);

          const txBodyMatch = child.xml.match(/<p:txBody\b[^>]*>([\s\S]*?)<\/p:txBody>/);
          if (txBodyMatch) {
            const parsed = parseParagraphs(txBodyMatch[1], slideW);
            if (parsed.text) {
              const box = mappedBox || {
                x: 8,
                y: elements.length === 0 ? 18 : 42,
                w: 84,
                h: 26,
                rotation: 0,
              };
              elements.push({
                id: `s${i + 1}-txt-${elCounter++}`,
                type: 'text',
                x: box.x,
                y: box.y,
                w: box.w,
                h: box.h,
                rotation: box.rotation || undefined,
                text: parsed.text,
                fontFamily: parsed.fontFamily,
                fontSize: parsed.fontSize,
                lineHeight: parsed.lineHeight,
                fontWeight: parsed.fontWeight,
                fontStyle: parsed.fontStyle,
                color: parsed.color || '#FFFFFF',
                align: parsed.align,
                valign: parsed.valign,
                backgroundColor: shapeBg || undefined,
                borderRadius: isEllipse ? 9999 : isRoundRect ? 18 : undefined,
              });
              continue;
            }
          }

          // Pure decorative shape (overlay scrim, divider line, card box)
          if (!blipFillMatch && shapeBg && mappedBox && mappedBox.w >= 0.3 && mappedBox.h >= 0.2) {
            elements.push({
              id: `s${i + 1}-shp-${elCounter++}`,
              type: 'shape',
              x: mappedBox.x,
              y: mappedBox.y,
              w: mappedBox.w,
              h: mappedBox.h,
              rotation: mappedBox.rotation || undefined,
              backgroundColor: shapeBg,
              borderRadius: isEllipse ? 9999 : isRoundRect ? 18 : 0,
            });
          }
        }
      }
    };

    const spTreeMatch = slideXml.match(/<p:spTree\b[^>]*>([\s\S]*?)<\/p:spTree>/);
    if (spTreeMatch) {
      walkContainer(spTreeMatch[1], IDENTITY_TRANSFORM);
    }

    slides.push({
      pageNumber: i + 1,
      backgroundColor,
      backgroundImageUrl,
      elements,
    });
  }

  if (slides.length === 0) {
    throw new Error('No readable slides were found inside this .pptx file.');
  }

  return { slides, slideCount: slides.length };
}
