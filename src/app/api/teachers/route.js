import { NextResponse } from 'next/server';
import {
  listCollection,
  upsertDoc,
  getMongoSchoolById,
  enforceMongoTenantOperation,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { requireSchoolScope, sanitizeUrl } from '@/lib/server/auth';
import { sortAndPaginate } from '@/lib/server/query';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const accessCheck = await enforceMongoTenantOperation(schoolId, 'read', ctx.role);
  if (!accessCheck.allowed) {
    return NextResponse.json({ success: false, code: accessCheck.code, error: accessCheck.error, contactPhone: accessCheck.contactPhone, whatsappUrl: accessCheck.whatsappUrl }, { status: accessCheck.status || 403 });
  }

  const isAllSchools = ctx.role === 'super-admin' && !requestedSchoolId;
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
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'create_teacher', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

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
