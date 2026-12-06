import { NextResponse } from 'next/server';
import { getDb, parsePayload, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope, sanitizeUrl } from '@/lib/server/auth';
import { enforceTenantOperation, getSchoolById } from '@/lib/server/saas';
import { sortAndPaginate } from '@/lib/server/query';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const isAllSchools = ctx.role === 'super-admin' && !requestedSchoolId;
  const rows = isAllSchools
    ? db.prepare('SELECT payload FROM teachers ORDER BY created_at DESC').all()
    : db.prepare('SELECT payload FROM teachers WHERE school_id = ? ORDER BY created_at DESC').all(schoolId);

  let items = rows.map(parsePayload).filter(Boolean);
  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  const status = String(searchParams.get('status') || '').trim().toLowerCase();
  const department = String(searchParams.get('department') || '').trim().toLowerCase();
  if (q) {
    items = items.filter((t) =>
      [t.name, t.employeeId, t.email, t.department, t.subject, ...(t.subjects || [])]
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
    allowedSortFields: ['name', 'employeeId', 'email', 'department', 'role', 'status', 'createdAt'],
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
    const body = await request.json();
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'create_teacher', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Teacher name is required.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `tch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const employeeId = String(body.employeeId || `EMP-${Math.floor(1000 + Math.random() * 9000)}`).trim();

    const teacher = {
      ...body,
      id,
      schoolId,
      name,
      employeeId,
      email: String(body.email || '').trim().toLowerCase(),
      role: body.role || 'Teacher',
      status: body.status || 'active',
      photoUrl: body.photoUrl ? sanitizeUrl(body.photoUrl) : body.photoUrl || '',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    db.prepare(`
      INSERT OR REPLACE INTO teachers
      (id, school_id, employee_id, name, email, role, status, is_demo, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      teacher.id,
      schoolId,
      teacher.employeeId,
      teacher.name,
      teacher.email,
      teacher.role,
      teacher.status,
      teacher.isDemo ? 1 : 0,
      JSON.stringify(teacher),
      teacher.createdAt,
      now
    );

    const school = getSchoolById(db, schoolId);
    appendAuditLog(db, {
      schoolId,
      schoolName: school?.name || 'School',
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Added faculty member "${teacher.name}" (${teacher.employeeId})`,
      module: 'Faculty',
      targetType: 'teacher',
      targetId: teacher.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, teacher }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create teacher' }, { status: 500 });
  }
}
