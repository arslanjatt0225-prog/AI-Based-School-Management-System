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
  const existing = await findOneDoc('students', { id: String(id) });
  if (!existing) {
    return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
  }
  const { errorResponse } = requireSchoolScope(request, existing.schoolId);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ success: true, student: existing });
}

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('students', { id: String(id) });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
    }
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, [
      'super-admin',
      'school-admin',
      'receptionist',
      'teacher',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'update_student', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const now = new Date().toISOString();
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      schoolId: existing.schoolId,
      class: String(body.class || body.className || existing.class || 'Grade 9').trim(),
      section: String(body.section ?? existing.section ?? 'A').trim(),
      photoUrl: body.photoUrl !== undefined ? sanitizeUrl(body.photoUrl) : existing.photoUrl || '',
      avatar: body.avatar !== undefined ? sanitizeUrl(body.avatar) : existing.avatar || '',
      updatedAt: now,
    };

    await upsertDoc('students', { id: existing.id, schoolId: existing.schoolId }, updated);

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Updated student profile "${updated.name}"`,
      module: 'Students',
      targetType: 'student',
      targetId: existing.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, student: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update student' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('students', { id: String(id) });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
    }
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'delete_student', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    await Promise.all([
      deleteOneDoc('students', { id: existing.id, schoolId: existing.schoolId }),
      deleteManyDocs('attendance', { studentId: existing.id, schoolId: existing.schoolId }),
      deleteManyDocs('fee_challans', { studentId: existing.id, schoolId: existing.schoolId }),
    ]);

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Deleted student "${existing.name}" (${existing.admissionNo || existing.id})`,
      module: 'Students',
      targetType: 'student',
      targetId: existing.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete student' }, { status: 500 });
  }
}
