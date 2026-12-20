import type { UiThemePreset } from '../../shared/types';

export interface StudioThemeTokens {
  id: UiThemePreset;
  name: string;
  description: string;
  bg: string;
  sidebar: string;
  panel: string;
  surface: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
}

export const STUDIO_THEMES: Record<UiThemePreset, StudioThemeTokens> = {
  'charcoal-neutral': {
    id: 'charcoal-neutral',
    name: 'Broadcast Charcoal',
    description: 'Neutral ProPresenter-style studio gray with crisp ivory accent',
    bg: '#0E0E10',
    sidebar: '#121215',
    panel: '#16161A',
    surface: '#1F1F24',
    border: 'rgba(255, 255, 255, 0.09)',
    ink: '#F4F4F6',
    muted: '#94949E',
    accent: '#E4E4E8',
    accentInk: '#0E0E10',
  },
  'obsidian-gold': {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    description: 'Warm dark obsidian paired with refined antique gold',
    bg: '#0C0B0A',
    sidebar: '#11100E',
    panel: '#161412',
    surface: '#201D19',
    border: 'rgba(234, 224, 206, 0.10)',
    ink: '#FAF5EB',
    muted: '#9C9180',
    accent: '#CFAF78',
    accentInk: '#0E0C0A',
  },
  'newlife-emerald': {
    id: 'newlife-emerald',
    name: 'New Life Green',
    description: 'Dark neutral studio console with New Life Church green accent',
    bg: '#0C0E0D',
    sidebar: '#101311',
    panel: '#151917',
    surface: '#1D2320',
    border: 'rgba(220, 240, 226, 0.09)',
    ink: '#F4F7F5',
    muted: '#8E9C92',
    accent: '#60BC67',
    accentInk: '#09110A',
  },
  'midnight-cobalt': {
    id: 'midnight-cobalt',
    name: 'Studio Cobalt',
    description: 'Classic television switcher charcoal with crisp broadcast blue',
    bg: '#0C0E12',
    sidebar: '#101318',
    panel: '#151921',
    surface: '#1E2430',
    border: 'rgba(210, 224, 248, 0.09)',
    ink: '#F2F5FA',
    muted: '#8B95A8',
    accent: '#4F8BFF',
    accentInk: '#FFFFFF',
  },
  'warm-bronze': {
    id: 'warm-bronze',
    name: 'Warm Bronze',
    description: 'Deep dark umber with calm burnished copper accent',
    bg: '#0D0B0A',
    sidebar: '#120F0E',
    panel: '#181412',
    surface: '#231D1A',
    border: 'rgba(240, 222, 204, 0.10)',
    ink: '#F8F3EE',
    muted: '#A39285',
    accent: '#D48A47',
    accentInk: '#0F0B08',
  },
};

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 145;
}

export function applyStudioTheme(preset: UiThemePreset, customAccent?: string): void {
  const t = STUDIO_THEMES[preset] || STUDIO_THEMES['charcoal-neutral'];
  const root = document.documentElement;
  const accent = customAccent && /^#[0-9a-fA-F]{6}$/.test(customAccent) ? customAccent : t.accent;
  const accentInk = customAccent && /^#[0-9a-fA-F]{6}$/.test(customAccent)
    ? isLightHex(accent)
      ? '#0D0D0F'
      : '#FFFFFF'
    : t.accentInk;

  root.style.setProperty('--studio-bg', t.bg);
  root.style.setProperty('--studio-sidebar', t.sidebar);
  root.style.setProperty('--studio-panel', t.panel);
  root.style.setProperty('--studio-surface', t.surface);
  root.style.setProperty('--studio-border', t.border);
  root.style.setProperty('--studio-ink', t.ink);
  root.style.setProperty('--studio-muted', t.muted);
  root.style.setProperty('--studio-accent', accent);
  root.style.setProperty('--studio-accent-ink', accentInk);
  root.style.setProperty('--studio-accent-soft', `${accent}22`);
}
