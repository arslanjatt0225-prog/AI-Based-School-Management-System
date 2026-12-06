import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  upsertDoc,
  enforceMongoTenantOperation,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSchoolScope } from '@/lib/server/auth';
import {
  validateLogoInput,
  normalizeLogoShape,
  isValidLogoShape,
  buildLogoVersion,
} from '@/lib/server/logoValidator';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const requestedSchoolId = safeString(rawSchoolId, 64);
    const { ctx, errorResponse } = requireSchoolScope(request, requestedSchoolId, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const schoolId = ctx.role === 'super-admin' ? requestedSchoolId : ctx.schoolId;

    const check = await enforceMongoTenantOperation(schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const school = await getMongoSchoolById(schoolId);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const body = sanitizePayload(await request.json()) || {};
    const {
      id: _id,
      _id: _mongoId,
      code: _code,
      status: _status,
      approvalStatus: _approval,
      subscriptionPlan: _plan,
      logoMeta: _ignoredMeta,
      logoVersion: _ignoredVer,
      ...rest
    } = body;

    const updated = {
      ...school,
      ...rest,
      id: school.id,
      code: school.code,
      status: school.status,
      approvalStatus: school.approvalStatus,
      subscriptionPlan: school.subscriptionPlan,
      settings: body.settings ? { ...(school.settings || {}), ...body.settings } : school.settings,
      theme: body.theme ? { ...(school.theme || {}), ...body.theme } : school.theme,
      updatedAt: new Date().toISOString(),
    };

    if (body.logoShape !== undefined) {
      if (!isValidLogoShape(body.logoShape)) {
        return NextResponse.json(
          { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
          { status: 400 }
        );
      }
      updated.logoShape = normalizeLogoShape(body.logoShape);
      updated.logoVersion = buildLogoVersion(school.logoMeta?.sha256 || updated.logoShape);
    }

    if (body.logoUrl !== undefined) {
      // Only re-validate if logoUrl actually changed
      if (String(body.logoUrl || '') !== String(school.logoUrl || '')) {
        const logoCheck = await validateLogoInput(body.logoUrl, ctx.userName || ctx.email);
        if (!logoCheck.valid) {
          return NextResponse.json(
            { success: false, code: logoCheck.code, error: logoCheck.error },
            { status: 400 }
          );
        }
        updated.logoUrl = logoCheck.dataUrl;
        updated.logoMeta = logoCheck.logoMeta;
        updated.logoVersion = logoCheck.logoVersion;
      }
    }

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
