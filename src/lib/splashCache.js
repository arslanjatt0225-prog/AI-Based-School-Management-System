/**
 * Tenant-scoped browser cache for the in-app PWA splash/loading screen.
 *
 * Isolation guarantee:
 * - Every school is stored under its own key (`schoolpro_splash:v1:school:<schoolId>`).
 * - Main Admin is stored under its own separate key (`schoolpro_splash:v1:main-admin`).
 * - When the URL contains `?schoolId=<id>` or `?portal=main-admin`, ONLY that exact
 *   tenant/portal record is read — another school's logo is NEVER shown.
 * - On plain `/` without query params, only an actively remembered authenticated key
 *   (cleared immediately on logout) is used; unauthenticated visitors see neutral SchoolPro.
 */

const PREFIX = 'schoolpro_splash:v1:';
const ACTIVE_KEY_POINTER = `${PREFIX}active`;
const SAFE_SCHOOL_ID = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

function isSafeLogo(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === '/logo/schoolpro-logo.svg') return false;
  return (
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('/api/pwa/icon') ||
    trimmed.startsWith('https://')
  );
}

function safeColor(val, fallback) {
  return SAFE_HEX.test(val || '') ? val : fallback;
}

export function getSplashScopeFromUrl() {
  if (typeof window === 'undefined') return { type: 'none', schoolId: '' };
  try {
    const params = new URLSearchParams(window.location.search);
    const portal = String(params.get('portal') || '').trim().toLowerCase();
    if (portal === 'main-admin') {
      return { type: 'main-admin', schoolId: '' };
    }
    const sid = String(params.get('schoolId') || '').trim();
    if (sid && SAFE_SCHOOL_ID.test(sid)) {
      return { type: 'school', schoolId: sid };
    }
  } catch {
    // ignore
  }
  return { type: 'none', schoolId: '' };
}

export function saveSplashBranding(entry, { setAsActive = false } = {}) {
  if (typeof window === 'undefined' || !entry) return;
  try {
    const isMainAdmin = entry.portal === 'main-admin';
    const schoolId = !isMainAdmin && SAFE_SCHOOL_ID.test(String(entry.id || '')) ? String(entry.id) : '';
    if (!isMainAdmin && !schoolId) return;

    const key = isMainAdmin ? `${PREFIX}main-admin` : `${PREFIX}school:${schoolId}`;
    const rawLogo = isMainAdmin
      ? entry.logoUrl || ''
      : entry.mobileAppLogoUrl || entry.logoUrl || '';
    const shape = isMainAdmin
      ? entry.logoShape === 'circle'
        ? 'circle'
        : 'square'
      : entry.mobileAppLogoUrl
        ? entry.mobileAppLogoShape === 'circle'
          ? 'circle'
          : 'square'
        : entry.logoShape === 'circle'
          ? 'circle'
          : 'square';

    const sanitized = {
      portal: isMainAdmin ? 'main-admin' : 'school',
      id: schoolId || 'main-admin',
      name: String(entry.name || (isMainAdmin ? 'SchoolPro Main Admin' : 'SchoolPro')).slice(0, 100),
      appShortName: String(entry.appShortName || '').slice(0, 12),
      campusName: String(entry.campusName || '').slice(0, 80),
      logoUrl: isSafeLogo(rawLogo) ? rawLogo : '',
      logoShape: shape,
      brandingVersion: String(entry.brandingVersion || '').slice(0, 80),
      primaryColor: safeColor(entry.primaryColor, isMainAdmin ? '#1E1B4B' : '#4F46E5'),
      secondaryColor: safeColor(entry.secondaryColor, '#141A3B'),
      accentColor: safeColor(entry.accentColor, '#6366F1'),
      savedAt: Date.now(),
    };

    window.localStorage.setItem(key, JSON.stringify(sanitized));
    if (setAsActive) {
      window.localStorage.setItem(ACTIVE_KEY_POINTER, key);
    }
  } catch {
    // ignore quota or private-mode errors
  }
}

export function readSplashBranding() {
  if (typeof window === 'undefined') return null;
  try {
    const scope = getSplashScopeFromUrl();
    let key = '';
    if (scope.type === 'main-admin') {
      key = `${PREFIX}main-admin`;
    } else if (scope.type === 'school' && scope.schoolId) {
      key = `${PREFIX}school:${scope.schoolId}`;
    } else {
      key = window.localStorage.getItem(ACTIVE_KEY_POINTER) || '';
    }
    if (!key || !key.startsWith(PREFIX)) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (scope.type === 'school' && parsed.id !== scope.schoolId) return null;
    if (scope.type === 'main-admin' && parsed.portal !== 'main-admin') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveSplashPointer() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACTIVE_KEY_POINTER);
  } catch {
    // ignore
  }
}

export function isStandalonePwaMode() {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
      window.navigator?.standalone === true
    );
  } catch {
    return false;
  }
}
