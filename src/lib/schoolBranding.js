/**
 * Shared dynamic school branding & PWA abbreviation utilities.
 * Safe for both client components and Next.js server route handlers.
 */

const STOP_WORDS = new Set(['of', 'the', 'and', 'for', 'in', 'at', 'on', 'to', 'by', '&']);
const TRAILING_DROP_WORDS_3PLUS = new Set(['academy', 'institute', 'institution', 'campus', 'foundation']);

/**
 * Generates a clean uppercase mobile app abbreviation (short_name) from a school's full name.
 *
 * Examples:
 * - "Al Miftah Academy"           -> "AM"
 * - "Royal Unique School"         -> "RUS"
 * - "Royal Unique School Academy" -> "RUS"
 * - "Beaconhouse Model School"    -> "BMS"
 * - "Growmore Academy"            -> "GA"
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
    // Handle CamelCase single-word names like "SchoolPro" -> "SP"
    const camelCaps = word.match(/[A-Z]/g);
    if (camelCaps && camelCaps.length >= 2 && camelCaps.length <= 4 && word !== word.toUpperCase()) {
      return camelCaps.join('');
    }
    return word.slice(0, Math.min(4, word.length)).toUpperCase();
  }

  // Filter out short connector words when 3+ words exist
  let words =
    rawWords.length >= 3
      ? rawWords.filter((w, idx) => idx === 0 || !STOP_WORDS.has(w.toLowerCase()))
      : [...rawWords];

  if (words.length === 0) words = rawWords;

  // Drop generic trailing suffix words ("Academy", "Institute", "Campus") when 3+ meaningful words exist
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
 * Validates a user-supplied school abbreviation / mobile app short name.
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
 * Computes the effective cache-busting branding version string for a school.
 */
export function getSchoolBrandingVersion(school) {
  if (!school) return '';
  const parts = [];
  if (school.logoVersion) parts.push(String(school.logoVersion));
  else if (school.updatedAt) parts.push(String(new Date(school.updatedAt).getTime().toString(36)));
  if (school.appShortName) {
    parts.push(String(school.appShortName).replace(/[^A-Za-z0-9]/g, '').toLowerCase());
  }
  if (school.logoShape) {
    parts.push(school.logoShape === 'circle' ? 'c' : 's');
  }
  return parts.join('-') || '';
}

/**
 * Returns the tenant-specific dynamic PWA manifest URL.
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
 * Returns the tenant-specific dynamic PWA icon URL.
 */
export function getSchoolPwaIconUrl(schoolId, { size = 192, purpose = 'any', version = '' } = {}) {
  const safeId = String(schoolId || '').trim();
  const s = size === 192 ? 192 : size === 180 ? 180 : 512;
  const p = purpose === 'maskable' ? 'maskable' : 'any';
  const v = version ? `&v=${encodeURIComponent(String(version))}` : '';
  return `/api/pwa/icon?schoolId=${encodeURIComponent(safeId)}&size=${s}&purpose=${p}${v}`;
}
