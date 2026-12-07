/**
 * Shared dynamic school & Main Admin PWA branding utilities.
 * Safe for both client components and Next.js server route handlers.
 */

const STOP_WORDS = new Set(['of', 'the', 'and', 'for', 'in', 'at', 'on', 'to', 'by', '&']);
const TRAILING_DROP_WORDS_3PLUS = new Set(['academy', 'institute', 'institution', 'campus', 'foundation']);
const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

export const DEFAULT_MAIN_ADMIN_BRANDING = Object.freeze({
  appName: 'SchoolPro Main Admin',
  appShortName: 'Admin',
  logoUrl: '',
  logoShape: 'square',
  logoMeta: null,
  logoVersion: '',
  brandingVersion: '',
  themeColor: '#1E1B4B',
  backgroundColor: '#FFFFFF',
  updatedAt: '',
  updatedBy: '',
});

/**
 * Generates a clean uppercase mobile app abbreviation (short_name) from a school's full name.
 */
export function generateSchoolAbbreviation(name) {
  const cleaned = String(name || '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/-/g, ' ')
    .trim();

  if (!cleaned) return 'SP';

  const rawWords = cleaned.split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return 'SP';

  if (rawWords.length === 1) {
    const word = rawWords[0];
    const camelCaps = word.match(/[A-Z]/g);
    if (camelCaps && camelCaps.length >= 2 && camelCaps.length <= 4 && word !== word.toUpperCase()) {
      return camelCaps.join('');
    }
    return word.slice(0, Math.min(4, word.length)).toUpperCase();
  }

  let words =
    rawWords.length >= 3
      ? rawWords.filter((w, idx) => idx === 0 || !STOP_WORDS.has(w.toLowerCase()))
      : [...rawWords];

  if (words.length === 0) words = rawWords;

  while (words.length >= 3 && TRAILING_DROP_WORDS_3PLUS.has(words[words.length - 1].toLowerCase())) {
    words.pop();
  }

  const initials = words
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
    .replace(/[^A-Z0-9]/g, '');

  if (!initials) return 'SP';
  return initials.slice(0, 6);
}

/**
 * Validates a user-supplied mobile app short name / abbreviation (1-12 chars).
 */
export function isValidSchoolAbbreviation(value) {
  if (value === undefined || value === null) return false;
  const trimmed = String(value).trim();
  if (!trimmed) return true; // empty means revert to auto-generated
  if (trimmed.length > 12) return false;
  return /^[A-Za-z0-9][A-Za-z0-9\s.&-]{0,11}$/.test(trimmed);
}

/**
 * Sanitizes and normalizes a school abbreviation, falling back to the auto-generated
 * abbreviation from schoolName when empty.
 */
export function normalizeSchoolAbbreviation(value, schoolName = '') {
  const cleaned = String(value || '')
    .replace(/[^A-Za-z0-9\s.&-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);

  if (cleaned) {
    return cleaned.toUpperCase();
  }
  return generateSchoolAbbreviation(schoolName);
}

/**
 * Resolves the effective mobile app logo for a school:
 * prefers dedicated `mobileAppLogoUrl`, falling back to main school `logoUrl`.
 */
export function getEffectiveSchoolMobileLogo(school) {
  if (!school) {
    return {
      url: '',
      shape: 'square',
      version: '',
      meta: null,
      source: 'default',
    };
  }
  const hasSeparate =
    typeof school.mobileAppLogoUrl === 'string' &&
    school.mobileAppLogoUrl.trim() !== '' &&
    school.mobileAppLogoUrl !== '/logo/schoolpro-logo.svg';
  if (hasSeparate) {
    return {
      url: school.mobileAppLogoUrl,
      shape: school.mobileAppLogoShape === 'circle' ? 'circle' : 'square',
      version: String(school.mobileAppLogoVersion || school.logoVersion || ''),
      meta: school.mobileAppLogoMeta || null,
      source: 'mobile-custom',
    };
  }
  const hasMain =
    typeof school.logoUrl === 'string' &&
    school.logoUrl.trim() !== '' &&
    school.logoUrl !== '/logo/schoolpro-logo.svg';
  if (hasMain) {
    return {
      url: school.logoUrl,
      shape: school.logoShape === 'circle' ? 'circle' : 'square',
      version: String(school.logoVersion || ''),
      meta: school.logoMeta || null,
      source: 'school-logo-fallback',
    };
  }
  return {
    url: '',
    shape: school.mobileAppLogoShape === 'circle' || school.logoShape === 'circle' ? 'circle' : 'square',
    version: '',
    meta: null,
    source: 'default',
  };
}

/**
 * Normalizes Main Admin independent mobile app branding settings.
 */
export function normalizeMainAdminBranding(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const appName =
    String(src.appName || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80) || DEFAULT_MAIN_ADMIN_BRANDING.appName;
  const rawShort = String(src.appShortName || '')
    .replace(/[^A-Za-z0-9\s.&-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12);
  const appShortName = rawShort || DEFAULT_MAIN_ADMIN_BRANDING.appShortName;
  const logoUrl =
    typeof src.logoUrl === 'string' && src.logoUrl.trim() !== '/logo/schoolpro-logo.svg'
      ? src.logoUrl.trim()
      : '';
  const logoShape = src.logoShape === 'circle' ? 'circle' : 'square';
  const themeColor = SAFE_HEX.test(src.themeColor || '')
    ? src.themeColor
    : DEFAULT_MAIN_ADMIN_BRANDING.themeColor;
  const backgroundColor = SAFE_HEX.test(src.backgroundColor || '')
    ? src.backgroundColor
    : DEFAULT_MAIN_ADMIN_BRANDING.backgroundColor;
  const logoVersion = String(src.logoVersion || '');

  const normalized = {
    appName,
    appShortName,
    logoUrl,
    logoShape,
    logoMeta: src.logoMeta || null,
    logoVersion,
    brandingVersion: String(src.brandingVersion || ''),
    themeColor,
    backgroundColor,
    updatedAt: String(src.updatedAt || ''),
    updatedBy: String(src.updatedBy || ''),
  };
  if (!normalized.brandingVersion) {
    normalized.brandingVersion = getMainAdminBrandingVersion(normalized);
  }
  return normalized;
}

export function getMainAdminBrandingVersion(branding) {
  if (!branding) return 'default';
  const parts = ['ma'];
  if (branding.logoVersion) parts.push(String(branding.logoVersion));
  else if (branding.updatedAt) {
    const ms = new Date(branding.updatedAt).getTime();
    if (!Number.isNaN(ms)) parts.push(ms.toString(36));
  }
  if (branding.appShortName) {
    parts.push(String(branding.appShortName).replace(/[^A-Za-z0-9]/g, '').toLowerCase());
  }
  parts.push(branding.logoShape === 'circle' ? 'c' : 's');
  return parts.join('-');
}

/**
 * Computes the effective cache-busting branding version string for a school.
 */
export function getSchoolBrandingVersion(school) {
  if (!school) return '';
  const parts = [];
  if (school.mobileAppLogoVersion) parts.push(`m${school.mobileAppLogoVersion}`);
  else if (school.logoVersion) parts.push(String(school.logoVersion));
  else if (school.updatedAt) {
    const ms = new Date(school.updatedAt).getTime();
    if (!Number.isNaN(ms)) parts.push(ms.toString(36));
  }
  if (school.appShortName) {
    parts.push(String(school.appShortName).replace(/[^A-Za-z0-9]/g, '').toLowerCase());
  }
  const effectiveShape = school.mobileAppLogoUrl
    ? school.mobileAppLogoShape || 'square'
    : school.logoShape || 'square';
  parts.push(effectiveShape === 'circle' ? 'c' : 's');
  return parts.join('-') || '';
}

/**
 * Computes a collision-free cache-busting icon version string for Main Admin icons.
 * Includes logoVersion + shape + background so immutable caching never serves stale bytes.
 */
export function getMainAdminPwaIconVersion(branding) {
  if (!branding) return '';
  const base = String(branding.logoVersion || '').trim();
  if (!base) return '';
  const shapeCode = branding.logoShape === 'circle' ? 'c' : 's';
  const bgCode = String(branding.backgroundColor || '#FFFFFF')
    .replace(/[^a-fA-F0-9]/g, '')
    .toLowerCase()
    .slice(0, 6);
  return `${base}-${shapeCode}-${bgCode || 'ffffff'}`;
}

/**
 * Computes a collision-free cache-busting icon version string for School PWA icons.
 * Includes source (m=mobile-custom, f=fallback), logoVersion, and shape so changing
 * shape or switching between fallback and dedicated logo ALWAYS produces a new URL.
 */
export function getSchoolPwaIconVersion(school) {
  if (!school) return '';
  const effective = getEffectiveSchoolMobileLogo(school);
  if (!effective.url) return '';
  const base = String(effective.version || '').trim();
  if (!base) return '';
  const srcCode = effective.source === 'mobile-custom' ? 'm' : 'f';
  const shapeCode = effective.shape === 'circle' ? 'c' : 's';
  return `${srcCode}-${base}-${shapeCode}`;
}

/**
 * Returns the Main Admin dedicated PWA manifest URL.
 */
export function getMainAdminPwaManifestUrl(version = '') {
  const v = version ? `?v=${encodeURIComponent(String(version))}` : '';
  return `/api/pwa/manifest/main-admin${v}`;
}

/**
 * Returns the Main Admin dedicated PWA icon URL.
 */
export function getMainAdminPwaIconUrl({ size = 192, purpose = 'any', version = '' } = {}) {
  const s = size === 180 ? 180 : size === 192 ? 192 : size === 384 ? 384 : 512;
  const p = purpose === 'maskable' ? 'maskable' : 'any';
  const v = version ? `&v=${encodeURIComponent(String(version))}` : '';
  return `/api/pwa/icon?portal=main-admin&size=${s}&purpose=${p}${v}`;
}

/**
 * Returns the tenant-specific dynamic PWA manifest URL for a school.
 */
export function getSchoolPwaManifestUrl(schoolId, version = '') {
  const safeId = String(schoolId || '').trim();
  if (!safeId || !/^[a-zA-Z0-9_-]{1,64}$/.test(safeId)) {
    return '/api/manifest';
  }
  const v = version ? `?v=${encodeURIComponent(String(version))}` : '';
  return `/api/pwa/manifest/${encodeURIComponent(safeId)}${v}`;
}

/**
 * Returns the tenant-specific dynamic PWA icon URL for a school.
 */
export function getSchoolPwaIconUrl(schoolId, { size = 192, purpose = 'any', version = '' } = {}) {
  const safeId = String(schoolId || '').trim();
  const s = size === 180 ? 180 : size === 192 ? 192 : size === 384 ? 384 : 512;
  const p = purpose === 'maskable' ? 'maskable' : 'any';
  const v = version ? `&v=${encodeURIComponent(String(version))}` : '';
  return `/api/pwa/icon?schoolId=${encodeURIComponent(safeId)}&size=${s}&purpose=${p}${v}`;
}
