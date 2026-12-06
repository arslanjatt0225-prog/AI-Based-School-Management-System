import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope, sanitizeUrl } from '@/lib/server/auth';
import { enforceTenantOperation, getSchoolById, saveSchool } from '@/lib/server/saas';

export async function PATCH(request, context) {
  try {
    const { schoolId } = await context.params;
    const { ctx, errorResponse } = requireSchoolScope(request, schoolId, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const school = getSchoolById(db, schoolId);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const body = await request.json();
    const updated = {
      ...school,
      ...body,
      id: school.id,
      code: school.code,
      status: school.status,
      subscriptionPlan: school.subscriptionPlan,
      settings: body.settings ? { ...(school.settings || {}), ...body.settings } : school.settings,
      theme: body.theme ? { ...(school.theme || {}), ...body.theme } : school.theme,
    };
    if (body.logoUrl !== undefined) updated.logoUrl = sanitizeUrl(body.logoUrl);

    saveSchool(db, updated);
    appendAuditLog(db, {
      schoolId,
      schoolName: updated.name,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Updated institution settings for "${updated.name}"`,
      module: 'Settings',
      targetType: 'school',
      targetId: schoolId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, school: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update settings' }, { status: 500 });
  }
}
