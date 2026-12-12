import { NextResponse } from 'next/server';
import { listCollection, upsertDoc } from '@/lib/mongodb/repo';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sortAndPaginate } from '@/lib/server/query';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const guard = await requireModulePermission(request, {
    moduleKey: 'classes',
    action: 'view',
    targetSchoolId: requestedSchoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  const { schoolId, isSuperAdmin } = guard;

  const isAll = isSuperAdmin && !requestedSchoolId;
  let items = await listCollection('teaching_assignments', isAll ? {} : { schoolId }, { sort: { createdAt: -1 } });
  const teacherId = searchParams.get('teacherId');
  if (teacherId) items = items.filter((a) => a.teacherId === teacherId);
  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['subject', 'className', 'teacherName', 'createdAt'],
  });
  return NextResponse.json({ success: true, assignments: paged.items, total: paged.total, pagination: paged.pagination });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'classes',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'create_assignment',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { schoolId } = guard;

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const assignment = { ...body, id, schoolId, createdAt: body.createdAt || now, updatedAt: now };
    await upsertDoc('teaching_assignments', { id, schoolId }, assignment);
    return NextResponse.json({ success: true, assignment }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create assignment' }, { status: 500 });
  }
}

