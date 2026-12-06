import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin } from '@/lib/server/auth';
import { getSchoolById, saveSchool, enrichSubscription, findOrCreateSchoolSubscription, saveSubscription } from '@/lib/server/saas';
import { computeEffectiveSubscriptionStatus, toIsoDate } from '@/lib/subscriptionUtils';

const ALLOWED_STATUSES = ['active', 'inactive', 'suspended', 'pending'];

export async function PATCH(request, context) {
  const { ctx, errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const status = String(body.status || '').trim().toLowerCase();
  const reason = String(body.reason || '').trim();

  if (!ALLOWED_STATUSES.includes(status)) {
    return NextResponse.json({ success: false, error: 'Invalid status value.' }, { status: 400 });
  }

  const db = getDb();
  const school = getSchoolById(db, id);
  if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

  const updated = {
    ...school,
    status,
    suspensionReason: status === 'suspended' ? reason || 'Suspended by Platform Super Admin.' : '',
    suspendedAt: status === 'suspended' ? new Date().toISOString() : undefined,
  };
  saveSchool(db, updated);

  const sub = findOrCreateSchoolSubscription(db, updated);
  if (status === 'suspended') {
    sub.status = 'suspended';
  } else if (sub.status === 'suspended' && status === 'active') {
    sub.status = computeEffectiveSubscriptionStatus({ ...sub, status: 'active' }, 'active');
  }
  sub.updatedAt = toIsoDate(new Date());
  saveSubscription(db, sub);

  const auditLog = appendAuditLog(db, {
    schoolId: id,
    schoolName: updated.name,
    actorName: ctx.userName,
    actorRole: 'Super Admin',
    action: `Changed status of "${updated.name}" to ${status}${reason ? ` — ${reason}` : ''}`,
    module: 'Super Admin',
    status: status === 'suspended' ? 'warning' : 'success',
    targetType: 'school',
    targetId: id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({
    success: true,
    school: updated,
    subscription: enrichSubscription(db, sub, updated),
    auditLog,
  });
}
