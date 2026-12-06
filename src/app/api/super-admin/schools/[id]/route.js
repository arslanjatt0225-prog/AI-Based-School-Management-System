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
import { sanitizePayload, safeString, escapeRegex } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';
import {
  validateLogoInput,
  normalizeLogoShape,
  isValidLogoShape,
  buildLogoVersion,
} from '@/lib/server/logoValidator';

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  try {
    const { errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const school = await getMongoSchoolById(id);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const sub = await findOrCreateMongoSubscription(school);
    const subscription = await enrichMongoSubscription(sub, school);
    return NextResponse.json({ success: true, school, subscription });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to fetch school' }, { status: 500 });
  }
}

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const existing = await getMongoSchoolById(safeId);
    if (!existing) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const body = sanitizePayload(await request.json()) || {};
    const nextCode = body.code ? safeString(body.code, 32).toUpperCase() : existing.code;
    const nextEmail = body.contactEmail ? safeString(body.contactEmail, 160).toLowerCase() : existing.contactEmail;

    const db = await getMongoDb();
    const dup = await db.collection('schools').findOne({
      id: { $ne: safeId },
      $or: [
        { code: new RegExp(`^${escapeRegex(nextCode)}$`, 'i') },
        { contactEmail: new RegExp(`^${escapeRegex(nextEmail)}$`, 'i') },
      ],
    });
    if (dup) {
      return NextResponse.json(
        { success: false, error: 'Another school already uses this code or contact email.' },
        { status: 409 }
      );
    }

    const { id: _id, _id: _mongoId, ...rest } = body;
    const updated = {
      ...existing,
      ...rest,
      id: existing.id,
      code: nextCode,
      contactEmail: nextEmail,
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
      updated.logoVersion = buildLogoVersion(existing.logoMeta?.sha256 || updated.logoShape);
    }
    if (body.logoUrl !== undefined && String(body.logoUrl || '') !== String(existing.logoUrl || '')) {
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

    await upsertDoc('schools', { id: safeId }, updated);
    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: updated.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Updated school profile "${updated.name}" (${updated.code})`,
      module: 'Super Admin',
      targetType: 'school',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, school: updated, auditLog });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update school' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode') || 'soft';
    const body = sanitizePayload(await request.json().catch(() => ({}))) || {};

    const existing = await getMongoSchoolById(safeId);
    if (!existing) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    if (mode === 'permanent') {
      const confirmation = safeString(body.confirmationCode || searchParams.get('confirm') || '', 64).toUpperCase();
      if (confirmation && confirmation !== String(existing.code || '').toUpperCase()) {
        return NextResponse.json(
          { success: false, error: `Confirmation code mismatch. Expected "${existing.code}".` },
          { status: 400 }
        );
      }

      // Cascade delete school record and tenant-scoped documents
      const tenantCollections = [
        'subscriptions',
        'subscription_history',
        'students',
        'teachers',
        'classes',
        'subjects',
        'teaching_assignments',
        'attendance',
        'fee_challans',
        'payments',
        'examinations',
        'study_materials',
        'generated_papers',
        'online_exam_attempts',
        'marks_records',
        'notifications',
        'exam_settings',
        'sessions',
      ];
      await Promise.all([
        deleteOneDoc('schools', { id: safeId }),
        ...tenantCollections.map((col) => deleteManyDocs(col, { schoolId: safeId })),
      ]);

      const auditLog = await appendMongoAuditLog({
        schoolId: safeId,
        schoolName: existing.name,
        actorId: ctx.userId,
        actorName: ctx.userName,
        actorRole: 'Super Admin',
        action: `Permanently deleted school "${existing.name}" (${existing.code})`,
        module: 'Super Admin',
        severity: 'warning',
        targetType: 'school',
        targetId: safeId,
        ipAddress: ctx.ip,
      });
      return NextResponse.json({ success: true, mode: 'permanent', deletedId: safeId, auditLog });
    }

    const now = new Date().toISOString();
    const archived = {
      ...existing,
      previousStatus: existing.status,
      status: 'deleted',
      deletedAt: now,
      deletedBy: ctx.userName,
      deleteReason: safeString(body.reason || 'Archived by Super Admin', 300),
      updatedAt: now,
    };
    await upsertDoc('schools', { id: safeId }, archived);

    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: existing.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Soft-deleted (archived) school "${existing.name}" (${existing.code})`,
      module: 'Super Admin',
      severity: 'warning',
      targetType: 'school',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, mode: 'soft', school: archived, auditLog });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete school' }, { status: 500 });
  }
}
