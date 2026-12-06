import { NextResponse } from 'next/server';
import { getMongoSchoolById, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSchoolScope } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const schoolId = safeString(rawSchoolId, 64);
    const { ctx, errorResponse } = requireSchoolScope(request, schoolId);
    if (errorResponse) return errorResponse;

    const body = sanitizePayload(await request.json().catch(() => ({}))) || {};
    const school = await getMongoSchoolById(schoolId);
    const log = await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || safeString(body.schoolName || 'School', 160),
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: safeString(body.action || 'Activity logged', 400),
      module: safeString(body.module || 'System', 80),
      severity: body.status === 'warning' ? 'warning' : body.status === 'error' ? 'critical' : 'info',
      targetType: safeString(body.targetType || '', 60),
      targetId: safeString(body.targetId || '', 80),
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ success: true, log }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to record audit log' }, { status: 500 });
  }
}
