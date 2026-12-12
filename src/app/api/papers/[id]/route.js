import { NextResponse } from 'next/server';
import { findOneDoc, patchDoc, deleteOneDoc } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireModulePermission } from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 80);
    const existing = await findOneDoc('generated_papers', { id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Paper not found.' }, { status: 404 });
    }

    const guard = await requireModulePermission(request, {
      moduleKey: 'examinations',
      action: 'edit',
      targetSchoolId: existing.schoolId,
      tenantOp: 'write',
    });
    if (guard.errorResponse) return guard.errorResponse;

    const body = sanitizePayload(await request.json()) || {};
    const now = new Date().toISOString();
    const { id: _id, schoolId: _sid, _id: _mongoId, ...rest } = body;
    const updated = await patchDoc(
      'generated_papers',
      { id: safeId, schoolId: existing.schoolId },
      { ...rest, id: existing.id, schoolId: existing.schoolId, updatedAt: now }
    );
    return NextResponse.json({ success: true, paper: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update paper' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 80);
    const existing = await findOneDoc('generated_papers', { id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Paper not found.' }, { status: 404 });
    }

    const guard = await requireModulePermission(request, {
      moduleKey: 'examinations',
      action: 'delete',
      targetSchoolId: existing.schoolId,
      tenantOp: 'write',
    });
    if (guard.errorResponse) return guard.errorResponse;

    await deleteOneDoc('generated_papers', { id: safeId, schoolId: existing.schoolId });
    return NextResponse.json({ success: true, deletedId: safeId });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete paper' }, { status: 500 });
  }
}
