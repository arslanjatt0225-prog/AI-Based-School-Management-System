import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  upsertDoc,
  enforceMongoTenantOperation,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSchoolScope, sanitizeUrl } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const schoolId = safeString(rawSchoolId, 64);
    const { ctx, errorResponse } = requireSchoolScope(request, schoolId, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const school = await getMongoSchoolById(schoolId);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const body = sanitizePayload(await request.json()) || {};
    const { id: _id, _id: _mongoId, code: _code, status: _status, subscriptionPlan: _plan, ...rest } = body;
    const updated = {
      ...school,
      ...rest,
      id: school.id,
      code: school.code,
      status: school.status,
      subscriptionPlan: school.subscriptionPlan,
      settings: body.settings ? { ...(school.settings || {}), ...body.settings } : school.settings,
      theme: body.theme ? { ...(school.theme || {}), ...body.theme } : school.theme,
      updatedAt: new Date().toISOString(),
    };
    if (body.logoUrl !== undefined) updated.logoUrl = sanitizeUrl(body.logoUrl);

    await upsertDoc('schools', { id: schoolId }, updated);
    await appendMongoAuditLog({
      schoolId,
      schoolName: updated.name,
      actorId: ctx.userId,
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
