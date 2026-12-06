import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { getSchoolById } from '@/lib/server/saas';

export async function POST(request, context) {
  const { schoolId } = await context.params;
  const { ctx, errorResponse } = requireSchoolScope(request, schoolId);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));
  const db = getDb();
  const school = getSchoolById(db, schoolId);
  const log = appendAuditLog(db, {
    schoolId,
    schoolName: school?.name || body.schoolName || 'School',
    actorName: body.actorName || ctx.userName,
    actorRole: body.actorRole || ctx.role,
    action: String(body.action || 'Activity logged').slice(0, 400),
    module: String(body.module || 'System').slice(0, 80),
    status: body.status || 'success',
    targetType: body.targetType || null,
    targetId: body.targetId || null,
    ipAddress: ctx.ip,
  });
  return NextResponse.json({ success: true, log }, { status: 201 });
}
