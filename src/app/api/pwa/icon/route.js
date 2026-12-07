import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getMongoSchoolById, getMongoPlatformSettings } from '@/lib/mongodb/repo';
import { getAuthContext } from '@/lib/server/auth';
import {
  decodeStoredLogoDataUrl,
  generatePwaIconPng,
  normalizeLogoShape,
} from '@/lib/server/logoValidator';
import {
  normalizeMainAdminBranding,
  getEffectiveSchoolMobileLogo,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

async function readFallbackIcon(size, purpose) {
  const filename =
    purpose === 'maskable'
      ? 'pwa-maskable-512x512.png'
      : size === 180
        ? 'apple-touch-icon.png'
        : size === 192
          ? 'pwa-192x192.png'
          : 'pwa-512x512.png';
  const filePath = path.join(process.cwd(), 'public', filename);
  return fs.readFile(filePath);
}

/**
 * GET /api/pwa/icon?portal=main-admin&size=192|512|180&purpose=any|maskable&v=<version>
 * GET /api/pwa/icon?schoolId=<id>&size=192|512|180&purpose=any|maskable&v=<version>
 *
 * Dynamically generates crisp PNG PWA app icons:
 * - For Main Admin: uses platform_settings.mainAdminBranding.logoUrl (completely independent).
 * - For a School: uses mobileAppLogoUrl if uploaded, otherwise falls back to main logoUrl.
 * - Falls back to neutral platform placeholder PNG only when no custom logo is uploaded.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const rawSize = Number(searchParams.get('size') || 512);
  const size = rawSize === 192 ? 192 : rawSize === 180 ? 180 : 512;
  const purpose = searchParams.get('purpose') === 'maskable' ? 'maskable' : 'any';
  const requestedVersion = String(searchParams.get('v') || '').trim();
  const requestedPortal = String(searchParams.get('portal') || '').trim().toLowerCase();

  try {
    let schoolId = String(searchParams.get('schoolId') || '').trim();
    let isMainAdminPortal = requestedPortal === 'main-admin';

    if (!isMainAdminPortal && !schoolId) {
      const session = getAuthContext(request);
      if (session?.authenticated) {
        if (session.role === 'super-admin') {
          isMainAdminPortal = true;
        } else if (session.schoolId) {
          schoolId = String(session.schoolId);
        }
      }
    }

    // 1. Independent Main Admin PWA Icon
    if (isMainAdminPortal) {
      const settings = await getMongoPlatformSettings();
      const ma = normalizeMainAdminBranding(settings?.mainAdminBranding);
      const maBuffer = ma.logoUrl ? decodeStoredLogoDataUrl(ma.logoUrl) : null;
      if (maBuffer) {
        const logoShape = normalizeLogoShape(ma.logoShape);
        const pngBuffer = await generatePwaIconPng(maBuffer, {
          size,
          purpose,
          logoShape,
          backgroundColor: ma.backgroundColor || '#FFFFFF',
        });
        const isImmutableMatch =
          Boolean(requestedVersion) &&
          Boolean(ma.logoVersion) &&
          requestedVersion === String(ma.logoVersion);
        return new NextResponse(pngBuffer, {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Content-Length': String(pngBuffer.length),
            'Cache-Control': isImmutableMatch
              ? 'public, max-age=31536000, immutable'
              : 'no-cache, no-store, must-revalidate',
            'X-Content-Type-Options': 'nosniff',
            'X-School-Icon-Portal': 'main-admin',
            'X-School-Icon-Shape': logoShape,
          },
        });
      }
    }

    // 2. Tenant-Isolated School PWA Icon (prefers mobileAppLogoUrl, falls back to logoUrl)
    if (!isMainAdminPortal && schoolId && /^[a-zA-Z0-9_-]{1,64}$/.test(schoolId)) {
      const school = await getMongoSchoolById(schoolId);
      if (school && school.status !== 'deleted' && school.approvalStatus !== 'rejected') {
        const effective = getEffectiveSchoolMobileLogo(school);
        const logoBuffer = effective.url ? decodeStoredLogoDataUrl(effective.url) : null;
        if (logoBuffer) {
          const logoShape = normalizeLogoShape(effective.shape);
          const pngBuffer = await generatePwaIconPng(logoBuffer, {
            size,
            purpose,
            logoShape,
            backgroundColor: '#FFFFFF',
          });

          const isImmutableVersionMatch =
            Boolean(requestedVersion) &&
            Boolean(effective.version) &&
            requestedVersion === String(effective.version);

          return new NextResponse(pngBuffer, {
            status: 200,
            headers: {
              'Content-Type': 'image/png',
              'Content-Length': String(pngBuffer.length),
              'Cache-Control': isImmutableVersionMatch
                ? 'public, max-age=31536000, immutable'
                : 'no-cache, no-store, must-revalidate',
              'X-Content-Type-Options': 'nosniff',
              'X-School-Icon-Portal': 'school',
              'X-School-Icon-Tenant': school.id,
              'X-School-Icon-Source': effective.source,
              'X-School-Icon-Shape': logoShape,
            },
          });
        }
      }
    }

    const fallback = await readFallbackIcon(size, purpose);
    return new NextResponse(fallback, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(fallback.length),
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    try {
      const fallback = await readFallbackIcon(size, purpose);
      return new NextResponse(fallback, {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      });
    } catch {
      return new NextResponse('Icon unavailable', { status: 404 });
    }
  }
}
