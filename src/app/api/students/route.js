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
    ? db.prepare('SELECT payload FROM students ORDER BY created_at DESC').all()
    : db.prepare('SELECT payload FROM students WHERE school_id = ? ORDER BY created_at DESC').all(schoolId);

  let items = rows.map(parsePayload).filter(Boolean);
  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  const className = String(searchParams.get('class') || '').trim().toLowerCase();
  const section = String(searchParams.get('section') || '').trim().toLowerCase();
  const status = String(searchParams.get('status') || '').trim().toLowerCase();
  const feeStatus = String(searchParams.get('feeStatus') || '').trim().toLowerCase();

  if (q) {
    items = items.filter((s) =>
      [s.name, s.admissionNo, s.rollNo, s.fatherName, s.guardianName, s.class, s.className, s.phone]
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
    const body = await request.json();
    const targetSchoolId = body.schoolId || null;
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, targetSchoolId, [
      'super-admin',
      'school-admin',
      'receptionist',
      'teacher',
    ]);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'create_student', ctx.role);
    if (!check.allowed) {
      return NextResponse.json(
        { success: false, code: check.code, error: check.error },
        { status: check.status || 403 }
      );
    }

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Student name is required.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const admissionNo = String(body.admissionNo || `ADM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`).trim();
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

    db.prepare(`
      INSERT OR REPLACE INTO students
      (id, school_id, admission_no, roll_no, name, class_name, section, status, fee_status, is_demo, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      student.id,
      schoolId,
      student.admissionNo,
      student.rollNo,
      student.name,
      className,
      section,
      student.status,
      student.feeStatus,
      student.isDemo ? 1 : 0,
      JSON.stringify(student),
      student.createdAt,
      now
    );

    const school = getSchoolById(db, schoolId);
    appendAuditLog(db, {
      schoolId,
      schoolName: school?.name || 'School',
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
