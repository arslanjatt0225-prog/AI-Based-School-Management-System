import { NextResponse } from 'next/server';
import { findOneDoc, upsertDoc, deleteOneDoc, enforceMongoTenantOperation } from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('attendance', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Attendance record not found.' }, { status: 404 });
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, ['super-admin', 'school-admin', 'teacher']);
    if (errorResponse) return errorResponse;
    const check = await enforceMongoTenantOperation(schoolId, 'update_attendance', ctx.role);
    if (!check.allowed) return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });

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
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;
    const check = await enforceMongoTenantOperation(schoolId, 'delete_attendance', ctx.role);
    if (!check.allowed) return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });

    await deleteOneDoc('attendance', { id: existing.id, schoolId: existing.schoolId });
    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete attendance' }, { status: 500 });
  }
}
