import { NextResponse } from 'next/server';
import { getMongoSchoolById, getMongoPlatformSettings } from '@/lib/mongodb/repo';
import { decodeStoredLogoDataUrl } from '@/lib/server/logoValidator';
import {
  normalizeSchoolAbbreviation,
  normalizeMainAdminBranding,
  getMainAdminBrandingVersion,
  getMainAdminPwaIconVersion,
  getSchoolBrandingVersion,
  getSchoolPwaIconVersion,
  getEffectiveSchoolMobileLogo,
} from '@/lib/schoolBranding';

const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;
const SAFE_SCHOOL_ID = /^[a-zA-Z0-9_-]{1,64}$/;

export const DEFAULT_PLACEHOLDER_ICONS = [
  { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

export function buildMainAdminManifestPayload(rawBranding) {
  const branding = normalizeMainAdminBranding(rawBranding);
  const hasCustomLogo = Boolean(branding.logoUrl && decodeStoredLogoDataUrl(branding.logoUrl));
  const version = getMainAdminBrandingVersion(branding);
  const iconVer = getMainAdminPwaIconVersion(branding) || branding.logoVersion || version;
  const vParam = iconVer ? `&v=${encodeURIComponent(iconVer)}` : '';

  const icons = hasCustomLogo
    ? [
        {
          src: `/api/pwa/icon?portal=main-admin&size=192&purpose=any${vParam}`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: `/api/pwa/icon?portal=main-admin&size=192&purpose=maskable${vParam}`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'maskable',
        },
        {
          src: `/api/pwa/icon?portal=main-admin&size=384&purpose=any${vParam}`,
          sizes: '384x384',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: `/api/pwa/icon?portal=main-admin&size=512&purpose=any${vParam}`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: `/api/pwa/icon?portal=main-admin&size=512&purpose=maskable${vParam}`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ]
    : DEFAULT_PLACEHOLDER_ICONS;

  const shortcutIcon = hasCustomLogo
    ? `/api/pwa/icon?portal=main-admin&size=192&purpose=any${vParam}`
    : '/pwa-192x192.png';

  return {
    id: '/?portal=main-admin',
    name: branding.appName,
    short_name: branding.appShortName,
    description: `${branding.appName} — SaaS governance and multi-school administration portal.`,
    start_url: '/?portal=main-admin',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'portrait-primary',
    background_color: branding.backgroundColor || '#FFFFFF',
    theme_color: branding.themeColor || '#1E1B4B',
    lang: 'en',
    dir: 'ltr',
    icons,
    shortcuts: [
      {
        name: 'Overview',
        short_name: 'Overview',
        url: '/?portal=main-admin&nav=overview',
        icons: [{ src: shortcutIcon, sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Schools',
        short_name: 'Schools',
        url: '/?portal=main-admin&nav=schools',
        icons: [{ src: shortcutIcon, sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Subscriptions',
        short_name: 'Billing',
        url: '/?portal=main-admin&nav=subscriptions',
        icons: [{ src: shortcutIcon, sizes: '192x192', type: 'image/png' }],
      },
    ],
    categories: ['education', 'productivity', 'business'],
  };
}

export async function createMainAdminManifestResponse() {
  const settings = await getMongoPlatformSettings();
  const branding = normalizeMainAdminBranding(settings?.mainAdminBranding);
  const manifest = buildMainAdminManifestPayload(branding);
  const version = getMainAdminBrandingVersion(branding);

  return NextResponse.json(manifest, {
    status: 200,
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
      Vary: 'Cookie',
      'X-Content-Type-Options': 'nosniff',
      'X-PWA-Manifest-Portal': 'main-admin',
      'X-PWA-Manifest-ShortName': manifest.short_name,
      'X-PWA-Manifest-Version': version,
    },
  });
}

export function buildTenantManifestPayload(school) {
  const isTenant = Boolean(school && school.id && school.status !== 'deleted');
  const displayName = isTenant && school.name ? String(school.name).trim() : 'SchoolPro';
  const shortName = isTenant
    ? normalizeSchoolAbbreviation(school.appShortName, school.name)
    : 'SchoolPro';

  const themeColor = SAFE_HEX.test(school?.secondaryColor || '')
    ? school.secondaryColor
    : SAFE_HEX.test(school?.primaryColor || '')
      ? school.primaryColor
      : SAFE_HEX.test(school?.brandColor || '')
        ? school.brandColor
        : '#1E1B4B';

  // Crisp white splash background so both dark and colorful school crests stay sharply legible
  // on Android's browser-generated PWA splash screen (which renders the 512x512 "any" icon centered).
  const backgroundColor = '#FFFFFF';
  const effectiveLogo = isTenant ? getEffectiveSchoolMobileLogo(school) : null;
  const hasCustomUploadedLogo = Boolean(
    effectiveLogo?.url && decodeStoredLogoDataUrl(effectiveLogo.url)
  );
  const version = isTenant ? getSchoolBrandingVersion(school) : '';
  const logoVer = isTenant
    ? String(getSchoolPwaIconVersion(school) || effectiveLogo?.version || version || '')
    : '';
  const versionParam = logoVer ? `&v=${encodeURIComponent(logoVer)}` : '';

  const icons =
    isTenant && hasCustomUploadedLogo
      ? [
          {
            src: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=192&purpose=any${versionParam}`,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=192&purpose=maskable${versionParam}`,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=384&purpose=any${versionParam}`,
            sizes: '384x384',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=512&purpose=any${versionParam}`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=512&purpose=maskable${versionParam}`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ]
      : DEFAULT_PLACEHOLDER_ICONS;

  const startUrl = isTenant ? `/?schoolId=${encodeURIComponent(school.id)}` : '/';
  const shortcutIconSrc =
    isTenant && hasCustomUploadedLogo
      ? `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=192&purpose=any${versionParam}`
      : '/pwa-192x192.png';

  const payload = {
    id: startUrl,
    name: displayName,
    short_name: shortName,
    description: isTenant
      ? `${displayName} official school management portal.`
      : 'Multi-tenant school management and examination SaaS platform.',
    start_url: startUrl,
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'portrait-primary',
    background_color: backgroundColor,
    theme_color: themeColor,
    lang: 'en',
    dir: 'ltr',
    icons,
    categories: ['education', 'productivity'],
  };

  if (isTenant) {
    const base = `/?schoolId=${encodeURIComponent(school.id)}`;
    payload.shortcuts = [
      {
        name: 'Dashboard',
        short_name: 'Home',
        url: `${base}&nav=overview`,
        icons: [{ src: shortcutIconSrc, sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Students',
        short_name: 'Students',
        url: `${base}&nav=students`,
        icons: [{ src: shortcutIconSrc, sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Attendance',
        short_name: 'Attendance',
        url: `${base}&nav=attendance`,
        icons: [{ src: shortcutIconSrc, sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Fees',
        short_name: 'Fees',
        url: `${base}&nav=fees`,
        icons: [{ src: shortcutIconSrc, sizes: '192x192', type: 'image/png' }],
      },
    ];
  }

  return payload;
}

export async function createTenantManifestResponse(schoolId, { strictNotFound = false } = {}) {
  const cleanId = String(schoolId || '').trim();
  let school = null;

  if (cleanId) {
    if (!SAFE_SCHOOL_ID.test(cleanId)) {
      if (strictNotFound) {
        return NextResponse.json(
          { success: false, error: 'Invalid schoolId.' },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }
    } else {
      const found = await getMongoSchoolById(cleanId);
      if (found && found.status !== 'deleted' && found.approvalStatus !== 'rejected') {
        school = found;
      } else if (strictNotFound) {
        return NextResponse.json(
          { success: false, error: 'School manifest not found.' },
          { status: 404, headers: { 'Cache-Control': 'no-store' } }
        );
      }
    }
  }

  const manifest = buildTenantManifestPayload(school);
  const headers = {
    'Content-Type': 'application/manifest+json; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
    Vary: 'Cookie',
    'X-Content-Type-Options': 'nosniff',
  };
  if (school?.id) {
    headers['X-PWA-Manifest-Portal'] = 'school';
    headers['X-PWA-Manifest-Tenant'] = school.id;
    headers['X-PWA-Manifest-ShortName'] = manifest.short_name;
    const ver = getSchoolBrandingVersion(school);
    if (ver) headers['X-PWA-Manifest-Version'] = ver;
  }

  return NextResponse.json(manifest, { status: 200, headers });
}
