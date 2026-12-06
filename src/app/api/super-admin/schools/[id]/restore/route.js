import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin } from '@/lib/server/auth';
import { getSchoolById, saveSchool, findOrCreateSchoolSubscription, saveSubscription, enrichSubscription } from '@/lib/server/saas';
import { computeEffectiveSubscriptionStatus, toIsoDate } from '@/lib/subscriptionUtils';

export async function POST(request, context) {
  const { ctx, errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const db = getDb();
  const school = getSchoolById(db, id);
  if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

  const restoredStatus = school.previousStatus && school.previousStatus !== 'deleted' ? school.previousStatus : 'active';
  const restored = {
    ...school,
    status: restoredStatus === 'suspended' ? 'active' : restoredStatus,
    deletedAt: null,
    deletedBy: undefined,
    deleteReason: undefined,
    suspensionReason: '',
  };
  saveSchool(db, restored);

  const sub = findOrCreateSchoolSubscription(db, restored);
  if (sub.status === 'suspended' || sub.status === 'cancelled') {
    sub.status = computeEffectiveSubscriptionStatus({ ...sub, status: 'active' }, restored.status);
    sub.updatedAt = toIsoDate(new Date());
    saveSubscription(db, sub);
  }

  const auditLog = appendAuditLog(db, {
    schoolId: id,
    schoolName: restored.name,
    actorName: ctx.userName,
    actorRole: 'Super Admin',
    action: `Restored archived school "${restored.name}" (${restored.code})`,
    module: 'Super Admin',
    targetType: 'school',
    targetId: id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({
    success: true,
    school: restored,
    subscription: enrichSubscription(db, sub, restored),
    auditLog,
  });
}
