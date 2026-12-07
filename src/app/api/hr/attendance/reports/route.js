import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc } from '@/lib/mongodb/repo';
import {
  authorizeHrFinance,
  parseMonthYear,
  isValidIsoDate,
  inferStaffCategory,
  computeEmployeeAttendanceSummary,
  getWorkingDaysInfo,
  MONTH_NAMES,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/hr/attendance/reports?month=&year=&date=&employeeId=&department=&staffCategory=&schoolId=
 * Returns:
 * - workingDaysInfo (excluding Sundays/non-working weekdays & school holidays)
 * - employeeSummaries (Monthly, Individual, Percentage report)
 * - departmentSummaries (Department-wise report)
 * - absentRecords (Absent staff report)
 * - lateRecords (Late staff report)
 * - dailySnapshot (Daily attendance report for selected date)
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'attendance:reports', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const ym = parseMonthYear(searchParams.get('month'), searchParams.get('year'));
    if (!ym) {
      return NextResponse.json({ success: false, error: 'Invalid month or year.' }, { status: 400 });
    }

    const dateParam = String(searchParams.get('date') || '').trim();
    const departmentFilter = String(searchParams.get('department') || '').trim().toLowerCase();
    const categoryFilter = String(searchParams.get('staffCategory') || '').trim().toLowerCase();
    let employeeFilter = String(searchParams.get('employeeId') || '').trim();

    if (auth.selfOnly) {
      if (!auth.linkedEmployee) {
        return NextResponse.json({
          success: true,
          selfOnly: true,
          period: { month: ym.month, monthName: MONTH_NAMES[ym.month - 1], year: ym.year },
          workingDaysInfo: getWorkingDaysInfo(ym.year, ym.month, auth.settings),
          totals: { staffCount: 0, presentDays: 0, absentDays: 0, lateDays: 0, halfDays: 0, approvedLeaveDays: 0, averagePercentage: 0 },
          employeeSummaries: [],
          departmentSummaries: [],
          absentRecords: [],
          lateRecords: [],
          dailySnapshot: [],
        });
      }
      employeeFilter = auth.linkedEmployee.id;
    }

    const db = await getMongoDb();
    const [staffRaw, recordsRaw] = await Promise.all([
      auth.selfOnly
        ? Promise.resolve([auth.linkedEmployee])
        : db.collection('teachers').find({ schoolId: auth.schoolId }).sort({ name: 1 }).toArray(),
      db
        .collection('faculty_attendance')
        .find({
          schoolId: auth.schoolId,
          year: ym.year,
          month: ym.month,
          ...(employeeFilter ? { employeeId: employeeFilter } : {}),
        })
        .sort({ date: 1 })
        .toArray(),
    ]);

    let staff = staffRaw.map((doc) => {
      const s = cleanDoc(doc);
      return {
        id: s.id,
        employeeId: s.employeeId || s.employeeCode || '',
        name: s.name,
        designation: s.designation || 'Teacher',
        department: s.department || 'General',
        staffCategory: inferStaffCategory(s.designation, s.staffCategory),
        status: s.status || 'Active',
      };
    });

    if (employeeFilter) {
      staff = staff.filter((s) => s.id === employeeFilter);
    }
    if (departmentFilter && departmentFilter !== 'all') {
      staff = staff.filter((s) => s.department.toLowerCase() === departmentFilter);
    }
    if (categoryFilter && categoryFilter !== 'all') {
      staff = staff.filter((s) => s.staffCategory.toLowerCase() === categoryFilter);
    }

    const recordsByEmp = new Map();
    const staffIdSet = new Set(staff.map((s) => s.id));
    const filteredRecords = [];

    for (const raw of recordsRaw) {
      const r = cleanDoc(raw);
      if (!staffIdSet.has(r.employeeId)) continue;
      filteredRecords.push(r);
      if (!recordsByEmp.has(r.employeeId)) recordsByEmp.set(r.employeeId, []);
      recordsByEmp.get(r.employeeId).push(r);
    }

    const employeeSummaries = staff.map((emp) => {
      const empRecords = recordsByEmp.get(emp.id) || [];
      const summary = computeEmployeeAttendanceSummary(empRecords, ym.year, ym.month, auth.settings);
      return {
        employeeId: emp.id,
        employeeCode: emp.employeeId,
        employeeName: emp.name,
        designation: emp.designation,
        department: emp.department,
        staffCategory: emp.staffCategory,
        status: emp.status,
        ...summary,
      };
    });

    // Department-wise rollup
    const deptMap = new Map();
    for (const es of employeeSummaries) {
      const key = es.department || 'General';
      const d = deptMap.get(key) || {
        department: key,
        staffCount: 0,
        presentDays: 0,
        absentDays: 0,
        lateDays: 0,
        halfDays: 0,
        approvedLeaveDays: 0,
        unapprovedAbsences: 0,
        totalPercentageSum: 0,
      };
      d.staffCount += 1;
      d.presentDays += es.presentDays;
      d.absentDays += es.absentDays;
      d.lateDays += es.lateDays;
      d.halfDays += es.halfDays;
      d.approvedLeaveDays += es.approvedLeaveDays;
      d.unapprovedAbsences += es.unapprovedAbsences;
      d.totalPercentageSum += es.attendancePercentage;
      deptMap.set(key, d);
    }
    const departmentSummaries = Array.from(deptMap.values())
      .map((d) => ({
        department: d.department,
        staffCount: d.staffCount,
        presentDays: d.presentDays,
        absentDays: d.absentDays,
        lateDays: d.lateDays,
        halfDays: d.halfDays,
        approvedLeaveDays: d.approvedLeaveDays,
        unapprovedAbsences: d.unapprovedAbsences,
        averagePercentage:
          d.staffCount > 0 ? Math.round((d.totalPercentageSum / d.staffCount) * 10) / 10 : 0,
      }))
      .sort((a, b) => a.department.localeCompare(b.department));

    const absentRecords = filteredRecords.filter(
      (r) => r.status === 'absent' || (r.status === 'leave' && r.isApprovedLeave === false)
    );
    const lateRecords = filteredRecords.filter((r) => r.status === 'late');

    const snapshotDate = isValidIsoDate(dateParam) ? dateParam : new Date().toISOString().slice(0, 10);
    const dailySnapshotRaw = await db
      .collection('faculty_attendance')
      .find({
        schoolId: auth.schoolId,
        date: snapshotDate,
        ...(employeeFilter ? { employeeId: employeeFilter } : {}),
      })
      .sort({ employeeName: 1 })
      .toArray();
    const dailySnapshot = dailySnapshotRaw
      .map(cleanDoc)
      .filter((r) => staffIdSet.has(r.employeeId));

    const workingDaysInfo = getWorkingDaysInfo(ym.year, ym.month, auth.settings);
    const totals = {
      staffCount: employeeSummaries.length,
      totalWorkingDays: workingDaysInfo.workingDays,
      presentDays: employeeSummaries.reduce((s, e) => s + e.presentDays, 0),
      absentDays: employeeSummaries.reduce((s, e) => s + e.absentDays, 0),
      lateDays: employeeSummaries.reduce((s, e) => s + e.lateDays, 0),
      halfDays: employeeSummaries.reduce((s, e) => s + e.halfDays, 0),
      approvedLeaveDays: employeeSummaries.reduce((s, e) => s + e.approvedLeaveDays, 0),
      unapprovedAbsences: employeeSummaries.reduce((s, e) => s + e.unapprovedAbsences, 0),
      averagePercentage:
        employeeSummaries.length > 0
          ? Math.round(
              (employeeSummaries.reduce((s, e) => s + e.attendancePercentage, 0) /
                employeeSummaries.length) *
                10
            ) / 10
          : 0,
    };

    return NextResponse.json(
      {
        success: true,
        selfOnly: auth.selfOnly,
        period: {
          month: ym.month,
          monthName: MONTH_NAMES[ym.month - 1],
          year: ym.year,
          snapshotDate,
        },
        workingDaysInfo,
        totals,
        employeeSummaries,
        departmentSummaries,
        absentRecords,
        lateRecords,
        dailySnapshot,
        records: filteredRecords,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to generate attendance report.' },
      { status: 500 }
    );
  }
}
