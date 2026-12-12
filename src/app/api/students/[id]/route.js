import { NextResponse } from 'next/server';
import {
  findOneDoc,
  upsertDoc,
  deleteOneDoc,
  deleteManyDocs,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizeUrl } from '@/lib/server/auth';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { id } = await params;
  const existing = await findOneDoc('students', { id: String(id) });
  if (!existing) return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });

  const guard = await requireModulePermission(request, {
    moduleKey: 'students',
    action: 'view',
    targetSchoolId: existing.schoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;

  if (guard.ctx.role === 'parent' && !(guard.linkedStudentIds || []).includes(existing.id)) {
    return NextResponse.json(
      { success: false, error: 'Access denied: Parents can only view linked child records.' },
      { status: 403 }
    );
  }
  return NextResponse.json({ success: true, student: existing });
}

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('students', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });

    const guard = await requireModulePermission(request, {
      moduleKey: 'students',
      action: 'edit',
      targetSchoolId: existing.schoolId,
      tenantOp: 'update_student',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx } = guard;

    const body = sanitizePayload(await request.json()) || {};
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      schoolId: existing.schoolId,
      photoUrl: body.photoUrl !== undefined ? sanitizeUrl(body.photoUrl) : existing.photoUrl,
      avatar: body.avatar !== undefined ? sanitizeUrl(body.avatar) : existing.avatar,
      updatedAt: new Date().toISOString(),
    };
    await upsertDoc('students', { id: existing.id, schoolId: existing.schoolId }, updated);

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Updated student "${updated.name}" (${updated.admissionNo || updated.id})`,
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
    if (!existing) return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });

    const guard = await requireModulePermission(request, {
      moduleKey: 'students',
      action: 'delete',
      targetSchoolId: existing.schoolId,
      tenantOp: 'delete_student',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx } = guard;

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

