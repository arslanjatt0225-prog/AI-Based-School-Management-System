import { NextResponse } from 'next/server';
import { getMongoSchoolById } from '@/lib/mongodb/repo';
import { normalizeLogoShape } from '@/lib/server/logoValidator';
import {
  normalizeSchoolAbbreviation,
  getSchoolBrandingVersion,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

/**
 * GET /api/public/school-branding?schoolId=<id>
 * Minimal public branding endpoint used ONLY when a user opens an installed school PWA
 * (/?schoolId=<id>) before logging in. Returns ONLY visual branding — zero private data,
 * zero user records, zero school directory listing.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const schoolId = String(searchParams.get('schoolId') || '').trim();
    if (!schoolId || !/^[a-zA-Z0-9_-]{1,64}$/.test(schoolId)) {
      return NextResponse.json({ success: false, error: 'Valid schoolId is required.' }, { status: 400 });
    }

    const school = await getMongoSchoolById(schoolId);
    if (!school || school.status === 'deleted' || school.approvalStatus === 'rejected') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    return NextResponse.json(
      {
        success: true,
        branding: {
          id: school.id,
          name: school.name,
          appShortName: normalizeSchoolAbbreviation(school.appShortName, school.name),
          campusName: school.campusName || '',
          logoUrl: school.logoUrl || '',
          logoShape: normalizeLogoShape(school.logoShape),
          logoVersion: school.logoVersion || '',
          brandingVersion: getSchoolBrandingVersion(school),
          primaryColor: school.primaryColor || '#4F46E5',
          secondaryColor: school.secondaryColor || '#141A3B',
          accentColor: school.accentColor || '#7C3AED',
        },
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        },
      }
    );
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to load branding.' }, { status: 500 });
  }
}
