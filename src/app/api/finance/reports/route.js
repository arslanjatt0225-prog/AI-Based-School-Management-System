import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc } from '@/lib/mongodb/repo';
import {
  authorizeHrFinance,
  parseMonthYear,
  isValidIsoDate,
  computeSchoolFinancialSummary,
  computeEmployeeAttendanceSummary,
  getWorkingDaysInfo,
  roundMoney,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/finance/reports?mode=monthly|yearly|range&month=&year=&from=&to=&employeeId=&categoryId=&schoolId=
 * Comprehensive financial report combining Faculty Attendance, Payroll, Salary Payments,
 * School Expenses, and Category-wise Breakdown — all reconciled directly to MongoDB records.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'finance:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const mode = String(searchParams.get('mode') || 'monthly').toLowerCase();
    const ym = parseMonthYear(searchParams.get('month'), searchParams.get('year'));
    if (!ym) {
      return NextResponse.json({ success: false, error: 'Invalid month or year.' }, { status: 400 });
    }

    const fromDate = String(searchParams.get('from') || '').trim();
    const toDate = String(searchParams.get('to') || '').trim();
    const employeeId = String(searchParams.get('employeeId') || '').trim();
    const categoryId = String(searchParams.get('categoryId') || '').trim();

    const db = await getMongoDb();

    const summary = await computeSchoolFinancialSummary(auth.schoolId, {
      month: ym.month,
      year: ym.year,
      fromDate: mode === 'range' && isValidIsoDate(fromDate) ? fromDate : undefined,
      toDate: mode === 'range' && isValidIsoDate(toDate) ? toDate : undefined,
    });

    // Attendance rollup for the report period
    const attFilter = { schoolId: auth.schoolId, year: ym.year };
    if (mode === 'monthly') attFilter.month = ym.month;
    if (mode === 'range' && isValidIsoDate(fromDate) && isValidIsoDate(toDate)) {
      delete attFilter.year;
      attFilter.date = { $gte: fromDate, $lte: toDate };
    }
    if (employeeId && employeeId !== 'all') attFilter.employeeId = employeeId;

    const payrollFilter = { schoolId: auth.schoolId, year: ym.year };
    if (mode === 'monthly') payrollFilter.month = ym.month;
    if (employeeId && employeeId !== 'all') payrollFilter.employeeId = employeeId;

    const expenseFilter = { schoolId: auth.schoolId, status: 'active' };
    if (mode === 'monthly') {
      expenseFilter.year = ym.year;
      expenseFilter.month = ym.month;
    } else if (mode === 'yearly') {
      expenseFilter.year = ym.year;
    } else if (mode === 'range' && isValidIsoDate(fromDate) && isValidIsoDate(toDate)) {
      expenseFilter.expenseDate = { $gte: fromDate, $lte: toDate };
    }
    if (categoryId && categoryId !== 'all') expenseFilter.categoryId = categoryId;

    const [staffRaw, attRaw, payrollRaw, expenseRaw] = await Promise.all([
      db
        .collection('teachers')
        .find({ schoolId: auth.schoolId, ...(employeeId && employeeId !== 'all' ? { id: employeeId } : {}) })
        .sort({ name: 1 })
        .toArray(),
      db.collection('faculty_attendance').find(attFilter).toArray(),
      db.collection('monthly_payroll').find(payrollFilter).sort({ month: 1, employeeName: 1 }).toArray(),
      db.collection('school_expenses').find(expenseFilter).sort({ expenseDate: -1 }).toArray(),
    ]);

    const payrollIds = payrollRaw.map((p) => p.id);
    const txRaw =
      payrollIds.length > 0
        ? await db
            .collection('salary_payment_transactions')
            .find({ schoolId: auth.schoolId, payrollId: { $in: payrollIds } })
            .sort({ paymentDate: 1, createdAt: 1 })
            .toArray()
        : [];

    const txByPayroll = new Map();
    for (const t of txRaw) {
      const c = cleanDoc(t);
      if (!txByPayroll.has(c.payrollId)) txByPayroll.set(c.payrollId, []);
      txByPayroll.get(c.payrollId).push(c);
    }

    const attTotals = {
      staffCount: staffRaw.length,
      workingDays: mode === 'monthly' ? getWorkingDaysInfo(ym.year, ym.month, auth.settings).workingDays : null,
      present: attRaw.filter((a) => a.status === 'present').length,
      absent: attRaw.filter((a) => a.status === 'absent').length,
      late: attRaw.filter((a) => a.status === 'late').length,
      halfDay: attRaw.filter((a) => a.status === 'half_day').length,
      leave: attRaw.filter((a) => a.status === 'leave').length,
      holiday: attRaw.filter((a) => a.status === 'holiday').length,
    };

    const employeeAttendance =
      mode === 'monthly'
        ? staffRaw.map((s) => {
            const empAtt = attRaw.filter((a) => a.employeeId === s.id);
            return {
              employeeId: s.id,
              employeeCode: s.employeeId || s.employeeCode || '',
              employeeName: s.name,
              department: s.department || 'General',
              ...computeEmployeeAttendanceSummary(empAtt, ym.year, ym.month, auth.settings),
            };
          })
        : [];

    const payrollRows = payrollRaw.map((raw) => {
      const p = cleanDoc(raw);
      const txs = txByPayroll.get(p.id) || [];
      const paid = roundMoney(txs.reduce((s, t) => s + (Number(t.amount) || 0), 0));
      const bal = roundMoney(Math.max(0, (Number(p.netPayableSalary) || 0) - paid));
      return {
        ...p,
        amountPaid: paid,
        remainingBalance: bal,
        transactions: txs,
      };
    });

    const filteredExpenses = expenseRaw.map(cleanDoc).filter((e) => !e.isSalaryCategory);
    const filteredPayrollApproved = payrollRows.filter((p) => p.approvalStatus === 'approved');
    const filteredSalaryPayable = roundMoney(
      filteredPayrollApproved.reduce((s, p) => s + (Number(p.netPayableSalary) || 0), 0)
    );
    const filteredSalaryPaid = roundMoney(
      filteredPayrollApproved.reduce((s, p) => s + (Number(p.amountPaid) || 0), 0)
    );
    const filteredOtherExpenses = roundMoney(
      filteredExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0)
    );

    return NextResponse.json(
      {
        success: true,
        mode,
        school: {
          id: auth.school.id,
          name: auth.school.name,
          campusName: auth.school.campusName || '',
          address: auth.school.address || '',
          contactPhone: auth.school.contactPhone || '',
          logoUrl: auth.school.logoUrl || '',
        },
        currencySymbol: auth.settings.currencySymbol || 'Rs.',
        filters: { month: ym.month, year: ym.year, fromDate, toDate, employeeId, categoryId },
        summary,
        filteredTotals: {
          salaryExpenseRecognized: filteredSalaryPayable,
          salaryPaymentsMade: filteredSalaryPaid,
          salaryOutstandingLiability: roundMoney(Math.max(0, filteredSalaryPayable - filteredSalaryPaid)),
          otherSchoolExpenses: filteredOtherExpenses,
          totalRecognizedExpenses: roundMoney(filteredSalaryPayable + filteredOtherExpenses),
          totalPaymentsMade: roundMoney(filteredSalaryPaid + filteredOtherExpenses),
        },
        attendanceTotals: attTotals,
        employeeAttendance,
        payrollRows,
        expenseRows: filteredExpenses,
        generatedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to generate financial report.' },
      { status: 500 }
    );
  }
}
