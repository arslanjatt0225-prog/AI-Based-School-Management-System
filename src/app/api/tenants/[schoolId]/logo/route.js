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
  getEffectiveSchoolMobileLogo,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

const BRANDING_ROLES = new Set(['super-admin', 'school-admin']);

function buildPwaIcons(school) {
  const brandingVersion = getSchoolBrandingVersion(school);
  const effective = getEffectiveSchoolMobileLogo(school);
  const iconVer = effective.version || brandingVersion;
  const id = encodeURIComponent(school.id);
  const bv = encodeURIComponent(brandingVersion);
  const iv = encodeURIComponent(iconVer);
  return {
    manifest: `/api/pwa/manifest/${id}?v=${bv}`,
    icon192: `/api/pwa/icon?schoolId=${id}&size=192&purpose=any&v=${iv}`,
    icon512: `/api/pwa/icon?schoolId=${id}&size=512&purpose=any&v=${iv}`,
    maskable512: `/api/pwa/icon?schoolId=${id}&size=512&purpose=maskable&v=${iv}`,
    appleTouchIcon: `/api/pwa/icon?schoolId=${id}&size=180&purpose=any&v=${iv}`,
  };
}

function assertRole(ctx) {
  if (!BRANDING_ROLES.has(ctx.role)) {
    return NextResponse.json(
      { success: false, error: 'Only School Admin or Main Admin can manage school logo branding.' },
      { status: 403 }
    );
  }
  return null;
}

