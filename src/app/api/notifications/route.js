import { NextResponse } from 'next/server';
import { listCollection, upsertDoc, enforceMongoTenantOperation } from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const isAll = ctx.role === 'super-admin' && !requestedSchoolId;
  const notifications = await listCollection('notifications', isAll ? {} : { schoolId }, { sort: { createdAt: -1 }, limit: 200 });
  return NextResponse.json({ success: true, notifications, total: notifications.length });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
      'teacher',
      'accountant',
      'receptionist',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'send_notification', ctx.role);
    if (!check.allowed) return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });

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
