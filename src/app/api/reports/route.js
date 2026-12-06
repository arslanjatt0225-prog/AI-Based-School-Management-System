import { NextResponse } from 'next/server';
import { listCollection, enforceMongoTenantOperation } from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';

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
  const filter = isAll ? {} : { schoolId };

  const [students, teachers, classes, attendance, challans, payments, exams, marks] = await Promise.all([
    listCollection('students', filter),
    listCollection('teachers', filter),
    listCollection('classes', filter),
    listCollection('attendance', filter),
    listCollection('fee_challans', filter),
    listCollection('payments', filter),
    listCollection('examinations', filter),
    listCollection('marks_records', filter),
  ]);

  const totalFeesBilled = challans.reduce((acc, c) => acc + Number(c.amount ?? c.totalAmount ?? 0), 0);
  const totalFeesCollected = challans.reduce((acc, c) => acc + Number(c.paidAmount ?? (String(c.status).toLowerCase() === 'paid' ? c.amount ?? 0 : 0)), 0);
  const presentCount = attendance.filter((a) => String(a.status).toLowerCase() === 'present').length;
  const attendanceRate = attendance.length > 0 ? Math.round((presentCount / attendance.length) * 1000) / 10 : 100;

  return NextResponse.json({
    success: true,
    engine: 'mongodb',
    summary: {
      studentsCount: students.length,
      activeStudentsCount: students.filter((s) => String(s.status || '').toLowerCase() === 'active').length,
      teachersCount: teachers.length,
      classesCount: classes.length,
      examsCount: exams.length,
      marksEntriesCount: marks.length,
      attendanceTotal: attendance.length,
      attendanceRate,
      totalFeesBilled,
      totalFeesCollected,
      totalFeesPending: Math.max(0, totalFeesBilled - totalFeesCollected),
      paymentsCount: payments.length,
    },
  });
}
