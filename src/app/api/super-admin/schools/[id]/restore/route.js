import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  upsertDoc,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { safeString } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';
import { computeEffectiveSubscriptionStatus, toIsoDate } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const school = await getMongoSchoolById(safeId);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const restoredStatus =
      school.previousStatus && school.previousStatus !== 'deleted' ? school.previousStatus : 'active';
    const restored = {
      ...school,
      status: restoredStatus === 'suspended' ? 'active' : restoredStatus,
      deletedAt: null,
      deletedBy: null,
      deleteReason: null,
      suspensionReason: '',
      updatedAt: new Date().toISOString(),
    };

    const sub = await findOrCreateMongoSubscription(restored);
    if (sub.status === 'suspended' || sub.status === 'cancelled') {
      sub.status = computeEffectiveSubscriptionStatus({ ...sub, status: 'active' }, restored.status);
      sub.updatedAt = toIsoDate(new Date());
      await upsertDoc('subscriptions', { schoolId: safeId }, sub);
    }
    restored.subscriptionStatus = sub.status;
    await upsertDoc('schools', { id: safeId }, restored);

    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: restored.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Restored archived school "${restored.name}" (${restored.code})`,
      module: 'Super Admin',
      targetType: 'school',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    const subscription = await enrichMongoSubscription(sub, restored);
    return NextResponse.json({
      success: true,
      school: restored,
      subscription,
      auditLog,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to restore school' }, { status: 500 });
  }
}
