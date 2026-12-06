import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  upsertDoc,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';
import { computeEffectiveSubscriptionStatus, toIsoDate } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

const ALLOWED_STATUSES = ['active', 'inactive', 'suspended', 'pending'];

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const body = sanitizePayload(await request.json()) || {};
    const status = safeString(body.status || '', 32).toLowerCase();
    const reason = safeString(body.reason || '', 300);

    if (!ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ success: false, error: 'Invalid status value.' }, { status: 400 });
    }

    const school = await getMongoSchoolById(safeId);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const now = new Date().toISOString();
    const updated = {
      ...school,
      status,
      suspensionReason: status === 'suspended' ? reason || 'Suspended by Platform Super Admin.' : '',
      suspendedAt: status === 'suspended' ? now : null,
      updatedAt: now,
    };

    const sub = await findOrCreateMongoSubscription(updated);
    if (status === 'suspended') {
      sub.status = 'suspended';
    } else if (sub.status === 'suspended' && status === 'active') {
      sub.status = computeEffectiveSubscriptionStatus({ ...sub, status: 'active' }, 'active');
    }
    sub.updatedAt = toIsoDate(new Date());
    updated.subscriptionStatus = sub.status;

    await Promise.all([
      upsertDoc('schools', { id: safeId }, updated),
      upsertDoc('subscriptions', { schoolId: safeId }, sub),
    ]);

    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Changed status of "${updated.name}" to ${status}${reason ? ` — ${reason}` : ''}`,
      module: 'Super Admin',
      severity: status === 'suspended' ? 'warning' : 'info',
      targetType: 'school',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    const subscription = await enrichMongoSubscription(sub, updated);
    return NextResponse.json({
      success: true,
      school: updated,
      subscription,
      auditLog,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update school status' }, { status: 500 });
  }
}
