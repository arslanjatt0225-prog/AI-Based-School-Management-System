import { NextResponse } from 'next/server';
import {
  listCollection,
  upsertDoc,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizeUrl } from '@/lib/server/auth';
import { requireModulePermission, filterRecordsForParent } from '@/lib/server/permissionGuard';
import { sortAndPaginate } from '@/lib/server/query';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const guard = await requireModulePermission(request, {
    moduleKey: 'students',
    action: 'view',
    targetSchoolId: requestedSchoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  const { ctx, schoolId, isSuperAdmin, linkedStudentIds } = guard;

  const isAllSchools = isSuperAdmin && !requestedSchoolId;
  let items = await listCollection('students', isAllSchools ? {} : { schoolId }, { sort: { createdAt: -1 } });

  if (ctx.role === 'parent') {
    items = filterRecordsForParent(items, linkedStudentIds, { idField: 'id' });
  }

  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  const className = String(searchParams.get('class') || '').trim().toLowerCase();
  const section = String(searchParams.get('section') || '').trim().toLowerCase();
  const status = String(searchParams.get('status') || '').trim().toLowerCase();
  const feeStatus = String(searchParams.get('feeStatus') || '').trim().toLowerCase();

  if (q) {
    items = items.filter((s) =>
      [s.name, s.admissionNo, s.rollNo, s.fatherName, s.guardianName, s.class, s.className, s.phone, s.guardianPhone]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (className && className !== 'all') {
    items = items.filter((s) => String(s.class || s.className || '').toLowerCase() === className);
  }
  if (section && section !== 'all') {
    items = items.filter((s) => String(s.section || '').toLowerCase() === section);
  }
  if (status && status !== 'all') {
    items = items.filter((s) => String(s.status || '').toLowerCase() === status);
  }
  if (feeStatus && feeStatus !== 'all') {
    items = items.filter((s) => String(s.feeStatus || '').toLowerCase() === feeStatus);
  }

  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['name', 'admissionNo', 'rollNo', 'class', 'section', 'status', 'feeStatus', 'createdAt'],
  });

  return NextResponse.json({
    success: true,
    students: paged.items,
    total: paged.total,
    pagination: paged.pagination,
  });
}

export async function POST(request) {
  try {
    const raw = await request.json();
    const body = sanitizePayload(raw) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'students',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'create_student',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, schoolId } = guard;

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Student name is required.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const admissionNo = String(
      body.admissionNo || `ADM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
    ).trim();
    const className = String(body.class || body.className || 'Grade 9').trim();
    const section = String(body.section || 'A').trim();

    const student = {
      ...body,
      id,
      schoolId,
      name,
      admissionNo,
      rollNo: String(body.rollNo || '').trim(),
      class: className,
      section,
      status: body.status || 'Active',
      feeStatus: body.feeStatus || 'Pending',
      photoUrl: body.photoUrl ? sanitizeUrl(body.photoUrl) : body.photoUrl || '',
      avatar: body.avatar ? sanitizeUrl(body.avatar) : body.avatar || '',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('students', { id, schoolId }, student);

    const school = await getMongoSchoolById(schoolId);
    await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Admitted student "${student.name}" (${student.admissionNo}) to ${className}-${section}`,
      module: 'Students',
      targetType: 'student',
      targetId: student.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, student }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create student' }, { status: 500 });
  }
}

