import { NextResponse } from 'next/server';
import { listCollection, upsertDoc } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireModulePermission } from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedSchoolId = searchParams.get('schoolId');
    const guard = await requireModulePermission(request, {
      moduleKey: 'examinations',
      action: 'view',
      targetSchoolId: requestedSchoolId,
      tenantOp: 'read',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { isSuperAdmin, schoolId } = guard;

    const filter = isSuperAdmin && !requestedSchoolId ? {} : { schoolId };
    const materials = await listCollection('study_materials', filter, { sort: { createdAt: -1 } });
    return NextResponse.json({ success: true, materials });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load study materials' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'examinations',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'write',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { schoolId } = guard;

    const now = new Date().toISOString();
    const id = body.id ? safeString(body.id, 80) : `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const material = {
      ...body,
      id,
      schoolId,
      title: safeString(body.title || 'Study Material', 200),
      subject: safeString(body.subject || '', 120),
      grade: safeString(body.grade || body.class || '', 64),
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('study_materials', { id, schoolId }, material);
    return NextResponse.json({ success: true, material }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save material' }, { status: 500 });
  }
}
