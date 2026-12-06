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

export const dynamic = 'force-dynamic';

/**
 * POST /api/tenants/[schoolId]/logo
 * Upload or replace a school's logo (strictly <= 50 KB, PNG/JPG/JPEG/WebP).
 * Accepts either multipart/form-data (file + optional logoShape) or JSON (logoDataUrl/logoUrl + optional logoShape).
 * School Admins can ONLY modify their own schoolId (never trusts client-supplied schoolId).
 */
export async function POST(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const requestedSchoolId = safeString(rawSchoolId, 64);

    // Enforces authentication, role ('super-admin' | 'school-admin'), and strict tenant ownership
    const { ctx, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    // For School Admins, ALWAYS bind to authenticated session's schoolId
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
    let nextShape = school.logoShape === 'circle' ? 'circle' : 'square';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') || formData.get('logo');
      const shapeField = formData.get('logoShape');
      if (shapeField !== null && shapeField !== '') {
        if (!isValidLogoShape(shapeField)) {
          return NextResponse.json(
            { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
            { status: 400 }
          );
        }
        nextShape = normalizeLogoShape(shapeField);
      }

      if (!file || typeof file.arrayBuffer !== 'function') {
        return NextResponse.json(
          { success: false, error: 'Please select a PNG, JPG, JPEG, or WebP logo file.' },
          { status: 400 }
        );
      }

      // Fast reject before reading huge uploads into memory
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

      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      validation = await validateLogoBuffer(buffer, file.type || '', ctx.userName || ctx.email);
    } else {
      const body = (await request.json().catch(() => null)) || {};
      if (body.logoShape !== undefined) {
        if (!isValidLogoShape(body.logoShape)) {
          return NextResponse.json(
            { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
            { status: 400 }
          );
        }
        nextShape = normalizeLogoShape(body.logoShape);
      }
      const rawLogo = body.logoDataUrl ?? body.logoUrl;
      if (!rawLogo) {
        return NextResponse.json(
          { success: false, error: 'Logo image data is required.' },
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
          error: validation?.error || 'Invalid school logo file.',
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const updated = {
      ...school,
      id: school.id,
      logoUrl: validation.dataUrl,
      logoShape: nextShape,
      logoMeta: validation.logoMeta,
      logoVersion: validation.logoVersion,
      updatedAt: now,
    };

    await upsertDoc('schools', { id: targetSchoolId }, updated);

    await appendMongoAuditLog({
      schoolId: targetSchoolId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ctx.role,
      action: validation.cleared
        ? `Cleared school logo for "${updated.name}"`
        : `Uploaded school logo (${validation.logoMeta.sizeKb} KB, ${nextShape}) for "${updated.name}"`,
      module: 'Branding',
      targetType: 'school',
      targetId: targetSchoolId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      school: updated,
      logoUrl: updated.logoUrl,
      logoShape: updated.logoShape,
      logoMeta: updated.logoMeta,
      logoVersion: updated.logoVersion,
      pwaIcons: {
        manifest: `/api/manifest?schoolId=${encodeURIComponent(targetSchoolId)}&v=${encodeURIComponent(updated.logoVersion)}`,
        icon192: `/api/pwa/icon?schoolId=${encodeURIComponent(targetSchoolId)}&size=192&purpose=any&v=${encodeURIComponent(updated.logoVersion)}`,
        icon512: `/api/pwa/icon?schoolId=${encodeURIComponent(targetSchoolId)}&size=512&purpose=any&v=${encodeURIComponent(updated.logoVersion)}`,
        maskable512: `/api/pwa/icon?schoolId=${encodeURIComponent(targetSchoolId)}&size=512&purpose=maskable&v=${encodeURIComponent(updated.logoVersion)}`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to upload school logo.' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/tenants/[schoolId]/logo
 * Update logo display shape ('square' | 'circle') without re-uploading the image.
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
    if (!isValidLogoShape(body.logoShape)) {
      return NextResponse.json(
        { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
        { status: 400 }
      );
    }

    const nextShape = normalizeLogoShape(body.logoShape);
    const nextVersion = buildLogoVersion(school.logoMeta?.sha256 || nextShape);
    const now = new Date().toISOString();

    const updated = {
      ...school,
      id: school.id,
      logoShape: nextShape,
      logoVersion: nextVersion,
      updatedAt: now,
    };

    await upsertDoc('schools', { id: targetSchoolId }, updated);

    await appendMongoAuditLog({
      schoolId: targetSchoolId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ctx.role,
      action: `Changed school logo shape to "${nextShape}" for "${updated.name}"`,
      module: 'Branding',
      targetType: 'school',
      targetId: targetSchoolId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      school: updated,
      logoShape: updated.logoShape,
      logoVersion: updated.logoVersion,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update logo display shape.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/tenants/[schoolId]/logo
 * Remove a school's custom uploaded logo and revert to the default placeholder.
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

    const now = new Date().toISOString();
    const nextVersion = buildLogoVersion('removed');
    const updated = {
      ...school,
      id: school.id,
      logoUrl: '',
      logoMeta: null,
      logoVersion: nextVersion,
      updatedAt: now,
    };

    await upsertDoc('schools', { id: targetSchoolId }, updated);

    await appendMongoAuditLog({
      schoolId: targetSchoolId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ctx.role,
      action: `Removed custom school logo for "${updated.name}"`,
      module: 'Branding',
      targetType: 'school',
      targetId: targetSchoolId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      school: updated,
      logoUrl: '',
      logoMeta: null,
      logoVersion: nextVersion,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to remove school logo.' },
      { status: 500 }
    );
  }
}
