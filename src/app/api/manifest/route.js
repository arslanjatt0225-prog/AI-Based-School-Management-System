import { NextResponse } from 'next/server';
import { getMongoSchoolById } from '@/lib/mongodb/repo';
import { getAuthContext } from '@/lib/server/auth';
import { decodeStoredLogoDataUrl } from '@/lib/server/logoValidator';

export const dynamic = 'force-dynamic';

const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

function buildShortName(name) {
  const cleaned = String(name || 'Al Miftah').trim();
  if (cleaned.length <= 12) return cleaned;
  const firstWord = cleaned.split(/\s+/)[0] || 'School';
  if (firstWord.length >= 3 && firstWord.length <= 12) return firstWord;
  return cleaned.slice(0, 12).trim();
}

const DEFAULT_ICONS = [
  { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    let schoolId = String(searchParams.get('schoolId') || '').trim();

    // Securely resolve school identity from authenticated session cookie if query param is absent
    if (!schoolId) {
      const session = getAuthContext(request);
      if (session?.authenticated && session.schoolId && session.role !== 'super-admin') {
        schoolId = String(session.schoolId);
      }
    }

    let school = null;
    if (schoolId && /^[a-zA-Z0-9_-]{1,64}$/.test(schoolId)) {
      const found = await getMongoSchoolById(schoolId);
      if (found && found.status !== 'deleted') school = found;
    }

    const displayName = school?.name
      ? `${school.name}`
      : 'Al Miftah Academy — SchoolPro';
    const shortName = school?.name ? buildShortName(school.name) : 'Al Miftah';
    const themeColor = SAFE_HEX.test(school?.secondaryColor || '')
      ? school.secondaryColor
      : SAFE_HEX.test(school?.primaryColor || '')
        ? school.primaryColor
        : '#1E1B4B';

    const hasCustomUploadedLogo = Boolean(school?.logoUrl && decodeStoredLogoDataUrl(school.logoUrl));
    const versionParam = school?.logoVersion
      ? `&v=${encodeURIComponent(String(school.logoVersion))}`
      : '';

    const icons =
      school && hasCustomUploadedLogo
        ? [
            {
              src: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=192&purpose=any${versionParam}`,
              sizes: '192x192',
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
        : DEFAULT_ICONS;

    return NextResponse.json(
      {
        id: school ? `/?schoolId=${encodeURIComponent(school.id)}` : '/',
        name: displayName,
        short_name: shortName,
        description: school?.name
          ? `${school.name} official school management portal.`
          : 'Multi-tenant school management and examination SaaS platform.',
        start_url: school ? `/?schoolId=${encodeURIComponent(school.id)}` : '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait-primary',
        background_color: '#FFFFFF',
        theme_color: themeColor,
        icons,
        categories: ['education', 'productivity'],
      },
      {
        status: 200,
        headers: {
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Vary: 'Cookie',
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        id: '/',
        name: 'Al Miftah Academy — SchoolPro',
        short_name: 'Al Miftah',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#1E1B4B',
        icons: DEFAULT_ICONS,
      },
      {
        status: 200,
        headers: {
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  }
}
