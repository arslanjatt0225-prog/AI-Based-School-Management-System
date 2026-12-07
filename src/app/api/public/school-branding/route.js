import { NextResponse } from 'next/server';
import { getMongoSchoolById, getMongoPlatformSettings } from '@/lib/mongodb/repo';
import { normalizeLogoShape } from '@/lib/server/logoValidator';
import {
  normalizeSchoolAbbreviation,
  normalizeMainAdminBranding,
  getMainAdminBrandingVersion,
  getMainAdminPwaIconVersion,
  getSchoolBrandingVersion,
  getSchoolPwaIconVersion,
  getEffectiveSchoolMobileLogo,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

/**
 * GET /api/public/school-branding?schoolId=<id>
 * GET /api/public/school-branding?portal=main-admin
 * Minimal public visual-only branding endpoint used ONLY when a user opens an
 * installed PWA shortcut before logging in. Zero private data, zero emails, zero directory listing.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const portal = String(searchParams.get('portal') || '').trim().toLowerCase();

    if (portal === 'main-admin') {
      const settings = await getMongoPlatformSettings();
      const ma = normalizeMainAdminBranding(settings?.mainAdminBranding);
      return NextResponse.json(
        {
          success: true,
          portal: 'main-admin',
          branding: {
            portal: 'main-admin',
            name: ma.appName,
            appShortName: ma.appShortName,
            campusName: 'SaaS Governance Console',
            logoUrl: ma.logoUrl,
            logoShape: ma.logoShape,
            logoVersion: ma.logoVersion,
            iconVersion: getMainAdminPwaIconVersion(ma) || ma.logoVersion,
            brandingVersion: getMainAdminBrandingVersion(ma),
            primaryColor: ma.themeColor || '#1E1B4B',
            secondaryColor: ma.themeColor || '#1E1B4B',
            accentColor: '#4F46E5',
          },
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' },
        }
      );
    }

    const schoolId = String(searchParams.get('schoolId') || '').trim();
    if (!schoolId || !/^[a-zA-Z0-9_-]{1,64}$/.test(schoolId)) {
      return NextResponse.json(
        { success: false, error: 'Valid schoolId or portal=main-admin is required.' },
        { status: 400 }
      );
    }

    const school = await getMongoSchoolById(schoolId);
    if (!school || school.status === 'deleted' || school.approvalStatus === 'rejected') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const effective = getEffectiveSchoolMobileLogo(school);

    return NextResponse.json(
      {
        success: true,
        portal: 'school',
        branding: {
          portal: 'school',
          id: school.id,
          name: school.name,
          appShortName: normalizeSchoolAbbreviation(school.appShortName, school.name),
          campusName: school.campusName || '',
          logoUrl: school.logoUrl || '',
          logoShape: normalizeLogoShape(school.logoShape),
          logoVersion: school.logoVersion || '',
          mobileAppLogoUrl: effective.url,
          mobileAppLogoShape: effective.shape,
          mobileAppLogoVersion: effective.version,
          mobileAppLogoSource: effective.source,
          iconVersion: getSchoolPwaIconVersion(school) || effective.version,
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
