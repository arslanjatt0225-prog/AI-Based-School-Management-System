import { NextResponse } from 'next/server';
import { listCollection, upsertDoc, enforceMongoTenantOperation, appendMongoAuditLog, getMongoSchoolById } from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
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

  const isAll = ctx.role === 'super-admin' && !requestedSchoolId;
  let items = await listCollection('attendance', isAll ? {} : { schoolId }, { sort: { date: -1, updatedAt: -1 } });

  const date = searchParams.get('date');
  const studentId = searchParams.get('studentId');
  const status = String(searchParams.get('status') || '').toLowerCase();
  if (date) items = items.filter((r) => r.date === date);
  if (studentId) items = items.filter((r) => r.studentId === studentId);
  if (status && status !== 'all') items = items.filter((r) => String(r.status || '').toLowerCase() === status);

  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['date', 'status', 'studentName', 'className', 'updatedAt'],
  });
  return NextResponse.json({
    success: true,
    records: paged.items,
    attendance: paged.items,
    attendanceRecords: paged.items,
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
      'teacher',
      'receptionist',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'mark_attendance', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const batch = Array.isArray(body.records) ? body.records : [body];
    const saved = [];

    for (const r of batch) {
      if (!r || !r.studentId) continue;
      const date = String(r.date || now.slice(0, 10)).trim();
      const id = r.id ? String(r.id) : `att-${schoolId}-${r.studentId}-${date}`;
      const doc = {
        ...r,
        id,
        schoolId,
        studentId: String(r.studentId),
        date,
        status: String(r.status || 'present').toLowerCase(),
        markedBy: ctx.userName,
        createdAt: r.createdAt || now,
        updatedAt: now,
      };
      await upsertDoc('attendance', { schoolId, studentId: doc.studentId, date }, doc);
      saved.push(doc);
    }

    if (saved.length > 0) {
      const school = await getMongoSchoolById(schoolId);
      await appendMongoAuditLog({
        schoolId,
        schoolName: school?.name || 'School',
        actorId: ctx.userId,
        actorName: ctx.userName,
        actorRole: ctx.role,
        action: `Recorded attendance for ${saved.length} student(s) on ${saved[0].date}`,
        module: 'Attendance',
        targetType: 'attendance',
        targetId: saved[0].id,
        ipAddress: ctx.ip,
      });
    }

    return NextResponse.json(
      { success: true, record: saved[0] || null, records: saved, attendance: saved },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save attendance' }, { status: 500 });
  }
}
