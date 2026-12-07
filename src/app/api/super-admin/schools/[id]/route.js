import { NextResponse } from 'next/server';
import {
  getMongoDb,
  getMongoSchoolById,
  upsertDoc,
  deleteOneDoc,
  deleteManyDocs,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin, sanitizeUrl } from '@/lib/server/auth';
import { validateLogoInput, isValidLogoShape, normalizeLogoShape, buildLogoVersion } from '@/lib/server/logoValidator';
import {
  generateSchoolAbbreviation,
  isValidSchoolAbbreviation,
  normalizeSchoolAbbreviation,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

const TENANT_SCOPED_COLLECTIONS = [
  'students',
  'teachers',
  'parents',
  'classes',
  'attendance',
  'fee_records',
  'fee_structures',
  'expenses',
  'examinations',
  'results',
  'homework',
  'announcements',
  'timetables',
  'notifications',
  'documents',
  'subscriptions',
  'subscription_history',
  'payments',
  'invoices',
  'faculty_attendance',
  'salary_structures',
  'monthly_payroll',
  'salary_payment_transactions',
  'expense_categories',
  'school_expenses',
  'financial_settings',
];

export async function GET(request, context) {
  try {
    const { errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const school = await getMongoSchoolById(safeId);
    if (!school) {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const sub = await findOrCreateMongoSubscription(school);
    const subscription = await enrichMongoSubscription(sub, school);
    return NextResponse.json({ success: true, school, subscription });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load school details.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const school = await getMongoSchoolById(safeId);
    if (!school) {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const patch = {};
    let brandingChanged = false;

    const stringFields = [
      'name',
      'code',
      'campusName',
      'board',
      'district',
      'city',
      'province',
      'country',
      'principalName',
      'contactEmail',
      'contactPhone',
      'address',
      'slogan',
      'academicYear',
      'currency',
      'timezone',
      'primaryColor',
      'secondaryColor',
      'accentColor',
      'notes',
    ];

    for (const field of stringFields) {
      if (body[field] !== undefined) {
        const val = safeString(String(body[field] ?? ''), 300);
        if (field === 'code') {
          if (val) patch.code = val.toUpperCase();
        } else if (field === 'contactEmail') {
          patch.contactEmail = val.toLowerCase();
        } else if (field.endsWith('Color')) {
          if (val && /^#[0-9A-Fa-f]{6}$/.test(val)) {
            patch[field] = val;
            brandingChanged = true;
          }
        } else {
          patch[field] = val;
          if (field === 'name' || field === 'slogan') brandingChanged = true;
        }
      }
    }

    if (body.website !== undefined) {
      const raw = String(body.website ?? '').trim();
      patch.website = raw ? sanitizeUrl(raw) : '';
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

    if (body.logoUrl !== undefined && body.logoUrl !== school.logoUrl) {
      const rawLogo = String(body.logoUrl ?? '').trim();
      if (!rawLogo || rawLogo === '/logo/schoolpro-logo.svg') {
        patch.logoUrl = '';
        patch.logoMeta = null;
        patch.logoVersion = '';
        brandingChanged = true;
      } else {
        const validated = await validateLogoInput(rawLogo, ctx.email || ctx.userName || '');
        if (!validated.valid) {
          return NextResponse.json(
            { success: false, error: validated.error || 'Invalid logo image.', code: validated.code },
            { status: 400 }
          );
        }
        patch.logoUrl = validated.dataUrl;
        patch.logoMeta = validated.logoMeta || null;
        patch.logoVersion = validated.logoVersion || buildLogoVersion(validated.logoMeta?.sha256 || Date.now());
        brandingChanged = true;
      }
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

    if (typeof body.maxStudents === 'number' && Number.isFinite(body.maxStudents)) {
      patch.maxStudents = Math.max(0, Math.floor(body.maxStudents));
    }
    if (typeof body.maxTeachers === 'number' && Number.isFinite(body.maxTeachers)) {
      patch.maxTeachers = Math.max(0, Math.floor(body.maxTeachers));
    }

    const now = new Date().toISOString();
    const updated = {
      ...school,
      ...patch,
      ...(brandingChanged ? { brandingVersion: `bv-${Date.now()}` } : {}),
      updatedAt: now,
    };

    await upsertDoc('schools', { id: safeId }, updated);

    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Updated school details for "${updated.name}"`,
      module: 'Super Admin',
      severity: 'info',
      targetType: 'school',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, school: updated, auditLog });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update school.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const school = await getMongoSchoolById(safeId);
    if (!school) {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const body = (await request.json().catch(() => null)) || {};
    const mode = String(searchParams.get('mode') || body.mode || 'soft').toLowerCase();

    if (mode === 'permanent') {
      const confirmCode = String(body.confirmCode || searchParams.get('confirmCode') || '').trim();
      if (
        confirmCode &&
        confirmCode.toUpperCase() !== String(school.code || '').toUpperCase() &&
        confirmCode !== school.id
      ) {
        return NextResponse.json(
          { success: false, error: 'Confirmation code does not match the school code.' },
          { status: 400 }
        );
      }

      const db = await getMongoDb();
      await Promise.all([
        deleteOneDoc('schools', { id: safeId }),
        db.collection('users').deleteMany({ schoolId: safeId, role: { $ne: 'super-admin' } }),
        db.collection('sessions').deleteMany({ schoolId: safeId }),
        ...TENANT_SCOPED_COLLECTIONS.map((col) => deleteManyDocs(col, { schoolId: safeId })),
      ]);

      const auditLog = await appendMongoAuditLog({
        schoolId: 'platform',
        schoolName: school.name,
        actorId: ctx.userId,
        actorName: ctx.userName,
        actorRole: 'Super Admin',
        action: `Permanently deleted school "${school.name}" (${school.code})`,
        module: 'Super Admin',
        severity: 'warning',
        targetType: 'school',
        targetId: safeId,
        ipAddress: ctx.ip,
      });

      return NextResponse.json({ success: true, deleted: true, mode: 'permanent', auditLog });
    }

    const now = new Date().toISOString();
    const updated = {
      ...school,
      status: 'deleted',
      deletedAt: now,
      deletedBy: ctx.email || ctx.userName || '',
      updatedAt: now,
    };

    await upsertDoc('schools', { id: safeId }, updated);

    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Soft-deleted school "${updated.name}" (moved to Trash)`,
      module: 'Super Admin',
      severity: 'warning',
      targetType: 'school',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, school: updated, mode: 'soft', auditLog });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete school.' },
      { status: 500 }
    );
  }
}
