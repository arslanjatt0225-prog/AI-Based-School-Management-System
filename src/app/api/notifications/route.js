import { NextResponse } from 'next/server';
import { listCollection, upsertDoc } from '@/lib/mongodb/repo';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const guard = await requireModulePermission(request, {
    moduleKey: 'notifications',
    action: 'view',
    targetSchoolId: requestedSchoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  const { ctx, isSuperAdmin, schoolId, linkedStudentIds } = guard;

  const isAll = isSuperAdmin && !requestedSchoolId;
  let notifications = await listCollection('notifications', isAll ? {} : { schoolId }, { sort: { createdAt: -1 }, limit: 200 });
  if (ctx.role === 'parent') {
    const childSet = new Set(linkedStudentIds || []);
    notifications = notifications.filter((n) => {
      const targetRole = String(n.targetRole || n.audience || '').toLowerCase();
      if (n.recipientUserId && n.recipientUserId !== ctx.userId) return false;
      if (n.studentId && !childSet.has(String(n.studentId))) return false;
      if (targetRole && !['all', 'parents', 'parent', 'students', 'student'].includes(targetRole)) return false;
      return true;
    });
  }
  return NextResponse.json({ success: true, notifications, total: notifications.length });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'notifications',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'send_notification',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, schoolId } = guard;

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const notification = {
      ...body,
      id,
      schoolId,
      sentBy: ctx.userName,
      status: body.status || 'sent',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };
    await upsertDoc('notifications', { id, schoolId }, notification);
    return NextResponse.json({ success: true, notification }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save notification' }, { status: 500 });
  }
}
