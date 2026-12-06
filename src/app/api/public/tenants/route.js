import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import { getAllSchools, getPlatformSettings, enrichSubscription, findOrCreateSchoolSubscription } from '@/lib/server/saas';
import { evaluateSchoolPortalAccess } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = getDb();
    const settings = getPlatformSettings(db);
    const schools = getAllSchools(db, { includeDeleted: false });
    const tenants = schools.map((s) => {
      const sub = enrichSubscription(db, findOrCreateSchoolSubscription(db, s), s);
      const access = evaluateSchoolPortalAccess(s, sub, settings.expiryWarningDays);
      return {
        id: s.id,
        code: s.code,
        name: s.name,
        campusName: s.campusName || 'Main Campus',
        board: s.board || 'Federal Board (FBISE)',
        district: s.district || 'Islamabad',
        logoUrl: s.logoUrl || '',
        brandColor: s.brandColor || '#1e1b4b',
        status: s.status || 'active',
        subscriptionPlan: s.subscriptionPlan || sub?.planName || 'Standard',
        accessMode: access.accessMode,
      };
    });
    return NextResponse.json({ success: true, schools: tenants, tenants });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load tenants' }, { status: 500 });
  }
}
