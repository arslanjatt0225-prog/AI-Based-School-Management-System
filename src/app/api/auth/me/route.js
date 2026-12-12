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
import { getEffectiveUserPermissions } from '@/lib/server/permissionGuard';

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

    if (userDoc && userDoc.isActive === false) {
      return NextResponse.json(
        { success: false, error: 'Account is deactivated.' },
        { status: 403 }
      );
    }

    const liveRole = userDoc?.role || ctx.role;
    const liveSchoolId = userDoc?.schoolId || ctx.schoolId;

    const [subscription, permState] = await Promise.all([
      school
        ? enrichMongoSubscription(await findOrCreateMongoSubscription(school), school, { settings: platformSettings })
        : Promise.resolve(null),
      getEffectiveUserPermissions({
        userId: ctx.userId,
        role: liveRole,
        schoolId: liveSchoolId,
        userDoc,
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        user: userDoc
          ? {
              ...publicUserFromMongo(userDoc),
              role: liveRole,
              schoolId: liveSchoolId,
              linkedStudentIds: permState.linkedStudentIds || [],
            }
          : {
              id: ctx.userId,
              email: ctx.email,
              fullName: ctx.userName,
              role: liveRole,
              schoolId: liveSchoolId,
              isActive: true,
              linkedStudentIds: [],
            },
        school,
        subscription,
        platformSettings,
        schoolEnabledModules: permState.schoolEnabledModules,
        schoolDisabledModules: permState.schoolDisabledModules,
        effectivePermissions: permState.effectivePermissions,
        linkedStudentIds: permState.linkedStudentIds || [],
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load profile' }, { status: 500 });
  }
}
