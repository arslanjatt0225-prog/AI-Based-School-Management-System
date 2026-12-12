import { NextResponse } from 'next/server';
import {
  listCollection,
  upsertDoc,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizeUrl } from '@/lib/server/auth';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sortAndPaginate } from '@/lib/server/query';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const guard = await requireModulePermission(request, {
    moduleKey: 'faculty',
    action: 'view',
    targetSchoolId: requestedSchoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  const { schoolId, isSuperAdmin } = guard;

  const isAllSchools = isSuperAdmin && !requestedSchoolId;
  let items = await listCollection('teachers', isAllSchools ? {} : { schoolId }, { sort: { createdAt: -1 } });

  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  const status = String(searchParams.get('status') || '').trim().toLowerCase();
  const department = String(searchParams.get('department') || '').trim().toLowerCase();

  if (q) {
    items = items.filter((t) =>
      [t.name, t.employeeId, t.employeeCode, t.email, t.phone, t.department, t.designation, ...(t.subjects || [])]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (status && status !== 'all') {
    items = items.filter((t) => String(t.status || '').toLowerCase() === status);
  }
  if (department && department !== 'all') {
    items = items.filter((t) => String(t.department || '').toLowerCase() === department);
  }

  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['name', 'employeeId', 'department', 'designation', 'status', 'createdAt'],
  });

  return NextResponse.json({
    success: true,
    teachers: paged.items,
    total: paged.total,
    pagination: paged.pagination,
  });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'faculty',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'create_teacher',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, schoolId } = guard;

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Teacher name is required.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `tch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const teacher = {
      ...body,
      id,
      schoolId,
      name,
      employeeId: String(body.employeeId || body.employeeCode || `EMP-${Math.floor(1000 + Math.random() * 9000)}`).trim(),
      status: body.status || 'Active',
      photoUrl: body.photoUrl ? sanitizeUrl(body.photoUrl) : body.photoUrl || '',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('teachers', { id, schoolId }, teacher);

    const school = await getMongoSchoolById(schoolId);
    await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Added faculty member "${teacher.name}"`,
      module: 'Faculty',
      targetType: 'teacher',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, teacher }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to add teacher' }, { status: 500 });
  }
}

