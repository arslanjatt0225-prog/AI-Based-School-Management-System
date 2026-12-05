import { School } from '../types';

export interface SchoolThemeColors {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export const DEFAULT_SCHOOL_THEME: SchoolThemeColors = {
  primaryColor: '#4F46E5',
  secondaryColor: '#1E1B4B',
  accentColor: '#6366F1',
};

export const SCHOOL_THEME_PRESETS: ThemePreset[] = [
  {
    id: 'al-miftah-indigo',
    name: 'Al Miftah Indigo',
    description: 'Indigo · Deep Midnight · Violet',
    primaryColor: '#4F46E5',
    secondaryColor: '#1E1B4B',
    accentColor: '#6366F1',
  },
  {
    id: 'royal-ocean',
    name: 'Royal Ocean',
    description: 'Blue · Deep Navy · Teal',
    primaryColor: '#2563EB',
    secondaryColor: '#0F1E3D',
    accentColor: '#14B8A6',
  },
  {
    id: 'emerald-academy',
    name: 'Emerald Academy',
    description: 'Emerald · Deep Forest · Amber',
    primaryColor: '#059669',
    secondaryColor: '#064E3B',
    accentColor: '#D97706',
  },
  {
    id: 'crimson-garrison',
    name: 'Crimson Garrison',
    description: 'Rose · Charcoal · Gold',
    primaryColor: '#E11D48',
    secondaryColor: '#1E293B',
    accentColor: '#D97706',
  },
  {
    id: 'sapphire-heritage',
    name: 'Sapphire Heritage',
    description: 'Sky Blue · Deep Slate · Indigo',
    primaryColor: '#0284C7',
    secondaryColor: '#0C4A6E',
    accentColor: '#6366F1',
  },
];

export function isValidHex(color: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(color.trim());
}

export function normalizeHex(color: string, fallback = '#4F46E5'): string {
  const trimmed = color.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHex(hex, '#4F46E5').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

/**
 * Computes WCAG relative luminance to select a crisp accessible foreground color.
 */
export function getContrastText(hex: string): '#FFFFFF' | '#1E1B2E' {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.44 ? '#1E1B2E' : '#FFFFFF';
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function mixHex(hex1: string, hex2: string, weight = 0.5): string {
  const c1 = hexToRgb(hex1);
  const c2 = hexToRgb(hex2);
  const w = Math.max(0, Math.min(1, weight));
  const r = Math.round(c1.r * (1 - w) + c2.r * w);
  const g = Math.round(c1.g * (1 - w) + c2.g * w);
  const b = Math.round(c1.b * (1 - w) + c2.b * w);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

export function getSchoolTheme(school?: Partial<School>): SchoolThemeColors {
  const rawPrimary = normalizeHex(school?.primaryColor || '', DEFAULT_SCHOOL_THEME.primaryColor);
  const rawSecondary = normalizeHex(school?.secondaryColor || '', DEFAULT_SCHOOL_THEME.secondaryColor);
  const rawAccent = normalizeHex(school?.accentColor || '', DEFAULT_SCHOOL_THEME.accentColor);

  // Upgrade unmodified legacy default palette to the redesigned Indigo system while
  // keeping school seed records intact and custom school themes editable.
  if (
    rawPrimary === '#2563EB' &&
    rawSecondary === '#0F172A' &&
    rawAccent === '#14B8A6'
  ) {
    return DEFAULT_SCHOOL_THEME;
  }

  return {
    primaryColor: rawPrimary,
    secondaryColor: rawSecondary,
    accentColor: rawAccent,
  };
}

export function getThemeCssVariables(
  theme: SchoolThemeColors,
  isDark = false
): Record<string, string> {
  const primary = normalizeHex(theme.primaryColor, DEFAULT_SCHOOL_THEME.primaryColor);
  const secondary = normalizeHex(theme.secondaryColor, DEFAULT_SCHOOL_THEME.secondaryColor);
  const accent = normalizeHex(theme.accentColor, DEFAULT_SCHOOL_THEME.accentColor);

  const isDefaultIndigo = secondary === '#1E1B4B' && primary === '#4F46E5';
  const sidebarMid = isDefaultIndigo ? '#312E81' : mixHex(secondary, primary, 0.35);
  const sidebarEnd = isDefaultIndigo ? '#3730A3' : mixHex(secondary, primary, 0.52);

  return {
    '--school-primary': primary,
    '--school-primary-hover': mixHex(primary, '#000000', 0.12),
    '--school-primary-soft': hexWithAlpha(primary, isDark ? 0.2 : 0.11),
    '--school-primary-fg': getContrastText(primary),
    '--school-secondary': secondary,
    '--school-secondary-hover': mixHex(secondary, '#FFFFFF', 0.08),
    '--school-secondary-soft': hexWithAlpha(secondary, isDark ? 0.25 : 0.1),
    '--school-secondary-fg': getContrastText(secondary),
    '--school-sidebar-start': secondary,
    '--school-sidebar-mid': sidebarMid,
    '--school-sidebar-end': sidebarEnd,
    '--school-accent': accent,
    '--school-accent-soft': hexWithAlpha(accent, isDark ? 0.2 : 0.14),
    '--school-accent-fg': getContrastText(accent),
    '--main-canvas': isDark ? '#0F0E1A' : '#F5F6FA',
  };
}
