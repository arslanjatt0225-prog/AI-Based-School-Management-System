import { NextResponse } from 'next/server';
import {
  findOneDoc,
  upsertDoc,
  deleteOneDoc,
  deleteManyDocs,
  enforceMongoTenantOperation,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { requireSchoolScope, sanitizeUrl } from '@/lib/server/auth';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { id } = await params;
  const existing = await findOneDoc('teachers', { id: String(id) });
  if (!existing) {
    return NextResponse.json({ success: false, error: 'Teacher not found.' }, { status: 404 });
  }
  const { errorResponse } = requireSchoolScope(request, existing.schoolId);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ success: true, teacher: existing });
}

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('teachers', { id: String(id) });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Teacher not found.' }, { status: 404 });
    }
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'update_teacher', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      schoolId: existing.schoolId,
      photoUrl: body.photoUrl !== undefined ? sanitizeUrl(body.photoUrl) : existing.photoUrl || '',
      updatedAt: new Date().toISOString(),
    };

    await upsertDoc('teachers', { id: existing.id, schoolId: existing.schoolId }, updated);

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Updated faculty member "${updated.name}"`,
      module: 'Faculty',
      targetType: 'teacher',
      targetId: existing.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, teacher: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update teacher' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('teachers', { id: String(id) });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Teacher not found.' }, { status: 404 });
    }
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'delete_teacher', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    await Promise.all([
      deleteOneDoc('teachers', { id: existing.id, schoolId: existing.schoolId }),
      deleteManyDocs('teaching_assignments', { teacherId: existing.id, schoolId: existing.schoolId }),
    ]);

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Removed faculty member "${existing.name}"`,
      module: 'Faculty',
      targetType: 'teacher',
      targetId: existing.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete teacher' }, { status: 500 });
  }
}
