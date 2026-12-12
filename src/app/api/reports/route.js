import { NextResponse } from 'next/server';
import { listCollection } from '@/lib/mongodb/repo';
import { requireModulePermission, filterRecordsForParent } from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const guard = await requireModulePermission(request, {
    moduleKey: 'results_reports',
    action: 'view',
    targetSchoolId: requestedSchoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  const { ctx, isSuperAdmin, schoolId, linkedStudentIds } = guard;

  const isAll = isSuperAdmin && !requestedSchoolId;
  const filter = isAll ? {} : { schoolId };

  let [students, teachers, classes, attendance, challans, payments, exams, marks] = await Promise.all([
    listCollection('students', filter),
    ctx.role === 'parent' ? Promise.resolve([]) : listCollection('teachers', filter),
    listCollection('classes', filter),
    listCollection('attendance', filter),
    listCollection('fee_challans', filter),
    listCollection('payments', filter),
    listCollection('examinations', filter),
    listCollection('marks_records', filter),
  ]);

  if (ctx.role === 'parent') {
    students = filterRecordsForParent(students, linkedStudentIds, { idField: 'id' });
    attendance = filterRecordsForParent(attendance, linkedStudentIds, { idField: 'studentId' });
    challans = filterRecordsForParent(challans, linkedStudentIds, { idField: 'studentId' });
    payments = filterRecordsForParent(payments, linkedStudentIds, { idField: 'studentId' });
    marks = filterRecordsForParent(marks, linkedStudentIds, { idField: 'studentId' });
  }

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
