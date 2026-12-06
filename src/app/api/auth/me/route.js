import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import {
  findOneDoc,
  getMongoSchoolById,
  getMongoPlatformSettings,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  publicUserFromMongo,
} from '@/lib/mongodb/repo';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const [userDoc, school, platformSettings] = await Promise.all([
      findOneDoc('users', { id: ctx.userId }, { includeSensitive: true }),
      getMongoSchoolById(ctx.schoolId),
      getMongoPlatformSettings(),
    ]);

    const subscription = school
      ? await enrichMongoSubscription(await findOrCreateMongoSubscription(school), school, { settings: platformSettings })
      : null;

    return NextResponse.json({
      success: true,
      user: userDoc
        ? { ...publicUserFromMongo(userDoc), role: ctx.role, schoolId: ctx.schoolId }
        : { id: ctx.userId, email: ctx.email, fullName: ctx.userName, role: ctx.role, schoolId: ctx.schoolId, isActive: true },
      school,
      subscription,
      platformSettings,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load profile' }, { status: 500 });
  }
}