export async function GET(request, context) {
  try {
    const { schoolId } = await context.params;
    const safeId = safeString(schoolId, 64);
    const { errorResponse } = requireSchoolScope(request, safeId);
    if (errorResponse) return errorResponse;

    const school = await getMongoSchoolById(safeId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    return NextResponse.json(
      {
        success: true,
        logoUrl: school.logoUrl || '',
        logoShape: normalizeLogoShape(school.logoShape),
        logoMeta: school.logoMeta || null,
        logoVersion: school.logoVersion || '',
        appShortName: normalizeSchoolAbbreviation(school.appShortName, school.name),
        suggestedAbbreviation: generateSchoolAbbreviation(school.name),
        brandingVersion: getSchoolBrandingVersion(school),
        pwaIcons: buildPwaIcons(school),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load school logo.' },
      { status: 500 }
    );
  }
}

export async function POST(request, context) {
  try {
    const { schoolId } = await context.params;
    const safeId = safeString(schoolId, 64);
    const { ctx, errorResponse } = requireSchoolScope(request, safeId);
    if (errorResponse) return errorResponse;

    const roleErr = assertRole(ctx);
    if (roleErr) return roleErr;

    const targetId = ctx.role === 'super-admin' ? safeId : ctx.schoolId;
    if (!targetId || targetId !== safeId) {
      return NextResponse.json({ success: false, error: 'Cross-tenant access denied.' }, { status: 403 });
    }

    const guard = await enforceMongoTenantOperation(targetId, 'update_settings', ctx.role);
    if (!guard.allowed) {
      return NextResponse.json(
        { success: false, code: guard.code, error: guard.error || guard.reason || 'Branding locked by subscription policy.' },
        { status: guard.status || 403 }
      );
    }

    const school = await getMongoSchoolById(targetId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const contentType = String(request.headers.get('content-type') || '').toLowerCase();
    let validated = null;
    let rawShape;
    let rawShortName;

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = form.get('file') || form.get('logo');
      rawShape = form.get('logoShape');
      rawShortName = form.get('appShortName');

      if (!file || typeof file.arrayBuffer !== 'function') {
        return NextResponse.json(
          { success: false, error: 'Logo image file is required.', code: 'MISSING_FILE' },
          { status: 400 }
        );
      }
      if (typeof file.size === 'number' && file.size > MAX_LOGO_BYTES) {
        return NextResponse.json(
          {
            success: false,
            error: `Logo file size exceeds the strict 50 KB maximum (${Math.round(file.size / 1024)} KB).`,
            code: 'LOGO_TOO_LARGE',
          },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      validated = await validateLogoBuffer(buffer, file.type || '', ctx.email || ctx.userName || '');
    } else {
      const body = (await request.json().catch(() => null)) || {};
      const rawInput = body.logoDataUrl ?? body.logoUrl ?? body.logo ?? '';
      rawShape = body.logoShape;
      rawShortName = body.appShortName;

      if (!rawInput || typeof rawInput !== 'string') {
        return NextResponse.json(
          { success: false, error: 'Logo image data URL is required.', code: 'MISSING_LOGO' },
          { status: 400 }
        );
      }
      validated = await validateLogoInput(rawInput, ctx.email || ctx.userName || '');
    }

    if (!validated || !validated.valid || !validated.dataUrl) {
      return NextResponse.json(
        {
          success: false,
          error: validated?.error || 'Invalid logo image. Accepted formats: PNG, JPG, JPEG, WebP up to 50 KB.',
          code: validated?.code || 'INVALID_LOGO',
        },
        { status: 400 }
      );
    }

    let nextShape = normalizeLogoShape(school.logoShape);
    if (rawShape !== undefined && rawShape !== null && String(rawShape).trim() !== '') {
      const s = String(rawShape).trim().toLowerCase();
      if (!isValidLogoShape(s)) {
        return NextResponse.json(
          { success: false, error: 'Invalid logo shape. Allowed values: square or circle.' },
          { status: 400 }
        );
      }
      nextShape = s;
    }

    let nextShortName = normalizeSchoolAbbreviation(school.appShortName, school.name);
    if (rawShortName !== undefined && rawShortName !== null && String(rawShortName).trim() !== '') {
      const candidate = String(rawShortName).trim();
      if (!isValidSchoolAbbreviation(candidate)) {
        return NextResponse.json(
          { success: false, error: 'School abbreviation must be 1–12 alphanumeric characters.' },
          { status: 400 }
        );
      }
      nextShortName = normalizeSchoolAbbreviation(candidate, school.name);
    }

    const now = new Date().toISOString();
    const logoVersion = validated.logoVersion || buildLogoVersion(validated.logoMeta?.sha256 || now);
    const updated = {
      ...school,
      logoUrl: validated.dataUrl,
      logoShape: nextShape,
      logoMeta: validated.logoMeta || null,
      logoVersion,
      appShortName: nextShortName,
      brandingVersion: `bv-${Date.now()}`,
      updatedAt: now,
    };

    await upsertDoc('schools', { id: targetId }, updated);

    await appendMongoAuditLog({
      schoolId: targetId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role === 'super-admin' ? 'Super Admin' : 'School Admin',
      action: `Uploaded school logo (${validated.logoMeta?.sizeBytes || 0} bytes, ${nextShape})`,
      module: 'Settings',
      severity: 'info',
      targetType: 'school',
      targetId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        school: updated,
        pwaIcons: buildPwaIcons(updated),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to upload school logo.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request, context) {
  try {
    const { schoolId } = await context.params;
    const safeId = safeString(schoolId, 64);
    const { ctx, errorResponse } = requireSchoolScope(request, safeId);
    if (errorResponse) return errorResponse;

    const roleErr = assertRole(ctx);
    if (roleErr) return roleErr;

    const targetId = ctx.role === 'super-admin' ? safeId : ctx.schoolId;
    if (!targetId || targetId !== safeId) {
      return NextResponse.json({ success: false, error: 'Cross-tenant access denied.' }, { status: 403 });
    }

    const guard = await enforceMongoTenantOperation(targetId, 'update_settings', ctx.role);
    if (!guard.allowed) {
      return NextResponse.json(
        { success: false, code: guard.code, error: guard.error || guard.reason || 'Branding locked by subscription policy.' },
        { status: guard.status || 403 }
      );
    }

    const school = await getMongoSchoolById(targetId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const body = (await request.json().catch(() => null)) || {};
    const patch = {};

    if (body.logoShape !== undefined) {
      const s = String(body.logoShape).trim().toLowerCase();
      if (!isValidLogoShape(s)) {
        return NextResponse.json(
          { success: false, error: 'Invalid logo shape. Allowed values: square or circle.' },
          { status: 400 }
        );
      }
      patch.logoShape = s;
    }

    if (body.appShortName !== undefined) {
      const candidate = String(body.appShortName || '').trim();
      if (candidate === '') {
        patch.appShortName = generateSchoolAbbreviation(school.name);
      } else if (!isValidSchoolAbbreviation(candidate)) {
        return NextResponse.json(
          { success: false, error: 'School abbreviation must be 1–12 alphanumeric characters.' },
          { status: 400 }
        );
      } else {
        patch.appShortName = normalizeSchoolAbbreviation(candidate, school.name);
      }
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { success: false, error: 'Provide logoShape or appShortName to update.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const updated = {
      ...school,
      ...patch,
      logoVersion: school.logoUrl ? `lv-${Date.now()}` : school.logoVersion || '',
      brandingVersion: `bv-${Date.now()}`,
      updatedAt: now,
    };

    await upsertDoc('schools', { id: targetId }, updated);

    await appendMongoAuditLog({
      schoolId: targetId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role === 'super-admin' ? 'Super Admin' : 'School Admin',
      action: `Updated school logo branding (${Object.keys(patch).join(', ')})`,
      module: 'Settings',
      severity: 'info',
      targetType: 'school',
      targetId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        school: updated,
        pwaIcons: buildPwaIcons(updated),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update school logo settings.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request, context) {
  try {
    const { schoolId } = await context.params;
    const safeId = safeString(schoolId, 64);
    const { ctx, errorResponse } = requireSchoolScope(request, safeId);
    if (errorResponse) return errorResponse;

    const roleErr = assertRole(ctx);
    if (roleErr) return roleErr;

    const targetId = ctx.role === 'super-admin' ? safeId : ctx.schoolId;
    if (!targetId || targetId !== safeId) {
      return NextResponse.json({ success: false, error: 'Cross-tenant access denied.' }, { status: 403 });
    }

    const guard = await enforceMongoTenantOperation(targetId, 'update_settings', ctx.role);
    if (!guard.allowed) {
      return NextResponse.json(
        { success: false, code: guard.code, error: guard.error || guard.reason || 'Branding locked by subscription policy.' },
        { status: guard.status || 403 }
      );
    }

    const school = await getMongoSchoolById(targetId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const updated = {
      ...school,
      logoUrl: '',
      logoMeta: null,
      logoVersion: '',
      brandingVersion: `bv-${Date.now()}`,
      updatedAt: now,
    };

    await upsertDoc('schools', { id: targetId }, updated);

    await appendMongoAuditLog({
      schoolId: targetId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role === 'super-admin' ? 'Super Admin' : 'School Admin',
      action: 'Removed school logo (reverted to default placeholder emblem)',
      module: 'Settings',
      severity: 'info',
      targetType: 'school',
      targetId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        school: updated,
        pwaIcons: buildPwaIcons(updated),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to remove school logo.' },
      { status: 500 }
    );
  }
}
