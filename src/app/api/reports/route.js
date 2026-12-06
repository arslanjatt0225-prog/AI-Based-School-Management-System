import { NextResponse } from 'next/server';
import { getDb, parsePayload } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const isAll = ctx.role === 'super-admin' && !requestedSchoolId;

  const students = (
    isAll
      ? db.prepare('SELECT payload FROM students').all()
      : db.prepare('SELECT payload FROM students WHERE school_id = ?').all(schoolId)
  ).map(parsePayload);

  const teachers = (
    isAll
      ? db.prepare('SELECT payload FROM teachers').all()
      : db.prepare('SELECT payload FROM teachers WHERE school_id = ?').all(schoolId)
  ).map(parsePayload);

  const attendance = (
    isAll
      ? db.prepare('SELECT status FROM attendance').all()
      : db.prepare('SELECT status FROM attendance WHERE school_id = ?').all(schoolId)
  );

  const fees = (
    isAll
      ? db.prepare('SELECT status, amount_due, amount_paid FROM fee_challans').all()
      : db.prepare('SELECT status, amount_due, amount_paid FROM fee_challans WHERE school_id = ?').all(schoolId)
  );

  const marks = (
    isAll
      ? db.prepare('SELECT marks_obtained, total_marks FROM marks_records').all()
      : db.prepare('SELECT marks_obtained, total_marks FROM marks_records WHERE school_id = ?').all(schoolId)
  );

  const totalDue = fees.reduce((acc, f) => acc + Number(f.amount_due || 0), 0);
  const totalCollected = fees.reduce(
    (acc, f) => acc + (String(f.status).toLowerCase() === 'paid' ? Number(f.amount_paid || f.amount_due || 0) : Number(f.amount_paid || 0)),
    0
  );
  const presentCount = attendance.filter((a) => String(a.status).toLowerCase() === 'present').length;
  const attendanceRate = attendance.length > 0 ? Math.round((presentCount / attendance.length) * 1000) / 10 : 0;

  const totalObtained = marks.reduce((acc, m) => acc + Number(m.marks_obtained || 0), 0);
  const totalPossible = marks.reduce((acc, m) => acc + Number(m.total_marks || 0), 0);
  const averageScorePercent = totalPossible > 0 ? Math.round((totalObtained / totalPossible) * 1000) / 10 : 0;

  return NextResponse.json({
    success: true,
    report: {
      scope: isAll ? 'platform' : schoolId,
      students: {
        total: students.length,
        active: students.filter((s) => String(s.status || '').toLowerCase() === 'active').length,
        inactive: students.filter((s) => String(s.status || '').toLowerCase() !== 'active').length,
      },
      teachers: {
        total: teachers.length,
        active: teachers.filter((t) => String(t.status || '').toLowerCase() === 'active').length,
      },
      attendance: {
        totalEntries: attendance.length,
        present: presentCount,
        absent: attendance.filter((a) => String(a.status).toLowerCase() === 'absent').length,
        leave: attendance.filter((a) => String(a.status).toLowerCase() === 'leave').length,
        late: attendance.filter((a) => String(a.status).toLowerCase() === 'late').length,
        ratePercent: attendanceRate,
      },
      finance: {
        totalChallans: fees.length,
        paidChallans: fees.filter((f) => String(f.status).toLowerCase() === 'paid').length,
        pendingChallans: fees.filter((f) => String(f.status).toLowerCase() !== 'paid').length,
        totalDue,
        totalCollected,
        outstanding: Math.max(0, totalDue - totalCollected),
        collectionRatePercent: totalDue > 0 ? Math.round((totalCollected / totalDue) * 1000) / 10 : 0,
      },
      academics: {
        totalMarksEntries: marks.length,
        averageScorePercent,
      },
    },
  });
}
