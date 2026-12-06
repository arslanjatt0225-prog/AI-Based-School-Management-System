const DEFAULT_SCHOOL_THEME = {
  primaryColor: "#4F46E5",
  secondaryColor: "#1E1B4B",
  accentColor: "#6366F1"
};
const SCHOOL_THEME_PRESETS = [
  {
    id: "al-miftah-indigo",
    name: "Al Miftah Indigo",
    description: "Indigo \xB7 Deep Midnight \xB7 Violet",
    primaryColor: "#4F46E5",
    secondaryColor: "#1E1B4B",
    accentColor: "#6366F1"
  },
  {
    id: "royal-ocean",
    name: "Royal Ocean",
    description: "Blue \xB7 Deep Navy \xB7 Teal",
    primaryColor: "#2563EB",
    secondaryColor: "#0F1E3D",
    accentColor: "#14B8A6"
  },
  {
    id: "emerald-academy",
    name: "Emerald Academy",
    description: "Emerald \xB7 Deep Forest \xB7 Amber",
    primaryColor: "#059669",
    secondaryColor: "#064E3B",
    accentColor: "#D97706"
  },
  {
    id: "crimson-garrison",
    name: "Crimson Garrison",
    description: "Rose \xB7 Charcoal \xB7 Gold",
    primaryColor: "#E11D48",
    secondaryColor: "#1E293B",
    accentColor: "#D97706"
  },
  {
    id: "sapphire-heritage",
    name: "Sapphire Heritage",
    description: "Sky Blue \xB7 Deep Slate \xB7 Indigo",
    primaryColor: "#0284C7",
    secondaryColor: "#0C4A6E",
    accentColor: "#6366F1"
  }
];
function isValidHex(color) {
  return /^#[0-9A-Fa-f]{6}$/.test(color.trim());
}
function normalizeHex(color, fallback = "#4F46E5") {
  const trimmed = color.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`;
  }
  return fallback;
}
function hexToRgb(hex) {
  const clean = normalizeHex(hex, "#4F46E5").slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}
function getContrastText(hex) {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.44 ? "#1E1B2E" : "#FFFFFF";
}
function hexWithAlpha(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
function mixHex(hex1, hex2, weight = 0.5) {
  const c1 = hexToRgb(hex1);
  const c2 = hexToRgb(hex2);
  const w = Math.max(0, Math.min(1, weight));
  const r = Math.round(c1.r * (1 - w) + c2.r * w);
  const g = Math.round(c1.g * (1 - w) + c2.g * w);
  const b = Math.round(c1.b * (1 - w) + c2.b * w);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}
function getSchoolTheme(school) {
  const rawPrimary = normalizeHex(school?.primaryColor || "", DEFAULT_SCHOOL_THEME.primaryColor);
  const rawSecondary = normalizeHex(school?.secondaryColor || "", DEFAULT_SCHOOL_THEME.secondaryColor);
  const rawAccent = normalizeHex(school?.accentColor || "", DEFAULT_SCHOOL_THEME.accentColor);
  if (rawPrimary === "#2563EB" && rawSecondary === "#0F172A" && rawAccent === "#14B8A6") {
    return DEFAULT_SCHOOL_THEME;
  }
  return {
    primaryColor: rawPrimary,
    secondaryColor: rawSecondary,
    accentColor: rawAccent
  };
}
function getThemeCssVariables(theme, isDark = false) {
  const primary = normalizeHex(theme.primaryColor, DEFAULT_SCHOOL_THEME.primaryColor);
  const secondary = normalizeHex(theme.secondaryColor, DEFAULT_SCHOOL_THEME.secondaryColor);
  const accent = normalizeHex(theme.accentColor, DEFAULT_SCHOOL_THEME.accentColor);
  const isDefaultIndigo = secondary === "#1E1B4B" && primary === "#4F46E5";
  const sidebarMid = isDefaultIndigo ? "#312E81" : mixHex(secondary, primary, 0.35);
  const sidebarEnd = isDefaultIndigo ? "#3730A3" : mixHex(secondary, primary, 0.52);
  return {
    "--school-primary": primary,
    "--school-primary-hover": mixHex(primary, "#000000", 0.12),
    "--school-primary-soft": hexWithAlpha(primary, isDark ? 0.2 : 0.11),
    "--school-primary-fg": getContrastText(primary),
    "--school-secondary": secondary,
    "--school-secondary-hover": mixHex(secondary, "#FFFFFF", 0.08),
    "--school-secondary-soft": hexWithAlpha(secondary, isDark ? 0.25 : 0.1),
    "--school-secondary-fg": getContrastText(secondary),
    "--school-sidebar-start": secondary,
    "--school-sidebar-mid": sidebarMid,
    "--school-sidebar-end": sidebarEnd,
    "--school-accent": accent,
    "--school-accent-soft": hexWithAlpha(accent, isDark ? 0.2 : 0.14),
    "--school-accent-fg": getContrastText(accent),
    "--main-canvas": isDark ? "#0F0E1A" : "#F5F6FA"
  };
}
export {
  DEFAULT_SCHOOL_THEME,
  SCHOOL_THEME_PRESETS,
  getContrastText,
  getSchoolTheme,
  getThemeCssVariables,
  hexToRgb,
  hexWithAlpha,
  isValidHex,
  mixHex,
  normalizeHex
};
