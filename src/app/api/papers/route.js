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
    const papers = await listCollection('generated_papers', filter, { sort: { createdAt: -1 } });
    return NextResponse.json({ success: true, papers });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load papers' }, { status: 500 });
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
    const id = body.id ? safeString(body.id, 80) : `pap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const paper = {
      ...body,
      id,
      schoolId,
      examinationId: safeString(body.examinationId || '', 80),
      subject: safeString(body.subject || '', 120),
      status: safeString(body.status || 'draft', 40),
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('generated_papers', { id, schoolId }, paper);
    return NextResponse.json({ success: true, paper }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save paper' }, { status: 500 });
  }
}
