import { NextResponse } from 'next/server';
import { getMongoSchoolById } from '@/lib/mongodb/repo';

const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

function buildShortName(name) {
  const cleaned = String(name || 'SchoolPro').trim();
  if (cleaned.length <= 12) return cleaned;
  const firstWord = cleaned.split(/\s+/)[0] || 'SchoolPro';
  if (firstWord.length >= 3 && firstWord.length <= 12) return firstWord;
  return cleaned.slice(0, 12).trim();
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const schoolId = String(searchParams.get('schoolId') || '').trim();

    let school = null;
    if (schoolId && /^[a-zA-Z0-9_-]{1,64}$/.test(schoolId)) {
      const found = await getMongoSchoolById(schoolId);
      if (found && found.status !== 'deleted') school = found;
    }

    const displayName = school?.name
      ? `${school.name} — SchoolPro`
      : 'SchoolPro — Al Miftah Academy';
    const shortName = school?.name ? buildShortName(school.name) : 'Al Miftah';
    const themeColor = SAFE_HEX.test(school?.secondaryColor || '')
      ? school.secondaryColor
      : SAFE_HEX.test(school?.primaryColor || '')
        ? school.primaryColor
        : '#1E1B4B';

    const icons = [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ];

    const customLogo = String(school?.logoUrl || '').trim();
    if (
      customLogo &&
      (customLogo.startsWith('/') || customLogo.startsWith('https://')) &&
      /\.png(\?.*)?$/i.test(customLogo)
    ) {
      icons.unshift({ src: customLogo, sizes: '512x512', type: 'image/png', purpose: 'any' });
    }

    return NextResponse.json(
      {
        id: school ? `/?schoolId=${encodeURIComponent(school.id)}` : '/',
        name: displayName,
        short_name: shortName,
        description:
          'Multi-tenant school management and examination SaaS platform with attendance, fee ledgers, curriculum mapping, and student profiles.',
        start_url: school ? `/?schoolId=${encodeURIComponent(school.id)}` : '/',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait-primary',
        background_color: '#F3F6FC',
        theme_color: themeColor,
        icons,
        categories: ['education', 'productivity'],
      },
      {
        status: 200,
        headers: {
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        id: '/',
        name: 'SchoolPro — Al Miftah Academy',
        short_name: 'Al Miftah',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#F3F6FC',
        theme_color: '#1E1B4B',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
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
