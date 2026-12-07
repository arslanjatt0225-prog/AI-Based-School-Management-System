import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  upsertDoc,
  enforceMongoTenantOperation,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSchoolScope, sanitizeUrl } from '@/lib/server/auth';
import { isValidLogoShape, normalizeLogoShape } from '@/lib/server/logoValidator';
import {
  generateSchoolAbbreviation,
  isValidSchoolAbbreviation,
  normalizeSchoolAbbreviation,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

const ALLOWED_STRING_FIELDS = [
  'name',
  'campusName',
  'board',
  'district',
  'city',
  'province',
  'country',
  'contactPhone',
  'contactEmail',
  'phone',
  'email',
  'address',
  'slogan',
  'motto',
  'principalName',
  'academicYear',
  'academicSession',
  'currency',
  'timezone',
  'registrationNumber',
  'affiliationNumber',
  'primaryColor',
  'secondaryColor',
  'accentColor',
  'bankName',
  'bankAccountTitle',
  'bankAccountNumber',
  'bankIban',
  'footerNote',
];

const ALLOWED_URL_FIELDS = [
  'website',
  'whatsappUrl',
  'facebookUrl',
  'youtubeUrl',
  'instagramUrl',
  'twitterUrl',
];

const ALLOWED_OBJECT_FIELDS = [
  'socialLinks',
  'feeSettings',
  'attendanceSettings',
  'examSettings',
  'notificationSettings',
  'printSettings',
  'gradingScale',
  'workingDays',
];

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

    return NextResponse.json({ success: true, school }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load school settings.' },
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

    if (ctx.role !== 'super-admin' && ctx.role !== 'school-admin') {
      return NextResponse.json(
        { success: false, error: 'Only School Admin or Main Admin can update school settings.' },
        { status: 403 }
      );
    }

    const targetId = ctx.role === 'super-admin' ? safeId : ctx.schoolId;
    if (!targetId || targetId !== safeId) {
      return NextResponse.json({ success: false, error: 'Cross-tenant access denied.' }, { status: 403 });
    }

    const guard = await enforceMongoTenantOperation(targetId, 'update_settings', ctx.role);
    if (!guard.allowed) {
      return NextResponse.json(
        { success: false, code: guard.code, error: guard.error || guard.reason || 'Settings locked by subscription policy.' },
        { status: guard.status || 403 }
      );
    }

    const school = await getMongoSchoolById(targetId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const patch = {};
    let brandingChanged = false;

    for (const field of ALLOWED_STRING_FIELDS) {
      if (body[field] !== undefined) {
        const val = safeString(String(body[field] ?? ''), 300);
        if (field.endsWith('Color')) {
          if (val && !/^#[0-9A-Fa-f]{6}$/.test(val)) {
            return NextResponse.json(
              { success: false, error: `Invalid hex color for ${field}.` },
              { status: 400 }
            );
          }
          if (val) {
            patch[field] = val;
            brandingChanged = true;
          }
        } else {
          patch[field] = val;
          if (field === 'name' || field === 'slogan') brandingChanged = true;
        }
      }
    }

    for (const field of ALLOWED_URL_FIELDS) {
      if (body[field] !== undefined) {
        const raw = String(body[field] ?? '').trim();
        patch[field] = raw ? sanitizeUrl(raw) : '';
      }
    }

    for (const field of ALLOWED_OBJECT_FIELDS) {
      if (body[field] !== undefined && body[field] !== null && typeof body[field] === 'object') {
        patch[field] = body[field];
      }
    }

    if (body.logoShape !== undefined) {
      const s = String(body.logoShape).trim().toLowerCase();
      if (!isValidLogoShape(s)) {
        return NextResponse.json(
          { success: false, error: 'Invalid logo shape. Allowed values: square or circle.' },
          { status: 400 }
        );
      }
      patch.logoShape = normalizeLogoShape(s);
      brandingChanged = true;
    }

    const effectiveName = patch.name || school.name;
    if (body.appShortName !== undefined) {
      const candidate = String(body.appShortName ?? '').trim();
      if (candidate === '') {
        patch.appShortName = generateSchoolAbbreviation(effectiveName);
      } else if (!isValidSchoolAbbreviation(candidate)) {
        return NextResponse.json(
          { success: false, error: 'School abbreviation must be 1–12 alphanumeric characters.' },
          { status: 400 }
        );
      } else {
        patch.appShortName = normalizeSchoolAbbreviation(candidate, effectiveName);
      }
      brandingChanged = true;
    } else if (!school.appShortName && patch.name) {
      patch.appShortName = generateSchoolAbbreviation(effectiveName);
      brandingChanged = true;
    }

    const now = new Date().toISOString();
    const updated = {
      ...school,
      ...patch,
      ...(brandingChanged ? { brandingVersion: `bv-${Date.now()}` } : {}),
      updatedAt: now,
    };

    await upsertDoc('schools', { id: targetId }, updated);

    await appendMongoAuditLog({
      schoolId: targetId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role === 'super-admin' ? 'Super Admin' : 'School Admin',
      action: `Updated school settings (${Object.keys(patch).join(', ') || 'no-op'})`,
      module: 'Settings',
      severity: 'info',
      targetType: 'school',
      targetId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, school: updated }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update school settings.' },
      { status: 500 }
    );
  }
}
