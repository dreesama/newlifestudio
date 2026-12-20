import type { GraphicType } from '../../shared/types';

export type GraphicLayoutStyle =
  | 'editorial-left'
  | 'split-feature'
  | 'bold-impact'
  | 'cinema-center'
  | 'lower-banner';

export type GraphicFontChoice = 'montserrat' | 'display' | 'serif' | 'inter';

export interface GraphicDesignConfig {
  layout: GraphicLayoutStyle;
  font: GraphicFontChoice;
  bgColor: string;
  textColor: string;
  accentColor: string;
  titleSize: number; // reference px on 1920x1080 canvas (72..160)
  bodySize: number; // reference px on 1920x1080 canvas (30..60)
  scrimOpacity: number; // 0..95 %
  bgBlur: number; // 0..24 px
  uppercaseTitle: boolean;
  showLogo: boolean;
  showAccentRule: boolean;
}

export interface GraphicLookPreset {
  id: string;
  name: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
  scrimOpacity: number;
}

export const GRAPHIC_LOOK_PRESETS: GraphicLookPreset[] = [
  {
    id: 'warm-obsidian',
    name: 'Warm Obsidian',
    bgColor: '#11100E',
    textColor: '#F7F4EE',
    accentColor: '#D4B074',
    scrimOpacity: 62,
  },
  {
    id: 'ivory-editorial',
    name: 'Ivory Editorial',
    bgColor: '#F3EFE7',
    textColor: '#161514',
    accentColor: '#8B683B',
    scrimOpacity: 25,
  },
  {
    id: 'midnight-broadcast',
    name: 'Midnight Broadcast',
    bgColor: '#0C1118',
    textColor: '#F8FAFC',
    accentColor: '#38BDF8',
    scrimOpacity: 64,
  },
  {
    id: 'sanctuary-sage',
    name: 'Sanctuary Slate',
    bgColor: '#101614',
    textColor: '#F3F6F4',
    accentColor: '#5BA984',
    scrimOpacity: 62,
  },
  {
    id: 'crimson-stage',
    name: 'Crimson Stage',
    bgColor: '#140C0E',
    textColor: '#FAF5F5',
    accentColor: '#E11D48',
    scrimOpacity: 66,
  },
  {
    id: 'pure-monochrome',
    name: 'Monochrome Studio',
    bgColor: '#0B0B0D',
    textColor: '#FFFFFF',
    accentColor: '#E4E4E7',
    scrimOpacity: 65,
  },
];

export const GRAPHIC_LAYOUT_OPTIONS: Array<{
  id: GraphicLayoutStyle;
  label: string;
  desc: string;
}> = [
  { id: 'editorial-left', label: 'Editorial Left', desc: 'Asymmetric left-anchored broadcast typography' },
  { id: 'split-feature', label: 'Studio Split', desc: '58% crisp matte panel + 42% full-bleed photo' },
  { id: 'bold-impact', label: 'Stage Impact', desc: 'High-contrast monumental LED wall typography' },
  { id: 'cinema-center', label: 'Cinema Center', desc: 'Unboxed full-frame centered editorial title' },
  { id: 'lower-banner', label: 'Lower Band', desc: 'Transparent top 65% over live camera feed' },
];

export const GRAPHIC_FONT_OPTIONS: Array<{
  id: GraphicFontChoice;
  label: string;
  cssFamily: string;
}> = [
  { id: 'montserrat', label: 'Montserrat (Broadcast Sans)', cssFamily: '"Montserrat", "Inter", sans-serif' },
  { id: 'display', label: 'Archivo Black (Stage Impact)', cssFamily: '"Archivo Black", "Montserrat", sans-serif' },
  { id: 'serif', label: 'Cormorant (Editorial Serif)', cssFamily: '"Cormorant Garamond", "Playfair Display", Georgia, serif' },
  { id: 'inter', label: 'Inter (Clean Swiss)', cssFamily: '"Inter", system-ui, sans-serif' },
];

export function getDefaultLayoutForType(type: GraphicType, hasBackground: boolean): GraphicLayoutStyle {
  switch (type) {
    case 'announcement':
    case 'message':
      return hasBackground ? 'split-feature' : 'editorial-left';
    case 'offering':
      return 'bold-impact';
    case 'sermon-title':
    case 'award-recognition':
    case 'closing':
      return 'cinema-center';
    case 'welcome':
    case 'opening':
    default:
      return 'editorial-left';
  }
}

