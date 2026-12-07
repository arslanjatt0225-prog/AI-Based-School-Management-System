import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  upsertDoc,
  enforceMongoTenantOperation,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { safeString } from '@/lib/mongodb/tenantScope';
import { requireSchoolScope } from '@/lib/server/auth';
import {
  MAX_LOGO_BYTES,
  validateLogoBuffer,
  validateLogoInput,
  normalizeLogoShape,
  isValidLogoShape,
  buildLogoVersion,
} from '@/lib/server/logoValidator';
import {
  generateSchoolAbbreviation,
  isValidSchoolAbbreviation,
  normalizeSchoolAbbreviation,
  getSchoolBrandingVersion,
  getSchoolPwaIconVersion,
  getEffectiveSchoolMobileLogo,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

function buildSchoolMobileBrandingDto(school) {
  const effective = getEffectiveSchoolMobileLogo(school);
  const appShortName = normalizeSchoolAbbreviation(school.appShortName, school.name);
  const suggestedAbbreviation = generateSchoolAbbreviation(school.name);
  const brandingVersion = getSchoolBrandingVersion(school);
  const iconVer = getSchoolPwaIconVersion(school) || effective.version || brandingVersion;
  return {
    schoolId: school.id,
    schoolName: school.name,
    appShortName,
    suggestedAbbreviation,
    mobileAppLogoUrl: school.mobileAppLogoUrl || '',
    mobileAppLogoShape: normalizeLogoShape(school.mobileAppLogoShape || school.logoShape),
    mobileAppLogoMeta: school.mobileAppLogoMeta || null,
    mobileAppLogoVersion: school.mobileAppLogoVersion || '',
    fallbackSchoolLogoUrl: school.logoUrl || '',
    fallbackSchoolLogoShape: normalizeLogoShape(school.logoShape),
    effectiveLogoUrl: effective.url,
    effectiveLogoShape: effective.shape,
    effectiveLogoSource: effective.source,
    brandingVersion,
    pwaIcons: {
      manifest: `/api/pwa/manifest/${encodeURIComponent(school.id)}?v=${encodeURIComponent(brandingVersion)}`,
      icon192: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=192&purpose=any&v=${encodeURIComponent(iconVer)}`,
      maskable192: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=192&purpose=maskable&v=${encodeURIComponent(iconVer)}`,
      icon384: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=384&purpose=any&v=${encodeURIComponent(iconVer)}`,
      icon512: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=512&purpose=any&v=${encodeURIComponent(iconVer)}`,
      maskable512: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=512&purpose=maskable&v=${encodeURIComponent(iconVer)}`,
      apple180: `/api/pwa/icon?schoolId=${encodeURIComponent(school.id)}&size=180&purpose=any&v=${encodeURIComponent(iconVer)}`,
    },
  };
}

/**
 * GET /api/tenants/[schoolId]/mobile-branding
 * Returns the school's mobile app branding (abbreviation + separate mobile logo with fallback info).
 * School Admin can ONLY read their own school; Main Admin can read any school.
 */
export async function GET(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const requestedSchoolId = safeString(rawSchoolId, 64);

    const { ctx, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const targetSchoolId = ctx.role === 'super-admin' ? requestedSchoolId : ctx.schoolId;
    const school = await getMongoSchoolById(targetSchoolId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      branding: buildSchoolMobileBrandingDto(school),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load school mobile branding.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/tenants/[schoolId]/mobile-branding
 * Uploads/replaces a school's dedicated mobile app logo (strictly <= 50 KB, PNG/JPG/JPEG/WebP)
 * and optionally sets appShortName and mobileAppLogoShape.
 * Does NOT overwrite the school's main website logo.
 */
export async function POST(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const requestedSchoolId = safeString(rawSchoolId, 64);

    const { ctx, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const targetSchoolId = ctx.role === 'super-admin' ? requestedSchoolId : ctx.schoolId;

    const check = await enforceMongoTenantOperation(targetSchoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json(
        { success: false, code: check.code, error: check.error },
        { status: check.status || 403 }
      );
    }

    const school = await getMongoSchoolById(targetSchoolId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const contentType = String(request.headers.get('content-type') || '').toLowerCase();
    let validation = null;
    let nextShape = normalizeLogoShape(school.mobileAppLogoShape || school.logoShape);
    let nextShortName = normalizeSchoolAbbreviation(school.appShortName, school.name);

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') || formData.get('logo');
      const shapeField = formData.get('mobileAppLogoShape') ?? formData.get('logoShape');
      const shortField = formData.get('appShortName');

      if (shapeField !== null && shapeField !== '') {
        if (!isValidLogoShape(shapeField)) {
          return NextResponse.json(
            { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
            { status: 400 }
          );
        }
        nextShape = normalizeLogoShape(shapeField);
      }
      if (shortField !== null) {
        if (!isValidSchoolAbbreviation(shortField)) {
          return NextResponse.json(
            { success: false, error: 'App abbreviation must be 1–12 characters (letters, numbers, spaces, ., &, or -).' },
            { status: 400 }
          );
        }
        nextShortName = normalizeSchoolAbbreviation(shortField, school.name);
      }
      if (!file || typeof file.arrayBuffer !== 'function') {
        return NextResponse.json(
          { success: false, error: 'Please select a PNG, JPG, JPEG, or WebP logo file (max 50 KB).' },
          { status: 400 }
        );
      }
      if (typeof file.size === 'number' && file.size > MAX_LOGO_BYTES) {
        const sizeKb = Math.round((file.size / 1024) * 10) / 10;
        return NextResponse.json(
          {
            success: false,
            code: 'LOGO_TOO_LARGE',
            sizeBytes: file.size,
            sizeKb,
            maxBytes: MAX_LOGO_BYTES,
            error: `Logo file size (${sizeKb} KB) exceeds the maximum allowed limit of 50 KB.`,
          },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      validation = await validateLogoBuffer(buffer, file.type || '', ctx.userName || ctx.email);
    } else {
      const body = (await request.json().catch(() => null)) || {};
      const shapeField = body.mobileAppLogoShape ?? body.logoShape;
      if (shapeField !== undefined) {
        if (!isValidLogoShape(shapeField)) {
          return NextResponse.json(
            { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
            { status: 400 }
          );
        }
        nextShape = normalizeLogoShape(shapeField);
      }
      if (body.appShortName !== undefined) {
        if (!isValidSchoolAbbreviation(body.appShortName)) {
          return NextResponse.json(
            { success: false, error: 'App abbreviation must be 1–12 characters (letters, numbers, spaces, ., &, or -).' },
            { status: 400 }
          );
        }
        nextShortName = normalizeSchoolAbbreviation(body.appShortName, school.name);
      }
      const rawLogo = body.logoDataUrl ?? body.mobileAppLogoUrl ?? body.logoUrl;
      if (!rawLogo) {
        return NextResponse.json(
          { success: false, error: 'Mobile app logo image data is required.' },
          { status: 400 }
        );
      }
      validation = await validateLogoInput(rawLogo, ctx.userName || ctx.email);
    }

    if (!validation || !validation.valid) {
      return NextResponse.json(
        {
          success: false,
          code: validation?.code || 'INVALID_LOGO',
          sizeBytes: validation?.sizeBytes,
          sizeKb: validation?.sizeKb,
          maxBytes: MAX_LOGO_BYTES,
          error: validation?.error || 'Invalid mobile app logo file.',
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const updated = {
      ...school,
      id: school.id,
      appShortName: nextShortName,
      mobileAppLogoUrl: validation.dataUrl,
      mobileAppLogoShape: nextShape,
      mobileAppLogoMeta: validation.logoMeta,
      mobileAppLogoVersion: validation.logoVersion,
      updatedAt: now,
    };
    updated.brandingVersion = getSchoolBrandingVersion(updated);

    await upsertDoc('schools', { id: targetSchoolId }, updated);

    await appendMongoAuditLog({
      schoolId: targetSchoolId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ctx.role,
      action: `Uploaded mobile app logo (${validation.logoMeta?.sizeKb || 0} KB, ${nextShape}, short="${nextShortName}") for "${updated.name}"`,
      module: 'Branding',
      targetType: 'school_mobile_branding',
      targetId: targetSchoolId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      school: updated,
      branding: buildSchoolMobileBrandingDto(updated),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to upload school mobile app logo.' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/tenants/[schoolId]/mobile-branding
 * Updates school's appShortName and/or mobileAppLogoShape without re-uploading an image.
 */
export async function PATCH(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const requestedSchoolId = safeString(rawSchoolId, 64);

    const { ctx, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const targetSchoolId = ctx.role === 'super-admin' ? requestedSchoolId : ctx.schoolId;

    const check = await enforceMongoTenantOperation(targetSchoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json(
        { success: false, code: check.code, error: check.error },
        { status: check.status || 403 }
      );
    }

    const school = await getMongoSchoolById(targetSchoolId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const body = (await request.json().catch(() => null)) || {};
    const shapeField = body.mobileAppLogoShape ?? body.logoShape;
    const hasShort = body.appShortName !== undefined;
    const hasShape = shapeField !== undefined;

    if (!hasShort && !hasShape) {
      return NextResponse.json(
        { success: false, error: 'Provide appShortName or mobileAppLogoShape to update.' },
        { status: 400 }
      );
    }
    if (hasShort && !isValidSchoolAbbreviation(body.appShortName)) {
      return NextResponse.json(
        { success: false, error: 'App abbreviation must be 1–12 characters (letters, numbers, spaces, ., &, or -).' },
        { status: 400 }
      );
    }
    if (hasShape && !isValidLogoShape(shapeField)) {
      return NextResponse.json(
        { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
        { status: 400 }
      );
    }

    const nextShortName = hasShort
      ? normalizeSchoolAbbreviation(body.appShortName, school.name)
      : normalizeSchoolAbbreviation(school.appShortName, school.name);
    const nextShape = hasShape
      ? normalizeLogoShape(shapeField)
      : normalizeLogoShape(school.mobileAppLogoShape || school.logoShape);
    const nextMobileVer = hasShape && school.mobileAppLogoUrl
      ? buildLogoVersion(school.mobileAppLogoMeta?.sha256 || nextShape)
      : school.mobileAppLogoVersion || '';

    const updated = {
      ...school,
      id: school.id,
      appShortName: nextShortName,
      mobileAppLogoShape: nextShape,
      mobileAppLogoVersion: nextMobileVer,
      updatedAt: new Date().toISOString(),
    };
    updated.brandingVersion = getSchoolBrandingVersion(updated);

    await upsertDoc('schools', { id: targetSchoolId }, updated);

    await appendMongoAuditLog({
      schoolId: targetSchoolId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ctx.role,
      action: `Updated mobile app branding (short="${nextShortName}", shape="${nextShape}") for "${updated.name}"`,
      module: 'Branding',
      targetType: 'school_mobile_branding',
      targetId: targetSchoolId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      school: updated,
      branding: buildSchoolMobileBrandingDto(updated),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update school mobile branding.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/tenants/[schoolId]/mobile-branding
 * Removes dedicated mobile app logo (falling back to main school logo).
 * If `?reset=true`, also resets appShortName to the auto-suggested abbreviation and shape to square.
 */
export async function DELETE(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const requestedSchoolId = safeString(rawSchoolId, 64);

    const { ctx, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const targetSchoolId = ctx.role === 'super-admin' ? requestedSchoolId : ctx.schoolId;

    const check = await enforceMongoTenantOperation(targetSchoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json(
        { success: false, code: check.code, error: check.error },
        { status: check.status || 403 }
      );
    }

    const school = await getMongoSchoolById(targetSchoolId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const fullReset = searchParams.get('reset') === 'true';

    const updated = {
      ...school,
      id: school.id,
      mobileAppLogoUrl: '',
      mobileAppLogoMeta: null,
      mobileAppLogoVersion: '',
      mobileAppLogoShape: fullReset ? 'square' : normalizeLogoShape(school.logoShape),
      appShortName: fullReset
        ? generateSchoolAbbreviation(school.name)
        : normalizeSchoolAbbreviation(school.appShortName, school.name),
      updatedAt: new Date().toISOString(),
    };
    updated.brandingVersion = getSchoolBrandingVersion(updated);

    await upsertDoc('schools', { id: targetSchoolId }, updated);

    await appendMongoAuditLog({
      schoolId: targetSchoolId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ctx.role,
      action: fullReset
        ? `Restored default mobile app branding for "${updated.name}"`
        : `Removed dedicated mobile app logo for "${updated.name}" (using school logo fallback)`,
      module: 'Branding',
      targetType: 'school_mobile_branding',
      targetId: targetSchoolId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      reset: fullReset,
      school: updated,
      branding: buildSchoolMobileBrandingDto(updated),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to clear school mobile app branding.' },
      { status: 500 }
    );
  }
}
