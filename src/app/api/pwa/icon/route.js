import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getMongoSchoolById } from '@/lib/mongodb/repo';
import { getAuthContext } from '@/lib/server/auth';
import {
  decodeStoredLogoDataUrl,
  generatePwaIconPng,
  normalizeLogoShape,
} from '@/lib/server/logoValidator';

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
 * GET /api/pwa/icon?schoolId=<id>&size=192|512|180&purpose=any|maskable&v=<version>
 * Dynamically generates crisp school-specific PNG PWA app icons from the school's uploaded logo.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const rawSize = Number(searchParams.get('size') || 512);
  const size = rawSize === 192 ? 192 : rawSize === 180 ? 180 : 512;
  const purpose = searchParams.get('purpose') === 'maskable' ? 'maskable' : 'any';
  const requestedVersion = String(searchParams.get('v') || '').trim();

  try {
    let schoolId = String(searchParams.get('schoolId') || '').trim();
    if (!schoolId) {
      const session = getAuthContext(request);
      if (session?.authenticated && session.schoolId && session.role !== 'super-admin') {
        schoolId = String(session.schoolId);
      }
    }

    let school = null;
    if (schoolId && /^[a-zA-Z0-9_-]{1,64}$/.test(schoolId)) {
      const found = await getMongoSchoolById(schoolId);
      if (found && found.status !== 'deleted') {
        school = found;
      }
    }

    const logoBuffer = school?.logoUrl ? decodeStoredLogoDataUrl(school.logoUrl) : null;
    if (logoBuffer) {
      const logoShape = normalizeLogoShape(school.logoShape);
      const pngBuffer = await generatePwaIconPng(logoBuffer, {
        size,
        purpose,
        logoShape,
        backgroundColor: '#FFFFFF',
      });

      const isImmutableVersionMatch =
        Boolean(requestedVersion) &&
        Boolean(school.logoVersion) &&
        requestedVersion === String(school.logoVersion);

      return new NextResponse(pngBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Content-Length': String(pngBuffer.length),
          'Cache-Control': isImmutableVersionMatch
            ? 'public, max-age=31536000, immutable'
            : 'no-cache, no-store, must-revalidate',
          'X-Content-Type-Options': 'nosniff',
          'X-School-Icon-Tenant': school.id,
          'X-School-Icon-Shape': logoShape,
        },
      });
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
