import { NextResponse } from 'next/server';
import { findOneDoc, upsertDoc } from '@/lib/mongodb/repo';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { mockExamSettings } from '@/services/mockData';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const guard = await requireModulePermission(request, {
      moduleKey: 'examinations',
      action: 'view',
      targetSchoolId: searchParams.get('schoolId'),
      tenantOp: 'read',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { schoolId } = guard;

    const doc = await findOneDoc('exam_settings', { schoolId });
    const settings = doc ? { ...mockExamSettings, ...doc } : mockExamSettings;
    return NextResponse.json({ success: true, settings });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load exam settings' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'examinations',
      action: 'manage',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'write',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { schoolId } = guard;

    const existing = await findOneDoc('exam_settings', { schoolId });
    const current = existing ? { ...mockExamSettings, ...existing } : { ...mockExamSettings };
    const { schoolId: _ignored, id: _id, _id: _mongoId, ...patch } = body;
    const now = new Date().toISOString();
    const updated = { ...current, ...patch, schoolId, updatedAt: now };

    await upsertDoc('exam_settings', { schoolId }, updated);
    return NextResponse.json({ success: true, settings: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update exam settings' }, { status: 500 });
  }
}
