import { NextResponse } from 'next/server';
import { findOneDoc, upsertDoc, deleteOneDoc } from '@/lib/mongodb/repo';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('attendance', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Attendance record not found.' }, { status: 404 });
    const guard = await requireModulePermission(request, {
      moduleKey: 'student_attendance',
      action: 'edit',
      targetSchoolId: existing.schoolId,
      tenantOp: 'update_attendance',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const body = sanitizePayload(await request.json()) || {};
    const updated = { ...existing, ...body, id: existing.id, schoolId: existing.schoolId, updatedAt: new Date().toISOString() };
    await upsertDoc('attendance', { id: existing.id, schoolId: existing.schoolId }, updated);
    return NextResponse.json({ success: true, record: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update attendance' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('attendance', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Attendance record not found.' }, { status: 404 });
    const guard = await requireModulePermission(request, {
      moduleKey: 'student_attendance',
      action: 'delete',
      targetSchoolId: existing.schoolId,
      tenantOp: 'delete_attendance',
    });
    if (guard.errorResponse) return guard.errorResponse;
    await deleteOneDoc('attendance', { id: existing.id, schoolId: existing.schoolId });
    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete attendance' }, { status: 500 });
  }
}

