import { NextResponse } from 'next/server';
import {
  listCollection,
  upsertDoc,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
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

  const isAllSchools = isSuperAdmin && !requestedSchoolId;
  let items = await listCollection('classes', isAllSchools ? {} : { schoolId }, { sort: { name: 1, section: 1 } });

  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  if (q) {
    items = items.filter((c) =>
      [c.name, c.section, c.roomNo, c.inchargeName, c.gradeLevel]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['name', 'section', 'capacity', 'createdAt'],
  });
  return NextResponse.json({
    success: true,
    classes: paged.items,
    total: paged.total,
    pagination: paged.pagination,
  });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'classes',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'create_class',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, schoolId } = guard;

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Class name is required.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `cls-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const schoolClass = {
      ...body,
      id,
      schoolId,
      name,
      section: String(body.section || 'A').trim(),
      capacity: Number(body.capacity || 40),
      status: body.status || 'Active',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('classes', { id, schoolId }, schoolClass);
    const school = await getMongoSchoolById(schoolId);
    await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Created class "${schoolClass.name}-${schoolClass.section}"`,
      module: 'Classes',
      targetType: 'class',
      targetId: id,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ success: true, class: schoolClass, schoolClass }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create class' }, { status: 500 });
  }
}

