import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import { requireAuth, publicUserDto } from '@/lib/server/auth';
import { getSchoolById, getPlatformSettings, enrichSubscription, findOrCreateSchoolSubscription } from '@/lib/server/saas';
import { evaluateSchoolPortalAccess } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(ctx.userId);
  if (!row) {
    return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
  }

  const school = getSchoolById(db, row.school_id);
  const settings = getPlatformSettings(db);
  const subscription = school ? enrichSubscription(db, findOrCreateSchoolSubscription(db, school), school) : null;
  const access = school ? evaluateSchoolPortalAccess(school, subscription, settings.expiryWarningDays) : null;

  return NextResponse.json({
    success: true,
    user: publicUserDto(row),
    authMode: ctx.authMode,
    school: school ? { id: school.id, code: school.code, name: school.name, status: school.status } : null,
    access,
  });
}