export function getDefaultFontForType(type: GraphicType): GraphicFontChoice {
  switch (type) {
    case 'sermon-title':
    case 'award-recognition':
    case 'closing':
      return 'serif';
    case 'offering':
      return 'display';
    default:
      return 'montserrat';
  }
}

export function extractGraphicDesign(
  fields: Record<string, string>,
  type: GraphicType,
  hasBackground: boolean,
  fallbackAccent = '#D4B074'
): GraphicDesignConfig {
  const validLayouts: GraphicLayoutStyle[] = [
    'editorial-left',
    'split-feature',
    'bold-impact',
    'cinema-center',
    'lower-banner',
  ];
  const validFonts: GraphicFontChoice[] = ['montserrat', 'display', 'serif', 'inter'];

  const layout = validLayouts.includes(fields._layout as GraphicLayoutStyle)
    ? (fields._layout as GraphicLayoutStyle)
    : getDefaultLayoutForType(type, hasBackground);

  const font = validFonts.includes(fields._font as GraphicFontChoice)
    ? (fields._font as GraphicFontChoice)
    : getDefaultFontForType(type);

  const titleSize = Number(fields._titleSize);
  const bodySize = Number(fields._bodySize);
  const scrimOpacity = Number(fields._scrimOpacity);
  const bgBlur = Number(fields._bgBlur);

  return {
    layout,
    font,
    bgColor: /^#[0-9a-fA-F]{6}$/.test(fields._bgColor || '') ? fields._bgColor : '#11100E',
    textColor: /^#[0-9a-fA-F]{6}$/.test(fields._textColor || '') ? fields._textColor : '#F7F4EE',
    accentColor: /^#[0-9a-fA-F]{6}$/.test(fields._accentColor || '') ? fields._accentColor : fallbackAccent,
    titleSize: Number.isFinite(titleSize) && titleSize >= 60 && titleSize <= 170 ? titleSize : 112,
    bodySize: Number.isFinite(bodySize) && bodySize >= 26 && bodySize <= 64 ? bodySize : 40,
    scrimOpacity: Number.isFinite(scrimOpacity) && scrimOpacity >= 0 && scrimOpacity <= 95 ? scrimOpacity : 62,
    bgBlur: Number.isFinite(bgBlur) && bgBlur >= 0 && bgBlur <= 24 ? bgBlur : 0,
    uppercaseTitle: fields._uppercaseTitle === '1' || (fields._uppercaseTitle === undefined && layout === 'bold-impact'),
    showLogo: fields._showLogo === '1',
    showAccentRule: fields._showAccentRule !== '0',
  };
}

export function applyGraphicDesignPatch(
  fields: Record<string, string>,
  patch: Partial<GraphicDesignConfig>
): Record<string, string> {
  const next = { ...fields };
  if (patch.layout !== undefined) next._layout = patch.layout;
  if (patch.font !== undefined) next._font = patch.font;
  if (patch.bgColor !== undefined) next._bgColor = patch.bgColor;
  if (patch.textColor !== undefined) next._textColor = patch.textColor;
  if (patch.accentColor !== undefined) next._accentColor = patch.accentColor;
  if (patch.titleSize !== undefined) next._titleSize = String(Math.round(patch.titleSize));
  if (patch.bodySize !== undefined) next._bodySize = String(Math.round(patch.bodySize));
  if (patch.scrimOpacity !== undefined) next._scrimOpacity = String(Math.round(patch.scrimOpacity));
  if (patch.bgBlur !== undefined) next._bgBlur = String(Math.round(patch.bgBlur));
  if (patch.uppercaseTitle !== undefined) next._uppercaseTitle = patch.uppercaseTitle ? '1' : '0';
  if (patch.showLogo !== undefined) next._showLogo = patch.showLogo ? '1' : '0';
  if (patch.showAccentRule !== undefined) next._showAccentRule = patch.showAccentRule ? '1' : '0';
  return next;
}

export function getFontCssFamily(font: GraphicFontChoice): string {
  return GRAPHIC_FONT_OPTIONS.find((f) => f.id === font)?.cssFamily || '"Montserrat", "Inter", sans-serif';
}

export function isLightHex(hex: string): boolean {
  const clean = (hex || '#11100E').replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}
